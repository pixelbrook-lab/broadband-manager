using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Drawing;
using System.Net;
using System.Net.NetworkInformation;
using System.Web.Script.Serialization;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Globalization;
using System.Net.Security;
// csc.exe is invoked directly. The startup SKU in .config selects the runtime
// but does not generate the target metadata that controls .NET networking defaults.
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8", FrameworkDisplayName=".NET Framework 4.8")]
[assembly: AssemblyTitle("宽带管家 · 电脑用量同步")]
[assembly: AssemblyDescription("经用户配对，将 Windows 分类发送量同步到家庭网关")]
[assembly: AssemblyProduct("宽带管家同步助手")]
[assembly: AssemblyCompany("pixelbrook-lab")]
[assembly: AssemblyVersion("2.0.1.0")]
[assembly: AssemblyFileVersion("2.0.1.0")]
[assembly: ComVisible(false)]
namespace BroadbandManager {
 internal static class State {
  internal static readonly string Folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"BroadbandManager","Sync");
  internal static readonly string FileName=Path.Combine(Folder,"profile.dat");
  internal static Profile Load(){
   if(!File.Exists(FileName))return null;
   var plain=ProtectedData.Unprotect(File.ReadAllBytes(FileName),null,DataProtectionScope.CurrentUser);
   return new JavaScriptSerializer().Deserialize<Profile>(Encoding.UTF8.GetString(plain));
  }
  internal static void Save(Profile p){
   Directory.CreateDirectory(Folder);
   var raw=Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(p));
   var encrypted=ProtectedData.Protect(raw,null,DataProtectionScope.CurrentUser);
   string temp=FileName+".new";
   File.WriteAllBytes(temp,encrypted);
   if(File.Exists(FileName))File.Replace(temp,FileName,null);else File.Move(temp,FileName);
  }
  internal static void Remove(){
   File.Delete(FileName);File.Delete(FileName+".new");
   if(Directory.Exists(Folder)&&Directory.GetFileSystemEntries(Folder).Length==0)Directory.Delete(Folder);
  }
 }
 internal static class Client {
  internal static readonly string Prefix=@"Local\BroadbandManager.Sync."+WindowsIdentity.GetCurrent().User.Value;
  internal static int RunOnce(Profile p,WaitHandle stop){
   int rc=0;
   try{
    var cp=Ledger.Preferred();
    var dest=Channel.Find(p,cp,"status");
    if(dest==null){p.outcome="当前网络没有匹配的路由器";rc=2;}
    else{
     var rows=Ledger.Read(cp,p,stop);
     if(rows.Count==0){p.outcome="Windows 暂未提供用量记录";rc=3;}
     else if(stop.WaitOne(0))return 4;
     else if(!Channel.Candidates(p,Ledger.Preferred()).Contains(dest)){p.outcome="网络已改变，稍后重试";rc=2;}
     else if(Channel.Post(p,dest,"push",rows)){
      p.outcome="已同步";
      p.success=DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss",CultureInfo.InvariantCulture);
     }else{p.outcome="路由器暂未接收";rc=4;}
    }
   }catch(RouterRejectedException){p.outcome="配对失效，请重新配对";rc=5;}
    catch(LinkProblem x){p.outcome=x.Message;rc=2;}
    catch(WebException x){using(var http=x.Response as HttpWebResponse){p.outcome=Channel.Describe(x,http==null?0:(int)http.StatusCode);rc=4;}}
    catch(Exception){p.outcome="暂时不可用，稍后自动重试";rc=4;}
   if(!stop.WaitOne(0))State.Save(p);
   return rc;
  }
  internal static void Signal(string tag){
   try{using(var e=EventWaitHandle.OpenExisting(Prefix+tag))e.Set();}catch(WaitHandleCannotBeOpenedException){}
  }
  internal static bool Stop(){
   Signal(".Stop");
   using(var m=new Mutex(false,Prefix)){
    try{if(!m.WaitOne(TimeSpan.FromSeconds(24)))return false;}catch(AbandonedMutexException){}
    m.ReleaseMutex();
   }
   return true;
  }
  internal static int Loop(bool once){
   bool created;
   using(var mutex=new Mutex(true,Prefix,out created)){
    if(!created){if(once)Signal(".Refresh");return 0;}
    try{
     using(var stop=new EventWaitHandle(false,EventResetMode.ManualReset,Prefix+".Stop"))
     using(var refresh=new EventWaitHandle(false,EventResetMode.AutoReset,Prefix+".Refresh")){
      int fail=0;
      NetworkAddressChangedEventHandler onChange=delegate(object sender,EventArgs args){
       try{refresh.Set();}catch(ObjectDisposedException){}
      };
      bool watch=false;
      try{
       if(!once){try{NetworkChange.NetworkAddressChanged+=onChange;watch=true;}catch(NetworkInformationException){}}
       do{
       var p=State.Load();
       if(p==null||!String.IsNullOrEmpty(p.pending))return 1;
       int rc=RunOnce(p,stop);
       if(once||rc==5)return rc;
       fail=rc==0?0:Math.Min(4,fail+1);
       int minutes=fail==0?30:Math.Min(30,2<<fail);
       int next=WaitHandle.WaitAny(new WaitHandle[]{stop,refresh},TimeSpan.FromMinutes(minutes));
       if(next==0)return 0;
       if(next==1){if(stop.WaitOne(TimeSpan.FromSeconds(24)))return 0;refresh.Reset();}
       }while(true);
      }finally{if(watch)NetworkChange.NetworkAddressChanged-=onChange;}
     }
    }finally{mutex.ReleaseMutex();}
   }
  }
  internal static void Register(Profile p,Profile prior){
   if(Channel.Find(p,Ledger.Preferred(),"pair")==null)throw new LinkProblem(Channel.NoGateway);
   p.pending=null;
   if(!Stop()){Leave(p);throw new IOException();}
   try{State.Save(p);}catch{Leave(p);throw;}
   if(prior!=null&&prior.id!=p.id)Leave(prior);
  }
  internal static void Begin(){
   Process.Start(new ProcessStartInfo(Application.ExecutablePath,"--background"){UseShellExecute=false});
  }
  internal static void Leave(Profile p){
   if(p==null)return;
   try{Channel.Find(p,Ledger.Preferred(),"leave");}catch(Exception){}
  }
 }
 internal sealed class PairWindow:Form {
  TextBox code;CheckBox agree,week;Button pair;Label outcome;Profile prior;bool connecting;
  public PairWindow(){
   Text="宽带管家 · 电脑用量同步";
   StartPosition=FormStartPosition.CenterScreen;
   FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;
   AutoScaleMode=AutoScaleMode.Dpi;AutoScaleDimensions=new SizeF(96,96);
   BackColor=Color.White;Font=new Font("Microsoft YaHei UI",9F);
   ClientSize=new Size(548,512);ForeColor=Color.FromArgb(22,51,63);
   try{prior=State.Load();}catch(Exception){}
   Label title=Note("电脑用量同步",24,20,500,37);title.Font=new Font(Font.FontFamily,16,FontStyle.Bold);
   Label tip=Note("可选组件　·　只同步给你授权的路由器",26,59,490,25);tip.ForeColor=Color.Teal;
   Note("记录当前 Windows 网络配置中按小时汇总的发送量，分为七类。可能包含局域网流量，不能代表运营商计费。不会发送聊天、文件内容、网址或原始进程名。",26,96,496,62);
   Note("在路由器的“宽带管家 → 设备用量 → 电脑程序”生成配对码。请确认路由器身份，再粘贴 5 分钟内有效的配对码。",26,163,488,49);
   code=new TextBox(){Left=27,Top=217,Width=491,UseSystemPasswordChar=true,MaxLength=240,Font=new Font("Segoe UI",11),AccessibleName="一次性配对码"};
   Controls.Add(code);
   week=new CheckBox(){Left=26,Top=256,Width=496,Height=35,Text="额外导入过去 7 天（默认从配对当天零点开始）"};
   agree=new CheckBox(){Left=26,Top=296,Width=499,Height=51,Text="我同意在 Windows 登录后，向这台路由器自动同步分类发送量。可从系统“已安装的应用”卸载。"};
   Controls.Add(week);Controls.Add(agree);
   outcome=Note(prior==null?"尚未配对。未配对前不采集和发送统计。":"已有配对。最近同步 "+(prior.success??"暂无")+"　"+prior.outcome+"。重新配对后会替换本机授权。",26,354,494,58);
   outcome.ForeColor=Color.FromArgb(75,100,109);
   var cancel=new Button(){Text="关闭",Width=97,Height=43,Left=246,Top=439,FlatStyle=FlatStyle.Flat};
   cancel.FlatAppearance.BorderColor=Color.LightGray;cancel.Click+=(o,e)=>Close();Controls.Add(cancel);
   pair=new Button(){Text="配对并同步",Width=161,Height=43,Left=356,Top=439,FlatStyle=FlatStyle.Flat,BackColor=Color.FromArgb(0,115,100),ForeColor=Color.White};
   pair.FlatAppearance.BorderSize=0;pair.Click+=Pair;Controls.Add(pair);AcceptButton=pair;CancelButton=cancel;
   FormClosing+=(o,e)=>{if(connecting&&e.CloseReason==CloseReason.UserClosing)e.Cancel=true;};
   Shown+=(o,e)=>code.Focus();
  }
  Label Note(string text,int x,int y,int w,int h){
   var label=new Label(){Left=x,Top=y,Width=w,Height=h,Text=text,AutoSize=false,UseMnemonic=false};
   Controls.Add(label);return label;
  }
  async void Pair(object sender,EventArgs e){
   if(!agree.Checked){outcome.Text="请先确认同步范围。";return;}
   if(connecting)return;
   Profile p;
   try{p=Channel.ParseCode(code.Text,week.Checked);}catch(FormatException){outcome.Text="配对码格式不正确，请复制完整配对码。";return;}
   code.Text="";connecting=true;pair.Enabled=false;week.Enabled=false;agree.Enabled=false;
   outcome.Text="正在核对当前网关和 HTTPS 证书…";
   try{
    await Task.Run(()=>{
     Client.Register(p,prior);
     Client.Begin();
    });
    connecting=false;
    MessageBox.Show(this,"配对成功。日常同步不显示窗口，在路由器页面查看结果。","宽带管家",MessageBoxButtons.OK,MessageBoxIcon.Information);
    Close();
   }catch(RouterRejectedException){outcome.Text="路由器拒绝了配对请求。请在同一台路由器上生成新码，5 分钟内重试。";}
    catch(LinkProblem x){outcome.Text=x.Message;}
    catch(UnauthorizedAccessException){outcome.Text="Windows 未允许写入当前用户的配对设置。请检查本地应用目录权限。";}
    catch(Exception){outcome.Text="配对未完成。检查网络或 Windows 用量支持，再生成新码。";}
   finally{connecting=false;pair.Enabled=true;week.Enabled=true;agree.Enabled=true;}
  }
 }
 internal static class Program {
  [STAThread]
  static int Main(string[] args){
   try{
    string mode=args.Length==1?args[0]:"";
    if(mode=="--stop")return Client.Stop()?0:1;
    if(mode=="--uninstall"){
     if(!Client.Stop())return 1;
     try{Client.Leave(State.Load());}catch(Exception){}
     State.Remove();return 0;
    }
    if(mode=="--background"||mode=="--once")return Task.Run(()=>Client.Loop(mode=="--once")).GetAwaiter().GetResult();
    if(mode=="--status"){
     var p=State.Load();MessageBox.Show(p==null?"未配对":"状态　"+p.outcome+"\n最近成功同步　"+(p.success??"暂无"),"宽带管家");return 0;
    }
    if(args.Length>1||(mode!=""&&mode!="--pair"))return 2;
    Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
    Application.Run(new PairWindow());return 0;
   }catch(Exception){return 10;}
  }
 }
}
