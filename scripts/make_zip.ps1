[CmdletBinding()]
param(
    [switch]$DryRun,
    [string]$OutputPath = (Join-Path (Split-Path $PSScriptRoot -Parent) 'TEAM_PLACEHOLDER_H1.zip')
)

$ErrorActionPreference = 'Stop'

# Package only the handoff directories allowed by the submission layout. This also
# prevents root-only planning notes and local tooling from entering the archive.
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$branch = (& git -C $repoRoot branch --show-current).Trim()
if (-not $branch) { throw 'Could not determine the current branch.' }
$commit = (& git -C $repoRoot rev-parse HEAD).Trim()

# A unique clone makes the package reflect committed files, never the working tree.
$cloneRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("opd-package-{0}-{1}" -f $commit.Substring(0, 8), [guid]::NewGuid().ToString('N'))
& git clone --quiet --no-hardlinks --single-branch --branch $branch $repoRoot $cloneRoot
if ($LASTEXITCODE -ne 0) { throw 'Fresh local git clone failed.' }

$allowedTopLevel = @('README.md', '.gitignore', 'submission', 'FULL_CODE', 'LICENSE', 'LICENCE')
$blockedDirectoryNames = @('.git', 'node_modules', 'dist', 'data', 'models', '.venv', '__pycache__')
$files = Get-ChildItem -LiteralPath $cloneRoot -File -Recurse -Force | Where-Object {
    $relative = [System.IO.Path]::GetRelativePath($cloneRoot, $_.FullName).Replace('\', '/')
    $parts = $relative.Split('/')
    $allowedRoot = $allowedTopLevel -contains $parts[0]
    $blockedDirectory = @($parts | Where-Object { $blockedDirectoryNames -contains $_ }).Count -gt 0
    $isEnvFile = $parts[-1].StartsWith('.env', [System.StringComparison]::OrdinalIgnoreCase)
    $isModelFile = $_.Extension -ieq '.pkl'
    $isPromptArchive = $relative -ieq 'FULL_CODE/web/docs/PROMPTS.md'
    $allowedRoot -and -not $blockedDirectory -and -not $isEnvFile -and -not $isModelFile -and -not $isPromptArchive
}

$entries = @($files | ForEach-Object {
    [pscustomobject]@{
        File = $_.FullName
        Entry = [System.IO.Path]::GetRelativePath($cloneRoot, $_.FullName).Replace('\', '/')
    }
} | Sort-Object Entry)

Write-Output "Source commit: $commit"
Write-Output 'Included files:'
$entries | ForEach-Object { Write-Output $_.Entry }

if ($DryRun) {
    Write-Output 'Dry run only: no zip was created.'
    Write-Output "Fresh clone retained for review at: $cloneRoot"
    exit 0
}

# Refuse to overwrite an existing artifact so a previous handoff is not lost.
$absoluteOutput = [System.IO.Path]::GetFullPath($OutputPath)
if (Test-Path -LiteralPath $absoluteOutput) { throw "Output already exists; choose a new path: $absoluteOutput" }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::Open($absoluteOutput, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($entry in $entries) {
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $archive, $entry.File, $entry.Entry, [System.IO.Compression.CompressionLevel]::Optimal
        ) | Out-Null
    }
}
finally {
    $archive.Dispose()
}
Write-Output "Created archive: $absoluteOutput"
Write-Output "Fresh clone retained for review at: $cloneRoot"
