param([Parameter(Mandatory=$true)][string]$Setup, [Parameter(Mandatory=$true)][string]$InstallerSha, [Parameter(Mandatory=$true)][string]$ClientSha)
# Do not run an installer on developer workstations. This script is for a disposable GitHub-hosted VM only.
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or !$env:RUNNER_TEMP){throw 'A disposable Windows runner is required'}
$base=Split-Path -Parent $PSScriptRoot
$framework=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$root=Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Windows Kits\10\UnionMetadata'
$metadata=Get-ChildItem -LiteralPath $root -Directory | Where-Object Name -Match '^10\.0\.\d+\.\d+$' |Sort-Object {[version]$_.Name} -Descending| ForEach-Object {Join-Path $_.FullName 'Windows.winmd'}|Where-Object {Test-Path -LiteralPath $_}|Select-Object -First 1
if(!$metadata) {throw 'Windows SDK missing'}
$refs=@("/r:$metadata","/r:$framework\System.Runtime.WindowsRuntime.dll","/r:$framework\System.Runtime.dll","/r:$framework\System.Threading.Tasks.dll","/r:$framework\System.Collections.dll","/r:$framework\System.Runtime.InteropServices.WindowsRuntime.dll",'/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.Web.Extensions.dll','/r:System.Security.dll')
$check=Join-Path $env:RUNNER_TEMP 'CheckBBM.exe'
$src=Join-Path $base 'windows'
& "$framework\csc.exe" /nologo /codepage:65001 /platform:x64 /target:exe /optimize+ /main:BroadbandManager.Checks "/out:$check" @refs "$src\Sync.cs" "$src\Program.cs" "$src\Checks.cs" "$src\HandshakeCheck.cs"
if($LASTEXITCODE -ne 0){throw 'compile fixture'}
$dir=Join-Path $env:LOCALAPPDATA 'Programs\BroadbandManagerSync'
$key='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{7AC46AD5-0FC1-4C6F-B3D1-D24728702A1B}_is1'
$bin=Join-Path $dir 'BroadbandSync.exe'
$state=Join-Path $env:LOCALAPPDATA 'BroadbandManager\Sync\profile.dat'
$shortcut=Join-Path ([Environment]::GetFolderPath('Startup')) '宽带管家同步助手.lnk'
function Get-SyncState {
 [ordered]@{binary=(Test-Path -LiteralPath $bin);uninstallEntry=(Test-Path -LiteralPath $key);autorun=(Test-Path -LiteralPath $shortcut);profile=(Test-Path -LiteralPath $state)}
}
function Invoke-ArtifactScan([string]$file){
 try{
  $mp=Get-MpComputerStatus
  if(!$mp.AntivirusEnabled -or !$mp.AMServiceEnabled){ 'SCAN_UNAVAILABLE Defender not active';return }
  $cmd=(Get-ChildItem 'C:\ProgramData\Microsoft\Windows Defender\Platform\*\MpCmdRun.exe' |Sort-Object LastWriteTime -Descending|Select-Object -First 1).FullName
  if(!$cmd){$cmd=Join-Path $env:ProgramFiles 'Windows Defender\MpCmdRun.exe'}
  $a=Start-Process -FilePath $cmd -ArgumentList @('-Scan','-ScanType','3','-File',('"'+$file+'"')) -Wait -PassThru -WindowStyle Hidden
  if($a.ExitCode -ne 0){throw "Scan exit $($a.ExitCode)"}
  $hits=@(Get-MpThreatDetection |Where-Object {($_.Resources -join '') -like ('*'+[IO.Path]::GetFileName($file)+'*')})
  if($hits.Count -gt 0){throw 'Defender reported a finding'}
  "SCAN_PASS Defender $($mp.AntivirusSignatureVersion) $([IO.Path]::GetFileName($file))"
 }catch{
  if($_.Exception.Message -match 'Defender reported|Scan exit'){throw}
  "SCAN_UNAVAILABLE $($_.Exception.GetType().Name)"
 }
}
if((Get-FileHash -LiteralPath $Setup).Hash -ne $InstallerSha){throw 'installer mismatch'}
if((Get-SyncState).Values -contains $true){throw 'runner not empty'}
Invoke-ArtifactScan $Setup
$log=Join-Path $env:RUNNER_TEMP 'setup.log'
$opts=@('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART',('/LOG="'+$log+'"'))
$issues=@()
try{
 foreach($attempt in 1,2){
  $r=Start-Process -FilePath $Setup -Wait -PassThru -ArgumentList $opts -WindowStyle Hidden
  if($r.ExitCode -ne 0){throw "setup exit $($r.ExitCode)"}
  $s=Get-SyncState
  if(!$s.binary -or !$s.uninstallEntry -or !$s.autorun -or $s.profile){throw ('install state incorrect '+($s|ConvertTo-Json -Compress))}
  if((Get-FileHash -LiteralPath $bin).Hash -ne $ClientSha){throw 'client mismatch'}
  # The legacy WScript.Shell automation interface can fail when a link path is outside the guest ANSI code page.
  # Inspect its unchanged binary contents using an ASCII filename in the temporary runner folder.
  $readLink=Join-Path $env:RUNNER_TEMP 'Verify-Startup.lnk'
  Copy-Item -LiteralPath $shortcut -Destination $readLink -Force
  $lnk=(New-Object -ComObject WScript.Shell).CreateShortcut($readLink)
  $path=[Environment]::ExpandEnvironmentVariables($lnk.TargetPath)
  Write-Output ('STARTUP target='+$path+' arguments='+$lnk.Arguments+' expected='+$bin)
  if($path -ne $bin -or $lnk.Arguments -ne '--background'){$issues+='startup target'}
  $app=Get-ItemProperty -LiteralPath $key
  if(!$app.ModifyPath -or $app.ModifyPath -notlike '*--pair*'){$issues+='missing manual pairing entry'}
  "PASS install round $attempt, user scope and client SHA-256 $ClientSha"
 }
 Invoke-ArtifactScan $bin
 $r=Start-Process -FilePath $bin -ArgumentList '--background' -Wait -PassThru -WindowStyle Hidden
 if($r.ExitCode -ne 1 -or (Test-Path -LiteralPath $state)){throw ('unpaired test '+$r.ExitCode)}
 'PASS unpaired startup exited without creating a profile'
 $appConfig=Join-Path $dir 'BroadbandSync.exe.config'
 if((Get-FileHash -LiteralPath $appConfig).Hash -ne (Get-FileHash -LiteralPath (Join-Path $src 'BroadbandSync.exe.config')).Hash){throw 'installed TLS configuration mismatch'}
 Copy-Item -LiteralPath $appConfig -Destination ($check+'.config')
 & $check --disposable-guest
 if($LASTEXITCODE -ne 0){$issues+='fixture failed'}
 if($issues.Count -gt 0){throw ($issues -join ', ')}
 'PASS exact startup target and args, modify entry, synthetic tests'
}finally{
 $uninstaller=Join-Path $dir 'unins000.exe'
 if(Test-Path -LiteralPath $uninstaller){
  $r=Start-Process -FilePath $uninstaller -ArgumentList @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART') -Wait -PassThru -WindowStyle Hidden
  if($r.ExitCode -ne 0){throw "uninstall exit $($r.ExitCode)"}
  $s=Get-SyncState
  if($s.Values -contains $true){throw ('cleanup incorrect '+($s|ConvertTo-Json -Compress))}
  'PASS uninstalled binary, profile, uninstall entry and startup shortcut'
 }
}
