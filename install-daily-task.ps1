$ErrorActionPreference = "Stop"

$TaskName = "SJTU Tennis Booking Helper"
$ProjectDir = $PSScriptRoot
$ScriptPath = Join-Path $ProjectDir "run-book.ps1"
$PowerShell = "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"

$Action = New-ScheduledTaskAction `
  -Execute $PowerShell `
  -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$ScriptPath`"" `
  -WorkingDirectory $ProjectDir

$Trigger = New-ScheduledTaskTrigger -Daily -At 11:50
$Settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $Action `
  -Trigger $Trigger `
  -Settings $Settings `
  -Description "Run SJTU tennis court helper before the daily noon booking release." `
  -Force

Write-Host "Installed scheduled task: $TaskName"
Write-Host "It will open the booking page every day at 11:50 and start booking at 12:00."
