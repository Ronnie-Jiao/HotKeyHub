#requires -Version 5.1
#requires -RunAsAdministrator

[CmdletBinding()]
param(
    [string]$DriverPath = ''
)

$ErrorActionPreference = 'Stop'

$scriptRoot = $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($scriptRoot)) {
    $scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
}
if ([string]::IsNullOrWhiteSpace($DriverPath)) {
    $DriverPath = Join-Path -Path $scriptRoot -ChildPath 'test\current\bin\OpenArkDrv64.sys'
}

if (-not (Test-Path -LiteralPath $DriverPath -PathType Leaf)) {
    throw "Test driver was not found: $DriverPath"
}

$driverPath = (Resolve-Path -LiteralPath $DriverPath).Path
$service = Get-CimInstance Win32_SystemDriver -Filter "Name='OpenArkDrv'"
if (-not $service) {
    throw 'OpenArkDrv service was not found. Run prepare-test-signing.ps1 first.'
}
if ($service.DisplayName -ne 'HotKeyHub test hotkey driver') {
    throw 'OpenArkDrv belongs to another installation. Its configuration was not changed.'
}

if ($service.State -eq 'Running') {
    throw 'OpenArkDrv is already running. Its loaded file cannot be verified from service configuration; stop it before selecting a driver.'
}
if ($service.State -ne 'Stopped') {
    throw "OpenArkDrv is in state $($service.State). Wait until it has stopped before continuing."
}

$signature = Get-AuthenticodeSignature -LiteralPath $driverPath
if ($signature.Status -ne 'Valid') {
    throw "The requested test driver is not signed and trusted ($($signature.Status)). Run prepare-test-signing.ps1 first."
}

$serviceBinPath = '"' + $driverPath + '"'
$configArguments = @('config', 'OpenArkDrv', 'type=', 'kernel', 'start=', 'demand', 'error=', 'normal', 'binPath=', $serviceBinPath)
& sc.exe @configArguments | Out-Host
if ($LASTEXITCODE -ne 0) {
    throw 'Driver service configuration failed. Run prepare-test-signing.ps1 first.'
}

& sc.exe start OpenArkDrv | Out-Host
if ($LASTEXITCODE -ne 0) {
    throw 'Driver start failed. Check test-signing mode, the driver signature, and the system event log.'
}

Start-Sleep -Milliseconds 500
$service = Get-CimInstance Win32_SystemDriver -Filter "Name='OpenArkDrv'"
if (-not $service -or $service.State -ne 'Running') {
    throw 'The driver service did not enter the Running state.'
}

Write-Host 'OpenArkDrv is running. Windows compatibility and hotkey enumeration still need verification.' -ForegroundColor Green
