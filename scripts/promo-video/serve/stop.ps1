
# Stops the promo-video directory server and disables its auto-start task,
# so the 5-minute check does not start it again.
# Resume later:  powershell -NoProfile -ExecutionPolicy Bypass -File D:\ws\app\cyber-bless\scripts\promo-video\serve\start-again.ps1
$ErrorActionPreference = 'Continue'
$port = 5368
try {
  $svc = New-Object -ComObject 'Schedule.Service'
  $svc.Connect()
  $task = $svc.GetFolder('\').GetTask('\CyberBless-PromoVideos')
  $task.Enabled = $false
  'auto-start task CyberBless-PromoVideos disabled'
} catch { 'could not disable task: ' + $_.Exception.Message }
$lines = netstat -ano | Select-String ('127.0.0.1:' + $port + '\s+.*LISTENING')
$pids = @()
foreach ($l in $lines) { $pids += (($l.ToString().Trim() -split '\s+')[-1]) }
$pids = $pids | Select-Object -Unique
foreach ($procId in $pids) {
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$procId"
  if ($proc -and $proc.CommandLine -like '*server.js*' -and $proc.Name -eq 'node.exe') { Stop-Process -Id $procId -Force; "stopped pid $procId" } else { "pid $procId is not the promo server; left alone" }
}
if (-not $pids) { 'promo server was not running' }
