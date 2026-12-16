"""Extra component tests. No external network, live qdiscs, credentials or PC data are used."""
import sys,tempfile,unittest,time,datetime as dt,json,io,ipaddress,copy,os
from unittest import mock
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'root/usr/lib/uplinkguard'))
import core as C, mirrors as M, pcsync as P, speed as V, insights as I

class Computer(unittest.TestCase):
 def setUp(self):
  self.t=tempfile.TemporaryDirectory();self.addCleanup(self.t.cleanup)
  self.root=Path(self.t.name);self.registry=P.Registry(self.root)
  p=mock.patch.object(P,'https_info',return_value=('192.168.50.1',8443,'a'*64));p.start();self.addCleanup(p.stop)
  self.x=self.issued('A')
  self.row=dict(day=str(dt.date.today()),parts=[1,2,3,4,5,6,7],hours=[28]+[0]*22+[None])
 def issued(self,label):
  grant=self.registry.issue(label);key=grant['id'];parts=grant['code'].split(':')
  self.assertEqual(parts[0],'BM2');self.assertEqual(parts[2],'8443')
  return dict(op='pair',id=key,proof=parts[5],token=P.secrets.token_hex(32))
 def pair(self):
  self.assertTrue(self.registry.receive(self.x)['ok'])
  return {k:v for k,v in self.x.items() if k!='proof'}
 def test_authorization(self):
  self.assertRaises(ValueError,self.registry.receive,dict(self.x,proof='0'*64))
  a=self.pair()
  self.assertTrue(self.registry.receive(self.x)['ok'])
  self.assertRaises(ValueError,self.registry.receive,dict(self.x,token='1'*64))
  self.assertRaises(ValueError,self.registry.receive,dict(a,op='config'))
  self.assertTrue(self.registry.receive(dict(a,op='status'))['ok'])
  self.assertFalse(self.registry.pending)
  self.assertNotIn(a['token'],P.Path(self.registry.file).read_text())
  self.assertNotIn(self.x['proof'],P.Path(self.registry.file).read_text())
  self.assertNotIn('hash',json.dumps(self.registry.list()))
 def test_expired(self):
  self.registry.pending['deadline']=time.monotonic()-1
  self.assertRaises(ValueError,self.registry.receive,self.x)
  self.assertFalse(self.registry.pending)
  a=self.issued('A');b=self.issued('B')
  self.assertRaises(ValueError,self.registry.receive,a)
  self.registry.cancel(b['id']);self.assertRaises(ValueError,self.registry.receive,b)
 def test_separate_and_legacy(self):
  C.save(self.root/'pc.json',{'updated':10,'days':[self.row]})
  a=self.pair()
  self.registry.receive(dict(a,op='push',days=[self.row]))
  self.x=self.issued('B');b=self.pair()
  other=dict(self.row,parts=[9]*7,hours=[63]+[0]*23)
  self.registry.receive(dict(b,op='push',days=[other]))
  self.registry=P.Registry(self.root)
  self.assertEqual(self.registry.ledger('legacy')['updated'],10)
  self.assertEqual(self.registry.ledger(a['id'])['days'][0]['gb'],28)
  self.assertEqual(self.registry.ledger(b['id'])['days'][0]['gb'],63)
  self.assertRaises(ValueError,self.registry.receive,dict(a,id=b['id'],op='status'))
  self.registry.receive(dict(b,op='leave'))
  self.assertRaises(ValueError,self.registry.receive,dict(b,op='status'))
  self.assertEqual(self.registry.ledger(b['id'])['days'][0]['gb'],63)
  self.registry.forget(a['id'])
  self.assertRaises(ValueError,self.registry.ledger,a['id'])
  self.assertRaises(ValueError,self.registry.receive,dict(a,op='status'))
  self.assertFalse(self.registry._path(a['id']).exists());self.assertEqual(len(self.registry.list()),1)
 def test_no_duplicated_data(self):
  a=self.pair();p=dict(a,op='push',days=[self.row])
  self.registry.receive(p)
  self.assertRaisesRegex(ValueError,'busy',self.registry.receive,p)
  self.registry.last={};self.assertEqual(self.registry.receive(p)['count'],1)
  self.registry.last={};r=dict(self.row,parts=[0]*7,hours=[None]*24)
  self.registry.receive(dict(p,days=[r]))
  self.assertEqual(self.registry.ledger(a['id'])['days'][0]['gb'],28)
 def test_numeric_only(self):
  a=self.pair()
  for row in [dict(self.row,filename='x'),dict(self.row,hours=[80]*24),dict(self.row,day='2000-01-01'),dict(self.row,parts=[True]*7),dict(self.row,parts=[-1]*7),None]:
   with self.assertRaises((ValueError,TypeError)):
    self.registry.receive(dict(a,op='push',days=[row]))
  self.assertRaises(ValueError,self.registry.receive,dict(a,op='push',days=[self.row],extra=1))
  self.assertRaises(ValueError,self.registry.ledger,'../config')
  self.assertRaises(ValueError,self.registry.forget,'a'*1100)
 def test_network(self):
  net=[ipaddress.IPv4Interface('192.168.50.1/24')]
  for s in ('192.168.50.1','192.168.50.0','192.168.50.255','192.168.51.2','127.0.0.1','invalid','::1','8.8.8.8'):
   self.assertFalse(P.source_allowed(s,net))
  self.assertTrue(P.source_allowed('192.168.50.25',net))

