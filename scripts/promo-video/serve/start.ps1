
# Starts the promo-video directory server (node server.js) hidden, if it is not already running.
$ErrorActionPreference = 'Stop'
$codeDir = $PSScriptRoot
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$runtime = Join-Path $repo 'promo-videos\_serve'
if (-not (Test-Path -LiteralPath $runtime)) { New-Item -ItemType Directory -Path $runtime | Out-Null }
$port = 5368
$listening = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Where-Object { $_.LocalAddress -eq '127.0.0.1' }
if ($listening) { exit 0 }
$node = (Get-Command node.exe -CommandType Application -ErrorAction Stop).Source
$p = Start-Process -FilePath $node -ArgumentList ('"' + (Join-Path $codeDir 'server.js') + '"') -WorkingDirectory $codeDir -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtime 'server.out.log') -RedirectStandardError (Join-Path $runtime 'server.err.log')
Set-Content -Path (Join-Path $runtime 'server.pid') -Value $p.Id -Encoding ASCII
