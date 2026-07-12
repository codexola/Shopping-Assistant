# Start FitFind backend after server reboot (Windows VPS)
# Scheduled task "FitFindAPI" runs this at startup.

$ErrorActionPreference = "Continue"
$BackendDir = "C:\Users\Administrator\Documents\My demo project\backend"

Set-Location $BackendDir

# Ensure PM2 daemon is up
pm2 ping 2>$null | Out-Null

# Restore previously saved process list (includes fitfind + other apps)
pm2 resurrect 2>$null | Out-Null

# Always ensure FitFind API + port-80 proxy are online
$status = pm2 jlist 2>$null | ConvertFrom-Json
$api = $status | Where-Object { $_.name -eq "fitfind-api" }
$proxy = $status | Where-Object { $_.name -eq "fitfind-proxy" }

if (-not $api -or $api.pm2_env.status -ne "online") {
  if ($api) { pm2 delete fitfind-api 2>$null | Out-Null }
  if ($proxy) { pm2 delete fitfind-proxy 2>$null | Out-Null }
  pm2 start ecosystem.config.js
  pm2 save
}

Write-Host "FitFind PM2 status:"
pm2 status
