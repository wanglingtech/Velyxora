# VELYXORA: read-only Windows disk inventory. No network or serial numbers.
param([switch]$Watch, [string]$OutputPath)
$ErrorActionPreference = 'Stop'
if (!$OutputPath) {
  $OutputPath = Join-Path $PSScriptRoot ("velyxora-disks-" + (Get-Date -Format yyyyMMdd-HHmmss) + ".json")
}
if (Test-Path -LiteralPath $OutputPath) { throw "Choose a new JSON file." }
do {
  $disks = foreach ($disk in Get-PhysicalDisk) {
    $stats = $null
    try { $stats = $disk | Get-StorageReliabilityCounter -ErrorAction Stop }
    catch { Write-Warning "Disk $($disk.DeviceId): advanced counters unavailable." }
    [ordered]@{
      id = [string]$disk.DeviceId
      model = [string]$disk.FriendlyName
      media = [string]$disk.MediaType
      bus = [string]$disk.BusType
      firmware = [string]$disk.FirmwareVersion
      size = $disk.Size
      health = [string]$disk.HealthStatus
      temperature = $stats.Temperature
      wear = $stats.Wear
      hours = $stats.PowerOnHours
      readErrors = $stats.ReadErrorsUncorrected
      writeErrors = $stats.WriteErrorsUncorrected
    }
  }
  $report = @{version=1; captured=(Get-Date).ToUniversalTime().ToString('o'); disks=@($disks)}
  $report | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $OutputPath -Encoding UTF8
  Write-Host "Report: $OutputPath"
  if ($Watch) { Write-Host 'Updating every 30 seconds. Ctrl+C to stop.'; Start-Sleep -Seconds 30 }
} while ($Watch)
