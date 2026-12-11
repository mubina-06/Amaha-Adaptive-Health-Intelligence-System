# ═══════════════════════════════════════════════
#   AMAHA — Start Script
#   Run this every time you want to start the app
# ═══════════════════════════════════════════════

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host ""
Write-Host "╔══════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║          AMAHA Health Intelligence        ║" -ForegroundColor Cyan
Write-Host "╚══════════════════════════════════════════╝" -ForegroundColor Cyan
Write-Host ""

# Step 1: Start backend server
Write-Host "Step 1: Starting backend server..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --no-access-log" -WindowStyle Normal

Write-Host "Waiting for server to start..." -ForegroundColor Gray
Start-Sleep -Seconds 5

# Step 2: Test server
try {
    $r = Invoke-RestMethod "http://127.0.0.1:8000/api/status" -TimeoutSec 5
    Write-Host "Server running: $($r.app)" -ForegroundColor Green
} catch {
    Write-Host "Server not ready yet, waiting 5 more seconds..." -ForegroundColor Yellow
    Start-Sleep -Seconds 5
}

# Step 3: Start Cloudflare tunnel
Write-Host ""
Write-Host "Step 2: Starting public tunnel..." -ForegroundColor Yellow
$tunnelJob = Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; .\cloudflared.exe tunnel --url http://127.0.0.1:8000 2>&1 | Tee-Object -FilePath '$root\tunnel.log'" -WindowStyle Normal -PassThru

Write-Host "Waiting for tunnel URL..." -ForegroundColor Gray
Start-Sleep -Seconds 10

# Step 4: Read tunnel URL from log
$tunnelUrl = ""
$maxWait = 20
$waited = 0
while ($tunnelUrl -eq "" -and $waited -lt $maxWait) {
    Start-Sleep -Seconds 2
    $waited += 2
    if (Test-Path "$root\tunnel.log") {
        $log = Get-Content "$root\tunnel.log" -Raw -ErrorAction SilentlyContinue
        if ($log -match "https://[a-z0-9\-]+\.trycloudflare\.com") {
            $tunnelUrl = $matches[0]
        }
    }
}

Write-Host ""
Write-Host "╔══════════════════════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║                   AMAHA IS RUNNING!                          ║" -ForegroundColor Green
Write-Host "╠══════════════════════════════════════════════════════════════╣" -ForegroundColor Green

if ($tunnelUrl -ne "") {
    Write-Host "║  PUBLIC LINK (Phone + Any Device):                           ║" -ForegroundColor Green
    Write-Host "║  $($tunnelUrl)/app" -ForegroundColor White
    Write-Host "║                                                              ║" -ForegroundColor Green
}

Write-Host "║  LOCAL LINK (Your Laptop):                                   ║" -ForegroundColor Green
Write-Host "║  http://127.0.0.1:8000/app                                   ║" -ForegroundColor White
Write-Host "╠══════════════════════════════════════════════════════════════╣" -ForegroundColor Green
Write-Host "║  LOGIN:  Username: mubin  |  Password: mubin123               ║" -ForegroundColor Yellow
Write-Host "╚══════════════════════════════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""

# Open browser automatically
if ($tunnelUrl -ne "") {
    Write-Host "Opening app in browser..." -ForegroundColor Gray
    Start-Process "$tunnelUrl/app"
} else {
    Start-Process "http://127.0.0.1:8000/app"
}

Write-Host "Press any key to exit this window (app keeps running in background)..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
