$ErrorActionPreference = "Stop"

$TaskName = "SJTU Tennis Booking Helper"
Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
Write-Host "Removed scheduled task: $TaskName"

