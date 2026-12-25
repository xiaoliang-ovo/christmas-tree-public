param([int]$Port = 0, [switch]$NoOpen)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath($PSScriptRoot)
$listener = $null; $usePort = 0
$candidates = if ($Port -gt 0) { @($Port) } else { 9090..9110 }
foreach ($p in $candidates) {
  $try = New-Object System.Net.HttpListener
  $try.Prefixes.Add("http://127.0.0.1:$p/")
  try { $try.Start(); $listener = $try; $usePort = $p; break } catch { try { $try.Close() } catch {} }
}
if (-not $listener) { Write-Host 'Cannot start local server. 请查看使用说明。'; Read-Host 'Press Enter to exit'; exit 1 }
$url = "http://127.0.0.1:$usePort/"
Write-Host ''
Write-Host '  雪夜来信 · 可编辑圣诞树 · 本地版已启动' -ForegroundColor Yellow
Write-Host "  浏览器地址：$url"
Write-Host '  请保持这个窗口开着；要停止就关闭窗口。' -ForegroundColor DarkGray
Write-Host '  进入后点右上角「开启手势」，浏览器询问摄像头时选「允许」。' -ForegroundColor DarkGray
Write-Host ''
if (-not $NoOpen) {
  try {
    $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "${env:ProgramFiles}\Microsoft\Edge\Application\msedge.exe") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
    if ($edge) { Start-Process $edge $url } else { Start-Process $url }
  } catch { Write-Host '请手动复制上面的地址到 Chrome / Edge 打开。' }
}
$mime = @{
  '.html'='text/html; charset=utf-8'; '.htm'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.txt'='text/plain; charset=utf-8'; '.md'='text/plain; charset=utf-8'; '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.webp'='image/webp'; '.svg'='image/svg+xml'; '.ico'='image/x-icon'; '.woff2'='font/woff2'; '.woff'='font/woff'; '.ttf'='font/ttf'; '.wasm'='application/wasm'; '.task'='application/octet-stream'; '.mp4'='video/mp4'; '.webm'='video/webm'; '.m4a'='audio/mp4'; '.mp3'='audio/mpeg'; '.ogg'='audio/ogg'
}
function Send-Text([System.Net.HttpListenerContext]$c, [int]$code, [string]$text) {
  try { $b=[Text.Encoding]::UTF8.GetBytes($text); $c.Response.StatusCode=$code; $c.Response.ContentType='text/plain; charset=utf-8'; $c.Response.ContentLength64=$b.Length; $c.Response.OutputStream.Write($b,0,$b.Length) } catch {} finally { try { $c.Response.OutputStream.Close(); $c.Response.Close() } catch {} }
}
while ($listener.IsListening) {
  $ctx = $null
  try { $ctx = $listener.GetContext() } catch { break }
  $req = $ctx.Request; $res = $ctx.Response
  try {
    if ($req.HttpMethod -ne 'GET' -and $req.HttpMethod -ne 'HEAD') { Send-Text $ctx 405 'Method not allowed'; continue }
    $urlPath = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath)
    $rel = $urlPath.TrimStart('/').Replace('/', '\')
    if ([string]::IsNullOrEmpty($rel)) { $rel = 'index.html' }
    $full = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $rel))
    if (-not ($full -eq $root -or $full.StartsWith($root + '\', [StringComparison]::OrdinalIgnoreCase))) { Send-Text $ctx 403 'Forbidden'; continue }
    if (Test-Path -LiteralPath $full -PathType Container) { $full = Join-Path $full 'index.html' }
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { Send-Text $ctx 404 'Not found'; continue }
    $ext = [IO.Path]::GetExtension($full).ToLowerInvariant()
    $type = $mime[$ext]; if (-not $type) { $type = 'application/octet-stream' }
    $length = (Get-Item -LiteralPath $full).Length
    $start = 0; $end = $length - 1; $partial = $false
    $range = $req.Headers['Range']
    if ($range -and $range -match '^bytes=(\d*)-(\d*)$') {
      $a = $Matches[1]; $b = $Matches[2]
      if ($a -ne '') { $start = [long]$a }
      if ($b -ne '') { $end = [long]$b } elseif ($a -eq '') { $end = $length - 1 }
      if ($a -eq '' -and $b -ne '') { $n=[long]$b; if ($n -le 0) { $start = $length } else { $start = [Math]::Max(0,$length-$n); $end=$length-1 } }
      if ($end -ge $length) { $end = $length - 1 }
      if ($start -lt 0 -or $start -ge $length -or $start -gt $end) { $res.StatusCode=416; $res.Headers['Content-Range']="bytes */$length"; $res.ContentLength64=0; $res.OutputStream.Close(); $res.Close(); continue }
      $partial = $true
    }
    $res.ContentType = $type
    $res.Headers['Accept-Ranges']='bytes'
    $res.Headers['Cache-Control']='no-store'
    $res.Headers['X-Content-Type-Options']='nosniff'
    if ($partial) { $res.StatusCode=206; $res.Headers['Content-Range']="bytes $start-$end/$length"; $res.ContentLength64=$end-$start+1 } else { $res.StatusCode=200; $res.ContentLength64=$length }
    if ($req.HttpMethod -ne 'HEAD') {
      $fs = [IO.File]::Open($full, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
      try {
        if ($start -gt 0) { [void]$fs.Seek($start, [IO.SeekOrigin]::Begin) }
        $remaining = $res.ContentLength64
        $buf = New-Object byte[] 65536
        while ($remaining -gt 0) {
          $want = [int][Math]::Min($buf.Length, $remaining)
          $read = $fs.Read($buf, 0, $want)
          if ($read -le 0) { break }
          $res.OutputStream.Write($buf, 0, $read)
          $remaining -= $read
        }
      } finally { $fs.Dispose() }
    }
    $res.OutputStream.Close(); $res.Close()
  } catch {
    try { if ($ctx) { $ctx.Response.Abort() } } catch {}
  }
}
try { $listener.Stop(); $listener.Close() } catch {}
