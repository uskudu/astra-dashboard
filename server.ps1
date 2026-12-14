# Astra local server: serves this folder at http://localhost:5173 (no installs needed).
# /api/sync is forwarded to the hosted Astra with the token in sync.config.json, so the token never reaches the browser.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 5173
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.IgnoreWriteExceptions = $true
try { $listener.Start() } catch { Write-Host "Port $port is busy. Astra may already be running: http://localhost:$port"; if ($env:ASTRA_OPEN -ne '0') { Start-Process "http://localhost:$port" }; Start-Sleep 30; exit }
$mime = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.json'='application/json'; '.webmanifest'='application/manifest+json'; '.png'='image/png'; '.mp3'='audio/mpeg'; '.svg'='image/svg+xml'; '.ico'='image/x-icon'; '.txt'='text/plain; charset=utf-8' }
$deny = '^(\.|sync\.config\.json$|server\.ps1$|start\.bat$|deploy-web\.ps1$)'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Net.Http
$http = New-Object System.Net.Http.HttpClient
$http.Timeout = [TimeSpan]::FromSeconds(40)
function Send-Bytes($res, [byte[]]$bytes, $type, $status = 200) { $res.StatusCode = $status; $res.ContentType = $type; $res.Headers.Add('Cache-Control','no-cache'); if ($bytes.Length) { $res.OutputStream.Write($bytes, 0, $bytes.Length) } }
function Proxy-Sync($ctx) {
  $res = $ctx.Response; $cfgPath = Join-Path $root 'sync.config.json'
  if (-not (Test-Path $cfgPath)) { Send-Bytes $res ([Text.Encoding]::UTF8.GetBytes('{"error":"not configured","local":true}')) 'application/json' 503; return }
  $cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json
  $msg = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::new($ctx.Request.HttpMethod), [Uri]($cfg.url.TrimEnd('/') + '/api/sync' + $ctx.Request.Url.Query))
  $msg.Headers.Authorization = [System.Net.Http.Headers.AuthenticationHeaderValue]::new('Bearer', [string]$cfg.token)
  if ($ctx.Request.HasEntityBody) { $ms = New-Object IO.MemoryStream; $ctx.Request.InputStream.CopyTo($ms); $msg.Content = [System.Net.Http.ByteArrayContent]::new($ms.ToArray()); $msg.Content.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse('application/json') }
  try { $r = $http.SendAsync($msg).GetAwaiter().GetResult(); $b = $r.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult(); Send-Bytes $res $b 'application/json' ([int]$r.StatusCode) }
  catch { Send-Bytes $res ([Text.Encoding]::UTF8.GetBytes('{"error":"cloud unreachable"}')) 'application/json' 502 }
}
Write-Host "Astra is running at http://localhost:$port  (close this window to stop)"
if ($env:ASTRA_OPEN -ne '0') { Start-Process "http://localhost:$port" }
while ($listener.IsListening) {
  try { $ctx = $listener.GetContext() } catch { continue }
  $res = $ctx.Response
  try {
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if ($path -eq 'api/sync') { Proxy-Sync $ctx }
    else {
      if ($path -eq '') { $path = 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $path))
      $leaf = ($path -split '/')[0]
      if ($leaf -notmatch $deny -and $file.StartsWith($root) -and (Test-Path $file -PathType Leaf)) {
        [byte[]]$bytes = [IO.File]::ReadAllBytes($file)
        $ext = [IO.Path]::GetExtension($file).ToLower()
        $type = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
        if ($ctx.Request.HttpMethod -eq 'HEAD') { $bytes = @() }
        Send-Bytes $res $bytes $type
      } else { $res.StatusCode = 404 }
    }
  } catch { Write-Host "request error: $($_.Exception.Message)" }
  try { $res.Close() } catch {}
}
