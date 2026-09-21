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
    $DriverPath = Join-Path -Path $scriptRoot -ChildPath 'test\OpenArkDrv64.sys'
}

if (-not (Test-Path -LiteralPath $DriverPath -PathType Leaf)) {
    throw "Test driver was not found: $DriverPath"
}

$driverPath = (Resolve-Path -LiteralPath $DriverPath).Path
$serviceBinPath = '"' + $driverPath + '"'
$configArguments = @('config', 'OpenArkDrv', 'type=', 'kernel', 'start=', 'demand', 'error=', 'normal', 'binPath=', $serviceBinPath)
& sc.exe @configArguments | Out-Host
if ($LASTEXITCODE -ne 0) {
    throw 'Driver service configuration failed. Run prepare-test-signing.ps1 first.'
}

$service = Get-CimInstance Win32_SystemDriver -Filter "Name='OpenArkDrv'"
if (-not $service) {
    throw 'OpenArkDrv service was not found.'
}

if ($service.State -ne 'Running') {
    & sc.exe start OpenArkDrv | Out-Host
    if ($LASTEXITCODE -ne 0) {
        throw 'Driver start failed. Check test-signing mode, the driver signature, and the system event log.'
    }
}

Start-Sleep -Milliseconds 500
$service = Get-CimInstance Win32_SystemDriver -Filter "Name='OpenArkDrv'"
if (-not $service -or $service.State -ne 'Running') {
    throw 'The driver service did not enter the Running state.'
}

Write-Host 'OpenArkDrv is running. HotKeyHub can read real hotkey ownership.' -ForegroundColor Green
