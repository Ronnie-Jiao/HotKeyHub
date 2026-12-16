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
$serviceName = 'OpenArkDrv'
$serviceDisplayName = 'HotKeyHub test hotkey driver'
$existingService = Get-CimInstance Win32_SystemDriver -Filter "Name='OpenArkDrv'"
if ($existingService -and $existingService.DisplayName -ne $serviceDisplayName) {
    throw 'OpenArkDrv belongs to another installation. Its configuration was not changed.'
}
if ($existingService -and $existingService.State -ne 'Stopped') {
    throw 'The HotKeyHub test driver is running. Stop it before preparing or signing a different driver.'
}

$certificateSubject = 'CN=HotKeyHub Local Test Driver'
$myStore = 'Cert:\LocalMachine\My'
$rootStore = 'Cert:\LocalMachine\Root'
$trustedPublisherStore = 'Cert:\LocalMachine\TrustedPublisher'

Write-Host 'Enabling Windows test-signing mode. This script will not restart the computer.'
& bcdedit.exe /set testsigning on
if ($LASTEXITCODE -ne 0) {
    throw 'Could not enable test-signing mode. Run this script again from an elevated PowerShell.'
}

$certificate = Get-ChildItem -LiteralPath $myStore |
    Where-Object { $_.Subject -eq $certificateSubject -and $_.HasPrivateKey } |
    Sort-Object -Property NotAfter -Descending |
    Select-Object -First 1

if (-not $certificate) {
    $certificateParams = @{
        Type = 'CodeSigningCert'
        Subject = $certificateSubject
        CertStoreLocation = $myStore
        HashAlgorithm = 'SHA256'
    }
    $certificate = New-SelfSignedCertificate @certificateParams
}

$tempCertificatePath = Join-Path -Path $env:TEMP -ChildPath ('HotKeyHub-Local-Test-Driver-{0}.cer' -f $certificate.Thumbprint)
Export-Certificate -Cert $certificate -FilePath $tempCertificatePath -Type CERT -Force | Out-Null
Import-Certificate -FilePath $tempCertificatePath -CertStoreLocation $rootStore | Out-Null
Import-Certificate -FilePath $tempCertificatePath -CertStoreLocation $trustedPublisherStore | Out-Null

$signTool = Get-ChildItem -LiteralPath 'C:\Program Files (x86)\Windows Kits\10\bin' -Filter 'signtool.exe' -Recurse -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match '\\x64\\signtool\.exe$' } |
    Sort-Object -Property FullName -Descending |
    Select-Object -First 1

if (-not $signTool) {
    throw 'Windows SDK signtool.exe was not found.'
}

Write-Host "Signing test driver: $driverPath"
$signArguments = @('sign', '/fd', 'SHA256', '/sha1', $certificate.Thumbprint, '/sm', '/v', $driverPath)
& $signTool.FullName @signArguments
if ($LASTEXITCODE -ne 0) {
    throw 'Test driver signing failed.'
}

$serviceBinPath = '"' + $driverPath + '"'
if ($existingService) {
    $configArguments = @('config', $serviceName, 'type=', 'kernel', 'start=', 'demand', 'error=', 'normal', 'binPath=', $serviceBinPath)
    & sc.exe @configArguments | Out-Host
} else {
    $createArguments = @('create', $serviceName, 'type=', 'kernel', 'start=', 'demand', 'error=', 'normal', 'binPath=', $serviceBinPath, 'DisplayName=', $serviceDisplayName)
    & sc.exe @createArguments | Out-Host
}

if ($LASTEXITCODE -ne 0) {
    throw 'Driver service registration failed.'
}

Write-Host ''
Write-Host 'Completed: test-signing is enabled, the driver is signed, and the service is registered.' -ForegroundColor Green
Write-Host 'The computer was not restarted. Restart Windows manually, then run install-test-driver.ps1.'
