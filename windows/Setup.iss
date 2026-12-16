#define AppName "宽带管家同步助手"
#define AppVersion "2.0.1"
[Setup]
AppId={{7AC46AD5-0FC1-4C6F-B3D1-D24728702A1B}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=pixelbrook-lab
AppPublisherURL=https://github.com/pixelbrook-lab/broadband-manager
AppSupportURL=https://github.com/pixelbrook-lab/broadband-manager/issues
DefaultDirName={localappdata}\Programs\BroadbandManagerSync
AppModifyPath="{app}\BroadbandSync.exe" --pair
PrivilegesRequired=lowest
MinVersion=10.0.19045
ArchitecturesAllowed=x64compatible
WizardStyle=modern
DisableWelcomePage=no
DisableDirPage=yes
DisableProgramGroupPage=yes
InfoBeforeFile=Before.txt
DisableReadyPage=no
OutputDir=..\dist
OutputBaseFilename=BroadbandManager-Sync-{#AppVersion}-Windows-x64
Compression=zip
SolidCompression=no
UninstallDisplayIcon={app}\BroadbandSync.exe
SetupLogging=no
CloseApplications=yes
RestartApplications=no
VersionInfoVersion={#AppVersion}.0
VersionInfoDescription=宽带管家电脑用量同步安装程序
VersionInfoProductName={#AppName}
VersionInfoCompany=pixelbrook-lab
[Languages]
Name: "zhcn"; MessagesFile: "compiler:Default.isl,Chinese.isl"
[Files]
Source: "..\dist\BroadbandSync.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "操作同步助手.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "BroadbandSync.exe.config"; DestDir: "{app}"; Flags: ignoreversion
Source: "Before.txt"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{userstartup}\宽带管家同步助手"; Filename: "{app}\BroadbandSync.exe"; Parameters: "--background"; WorkingDir: "{app}"; Comment: "登录后向已配对的宽带管家同步分类发送量"
[Run]
Filename: "{app}\BroadbandSync.exe"; Parameters: "--pair"; Description: "现在与家庭路由器配对"; Flags: postinstall nowait skipifsilent; Check: not Paired
Filename: "{app}\BroadbandSync.exe"; Parameters: "--background"; Flags: nowait skipifsilent; Check: Paired
[UninstallRun]
Filename: "{app}\BroadbandSync.exe"; Parameters: "--uninstall"; Flags: waituntilterminated; RunOnceId: "RevokeCurrentProfile"
[UninstallDelete]
Type: files; Name: "{localappdata}\BroadbandManager\Sync\profile.dat"
Type: files; Name: "{localappdata}\BroadbandManager\Sync\profile.dat.new"
Type: dirifempty; Name: "{localappdata}\BroadbandManager\Sync"
Type: dirifempty; Name: "{localappdata}\BroadbandManager"
[Code]
function Paired: Boolean;
begin
 Result := FileExists(ExpandConstant('{localappdata}\BroadbandManager\Sync\profile.dat'));
end;
function InitializeSetup(): Boolean;
var v: Cardinal;
begin
 Result := RegQueryDWordValue(HKEY_LOCAL_MACHINE,'SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full','Release',v) and (v >= 528040);
 if not Result then MsgBox('需要 .NET Framework 4.8 或更高版本。路由器独立功能不受影响。',mbError,MB_OK);
end;
function PrepareToInstall(var NeedsRestart: Boolean): String;
var FileName: String; rc: Integer;
begin
 Result := '';
 FileName := ExpandConstant('{app}\BroadbandSync.exe');
 if FileExists(FileName) then
  if (not Exec(FileName, '--stop', '', SW_SHOWNORMAL, ewWaitUntilTerminated, rc)) or (rc <> 0) then
   Result := '同步助手正在结束本次操作，请稍后重试。';
end;
