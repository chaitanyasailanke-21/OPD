[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [string]$RepositoryUrl,
  [string]$TeamId = 'TEAM_PLACEHOLDER'
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$workRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("opd-package-" + [guid]::NewGuid().ToString('N'))
$cloneRoot = Join-Path $workRoot 'clone'
$stageRoot = Join-Path $workRoot 'stage'
$team = ($TeamId -replace '[^A-Za-z0-9_-]', '')
if ([string]::IsNullOrWhiteSpace($team)) { throw 'TeamId must contain letters or digits.' }
$zipName = if ($team -eq 'TEAM_PLACEHOLDER') { 'TEAM_PLACEHOLDER_H1.zip' } else { "${team}_H1.zip" }
$zipPath = Join-Path $repoRoot $zipName

function Copy-PackageTree([string]$source, [string]$destination, [string]$relative = '') {
  New-Item -ItemType Directory -Path $destination -Force | Out-Null
  foreach ($item in Get-ChildItem -LiteralPath $source -Force) {
    $childRelative = if ($relative) { Join-Path $relative $item.Name } else { $item.Name }
    if ($item.PSIsContainer) {
      if ($item.Name -in @('.git', 'node_modules', 'dist', 'data', '.venv', '__pycache__')) { continue }
      # Keep the Python source package named models; omit other trained-model folders.
      if ($item.Name -eq 'models' -and $childRelative -ne 'FULL_CODE\h1_triage\models') { continue }
      Copy-PackageTree $item.FullName (Join-Path $destination $item.Name) $childRelative
      continue
    }
    if ($item.Name.StartsWith('.env', [System.StringComparison]::OrdinalIgnoreCase)) { continue }
    if ($item.Extension -in @('.pkl', '.pickle', '.joblib', '.onnx', '.pt', '.pth', '.h5', '.safetensors')) { continue }
    if ($item.Extension -eq '.csv' -and $childRelative -ne ('submission' + [System.IO.Path]::DirectorySeparatorChar + 'H1_predictions.csv')) { continue }
    if ($item.Name -match '(^score.*\.json$|_predictions.*\.csv$)' -and $childRelative -ne ('submission' + [System.IO.Path]::DirectorySeparatorChar + 'H1_predictions.csv')) { continue }
    Copy-Item -LiteralPath $item.FullName -Destination (Join-Path $destination $item.Name)
  }
}

try {
  New-Item -ItemType Directory -Path $workRoot -Force | Out-Null
  & git clone --depth 1 --no-tags -- $RepositoryUrl $cloneRoot
  if ($LASTEXITCODE -ne 0) { throw 'Fresh git clone failed.' }

  New-Item -ItemType Directory -Path $stageRoot -Force | Out-Null
  foreach ($name in @('README.md', '.gitignore', 'submission', 'FULL_CODE')) {
    $source = Join-Path $cloneRoot $name
    if (-not (Test-Path -LiteralPath $source)) { throw "Required package path is missing: $name" }
    if ((Get-Item -LiteralPath $source).PSIsContainer) {
      Copy-PackageTree $source (Join-Path $stageRoot $name) $name
    } else {
      Copy-Item -LiteralPath $source -Destination (Join-Path $stageRoot $name)
    }
  }
  $license = Join-Path $cloneRoot 'LICENSE'
  if (Test-Path -LiteralPath $license) { Copy-Item -LiteralPath $license -Destination (Join-Path $stageRoot 'LICENSE') }

  Write-Output 'Package contents:'
  Get-ChildItem -LiteralPath $stageRoot -File -Recurse | ForEach-Object {
    Write-Output ('  ' + $_.FullName.Substring($stageRoot.Length + 1))
  }

  if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }
  Compress-Archive -Path (Join-Path $stageRoot '*') -DestinationPath $zipPath -CompressionLevel Optimal
  Write-Output "Created $zipName from a fresh clone."
} finally {
  if (Test-Path -LiteralPath $workRoot) { Remove-Item -LiteralPath $workRoot -Recurse -Force }
}
