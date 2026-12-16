param(
  [string]$Version = "1.0.0",
  [switch]$SkipPayload
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$fw = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319"
$sdk = "C:\Users\$env:USERNAME\.nuget\packages\microsoft.web.webview2\1.0.4314.35"
$ui = Join-Path $PSScriptRoot "ui"
$obj = Join-Path $PSScriptRoot "host\obj"
$dist = Join-Path $root "build-msvc\setup"
$payload = Join-Path $root "build-msvc\payload"
$zip = Join-Path $obj "payload.zip"
$icon = Join-Path $root "src\app_icon.ico"
$manifest = Join-Path $PSScriptRoot "host\app.manifest"
$core = Join-Path $sdk "lib\net462\Microsoft.Web.WebView2.Core.dll"
$winforms = Join-Path $sdk "lib\net462\Microsoft.Web.WebView2.WinForms.dll"
$loader = Join-Path $sdk "runtimes\win-x64\native\WebView2Loader.dll"

New-Item -ItemType Directory -Force -Path $obj, $dist | Out-Null

$refs = @(
  "/r:$fw\System.dll",
  "/r:$fw\System.Core.dll",
  "/r:$fw\System.Drawing.dll",
  "/r:$fw\System.Windows.Forms.dll",
  "/r:$fw\System.Web.Extensions.dll",
  "/r:$fw\Microsoft.CSharp.dll",
  "/r:$fw\System.IO.Compression.dll",
  "/r:$fw\System.IO.Compression.FileSystem.dll",
  "/r:$core",
  "/r:$winforms"
)
$sources = @(
  (Join-Path $PSScriptRoot "host\Program.cs"),
  (Join-Path $PSScriptRoot "host\Installer.cs"),
  (Join-Path $PSScriptRoot "host\AssemblyInfo.cs")
)
$base = @("/nologo", "/target:winexe", "/platform:x64", "/optimize+", "/win32icon:$icon", "/win32manifest:$manifest")
$uiRes = @(
  "/resource:$ui\install.html,ui.install.html",
  "/resource:$ui\uninstall.html,ui.uninstall.html",
  "/resource:$ui\theme.css,ui.theme.css",
  "/resource:$ui\art.js,ui.art.js",
  "/resource:$ui\app.js,ui.app.js"
)
$dllRes = @(
  "/resource:$core,Microsoft.Web.WebView2.Core.dll",
  "/resource:$winforms,Microsoft.Web.WebView2.WinForms.dll",
  "/resource:$loader,WebView2Loader.dll"
)

Write-Host "编译卸载器 uninstall.exe ..."
$uninstaller = Join-Path $obj "uninstall.exe"
& "$fw\csc.exe" @base @refs @uiRes @dllRes "/out:$uninstaller" @sources
if ($LASTEXITCODE -ne 0) { throw "卸载器编译失败" }

if (-not $SkipPayload) {
  $newest = Get-ChildItem $payload -Recurse -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ((Test-Path $zip) -and $newest -and ((Get-Item $zip).LastWriteTime -ge $newest.LastWriteTime)) {
    Write-Host "复用已有 payload.zip"
  } else {
    Write-Host "打包 payload.zip ..."
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    if (Test-Path $zip) { Remove-Item $zip -Force }
    [System.IO.Compression.ZipFile]::CreateFromDirectory($payload, $zip, [System.IO.Compression.CompressionLevel]::Optimal, $false)
  }
}
if (-not (Test-Path $zip)) { throw "缺少 payload.zip" }

Write-Host "编译安装程序 ..."
$setup = Join-Path $dist "热键管家-HotKeyHub-$Version-setup.exe"
& "$fw\csc.exe" @base @refs @uiRes @dllRes "/resource:$uninstaller,uninstall.exe" "/resource:$zip,payload.zip" "/out:$setup" @sources
if ($LASTEXITCODE -ne 0) { throw "安装程序编译失败" }

$uninstallOutput = Join-Path $dist "热键管家-HotKeyHub-$Version-uninstall.exe"
Copy-Item $uninstaller $uninstallOutput -Force
foreach ($legacy in @(
  (Join-Path $dist "HotKeyHub-$Version-setup.exe"),
  (Join-Path $dist "HotKeyHub-$Version-uninstall.exe"),
  (Join-Path $dist "热键管家-$Version-setup.exe"),
  (Join-Path $dist "热键管家-$Version-uninstall.exe")
)) {
  if (Test-Path $legacy) { Remove-Item $legacy -Force -ErrorAction SilentlyContinue }
}

Get-Item $setup, $uninstallOutput, $zip | ForEach-Object {
  "{0}  {1:N1} MB  SHA256={2}" -f $_.Name, ($_.Length / 1MB), (Get-FileHash $_.FullName -Algorithm SHA256).Hash.Substring(0, 16)
}
