<#
.SYNOPSIS
    Build, package and publish a HotKeyHub release to the update server.

.DESCRIPTION
    Steps:
      1. Build the Release client (cmake --build build-msvc --config Release).
      2. Stage build-msvc\Release into build-msvc\payload, dropping debug
         tooling, symbols and preview screenshots.
      3. Compile the native WebView2 installer (build-msvc\setup\热键管家-HotKeyHub-<ver>-setup.exe).
      4. Write latest.json with size and SHA-256 of the installer.
      5. Upload both files to the update server and verify the public endpoints.

.EXAMPLE
    .\release.ps1 -Version 1.0.0 -Notes "新增：热键占用项快速定位","修复：窄窗口列宽"

.EXAMPLE
    .\release.ps1 -Version 1.0.0 -SkipBuild -SkipPublish
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Version,
    [string[]]$Notes = @(),
    [switch]$SkipBuild,
    [switch]$SkipPublish,
    [string]$SshHost = 'tc-new',
    [string]$PublicBaseUrl = 'https://hotkeyhub.lumaforge.cn/hotkeyhub'
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

# 2026-12-17: the user explicitly authorized the formal 1.0.0 release to the
# update server and GitHub. The previous production-driver gate is lifted for
# this release; keep the existing unsigned/user-mode limitations documented in
# docs/wiki/正式驱动与分发.md.

$repoRoot = Split-Path -Parent $PSScriptRoot
$releaseDir = Join-Path $repoRoot 'build-msvc\Release'
$payloadDir = Join-Path $repoRoot 'build-msvc\payload'
$setupDir = Join-Path $repoRoot 'build-msvc\setup'
$installerName = "热键管家-HotKeyHub-$Version-setup.exe"
$installerUrlName = [System.Uri]::EscapeDataString($installerName)
$installerPath = Join-Path $setupDir $installerName

if (-not $SkipBuild) {
    Write-Host "==> Building Release client"
    & cmake --build (Join-Path $repoRoot 'build-msvc') --config Release | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "cmake build failed with exit code $LASTEXITCODE" }
}

Write-Host "==> Deploying Qt runtime"
$qtRoot = $null
$cmakeCache = Join-Path $repoRoot 'build-msvc\CMakeCache.txt'
if (Test-Path $cmakeCache) {
    $qtDirLine = Select-String -Path $cmakeCache -Pattern '^Qt6_DIR:PATH=(.+)$' | Select-Object -First 1
    if ($qtDirLine) {
        $qtDir = $qtDirLine.Matches[0].Groups[1].Value.Trim()
        $qtRoot = Split-Path (Split-Path (Split-Path $qtDir -Parent) -Parent) -Parent
    }
}
if (-not $qtRoot -or -not (Test-Path (Join-Path $qtRoot 'bin\windeployqt.exe'))) {
    throw "windeployqt not found; check Qt6_DIR in build-msvc\CMakeCache.txt"
}
& (Join-Path $qtRoot 'bin\windeployqt.exe') --release --compiler-runtime --qmldir (Join-Path $repoRoot 'src\ui') (Join-Path $releaseDir 'HotKeyHub.exe') | Out-Host
if ($LASTEXITCODE -ne 0) { throw "windeployqt failed with exit code $LASTEXITCODE" }

if (-not (Test-Path (Join-Path $releaseDir 'HotKeyHub.exe'))) {
    throw "Release output not found: $releaseDir"
}

Write-Host "==> Staging payload"
# /MIR keeps the payload folder in sync with the build output (no manual deletes).
& robocopy $releaseDir $payloadDir /MIR /XD (Join-Path $releaseDir 'qmltooling') /XF *.pdb *.lib *.exp *.png /NFL /NDL /NJH /NJS /NP | Out-Host
if ($LASTEXITCODE -ge 8) { throw "robocopy failed with exit code $LASTEXITCODE" }