@unittest.skipIf(os.name!='posix','CGI imports POSIX service')
class CGI(unittest.TestCase):
 setUp=Computer.setUp
 issued=Computer.issued
 def test_secure_boundary(self):
  import receive as R
  scope=dict(REQUEST_METHOD='POST',HTTPS='on',REMOTE_ADDR='192.168.50.29',CONTENT_TYPE='application/json')
  def relay(m,x):
   self.assertEqual(m,'receive')
   try:return dict(ok=True,data=self.registry.receive(x))
   except ValueError:return dict(ok=False)
  def gateway(x,**kw):
   data=json.dumps(x).encode();env={**scope,'CONTENT_LENGTH':str(len(data)),**kw}
   status,msg=R.gateway(env,io.BytesIO(data),relay,lambda:[ipaddress.IPv4Interface('192.168.50.1/24')])
   return status.split()[0]
  for k in [dict(HTTPS=''),dict(REQUEST_METHOD='GET'),dict(REMOTE_ADDR='203.0.113.55'),dict(HTTP_ORIGIN='https://test.invalid'),dict(QUERY_STRING='t=1')]:
   self.assertEqual(gateway(self.x,**k),'403')
  self.assertEqual(gateway(self.x,CONTENT_TYPE='text/plain'),'415')
  self.assertEqual(gateway(self.x,CONTENT_LENGTH=999999),'413')
  self.assertEqual(gateway(self.x),'200')
  self.assertEqual(gateway(dict(self.x,token='1'*64)),'403')
  self.assertEqual(gateway(dict(self.x,op='test')),'400')

