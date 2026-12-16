// Manual GitHub-hosted acceptance only. The peer lives on the same disposable Windows VM.
using System;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Net.Security;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Threading.Tasks;
using System.Collections.Generic;
namespace BroadbandManager {
 internal static class HandshakeCheck {
  internal static void Run(){
   ServicePointManager.SecurityProtocol=SecurityProtocolType.SystemDefault;
   IPAddress local=null;
   foreach(var card in NetworkInterface.GetAllNetworkInterfaces()){
    if(card.OperationalStatus!=OperationalStatus.Up)continue;
    if(card.GetIPProperties().GatewayAddresses.Count==0)continue;
    foreach(var u in card.GetIPProperties().UnicastAddresses)if(Channel.Private(u.Address)){local=u.Address;break;}
    if(local!=null)break;
   }
   if(local==null){Console.WriteLine("SKIP TLS simulation: no private IPv4 adapter");return;}
   using(var key=RSA.Create(2048)){
    var request=new CertificateRequest("CN=Test Only",key,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
    using(var tmp=request.CreateSelfSigned(DateTimeOffset.Now.AddMinutes(-2),DateTimeOffset.Now.AddHours(1)))
    using(var cert=new X509Certificate2(tmp.Export(X509ContentType.Pfx))){
     // CryptoAPI-backed key for the temporary TLS server, not trusted/installed into a root store.
     if(!cert.HasPrivateKey)throw new Exception("TLS server key unavailable");
     string pin;
     using(var sha=SHA256.Create())pin=Channel.Hex(sha.ComputeHash(cert.RawData));
     if(!Channel.CertMatches(cert,pin)||Channel.CertMatches(cert,new string('0',64)))throw new Exception("pin comparison");
     foreach(bool matching in new[]{true,false}){
      var server=new TcpListener(local,0);server.Start(1);
      try{
       var profile=new Profile{pin=matching?pin:new string('0',64),port=((IPEndPoint)server.LocalEndpoint).Port,token=Channel.RandomKey(),id=new string('f',24)};
       bool received=false;
       var serve=Task.Factory.StartNew(()=>{
        try{
         using(var peer=server.AcceptTcpClient()){
          Console.WriteLine("TLS fixture accepted local connection");
          peer.ReceiveTimeout=5000;peer.SendTimeout=5000;
          if(!((IPEndPoint)peer.Client.RemoteEndPoint).Address.Equals(local))throw new Exception("unexpected peer");
          using(var tls=new SslStream(peer.GetStream(),false)){
           tls.AuthenticateAsServer(cert,false,System.Security.Authentication.SslProtocols.Tls12,false);
           Console.WriteLine("TLS fixture handshake completed");
           var headers=new StreamReader(tls,Encoding.ASCII,false,8192,true);
           string line;int size=0;
           while(!String.IsNullOrEmpty(line=headers.ReadLine())){
            if(line.StartsWith("Content-Length:",StringComparison.OrdinalIgnoreCase))size=Int32.Parse(line.Split(':')[1].Trim());
            if(line.StartsWith("Expect:",StringComparison.OrdinalIgnoreCase)){
             var temp=Encoding.ASCII.GetBytes("HTTP/1.1 100 Continue\r\n\r\n");tls.Write(temp,0,temp.Length);tls.Flush();
            }
           }
           if(size<=0||size>2048)return;
           char[] payload=new char[size];
           received=headers.ReadBlock(payload,0,size)==size&&new string(payload).Contains(profile.token);
           byte[] data=Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Length: 11\r\nConnection: close\r\nContent-Type: application/json\r\n\r\n{\"ok\":true}");
           tls.Write(data,0,data.Length);tls.Flush();
          }
         }
        }catch(Exception ex){Console.WriteLine("TLS fixture peer status: "+ex.GetType().Name);if(matching)throw;}
       },TaskCreationOptions.LongRunning);
       bool result=false; Exception failure=null;
       try{result=Channel.Post(profile,local.ToString(),"status",null);}catch(WebException ex){if(matching)failure=ex;}
       if(failure!=null){server.Stop();serve.Wait(8000);throw failure;}
       if(!serve.Wait(10000)||result!=matching||received!=matching)throw new Exception("TLS test failed");
      }finally{server.Stop();}
     }
     Console.WriteLine("PASS actual TLS pin and rejection before transfer with a different certificate, dummy data only");
    }
   }
  }
 }
}
