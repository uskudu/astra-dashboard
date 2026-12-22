# Copies the site into Desktop\Astra-web, minifies it, and deploys it to astra.rabulaysov.ru (Vercel, behind the login).
# Usage: powershell -ExecutionPolicy Bypass -File deploy-web.ps1
$ErrorActionPreference = 'Stop'
$src = Split-Path -Parent $MyInvocation.MyCommand.Path
$dst = Join-Path (Split-Path -Parent $src) 'Astra-web'
foreach ($f in 'index.html','whoop-data.js','whoop-lab.js','pipelines.js','insights.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','assets/pomodoro-digital-alarm.mp3') { Copy-Item (Join-Path $src $f) (Join-Path $dst $f) -Force }
# minify index.html (inline CSS + JS) and whoop-lab.js in the deploy copy only; the source stays readable
$tools = Join-Path $src '.tools'
if (-not (Test-Path (Join-Path $tools 'node_modules'))) { Push-Location $tools; npm ci --silent; Pop-Location }
node (Join-Path $tools 'minify.mjs') $dst
if ($LASTEXITCODE -ne 0) { throw 'minify failed, nothing deployed' }
Set-Location $dst
vercel deploy --prod --yes
