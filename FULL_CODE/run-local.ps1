$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$appData = Join-Path $env:LOCALAPPDATA 'ChandrapuriHospital'
$pythonEnv = Join-Path $appData 'python'
$python = Join-Path $pythonEnv 'Scripts\python.exe'
$requirements = Join-Path $repoRoot 'FULL_CODE\backend\requirements.txt'
$modelDir = Join-Path $repoRoot 'FULL_CODE\h1_triage\models\portable'

Push-Location $repoRoot
try {
    if (-not (Test-Path $python)) {
        python -m venv $pythonEnv
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the local Python environment.' }
    }

    $installedPackages = & $python -m pip list --format=freeze
    if ($LASTEXITCODE -ne 0) {
        & $python -m pip install -r $requirements
        if ($LASTEXITCODE -ne 0) { throw 'Could not install local backend requirements.' }
    } else {
        $installedNames = @($installedPackages | ForEach-Object { ($_ -split '==')[0].Trim().ToLowerInvariant() })
        $requiredNames = @('fastapi', 'sqlalchemy', 'pandas', 'lightgbm')
        $missingNames = @($requiredNames | Where-Object { $_ -notin $installedNames })
        if ($missingNames.Count -gt 0) {
            & $python -m pip install -r $requirements
            if ($LASTEXITCODE -ne 0) { throw 'Could not install local backend requirements.' }
        }
    }

    # Run Python from the repository root so FULL_CODE imports resolve.
    & $python -m FULL_CODE.backend.init_db
    if ($LASTEXITCODE -ne 0) { throw 'Local SQLite database initialization failed.' }

    if (-not (Test-Path (Join-Path $modelDir 'triage_level.txt'))) {
        Write-Warning 'Portable triage model is missing. The staff app will show “Model unavailable” until the model is trained.'
        Write-Output 'Place the organizer training CSVs in data/, then run:'
        Write-Output '  python -m FULL_CODE.h1_triage.train_portable --data-dir data'
    }

    $backend = Start-Process -FilePath $python -ArgumentList @('-m','uvicorn','FULL_CODE.backend.app.main:app','--host','127.0.0.1','--port','8000') -WorkingDirectory $repoRoot -WindowStyle Hidden -PassThru
    try {
        $apiReady = $false
        for ($attempt = 0; $attempt -lt 20; $attempt++) {
            try {
                Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/health' -TimeoutSec 2 | Out-Null
                $apiReady = $true
                break
            } catch {
                Start-Sleep -Milliseconds 500
            }
        }
        if (-not $apiReady) { throw 'Local API did not become ready on 127.0.0.1:8000.' }

        Push-Location (Join-Path $repoRoot 'FULL_CODE\web')
        try {
            npm run dev
            if ($LASTEXITCODE -ne 0) { throw 'Vite stopped with an error. Check whether another dev server is already running.' }
        } finally {
            Pop-Location
        }
    } finally {
        if ($backend -and -not $backend.HasExited) { Stop-Process -Id $backend.Id -Force }
    }
} finally {
    Pop-Location
}
