# Setup script for Adaptive Health Intelligence System
# Usage: .\scripts\setup.ps1

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host "Creating virtual environment ..."
python -m venv .venv

Write-Host "Activating virtual environment ..."
& ".\.venv\Scripts\Activate.ps1"

Write-Host "Installing dependencies ..."
python -m pip install --upgrade pip
python -m pip install -r requirements-dev.txt

if (-not (Test-Path ".env")) {
    Write-Host "Creating .env from .env.example ..."
    Copy-Item ".env.example" ".env"
}

Write-Host ""
Write-Host "Setup complete. To start the server run:"
Write-Host "  .\scripts\run_backend.ps1"
