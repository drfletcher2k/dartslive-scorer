<#
  Registers the logon Scheduled Task that runs obs-autolaunch.ps1.

  Run once, as the user who is logged in at the dartboard (not elevated, not
  SYSTEM): the task must run with an interactive token, because a session-0
  task cannot show OBS's window.

  Uninstall:  Unregister-ScheduledTask -TaskName 'Dartslive OBS Autolaunch'
#>
$ErrorActionPreference = 'Stop'

$TaskName = 'Dartslive OBS Autolaunch'
$Script   = Join-Path $PSScriptRoot 'obs-autolaunch.ps1'
$User     = "$env:USERDOMAIN\$env:USERNAME"

if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  Write-Host "removed existing task"
}

$action = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{0}"' -f $Script)

$trigger = New-ScheduledTaskTrigger -AtLogOn -User $User

$principal = New-ScheduledTaskPrincipal -UserId $User -LogonType Interactive -RunLevel Limited

$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -MultipleInstances IgnoreNew `
  -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
$settings.StopIfGoingOnBatteries = $false

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger `
  -Principal $principal -Settings $settings `
  -Description 'Opens the OBS darts broadcast screen when a game starts on the dartslive scorer.' | Out-Null

Start-ScheduledTask -TaskName $TaskName
Get-ScheduledTask -TaskName $TaskName | Select-Object TaskName, State
