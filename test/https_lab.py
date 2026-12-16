"""End-to-end exercise for uhttpd, the CGI and the ledger on a disconnected private test LAN.
Run from a private /tmp/uglab-* directory with Python modules and broadband-sync copied beside this file.
No production pairing state or certificates are used.
"""
import ctypes,os,sys,socket,threading,json,time,hashlib,ssl,subprocess,tempfile,shutil,http.client
from pathlib import Path
import core as C,pcsync as P
home=Path(__file__).resolve().parent
assert str(home).startswith('/tmp/uglab-') and home==Path.cwd()
os.umask(0o077)
def run(*argv):
 return subprocess.run([str(v) for v in argv],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,timeout=12)
def main():
 assert ctypes.CDLL(None).unshare(0x40000000)==0
 assert C.LAN not in C.run('ip','link') and C.WAN not in C.run('ip','link')
 run('ip','link','set','lo','up')
 run('ip','link','add','name',C.LAN,'type','dummy')
 run('ip','link','set',C.LAN,'up')
 for ip in ('10.253.39.1','10.253.39.2'):run('ip','addr','add',ip+'/24','dev',C.LAN)
 assert not C.run('ip','route','show','default')
 with tempfile.TemporaryDirectory(dir=home) as tmp:
  t=Path(tmp);public=t/'www';cgi=public/'cgi-bin';cgi.mkdir(parents=True)
  for f in ['core.py','pcsync.py','shaper.py','service.py','speed.py','mirrors.py','insights.py','queues.py','receive.py','meter.py','trends.py','endpoints.py','ookla.py','accounting.py']:
   data=(home/f).read_text()
   if f=='core.py':data=data.replace("Path('/tmp/uplinkguard')","Path("+repr(str(t))+")").replace("Path('/etc/uplinkguard')","Path("+repr(str(t))+")")
   (t/f).write_text(data)
  c=cgi/'broadband-sync';c.write_text((home/'broadband-sync').read_text().replace('/usr/lib/uplinkguard/receive.py',str(t/'receive.py')));c.chmod(0o755)
  run('openssl','req','-x509','-newkey','rsa:2048','-nodes','-keyout',t/'key','-out',t/'crt','-days','1','-subj','/CN=bbm-lab')
  pin=hashlib.sha256(ssl.PEM_cert_to_DER_cert((t/'crt').read_text())).hexdigest()
  P.https_info=lambda:('10.253.39.1',19443,pin)
  registry=P.Registry(t)
  code=registry.issue('测试电脑')
  credential=dict(id=code['id'],token='c'*64)
  seen=[]
  stop=threading.Event()
  sock=socket.socket(socket.AF_UNIX,socket.SOCK_STREAM);sock.bind(str(t/'control.sock'));sock.listen(4);sock.settimeout(.3)
  def worker():
   while not stop.is_set():
    try:client,_=sock.accept()
    except socket.timeout:continue
    with client:
     q=json.loads(client.makefile('rb').readline(131072))
     assert q['method']=='receive'
     seen.append(q['data']['op'])
     try:payload=dict(ok=True,data=registry.receive(q['data']))
     except ValueError as exc:payload=dict(ok=False,error=str(exc))
     client.sendall(json.dumps(payload).encode())
  th=threading.Thread(target=worker,daemon=True);th.start()
  web=subprocess.Popen(['uhttpd','-f','-h',str(public),'-c',str(t/'unused.conf'),'-C',str(t/'crt'),'-K',str(t/'key'),'-s','10.253.39.1:19443','-p','10.253.39.1:19080','-x','/cgi-bin'],stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
  def request(body,expect,secure=True):
   if secure:
    conn=http.client.HTTPSConnection('10.253.39.1',19443,context=ssl._create_unverified_context(),timeout=8,source_address=('10.253.39.2',0))
    conn.connect()
    assert hashlib.sha256(conn.sock.getpeercert(binary_form=True)).hexdigest()==pin
   else:conn=http.client.HTTPConnection('10.253.39.1',19080,timeout=8,source_address=('10.253.39.2',0))
   try:
    conn.request('POST','/cgi-bin/broadband-sync',json.dumps(body).encode(),{'Content-Type':'application/json'})
    r=conn.getresponse();raw=r.read()
    assert r.status==expect,(r.status,expect,len(raw),seen)
    obj=json.loads(raw);assert obj.get('ok')==(expect==200)
    assert b'token' not in raw and b'proof' not in raw
   finally:conn.close()
  try:
   time.sleep(.45);assert web.poll() is None
   initial=dict(credential,op='pair',proof=code['code'].split(':')[-1])
   request(initial,403,False)
   request(initial,200)
   request(dict(initial,token='1'*64),403)
   request(dict(credential,op='status'),200)
   row=dict(day=time.strftime('%Y-%m-%d'),parts=[3]*7,hours=[21]+[0]*23)
   request(dict(credential,op='push',days=[row]),200)
   assert P.Registry(t).ledger(code['id'])['days'][0]['gb']==21
   request(dict(credential,op='push',days=[row]),429)
   request(dict(credential,op='leave'),200)
   request(dict(credential,op='status'),403)
   print('PASS disconnected TLS CGI / pair / duplicate / separate permissions / sync / rate limit / revoke')
  finally:
   stop.set();th.join(timeout=2);sock.close()
   web.terminate()
   try:web.wait(timeout=4)
   except subprocess.TimeoutExpired:web.kill();web.wait()
   if web.stderr:print('web stderr length',len(web.stderr.read()))
if __name__=='__main__':main()
