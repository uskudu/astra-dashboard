# Copies the site into Desktop\Astra-web and deploys it to astra.rabulaysov.ru (Vercel, behind the login).
# Usage: powershell -ExecutionPolicy Bypass -File deploy-web.ps1
$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $MyInvocation.MyCommand.Path
$dst = Join-Path (Split-Path -Parent $src) 'Astra-web'
foreach ($f in 'index.html','whoop-data.js','whoop-lab.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','assets/pomodoro-digital-alarm.mp3') { Copy-Item (Join-Path $src $f) (Join-Path $dst $f) -Force }
Set-Location $dst
vercel deploy --prod --yes
