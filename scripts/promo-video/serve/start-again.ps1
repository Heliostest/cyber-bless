
# Re-enables the auto-start task and starts the promo-video directory server now.
$ErrorActionPreference = 'Stop'
$svc = New-Object -ComObject 'Schedule.Service'
$svc.Connect()
$task = $svc.GetFolder('\').GetTask('\CyberBless-PromoVideos')
$task.Enabled = $true
$task.Run($null) | Out-Null
Start-Sleep -Seconds 4
netstat -ano | Select-String '127.0.0.1:5368\s+.*LISTENING'
