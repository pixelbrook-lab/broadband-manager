// Temporary runner test executable. Never linked into the installed client.
using System;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Web.Script.Serialization;
using System.Net;
using System.IO;
using System.Windows.Forms;
using System.Threading;
using System.Drawing;
namespace BroadbandManager {
 public static class Checks {
  static void Require(bool ok,string what){if(!ok)throw new InvalidDataException(what);}
  [STAThread]public static int Main(string[] args){
   Require(AppDomain.CurrentDomain.SetupInformation.TargetFrameworkName==".NETFramework,Version=v4.8","missing .NET 4.8 target");
   Require(ServicePointManager.SecurityProtocol==SecurityProtocolType.SystemDefault,"Windows TLS defaults required");
   bool legacy;
   Require(!AppContext.TryGetSwitch("Switch.System.Net.DontEnableSystemDefaultTlsVersions",out legacy)||!legacy,"TLS defaults disabled");
   var protocolFailure=new WebException("fixture",new ArgumentException(),WebExceptionStatus.ReceiveFailure,null);
   Require(Channel.Describe(protocolFailure,0).Contains("TLS"),"TLS failure reported as gateway");
   Require(Channel.Describe(protocolFailure,429).Contains("频繁"),"busy");
   Require(Channel.Describe(protocolFailure,404).Contains("接口"),"missing CGI");
   Require(Channel.Describe(new WebException("fixture",WebExceptionStatus.Timeout),0).Contains("超时"),"timeout");
   Console.WriteLine("PASS target framework, per-app TLS and network failure categories");
   string fake="BM2:192.168.42.1:8443:"+new string('f',64)+":"+new string('d',24)+":"+new string('a',64);
   var p=Channel.ParseCode(fake,false);
   Require(p.from==Ledger.DateKey(DateTime.Today)&&p.port==8443,"date or port");
   Require(Channel.Private(IPAddress.Parse("192.168.60.1"))&&!Channel.Private(IPAddress.Loopback),"range");
   foreach(var s in new[]{fake.Replace("192.168.42.1","8.8.8.8"),fake.Replace("8443","65536"),"BM2:wrong","http://test.invalid"}){
    try{Channel.ParseCode(s,false);throw new InvalidDataException("invalid accepted");}catch(FormatException){}
   }
   Require(Channel.ParseCode(fake,true).from==Ledger.DateKey(DateTime.Today.AddDays(-7)),"history opt in");
   Require(Ledger.Group(@"D:\examples\msedge.exe")==5&&Ledger.Group("unlisted.exe")==6&&Ledger.Group("/Codex.exe")==2,"classification");
   var d=new Daily{day=Ledger.DateKey(DateTime.Today)};
   Ledger.Add(d,0,3,420);Ledger.Add(d,0,4,10);
   Require(d.hours[0]==430&&d.parts[3]==420&&d.hours[1]==null,"aggregation");
   var msg=Channel.Body(p,"push",new System.Collections.Generic.List<Daily>{d});
   Require(msg.Count==4&&!msg.ContainsKey("pending")&&!msg.ContainsKey("address")&&!msg.ContainsKey("proof"),"scope");
   Console.WriteLine("PASS format, 7 classes, historic opt in, numeric ledger, network constraints");
   if(args.Length==1&&args[0]=="--tls-only")HandshakeCheck.Run();
   if(args.Length==1&&args[0]=="--disposable-guest"){
    Require(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")=="true"||Environment.UserName=="WDAGUtilityAccount","disposable environment required");
    Require(!File.Exists(State.FileName),"refuse existing state");
    p.pending=null;
    try{
     State.Save(p);
     Require(State.Load().token==p.token&&!System.Text.Encoding.UTF8.GetString(File.ReadAllBytes(State.FileName)).Contains(p.token),"protected user state");
     p.outcome="sample";State.Save(p);Require(State.Load().outcome=="sample","atomic update");
     Console.WriteLine("PASS DPAPI current user and atomic refresh");
    }finally{State.Remove();}
    Require(!File.Exists(State.FileName),"state cleanup");
    try{var net=Ledger.Preferred();Console.WriteLine("Windows network profile API available, profile present="+(net!=null));}
    catch(Exception e){Console.WriteLine("Windows Server profile API status "+e.GetType().Name);}
    HandshakeCheck.Run();
    using(var ui=new PairWindow()){
     Require(ui.Controls.Count>=9,"pair form");
     Console.WriteLine("PASS pairing UI constructed");
    }
   }
   return 0;
  }
 }
}
