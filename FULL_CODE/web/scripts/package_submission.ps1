[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$RepositoryUrl,
  [Parameter(Mandatory = $true)]
  [ValidatePattern('^[A-Za-z0-9_-]+$')]
  [string]$TeamId,
  [string]$Branch = 'main'
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$tempRoot = [System.IO.Path]::GetTempPath()
$workRoot = Join-Path $tempRoot ("opd-package-" + [guid]::NewGuid().ToString('N'))
$cloneRoot = Join-Path $workRoot 'clone'
$stageRoot = Join-Path $workRoot 'stage'
$zipName = "${TeamId}_H1.zip"
$zipPath = Join-Path $repoRoot $zipName

if (Test-Path -LiteralPath $zipPath) {
  throw "Refusing to overwrite existing archive: $zipName. Move it or rename it, then run the packager again."
}

function Copy-PackageTree([string]$source, [string]$destination, [string]$relative = '') {
  New-Item -ItemType Directory -Path $destination -Force | Out-Null
  foreach ($item in Get-ChildItem -LiteralPath $source -Force) {
    $childRelative = if ($relative) { Join-Path $relative $item.Name } else { $item.Name }
    $normalizedRelative = $childRelative.Replace('/', '\\')

    if ($item.PSIsContainer) {
      if ($item.Name -in @(
        '.git', 'node_modules', 'dist', 'build', 'coverage', '.next', '.vite', '.turbo', '.cache',
        'data', '__pycache__', '.pytest_cache', '.mypy_cache', '.ruff_cache', '.ipynb_checkpoints'
      )) { continue }
      if ($item.Name -match '^\.venv($|[-_])' -or $item.Name -in @('venv', 'env')) { continue }
      if ($normalizedRelative -match '^FULL_CODE\\docs\\(audit|reports)(\\|$)') { continue }
      if ($normalizedRelative -match '^FULL_CODE\\docs\\project\\audits(\\|$)') { continue }
      # Keep Python model code, but omit generated model bundles and the old Vercel runtime copy.
      if ($normalizedRelative -match '(^|\\)(portable_model|model_artifacts|_h1_runtime)(\\|$)') { continue }
      if ($item.Name -eq 'models' -and $normalizedRelative -ne 'FULL_CODE\\h1_triage\\models') { continue }
      if ($normalizedRelative -eq 'FULL_CODE\\h1_triage\\models\\portable') { continue }
      if ($normalizedRelative -match '(^|\\)(submission_candidate)(\\|$)') { continue }
      if ($normalizedRelative -match '(^|\\)reports(\\|$)' -and $normalizedRelative -match 'FULL_CODE\\h1_triage\\reports') { continue }
      Copy-PackageTree $item.FullName (Join-Path $destination $item.Name) $childRelative
      continue
    }

    if ($item.Name.StartsWith('.env', [System.StringComparison]::OrdinalIgnoreCase)) { continue }
    if ($item.Extension -in @('.pkl', '.pickle', '.joblib', '.onnx', '.pt', '.pth', '.h5', '.safetensors', '.npz', '.pyc')) { continue }
    if ($normalizedRelative -eq 'submission\\sample_submission.csv') { continue }
    if ($normalizedRelative -match '(^|\\)submission_candidate(\\|$)') { continue }
    if ($normalizedRelative -match 'FULL_CODE\\h1_triage\\reports\\.*\.csv$') { continue }
    if ($normalizedRelative -eq 'FULL_CODE\docs\project\MASTER PROMPT.txt') { continue }
    if ($normalizedRelative -match '(^|\\)(score[^\\]*\.json|valid_truth\.csv|valid_predictions\.csv)$') { continue }
    Copy-Item -LiteralPath $item.FullName -Destination (Join-Path $destination $item.Name)
  }
}

try {
  New-Item -ItemType Directory -Path $workRoot -Force | Out-Null
  & git clone --branch $Branch --depth 1 --no-tags -- $RepositoryUrl $cloneRoot
  if ($LASTEXITCODE -ne 0) { throw "Fresh clone of branch '$Branch' failed." }

  New-Item -ItemType Directory -Path $stageRoot -Force | Out-Null
  foreach ($name in @('README.md', '.gitignore', 'FULL_CODE')) {
    $source = Join-Path $cloneRoot $name
    if (-not (Test-Path -LiteralPath $source)) { throw "Required package path is missing: $name" }
    if ((Get-Item -LiteralPath $source).PSIsContainer) {
      Copy-PackageTree $source (Join-Path $stageRoot $name) $name
    } else {
      Copy-Item -LiteralPath $source -Destination (Join-Path $stageRoot $name)
    }
  }

  $submissionSource = Join-Path $cloneRoot 'submission\H1_predictions.csv'
  if (-not (Test-Path -LiteralPath $submissionSource)) { throw 'Required submission/H1_predictions.csv is missing from the fresh clone.' }
  $submissionRows = @(Import-Csv -LiteralPath $submissionSource)
  $requiredColumns = @('visit_id', 'triage_level', 'department', 'red_flags', 'confidence')
  if ($submissionRows.Count -eq 0) { throw 'Submission CSV has no prediction rows.' }
  $actualColumns = @($submissionRows[0].PSObject.Properties.Name)
  if (($actualColumns -join ',') -cne ($requiredColumns -join ',')) {
    throw "Submission CSV columns must be exactly: $($requiredColumns -join ',')"
  }
  if ($submissionRows.Count -ne 8872) { throw "Submission CSV must contain 8,872 rows; found $($submissionRows.Count)." }
  $seenVisitIds = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::Ordinal)
  foreach ($row in $submissionRows) {
    if ([string]::IsNullOrWhiteSpace($row.visit_id) -or -not $seenVisitIds.Add($row.visit_id)) {
      throw 'Submission CSV contains an empty or duplicate visit_id.'
    }
    if ($row.triage_level -cnotin @('1', '2', '3', '4', '5', 'ABSTAIN')) {
      throw "Submission CSV has an invalid triage_level for visit_id $($row.visit_id)."
    }
    if ($row.triage_level -ceq 'ABSTAIN') {
      if (-not [string]::IsNullOrEmpty($row.department)) { throw 'ABSTAIN rows must have an empty department.' }
    } elseif ([string]::IsNullOrWhiteSpace($row.department)) {
      throw "Non-ABSTAIN row has an empty department for visit_id $($row.visit_id)."
    }
    if (-not [string]::IsNullOrWhiteSpace($row.confidence)) {
      $confidence = 0.0
      if (-not [double]::TryParse($row.confidence, [ref]$confidence) -or $confidence -lt 0 -or $confidence -gt 1) {
        throw "Submission CSV has invalid confidence for visit_id $($row.visit_id)."
      }
    }
  }
  $submissionStage = Join-Path $stageRoot 'submission'
  New-Item -ItemType Directory -Path $submissionStage -Force | Out-Null
  Copy-Item -LiteralPath $submissionSource -Destination (Join-Path $submissionStage 'H1_predictions.csv')

  $license = Join-Path $cloneRoot 'LICENSE'
  if (Test-Path -LiteralPath $license) { Copy-Item -LiteralPath $license -Destination (Join-Path $stageRoot 'LICENSE') }

  $actualTopLevel = @(Get-ChildItem -LiteralPath $stageRoot -Force | ForEach-Object Name | Sort-Object)
  $expectedTopLevel = @('.gitignore', 'FULL_CODE', 'README.md', 'submission') | Sort-Object
  if (Compare-Object -ReferenceObject $expectedTopLevel -DifferenceObject $actualTopLevel) {
    throw "Staged ZIP root is invalid: $($actualTopLevel -join ', ')"
  }

  $secretScanner = Join-Path $cloneRoot 'FULL_CODE\web\scripts\secret_scan.mjs'
  if (Test-Path -LiteralPath $secretScanner) {
    Push-Location (Join-Path $cloneRoot 'FULL_CODE\web')
    try {
      & node scripts/secret_scan.mjs
      if ($LASTEXITCODE -ne 0) { throw 'Secret scan failed on the fresh clone.' }
    } finally { Pop-Location }
  }

  Write-Output "Package contents for $zipName (from fresh clone of $Branch):"
  Get-ChildItem -LiteralPath $stageRoot -File -Recurse | ForEach-Object {
    Write-Output ('  ' + $_.FullName.Substring($stageRoot.Length + 1))
  }
  Compress-Archive -Path (Join-Path $stageRoot '*') -DestinationPath $zipPath -CompressionLevel Optimal
  Write-Output "Created $zipName from a fresh clone."
} finally {
  $resolvedWork = [System.IO.Path]::GetFullPath($workRoot)
  $resolvedTemp = [System.IO.Path]::GetFullPath($tempRoot)
  if ($resolvedWork.StartsWith($resolvedTemp, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $resolvedWork)) {
    Remove-Item -LiteralPath $resolvedWork -Recurse -Force
  }
}
