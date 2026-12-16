<#
 本脚本为可选的手动入口。自动同步由 Windows 登录启动项运行，不调用 PowerShell。
 不读取路由器的管理员密码或本机 SSH 私钥。请使用已安装的配套程序。
#>
[CmdletBinding()]
param([ValidateSet('Pair','Status','Once','Stop')][string]$Action = 'Status')
$ErrorActionPreference = 'Stop'
$binary = Join-Path $env:LOCALAPPDATA 'Programs\BroadbandManagerSync\BroadbandSync.exe'
if (!(Test-Path -LiteralPath $binary -PathType Leaf)) {throw '请先安装宽带管家同步助手。'}
$command = @{Pair='--pair';Status='--status';Once='--once';Stop='--stop'}[$Action]
$app = Start-Process -FilePath $binary -ArgumentList $command -PassThru -Wait
if ($app.ExitCode -ne 0) {throw "助手返回 $($app.ExitCode)。请打开状态页查看原因。"}
if ($Action -eq 'Once') {Write-Output '已提交一次同步请求，结果以路由器接收时间为准。'}
