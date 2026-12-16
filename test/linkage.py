"""2.2 regressions. All transport is simulated. Running this file cannot start a speed test."""
import json,os,sqlite3,sys,tempfile,time,unittest,threading
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'root/usr/lib/uplinkguard'))
import core as C,accounting as A,speed as S,ookla as O,insights as I
if os.name=="posix":import service as G
mac='02:22:33:44:55:66'
class Ledger(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory()
  self.path=Path(self.tmp.name)/'usage.db'
  self.now=int(time.time())//3600*3600+25*60+40
  self.db=C.Usage(self.path)
 def tearDown(self):
  self.db.db.close();self.tmp.cleanup()
 def record(self,t,tx=300,rx=50,elapsed=30,key=mac):
  self.db.device(t,key,tx,rx)
  self.db.rollup.sample(t,elapsed,{key:(tx,rx)})
 def read(self,**p):
  return self.db.rollup.read(p,self.now,self.db.hostbuf)
 def test_six_windows(self):
  for i in range(10080):self.record(self.now-i*60)
  self.db.flush(self.now)
  for span in A.WINDOWS:
   r=self.read(span=span)
   self.assertEqual(r['tx'],span//60*300)
   self.assertEqual(r['minutes'],span//60)
   self.assertEqual((r['seconds'],r['coarse']),(span//2,0))
   self.assertEqual(r['begin'],(self.now//60-span//60+1)*60)
 def test_flush_boundaries(self):
  self.record(self.now-30)
  self.db.flush(self.now-30)
  self.record(self.now,600)
  before=self.read(span=600)
  self.assertEqual((before['tx'],before['minutes'],before['seconds'],before['rows'][0]['peak']),(900,1,60,.0002))
  self.db.flush(self.now);self.db.db.close();self.db=C.Usage(self.path)
  self.assertEqual(before,self.read(span=600))
  self.assertEqual(self.db.rollup.days(mac,self.now,365,{}),[[C.day(self.now),900,100]])
 def test_legacy_hour(self):
  t=self.now-7200;h=t//3600;m=t//60*60
  self.db.device(t,mac,3500,200);self.db.flush(self.now)
  self.assertEqual(self.read(begin=m,end=m+60)['tx'],0)
  z=self.read(begin=m,end=m+60,point=t)
  self.assertEqual((z['begin'],z['end'],z['expanded'],z['coarse'],z['tx'],z['rows'][0]['peak']),(h*3600,h*3600+3600,True,1,3500,None))
  self.record(t+61,400)
  self.assertEqual(self.read(begin=m,end=m+60,point=t)['expanded'],False)
  day=self.read(span=86400)
  self.assertEqual((day['coarse_tx'],day['tx'],day['minutes']),(3500,3900,1))
  self.assertEqual(self.read(begin=m,end=m+120)['tx'],400)
 def test_previous_version_migrates_once(self):
  path=self.path.with_name('old.db')
  c=sqlite3.connect(path)
  c.execute('CREATE TABLE devices(h INTEGER,mac TEXT,tx INTEGER,rx INTEGER,PRIMARY KEY(h,mac))')
  c.execute('INSERT INTO devices VALUES(?,?,70,22)',(self.now//3600,mac));c.commit();c.close()
  for _ in range(2):
   old=C.Usage(path)
   self.assertEqual(old.rollup.days(mac,self.now,7,{}),[[C.day(self.now),70,22]])
   old.db.close()
 def test_zero_gap_and_retention(self):
  self.db.rollup.sample(self.now,30,{mac:(0,0)})
  self.record(self.now-63,2000,1,80)
  self.record(self.now-15*86400,200,45)
  self.db.flush(self.now)
  z=self.read(span=600)
  self.assertEqual((z['tx'],z['minutes'],z['seconds']),(0,1,30))
  self.assertEqual(self.db.db.execute('SELECT COUNT(*) FROM device_minutes').fetchone()[0],0)
  self.assertEqual(len(self.db.rollup.days(mac,self.now,30,{})),2)
 def test_no_data_and_limits(self):
  m=self.now//60*60
  self.assertFalse(self.read(span=600)['minutes'])
  for a in [dict(span=600.),dict(span=True),dict(span=0),dict(begin=m,end=m),dict(begin=m,end=m+120),
         dict(begin=m,end=m+60,point=m-1),dict(begin=m,end=m+60,span=600),dict(begin=m-14*86400,end=m+60),dict(begin=m-1,end=m)]:
   with self.assertRaises(ValueError):self.read(**a)
 def test_five_minute_policy_does_not_follow_chart(self):
  d=C.Devices(self.db)
  for off,tx in [(-590,0),(-560,40000000),(-28,40000000),(0,40100000)]:
   d.update(self.now+off,{mac:dict(tx=tx,rx=0)})
  self.assertTrue(self.read(span=600)['tx']>40000000)
  self.assertFalse(d.choose(self.now,set()))
  self.assertFalse(d.target)

row=dict(name='Test',location='Osaka',country='Japan',id=1040,host='test.example.org',port=8080)
class Catalog(unittest.TestCase):
 def test_directory(self):
  raw=json.dumps({'servers':[row,dict(row,id='1040'),dict(row,id=-1),dict(row,id=1041,host='127.0.0.1'),dict(row,id=1042,host='--anything')]})
  rows=O.parse_directory(raw)
  self.assertEqual([r['id'] for r in rows],[1040])
  with tempfile.TemporaryDirectory() as d:
   c=O.Directory(d)
   C.save(c.file,{'wan':dict(at=101,rows=rows)})
   c=O.Directory(d)
   self.assertEqual(c.view()['wan']['count'],1)
   self.assertNotIn('host',c.lookup('wan',1040))
   self.assertFalse(c.lookup('wan',1040)['local'])
   self.assertTrue(c.lookup('wan',30852)['local'])
   self.assertFalse(c.lookup('wan',0)['local'])
   for args in [('wan',123),('system',1040),('system',True),('x',30852)]:
    with self.assertRaises(ValueError):c.lookup(*args)
   with patch.object(O.subprocess,'Popen',side_effect=OSError):
    c.run('dummy','wan',False)
   self.assertEqual(c.view()['wan']['count'],1)
   self.assertTrue(c.view()['wan']['error'])
 def test_probe_rejects_local(self):
  with patch.object(O.socket,'getaddrinfo',return_value=[(None,None,None,None,('127.0.0.1',8080))]),patch.object(O.socket,'socket') as sock:
   self.assertIsNone(O.probe(row,'system'));sock.assert_not_called()
 def test_binding_and_list(self):
  with patch.object(O,'source_ip',return_value='198.51.100.6'):
   args=O.list_args('fake','wan')
   self.assertIn('--servers',args);self.assertIn('--ip=198.51.100.6',args);self.assertNotIn('-I',args)
   self.assertNotIn('--ip=198.51.100.6',O.list_args('fake','system'))
   self.assertIn('--server-id=1040',O.test_args('fake','wan',1040))
   self.assertIn('配置读取超时',O.failure('Configuration - Timeout'))
 @unittest.skipUnless(os.name=='posix','service controller runs on the router')
 def test_require_consent_before_start(self):
  from types import SimpleNamespace
  with tempfile.TemporaryDirectory() as d:
   cust=SimpleNamespace(trial=SimpleNamespace(state=None),running=SimpleNamespace(current=None),connected=True,lastTest=0,directory=O.Directory(d))
   base=dict(kind='full',source='system',confirm=True)
   for params in [dict(node=30852),dict(node=0,confirm_full=True),dict(node=1000,confirm_full=True,confirm_region=True),
                  dict(node=30852,confirm_full=True,confirm=False),dict(node=30852,confirm_full=True,source='bad')]:
    with self.assertRaises(ValueError):G.Daemon.action(cust,'test',{**base,**params})
 def test_different_server_excluded(self):
  r=S.Tests();r.current=dict(source='system',kind='full',state='ok')
  result=dict(type='result',server=dict(id=4444,name='Test'),upload=dict(bytes=200,bandwidth=8000000),download=dict(bytes=700,bandwidth=67000000))
  with patch.object(S.shutil,'which',return_value='simulated'),patch.object(r,'exec',return_value=(0,json.dumps(result).encode(),b'')):
   self.assertEqual(r.full(30852),'partial')
   self.assertFalse(I.valid(r.current))
   self.assertEqual(r.current['actual_node'],4444)
 @unittest.skipUnless(os.name=='posix','pipe polling runs on the router')
 def test_fake_cli(self):
  job=S.Tests();job.current=dict(kind='full')
  msgs=[dict(type='testStart',server={'id':1040,'name':'Test'},interface={'externalIp':'omitted'}),
        dict(type='ping',ping={'latency':18.2,'jitter':1}),
        dict(type='download',download={'progress':1,'bytes':1234,'bandwidth':125000000}),
        dict(type='upload',upload={'progress':.25,'bytes':200,'bandwidth':11000000}),
        dict(type='result',server={'id':1040})]
  script='import sys;sys.stdout.write('+repr('\n'.join(map(json.dumps,msgs)))+')'
  code,out,err=O.stream(job,[sys.executable,'-B','-c',script],4)
  self.assertEqual((code,json.loads(out),err),(0,msgs[-1],b''))
  self.assertNotIn('omitted',str(job.current))
  self.assertEqual(job.current['actual_node'],1040)
  self.assertEqual(job.meter.result()['up'],[88.0])
  self.assertEqual(job.meter.values['down'],1000)
  self.assertEqual(job.meter.values['fraction'],.25)
  self.assertFalse(job.procs)
 @unittest.skipUnless(os.name=='posix','pipe polling runs on the router')
 def test_fake_cancel_and_timeout(self):
  job=S.Tests();job.current=dict(kind='full')
  timer=threading.Timer(.1,job.cancel);timer.start()
  try:
   with self.assertRaises(InterruptedError):O.stream(job,[sys.executable,'-B','-c','import time;time.sleep(6)'],3)
   self.assertFalse(job.procs)
  finally:timer.cancel()
  job.stop.clear()
  with self.assertRaises(ValueError):O.stream(job,[sys.executable,'-B','-c','import time;time.sleep(6)'],.05)
  self.assertFalse(job.procs)
if __name__=='__main__':unittest.main(verbosity=2)
