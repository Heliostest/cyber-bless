
# Registers scheduled task CyberBless-PromoVideos via the Task Scheduler COM API:
# starts the server at logon and checks every 5 minutes (restarts it if it died).
$ErrorActionPreference = 'Stop'
$dir = $PSScriptRoot
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$svc = New-Object -ComObject 'Schedule.Service'
$svc.Connect()
$task = $svc.NewTask(0)
$task.RegistrationInfo.Description = 'Cyber Bless promo video directory server (127.0.0.1:5368), exposed via Cloudflare tunnel behind Access'
$task.RegistrationInfo.Author = $user
$task.Principal.UserId = $user
$task.Principal.LogonType = 3   # interactive token, no stored password
$task.Principal.RunLevel = 0
$t1 = $task.Triggers.Create(9)  # TASK_TRIGGER_LOGON
$t1.UserId = $user
$t1.Enabled = $true
$t2 = $task.Triggers.Create(1)  # TASK_TRIGGER_TIME, repeats every 5 minutes indefinitely
$t2.StartBoundary = (Get-Date).AddMinutes(1).ToString("yyyy-MM-dd'T'HH:mm:ss")
$t2.Repetition.Interval = 'PT5M'
$t2.Enabled = $true
$task.Settings.Enabled = $true
$task.Settings.StartWhenAvailable = $true
$task.Settings.DisallowStartIfOnBatteries = $false
$task.Settings.StopIfGoingOnBatteries = $false
$task.Settings.ExecutionTimeLimit = 'PT5M'
$task.Settings.MultipleInstances = 2  # ignore new
$task.Settings.Hidden = $true
$a = $task.Actions.Create(0)
$a.Path = Join-Path $PSHOME 'powershell.exe'
$a.Arguments = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $dir 'start.ps1') + '"'
$a.WorkingDirectory = $dir
$folder = $svc.GetFolder('\')
$null = $folder.RegisterTaskDefinition('CyberBless-PromoVideos', $task, 6, $user, $null, 3)
$folder.GetTask('\CyberBless-PromoVideos').Run($null) | Out-Null
Start-Sleep -Seconds 5
$t = Get-ScheduledTask -TaskName 'CyberBless-PromoVideos'
"task state: " + $t.State
Get-NetTCPConnection -State Listen -LocalPort 5368 -ErrorAction SilentlyContinue | Format-Table LocalAddress,LocalPort,OwningProcess -AutoSize
