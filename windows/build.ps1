[CmdletBinding()]
param([string]$Iscc='', [string]$WindowsMetadata='', [string]$SigningThumbprint='', [string]$TimestampServer='')
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$base=Split-Path -Parent $PSScriptRoot
$dist=Join-Path $base 'dist'
[IO.Directory]::CreateDirectory($dist) | Out-Null
$framework=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$pf=[Environment]::GetFolderPath('ProgramFilesX86')
if (!$WindowsMetadata) {
  $root=Join-Path $pf 'Windows Kits\10\UnionMetadata'
  $WindowsMetadata=(Get-ChildItem -LiteralPath $root -Directory | Where-Object Name -Match '^10\.0\.\d+\.\d+$' | Sort-Object {[version]$_.Name} -Descending | ForEach-Object {Join-Path $_.FullName 'Windows.winmd'} |Where-Object { Test-Path $_ }| Select-Object -First 1)
}
if (!$WindowsMetadata) {throw '需要 Windows SDK 10 的 Windows.winmd'}
if (!$Iscc) {
  foreach($path in @("$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe","$pf\Inno Setup 6\ISCC.exe")) {
    if(Test-Path -LiteralPath $path){$Iscc=$path;break}
  }
}
if (!$Iscc) {throw '需要 Inno Setup 6.5 或更新的 6.x'}
$refs=@("/r:$WindowsMetadata","/r:$framework\System.Runtime.WindowsRuntime.dll","/r:$framework\System.Runtime.dll","/r:$framework\System.Threading.Tasks.dll","/r:$framework\System.Collections.dll","/r:$framework\System.Runtime.InteropServices.WindowsRuntime.dll",'/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.Web.Extensions.dll','/r:System.Security.dll')
function Sign-BroadbandArtifact([string]$Path) {
 if(!$SigningThumbprint){return}
 if(!$TimestampServer.StartsWith('https://')){throw '请提供 HTTPS 时间戳服务地址'}
 $tool=(Get-Command signtool.exe -ErrorAction Stop).Source
 & $tool sign /fd SHA256 /sha1 $SigningThumbprint /tr $TimestampServer /td SHA256 $Path
 if($LASTEXITCODE -ne 0 -or (Get-AuthenticodeSignature $Path).Status -ne 'Valid'){throw '签名验证失败'}
}
$client=Join-Path $dist 'BroadbandSync.exe'
& "$framework\csc.exe" /nologo /codepage:65001 /platform:x64 /target:winexe /optimize+ "/out:$client" @refs "$PSScriptRoot\Sync.cs" "$PSScriptRoot\Program.cs"
if($LASTEXITCODE -ne 0){throw '助手编译失败'}
Sign-BroadbandArtifact $client
& $Iscc /Qp "$PSScriptRoot\Setup.iss"
if($LASTEXITCODE -ne 0){throw '安装程序构建失败'}
$setup=Join-Path $dist 'BroadbandManager-Sync-2.0.1-Windows-x64.exe'
Sign-BroadbandArtifact $setup
Get-FileHash -Algorithm SHA256 -LiteralPath $client,$setup | Select-Object Hash,Path
