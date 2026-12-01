# Servidor local para ver la invitación desde el celular (misma red Wi-Fi).
# Uso: powershell -ExecutionPolicy Bypass -File serve.ps1 [puerto]
param([int]$Port = 5195)

$root = $PSScriptRoot
$types = @{
  ".html" = "text/html; charset=utf-8"; ".css" = "text/css; charset=utf-8"; ".js" = "application/javascript; charset=utf-8"
  ".png" = "image/png"; ".jpg" = "image/jpeg"; ".jpeg" = "image/jpeg"; ".webp" = "image/webp"
  ".mp3" = "audio/mpeg"; ".m4a" = "audio/mp4"; ".ico" = "image/x-icon"; ".svg" = "image/svg+xml"
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
$listener.Start()
Write-Host "Invitación disponible en el puerto $Port"

while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    $stream.ReadTimeout = 5000
    $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 8192, $true)
    $requestLine = $reader.ReadLine()
    if (-not $requestLine) { continue }
    $rangeHeader = $null
    while (($line = $reader.ReadLine())) { if ($line -match '^Range:\s*bytes=(\d*)-(\d*)') { $rangeHeader = $Matches } }

    $parts = $requestLine.Split(' ')
    $method = $parts[0]
    $path = [System.Uri]::UnescapeDataString(($parts[1] -split '\?')[0])
    if ($path -eq '/') { $path = '/index.html' }
    $file = [System.IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))

    if (-not $file.StartsWith($root) -or -not (Test-Path $file -PathType Leaf)) {
      $body = [System.Text.Encoding]::UTF8.GetBytes("Not found")
      $head = "HTTP/1.1 404 Not Found`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
    } else {
      $data = [System.IO.File]::ReadAllBytes($file)
      $type = $types[[System.IO.Path]::GetExtension($file).ToLower()]
      if (-not $type) { $type = "application/octet-stream" }
      $status = "200 OK"; $extra = ""; $body = $data
      if ($rangeHeader) {
        $start = if ($rangeHeader[1]) { [int64]$rangeHeader[1] } else { [Math]::Max(0, $data.Length - [int64]$rangeHeader[2]) }
        $end = if ($rangeHeader[1] -and $rangeHeader[2]) { [Math]::Min([int64]$rangeHeader[2], $data.Length - 1) } else { $data.Length - 1 }
        $body = $data[$start..$end]
        $status = "206 Partial Content"; $extra = "Content-Range: bytes $start-$end/$($data.Length)`r`n"
      }
      $head = "HTTP/1.1 $status`r`nContent-Type: $type`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache`r`nAccept-Ranges: bytes`r`n$extra" + "Connection: close`r`n`r`n"
    }
    $h = [System.Text.Encoding]::ASCII.GetBytes($head)
    $stream.Write($h, 0, $h.Length)
    if ($method -ne 'HEAD') { $stream.Write([byte[]]$body, 0, $body.Length) }
    $stream.Flush()
  } catch {
  } finally {
    $client.Close()
  }
}