class Diagnostics(unittest.TestCase):
 def setUp(self):
  self.now=int(time.time());self.cfg=dict(C.DEFAULTS)
  self.r=dict(online=True,watchdog=True,now=self.now,problem='',testing=None,stage=0,plan={},hardware=dict(upload=90000),cfg=self.cfg,sample_ok=True)
  self.t=dict(kind='small',profile='normal',state='ok',up=81,plan_up=100,limits={'upload':90000},started=self.now-10,quiet=True,up_name='A')
 def test_reference(self):
  tests=[dict(self.t,started=i,up=80+i) for i in range(3)]
  z=I.choose_baseline(tests,self.cfg,[0,1,2])
  self.assertEqual(z['mbps'],81)
  for kw in [dict(stage=2),dict(changed=True),dict(quiet=False),dict(profile='micro'),dict(up_name='B'),dict(plan_up=90)]:
   t=copy.deepcopy(tests);t[0].update(kw)
   self.assertRaises(ValueError,I.choose_baseline,t,self.cfg,[0,1,2])
  self.assertEqual(I.diagnose(self.r,dict(self.t,up=32),[z])['state'],'warn')
  self.assertIsNone(I.diagnose(self.r,dict(self.t,up_name='B'),[z])['baseline'])
  self.r['hardware']['upload']=85000
  self.assertIsNone(I.diagnose(self.r,self.t,[z])['baseline'])
 def test_reasons(self):
  for kw,expected in [({'online':False},'离线'),({'watchdog':False},'执行'),({'busy_line':True},'持续'),({'trial':{'id':'test'}},'试用'),({'stage':1},'识别'),({'stage':2,'plan':dict(bulk=4000)},'设备保护'),({'sample_ok':False},'等待')]:
   self.assertIn(expected,I.diagnose(dict(self.r,**kw),self.t,[])['title'])
  self.assertIn('单站',I.diagnose(self.r,dict(self.t,up=1),[])['title'])
  self.assertIn('两条',I.diagnose(self.r,dict(self.t,profile='compare',samples=[dict(up=1),dict(up=2)]),[])['title'])
 def test_archive(self):
  with tempfile.TemporaryDirectory() as d:
   u=C.Usage(Path(d)/'demo.db')
   u.append_test(self.t)
   for i in range(77):u.append_test(dict(kind='small',direction='down',state='ok',started=self.now+i,down=i+1))
   u.append_test(dict(self.t,started=self.now+81,state='cancelled'))
   self.assertEqual(u.latest_upload()['up'],81)
   self.assertEqual(len(u.tests()),60)
   self.assertEqual(len(I.minutes(u,self.now,60)),60)
   u.db.close()
 @mock.patch('speed.ping_one',return_value={})
 def test_compare_micro(self,_):
  job=V.Tests();job.current=dict(direction='up',profile='compare',upload='duke',second='cmhk')
  job.upload=mock.Mock(side_effect=[524288,524288])
  self.assertEqual(job.limited(),'ok');self.assertEqual(len(job.current['samples']),2)
  self.assertEqual(job.current['confirmed_bytes'],1048576)
  job.current=dict(direction='up',profile='compare',upload='cmhk',second='duke')
  job.upload=mock.Mock(side_effect=[ValueError('no receipt'),524288])
  self.assertEqual(job.limited(),'partial');self.assertEqual(job.current['confirmed_bytes'],524288)
  job.current=dict(direction='up',profile='micro');job.upload=mock.Mock(return_value=262144)
  self.assertEqual(job.limited(),'ok');job.upload.assert_called_once_with(262144)
 def test_input(self):
  for args in [('small','compare','duke','duke','up'),('small','normal','http://bad','','up'),('probe','micro','duke','','up'),('full','compare','duke','cmhk','up'),('small','compare','duke','cmhk','both')]:
   self.assertRaises(ValueError,V.validate_options,*args)
class Regrouping(unittest.TestCase):
 def test_address_changes_cannot_add_historical_traffic(self):
  with tempfile.TemporaryDirectory() as d:
   db=C.Usage(Path(d)/'traffic.db')
   now=int(time.time());old={'local':[30,20],'wg':[19990,9000]}
   db.flush(now,{'hostlast':[now-15,old]})
   tracker=C.Devices(db)
   def snap(epoch,value):
    e=C.HostSnapshot({'local':dict(tx=value,rx=3000),'wg':dict(tx=value//2,rx=2500)})
    e.scope=epoch;return e
   tracker.update(now,snap('new',2000000000))
   self.assertFalse(tracker.shares)
   tracker.update(now+30,snap('new',2000000040))
   self.assertEqual(tracker.shares['local'],40)
   db.flush(now+30,{'hostlast':[tracker.last,tracker.prev],'hostscope':tracker.scope})
   tracker=C.Devices(db)
   tracker.update(now+60,snap('new',2000000080))
   self.assertEqual(tracker.shares['local'],40)
   tracker.update(now+90,snap('changed',3000000000))
   self.assertFalse(tracker.shares)
   db.flush(now+90)
   self.assertEqual(db.device_sums(now+90)['local'][0],80)
   db.db.close()

if __name__=='__main__':unittest.main(verbosity=2)