Write-Host "==> Compiling installer"
& (Join-Path $PSScriptRoot 'build-native-setup.ps1') -Version $Version | Out-Host
if ($LASTEXITCODE -ne 0) { throw "native installer build failed with exit code $LASTEXITCODE" }
if (-not (Test-Path $installerPath)) { throw "Installer not produced: $installerPath" }

$installer = Get-Item $installerPath
$hash = (Get-FileHash -Algorithm SHA256 -Path $installerPath).Hash.ToLowerInvariant()

$manifest = [ordered]@{
    app        = 'hotkeyhub'
    channel    = 'stable'
    version    = $Version
    releasedAt = (Get-Date).ToString('yyyy-MM-ddTHH:mm:sszzz')
    notes      = @($Notes)
    installer  = [ordered]@{
        file   = $installerName
        url    = "downloads/$installerUrlName"
        size   = $installer.Length
        sha256 = $hash
    }
}

$manifestPath = Join-Path $setupDir 'latest.json'
# Write UTF-8 without BOM and with LF endings: the manifest is served verbatim
# to the client's JSON parser.
$manifestJson = ($manifest | ConvertTo-Json -Depth 5).Replace("`r`n", "`n") + "`n"
[System.IO.File]::WriteAllText($manifestPath, $manifestJson, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "==> Artifacts"
Write-Host ("    {0}  ({1:N1} MB)" -f $installerPath, ($installer.Length / 1MB))
Write-Host ("    sha256  {0}" -f $hash)
Write-Host ("    {0}" -f $manifestPath)

if ($SkipPublish) {
    Write-Host '==> Publish skipped'
    return
}

Write-Host "==> Uploading to $SshHost"
& scp -q $installerPath $manifestPath "${SshHost}:/tmp/"
if ($LASTEXITCODE -ne 0) { throw "scp failed with exit code $LASTEXITCODE" }

$remote = @(
    "sudo install -m 644 -o root -g root /tmp/latest.json /opt/hotkeyhub/public/latest.json",
    "sudo install -m 644 -o root -g root /tmp/$installerName /opt/hotkeyhub/public/downloads/$installerName",
    "sudo chgrp www-data /opt/hotkeyhub/public/latest.json /opt/hotkeyhub/public/downloads/$installerName",
    "rm -f /tmp/latest.json /tmp/$installerName"
) -join ' && '
& ssh $SshHost $remote
if ($LASTEXITCODE -ne 0) { throw "remote install failed with exit code $LASTEXITCODE" }

Write-Host "==> Verifying public endpoints"
# Read the manifest as UTF-8 from a file: piping curl output through the
# console would decode it with the OEM code page and break the JSON.
$probePath = Join-Path $env:TEMP 'hotkeyhub-manifest-probe.json'
& curl.exe -sS -m 30 -o $probePath "$PublicBaseUrl/latest.json"
if ($LASTEXITCODE -ne 0) { throw "cannot fetch $PublicBaseUrl/latest.json" }
$remoteManifest = [System.IO.File]::ReadAllText($probePath, [System.Text.Encoding]::UTF8) |
    ConvertFrom-Json
Remove-Item $probePath -Force
if ($remoteManifest.version -ne $Version) {
    throw "manifest version mismatch: expected $Version, got $($remoteManifest.version)"
}
if ($remoteManifest.installer.sha256 -ne $hash) {
    throw "manifest sha256 mismatch: expected $hash, got $($remoteManifest.installer.sha256)"
}
$remoteSize = (& curl.exe -sS -m 30 -I "$PublicBaseUrl/downloads/$installerUrlName" |
    Select-String -Pattern '^content-length:\s*(\d+)').Matches.Groups[1].Value
if ([int64]$remoteSize -ne $installer.Length) {
    throw "installer size mismatch: expected $($installer.Length), got $remoteSize"
}

Write-Host ("    manifest  $PublicBaseUrl/latest.json  ($Version)")
Write-Host ("    installer $PublicBaseUrl/downloads/$installerUrlName  ($remoteSize bytes)")
Write-Host '==> Release published'
