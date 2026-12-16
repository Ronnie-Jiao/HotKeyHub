; HotKeyHub installer definition（旧版，已弃用）。
; 当前发布使用 installer\build-native-setup.ps1 生成 WebView2 原生安装器；
; 本文件仅保留作历史对照，不再参与 release.ps1。

#ifndef MyAppVersion
  #define MyAppVersion "1.0.0"
#endif

#define MyAppName "热键管家 · HotKeyHub"
#define MyAppShortName "HotKeyHub"
#define MyAppPublisher "深圳市曜构智能科技有限公司"
#define MyAppExeName "HotKeyHub.exe"
#define MyAppUrl "https://lumaforge.cn"
#define BuildDir "..\build-msvc\payload"

[Setup]
AppId={{6F1D2B34-9F1C-4B42-9C0F-2A3E5C7D9B11}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppUrl}
AppSupportURL={#MyAppUrl}
AppUpdatesURL=https://hotkeyhub.lumaforge.cn/hotkeyhub
AppCopyright=Copyright (C) 2026 {#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppShortName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\build-msvc\setup
OutputBaseFilename=HotKeyHub-{#MyAppVersion}-setup
SetupIconFile=..\src\app_icon.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
DisableWelcomePage=no
WizardImageFile=art\wizard-banner.bmp
WizardSmallImageFile=art\wizard-mark.bmp
VersionInfoVersion={#MyAppVersion}
VersionInfoCompany={#MyAppPublisher}
VersionInfoDescription={#MyAppName} 安装程序
VersionInfoProductName={#MyAppShortName}
VersionInfoProductVersion={#MyAppVersion}

[Languages]
Name: "chinesesimplified"; MessagesFile: "ChineseSimplified.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Messages]
chinesesimplified.WelcomeLabel1=欢迎安装热键管家
chinesesimplified.WelcomeLabel2=[name/ver]%n%n仅为当前用户安装。
chinesesimplified.FinishedHeadingLabel=安装完成
chinesesimplified.FinishedLabel=已安装 [name]。
chinesesimplified.FinishedLabelNoIcons=已安装 [name]。

[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "附加任务:"; Flags: unchecked

[Files]
; release.ps1 stages build-msvc\Release into build-msvc\payload first, dropping
; debug tooling, symbols and preview screenshots.
Source: "{#BuildDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\卸载 {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#MyAppName}}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}\client"
