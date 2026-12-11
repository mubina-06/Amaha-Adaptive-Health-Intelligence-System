# Run the Adaptive Health Intelligence System backend
# Usage: .\scripts\run_backend.ps1

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not (Test-Path ".env")) {
    Write-Host "Creating .env from .env.example ..."
    Copy-Item ".env.example" ".env"
}

Write-Host "Starting backend on http://127.0.0.1:8000"
Write-Host "Swagger UI: http://127.0.0.1:8000/docs"
Write-Host "Press Ctrl+C to stop."

python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000 --no-access-log
