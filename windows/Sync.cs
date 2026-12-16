// Windows 10/11, .NET Framework 4.8. Uses only Windows networking statistics.
using System;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.RegularExpressions;
using System.IO;
using System.Globalization;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Runtime.InteropServices.WindowsRuntime;
using Windows.Networking.Connectivity;

namespace BroadbandManager {
 internal sealed class Profile {
  public string address {get;set;}
  public int port {get;set;}
  public string pin {get;set;}
  public string id {get;set;}
  public string token {get;set;}
  public string from {get;set;}
  public string success {get;set;}
  public string outcome {get;set;}
  public string pending {get;set;}
 }
 internal sealed class Daily {
  public string day {get;set;}
  public long[] parts {get;set;}
  public long?[] hours {get;set;}
  public Daily() {parts=new long[7];hours=new long?[24];}
 }
 internal static class Ledger {
  internal static int Group(string attrib) {
   string app=Path.GetFileName((attrib??"").Replace('/','\\')).ToLowerInvariant();
   if(app=="language_server.exe"||app=="language_server_windows_x64.exe")return 0;
   if(app.StartsWith("openai.codex",StringComparison.Ordinal))return 1;
   if(app=="codex.exe")return 2;
   if(app=="agy.exe"||app=="antigravity.exe")return 3;
   if(app=="node.exe")return 4;
   if(app=="msedge.exe")return 5;
   return 6;
  }
  internal static string DateKey(DateTime d){return d.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);}
  internal static DateTime Parse(string k) {return DateTime.ParseExact(k,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.AssumeLocal);}
  internal static DateTime Begin(Profile p,DateTime today){
   DateTime t=Parse(p.from);
   if(!String.IsNullOrEmpty(p.success))t=Later(t,Parse(p.success.Substring(0,10)).AddDays(-1));
   return Later(t,today.AddDays(-44));
  }
  static DateTime Later(DateTime a,DateTime b){return a>b?a:b;}
  internal static void Add(Daily row,int h,int group,ulong sent) {
   long value=checked((long)sent);
   row.parts[group]=checked(row.parts[group]+value);
   row.hours[h]=checked((row.hours[h]??0)+value);
  }
  internal static ConnectionProfile Preferred(){
   return NetworkInformation.GetInternetConnectionProfile();
  }
  internal static List<Daily> Read(ConnectionProfile connection,Profile p,WaitHandle stop) {
   var now=DateTimeOffset.Now;
   var start=Begin(p,now.LocalDateTime.Date);
   var rows=new List<Daily>();
   var flags=new NetworkUsageStates();
   var watch=System.Diagnostics.Stopwatch.StartNew();
   for(DateTime day=start;day<=now.LocalDateTime.Date;day=day.AddDays(1)) {
    Daily row=new Daily();row.day=DateKey(day);
    bool valid=false;
    for(int h=0;h<24;h++) {
     if(stop.WaitOne(0))throw new OperationCanceledException();
     if(watch.Elapsed.TotalSeconds>120)throw new TimeoutException();
     DateTime here=DateTime.SpecifyKind(day.AddHours(h),DateTimeKind.Unspecified);
     if(TimeZoneInfo.Local.IsInvalidTime(here))continue;
     DateTime next=here.AddHours(1);
     while(TimeZoneInfo.Local.IsInvalidTime(next))next=next.AddHours(1);
     DateTimeOffset a=new DateTimeOffset(here,TimeZoneInfo.Local.GetUtcOffset(here));
     DateTimeOffset b=new DateTimeOffset(next,TimeZoneInfo.Local.GetUtcOffset(next));
     if(a>=now)break;
     if(b>now)b=now;
     if(b<=a)continue;
     using(var timeout=new CancellationTokenSource(7500)){
      var t=connection.GetAttributedNetworkUsageAsync(a,b,flags).AsTask(timeout.Token);
      if(WaitHandle.WaitAny(new[]{((IAsyncResult)t).AsyncWaitHandle,stop},8500)!=0){
       timeout.Cancel();throw new TimeoutException();
      }
      foreach(var u in t.GetAwaiter().GetResult()){
       Ledger.Add(row,h,Group(u.AttributionId),u.BytesSent);valid=true;
      }
     }
    }
    if(valid)rows.Add(row);
   }
   return rows;
  }
 }
 internal sealed class RouterRejectedException:Exception {}
 internal sealed class LinkProblem:Exception {
  internal LinkProblem(string message):base(message){}
 }
 internal static class Channel {
  internal const string NoGateway="当前 Windows 网络没有可用的同网段 IPv4 网关。请连接路由器所在的局域网。";
  internal const string PinMismatch="收到的 HTTPS 证书与配对码不一致。请确认路由器身份及证书，再重新生成配对码。";
  internal static string Describe(WebException error,int httpStatus){
   if(httpStatus==429)return "路由器请求过于频繁，请稍后重试。";
   if(httpStatus==404)return "路由器没有电脑同步接口，请确认已安装宽带管家 2.0 或更高版本。";
   if(httpStatus>0)return "路由器同步接口返回 HTTP "+httpStatus+"，请检查路由器上的宽带管家服务。";
   if(error.Status==WebExceptionStatus.Timeout)return "连接路由器超时，请检查当前网络与 HTTPS 管理端口。";
   if(error.Status==WebExceptionStatus.ConnectFailure)return "无法连接路由器，请检查局域网地址和 HTTPS 管理端口。";
   if(error.Status==WebExceptionStatus.TrustFailure||error.Status==WebExceptionStatus.SecureChannelFailure||
      error.InnerException is ArgumentException||error.InnerException is System.Security.Authentication.AuthenticationException)
     return "Windows 未能建立 TLS 加密连接，请检查同步助手版本、.NET Framework 和路由器的 HTTPS 设置。";
   return "与路由器的连接中断，请稍后重试。";
  }
  internal static string Hex(byte[] b){return BitConverter.ToString(b).Replace("-","").ToLowerInvariant();}
  internal static string RandomKey(){var b=new byte[32];using(var rng=RandomNumberGenerator.Create()){rng.GetBytes(b);}return Hex(b);}
  internal static bool Private(IPAddress a){
   if(a==null||a.AddressFamily!=AddressFamily.InterNetwork)return false;
   byte[] x=a.GetAddressBytes();
   return x[0]==10||(x[0]==172&&x[1]>=16&&x[1]<=31)||(x[0]==192&&x[1]==168);
  }
  static bool SameNet(IPAddress a,IPAddress b,IPAddress mask){
   if(!Private(a)||!Private(b)||mask==null)return false;
   var aa=a.GetAddressBytes();var bb=b.GetAddressBytes();var m=mask.GetAddressBytes();
   if(m.Length!=4||m[0]==0)return false;
   for(int i=0;i<4;i++)if((aa[i]&m[i])!=(bb[i]&m[i]))return false;
   return true;
  }
  internal static Profile ParseCode(string text,bool previousWeek){
   string[] a=text.Trim().Split(':');int port;IPAddress dest;
   if(a.Length!=6||a[0]!="BM2"||!IPAddress.TryParse(a[1],out dest)||!Private(dest)||dest.ToString()!=a[1]||
      !int.TryParse(a[2],NumberStyles.None,CultureInfo.InvariantCulture,out port)||port<1||port>65535||
      !Regex.IsMatch(a[3],@"\A[0-9a-f]{64}\z")||!Regex.IsMatch(a[4],@"\A[0-9a-f]{24}\z")||!Regex.IsMatch(a[5],@"\A[0-9a-f]{64}\z"))
       throw new FormatException();
   return new Profile{address=a[1],port=port,pin=a[3],id=a[4],pending=a[5],token=RandomKey(),
    from=Ledger.DateKey(DateTime.Today.AddDays(previousWeek?-7:0)),outcome="等待配对"};
  }
  internal static List<string> Candidates(Profile p,ConnectionProfile cp){
   if(cp==null||cp.NetworkAdapter==null)return new List<string>();
   var list=new List<string>();string adapter=cp.NetworkAdapter.NetworkAdapterId.ToString("D");
   foreach(NetworkInterface ni in NetworkInterface.GetAllNetworkInterfaces()) {
    Guid id;
    if(ni.OperationalStatus!=OperationalStatus.Up||!Guid.TryParse(ni.Id,out id)||!String.Equals(id.ToString("D"),adapter,StringComparison.OrdinalIgnoreCase))continue;
    var prop=ni.GetIPProperties();
    foreach(var local in prop.UnicastAddresses){
     if(!Private(local.Address))continue;
     var mask=local.IPv4Mask;
     var original=IPAddress.Parse(p.address);
     if(SameNet(local.Address,original,mask)&&!list.Contains(p.address))list.Add(p.address);
     foreach(GatewayIPAddressInformation g in prop.GatewayAddresses) {
      if(SameNet(local.Address,g.Address,mask)&&!list.Contains(g.Address.ToString()))list.Add(g.Address.ToString());
     }
    }
   }
   return list.GetRange(0,Math.Min(3,list.Count));
  }
  internal static bool CertMatches(X509Certificate certificate,string fingerprint){
   if(certificate==null||String.IsNullOrEmpty(fingerprint)||fingerprint.Length!=64)return false;
   using(var sha=SHA256.Create()){
    string computed=Hex(sha.ComputeHash(certificate.GetRawCertData()));
    int diff=0;
    for(int i=0;i<64;i++)diff|=computed[i]^fingerprint[i];
    return diff==0;
   }
  }
  internal static Dictionary<string,object> Body(Profile p,string op,List<Daily> days){
   var obj=new Dictionary<string,object>{{"op",op},{"id",p.id},{"token",p.token}};
   if(op=="pair")obj["proof"]=p.pending;
   if(op=="push")obj["days"]=days;
   return obj;
  }
  internal static bool Post(Profile p,string address,string op,List<Daily> rows){
   var host=IPAddress.Parse(address);
   if(!Private(host)||host.ToString()!=address||p.port<1||p.port>65535)return false;
   var uri=new UriBuilder("https",address,p.port,"/cgi-bin/broadband-sync").Uri;
   var req=(HttpWebRequest)WebRequest.Create(uri);
   req.Proxy=null;req.AllowAutoRedirect=false;req.UseDefaultCredentials=false;req.KeepAlive=false;
   req.ConnectionGroupName="broadband-manager-"+p.pin;
   req.Timeout=7500;req.ReadWriteTimeout=7500;req.Method="POST";req.ContentType="application/json";
   req.MaximumResponseHeadersLength=12;
   // Only this request accepts the exact SHA-256 fingerprint provided by the paired LuCI session.
   int mismatch=0;
   req.ServerCertificateValidationCallback=(sender,cert,chain,errors)=>{
    bool match=CertMatches(cert,p.pin);
    if(!match)Interlocked.Exchange(ref mismatch,1);
    return match;
   };
   byte[] body=Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(Body(p,op,rows)));
   if(body.Length>64000)throw new InvalidDataException();
   req.ContentLength=body.Length;
   try{
    using(var stream=req.GetRequestStream())stream.Write(body,0,body.Length);
    using(var r=(HttpWebResponse)req.GetResponse()){
     if(r.StatusCode!=HttpStatusCode.OK||r.ContentLength>2048)return false;
     using(var content=r.GetResponseStream()){
      byte[] reply=new byte[2049];int total=0,n;
      while(total<reply.Length&&(n=content.Read(reply,total,reply.Length-total))>0)total+=n;
      if(total==0||total>=reply.Length)return false;
      var obj=new JavaScriptSerializer{MaxJsonLength=2048,RecursionLimit=5}.Deserialize<Dictionary<string,object>>(Encoding.UTF8.GetString(reply,0,total));
      return obj!=null&&obj.ContainsKey("ok")&&obj["ok"] is bool&&(bool)obj["ok"];
     }
    }
   }catch(WebException e){
    if(Volatile.Read(ref mismatch)!=0){
     if(e.Response!=null)e.Response.Close();
     throw new LinkProblem(PinMismatch);
    }
    throw;
   }
  }
  internal static string Find(Profile p,ConnectionProfile cp,string op){
   string reason=null;bool mismatch=false;
   foreach(string host in Candidates(p,cp)){
    try{
     if(Post(p,host,op,null)){p.address=host;return host;}
     reason="路由器未返回有效的确认，请检查同步服务。";
    }catch(LinkProblem x){
     mismatch=true;reason=x.Message;
    }catch(WebException x){
     using(var http=x.Response as HttpWebResponse){
      if(http!=null&&http.StatusCode==HttpStatusCode.Forbidden)throw new RouterRejectedException();
      reason=Describe(x,http==null?0:(int)http.StatusCode);
     }
    }catch(IOException){reason="读取路由器响应时连接中断，请稍后重试。";}
   }
   if(reason!=null)throw new LinkProblem(mismatch?PinMismatch:reason);
   return null;
  }
 }
}
