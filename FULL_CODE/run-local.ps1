$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$appData = Join-Path $env:LOCALAPPDATA 'ChandrapuriHospital'
$pythonEnv = Join-Path $appData 'python'
$python = Join-Path $pythonEnv 'Scripts\python.exe'
$requirements = Join-Path $repoRoot 'FULL_CODE\backend\requirements.txt'
$modelDir = Join-Path $repoRoot 'FULL_CODE\h1_triage\models\portable'

if (-not (Test-Path $python)) {
    python -m venv $pythonEnv
}
$installedPackages = & $python -m pip list --format=freeze
if ($LASTEXITCODE -ne 0) {
    & $python -m pip install -r $requirements
} else {
    $installedNames = @($installedPackages | ForEach-Object { ($_ -split '==')[0].Trim().ToLowerInvariant() })
    $requiredNames = @('fastapi', 'sqlalchemy', 'pandas', 'lightgbm')
    $missingNames = @($requiredNames | Where-Object { $_ -notin $installedNames })
    if ($missingNames.Count -gt 0) {
        & $python -m pip install -r $requirements
    }
}
& $python -m FULL_CODE.backend.init_db

if (-not (Test-Path (Join-Path $modelDir 'triage_level.txt'))) {
    Write-Warning 'Portable triage model is missing. The staff app will show “Model unavailable” until the model is trained.'
    Write-Output 'Place the organizer training CSVs in data/, then run:'
    Write-Output '  python -m FULL_CODE.h1_triage.train_portable --data-dir data'
}

$backend = Start-Process -FilePath $python -ArgumentList @('-m','uvicorn','FULL_CODE.backend.app.main:app','--host','127.0.0.1','--port','8000') -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru
try {
    Set-Location (Join-Path $repoRoot 'FULL_CODE\web')
    npm run dev
}
finally {
    if (-not $backend.HasExited) { Stop-Process -Id $backend.Id -Force }
}
