# Set up (first run) and start Epoch locally.
#   powershell -ExecutionPolicy Bypass -File .\run.ps1            # install if needed, start, open browser
#   powershell -ExecutionPolicy Bypass -File .\run.ps1 -NoBrowser
# Internet is needed only for the first-time dependency install. Running Epoch needs no network.
param([switch]$NoBrowser)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$server = Join-Path $root "server"
$client = Join-Path $root "client"
$venvPy = Join-Path $server ".venv\Scripts\python.exe"

function Find-Python {
    foreach ($c in @(@("py", "-3.13"), @("py", "-3.12"), @("py", "-3.11"), @("py", "-3.10"), @("python"), @("python3"))) {
        try {
            $v = & $c[0] @($c[1..($c.Length - 1)] + @("-c", "import sys; print(sys.version_info >= (3, 10))")) 2>$null
            if ($v -eq "True") { return $c }
        } catch { }
    }
    throw "Python 3.10+ not found. Install it from python.org and re-run."
}

if (-not (Test-Path $venvPy)) {
    $py = Find-Python
    Write-Host "Creating Python environment..."
    & $py[0] @($py[1..($py.Length - 1)] + @("-m", "venv", (Join-Path $server ".venv")))
}
& $venvPy -m pip install -q -r (Join-Path $server "requirements.txt")
if ($LASTEXITCODE -ne 0) { throw "pip install failed" }

if (-not (Test-Path (Join-Path $client "node_modules"))) {
    Write-Host "Installing frontend packages..."
    Push-Location $client; npm.cmd install; Pop-Location
    if ($LASTEXITCODE -ne 0) { throw "npm install failed" }
}

Write-Host "Starting backend (http://127.0.0.1:5000) and frontend (http://localhost:5173)..."
Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", "cd '$server'; & '$venvPy' run.py"
Start-Process powershell -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", "cd '$client'; npm.cmd run dev"

for ($i = 0; $i -lt 30; $i++) {
    try { if ((Invoke-RestMethod http://127.0.0.1:5000/api/health).status -eq "ok") { break } } catch { Start-Sleep -Seconds 1 }
}
Write-Host "Epoch is running. Close the two new windows to stop it."
if (-not $NoBrowser) { Start-Sleep -Seconds 2; Start-Process "http://localhost:5173" }
