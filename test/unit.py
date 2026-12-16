from pathlib import Path
import unittest,sys,os,tempfile,json,datetime as dt,contextlib,time,copy,importlib
from unittest import mock
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'root/usr/lib/uplinkguard'))
import core as C
class Tests(unittest.TestCase):
 def setUp(self):
  self.cfg=dict(C.DEFAULTS)
  self.t=int(time.time())//60*60
  self.tmp=tempfile.TemporaryDirectory()
  self.addCleanup(self.tmp.cleanup)
  self.file=Path(self.tmp.name)/'usage.db'
  self.db=C.Usage(self.file)
 def tearDown(self):self.db.db.close()
 def test_borders(self):
  for x,y in [([0,0,0,0],0),([7.999,17.9,34.999,155],0),([8,8,8,8],1),([0,18,20,20],2),([10,26,35,35],3),([10,26,40,48],4)]:
   self.assertEqual(C.classify(self.cfg,[int(i*1e9) for i in x]),y)
 def test_warning(self):
  for r in ((6,0,0,0),(0,0,20,0),(0,0,0,150)):self.assertTrue(C.warning(self.cfg,[e*C.GB for e in r]))
 def test_hysteresis(self):
  p=C.Policy();cfg=self.cfg
  for sec,z,rv in [(1,[0,0,41,55],4),(120,[0,0,36,55],4),(121,[0,0,34,55],4),(700,[0,0,34,55],4),(721,[0,0,34,55],3),(722,[0,0,15,55],3),(725,[0,0,31,55],3),(735,[0,0,20,55],3),(1335,[0,0,20,55],2),(1336,[0,0,41,55],4)]:
   self.assertEqual(p.tick(sec,cfg,[i*C.GB for i in z]),rv)
  self.assertEqual(p.tick(1360,dict(cfg,enabled=0),[40*C.GB]*4),0)
 def test_busy(self):
  p=C.Policy(2)
  for t in [1,120,700]:self.assertEqual(p.tick(t,self.cfg,[0]*4,3900),2)
  self.assertEqual(p.tick(702,self.cfg,[0]*4,2),2)
  self.assertEqual(p.tick(1302,self.cfg,[0]*4,1),1)
 def test_valid(self):
  self.assertEqual(C.parse_config({k:str(v) for k,v in self.cfg.items()}),self.cfg)
  for z in ({'strict':2},{'name':1},{'hour':100},{'budget':35},{'cooldown':0},{'hour':5.1},{'hour':'3;foo'},{'rate2':100},{'emergency':9999},{'enabled':False},{'plan_up':-1}):
   with self.assertRaises(ValueError):C.parse_config(z)
 def test_window(self):
  for n in [0,1,59,60,359,360,1439,1440,10079,10080]:
   self.db.add(self.t//60-n,1000000000,22,50)
  self.assertEqual(self.db.totals(self.t),[3*C.GB,5*C.GB,7*C.GB,9*C.GB])
  self.db.flush(self.t)
  self.db.db.close();self.db=C.Usage(self.file)
  self.assertEqual(self.db.totals(self.t),[3*C.GB,5*C.GB,7*C.GB,9*C.GB])
 def test_reset_reconnect(self):
  d,t=self.db,self.t
  d.record(t,[12000,13000,'a'])
  d.record(t+5,[16000,17000,'a'])
  d.record(t+10,None)
  d.record(t+15,[8000,7000,'b'])
  self.assertEqual(d.totals(t+15)[0],12000)
  d.flush(t+15);d.db.close();self.db=C.Usage(self.file)
  self.db.record(t+25,[11100,8700,'b'])
  self.assertEqual(self.db.totals(t+25)[0],15100)
  self.db.record(t+35,[50000,53000,'c'])
  self.assertEqual(self.db.totals(t+35)[0],65100)
  self.db.record(t+40,[3000,0,'c'])
  self.assertEqual(self.db.totals(t+40)[0],68100)
 def test_ring(self):
  for i in range(380):
   self.db.add(self.t//60-i*1440,3000,300,60)
   self.db.device(self.t-i*86400,'a',10,11)
  self.db.flush(self.t)
  self.assertEqual(len(self.db.history(self.t,365)),365)
  self.assertEqual(len(self.db.history(self.t,90)),90)
  self.assertEqual(self.db.db.execute('select count(*) from hourly').fetchone()[0],181)
  self.assertEqual(self.db.db.execute('select count(*) from devices').fetchone()[0],181)
 def test_midnight(self):
  midnight=int(time.mktime(dt.date.today().timetuple()))
  self.db.add(midnight//60-1,900,5,50);self.db.add(midnight//60,600,10,60)
  self.assertEqual(self.db.totals(midnight)[0],1500)
  self.db.flush(midnight+60)
  self.assertEqual(len(self.db.history(midnight+60)),2)
 def test_pc(self):
  x=dict(days=[dict(day='2026-12-01',parts=[2]*7,hours=[1]*14+[0]*10)])
  self.assertEqual(C.sanitize_pc(x)['days'][0]['gb'],14)
  for v in [dict(days=[]),dict(days=x['days']*2),dict(days=[dict(day='invalid',parts=[2]*7)]),dict(days=[dict(day='2026-12-01',parts=[-1]*7)])]:
   with self.assertRaises(ValueError):C.sanitize_pc(v)
 def test_devices(self):
  d=C.Devices(self.db);t=self.t
  a,b='02:00:11:22:33:44','02:00:11:22:33:45'
  def sample(x,y):return {a:dict(tx=x,rx=50),b:dict(tx=y,rx=50)}
  d.update(t,sample(900,100000));self.assertFalse(d.choose(t,{}))
  d.update(t+60,sample(5000900,2100000));self.assertEqual(d.choose(t+60,set()),a)
  self.assertEqual(d.choose(t+61,{a}),'')
  self.assertEqual(d.choose(t+61,set()),a)
  self.assertFalse(d.choose(t+300,set()))
  self.db.flush(t+61)
  self.assertEqual(self.db.device_sums(t+61)[a][0],5000000)
 def test_counter_rollback(self):
  d=C.Devices(self.db);t=self.t
  mac='02:11:22:33:44:55';d.update(t,{mac:{'tx':1200000000,'rx':9}})
  d.update(t+30,{mac:{'tx':500000,'rx':10}});self.assertEqual(d.shares[mac],0)
  self.assertFalse(C.valid_mac('ff:ff:ff:ff:ff:ff'));self.assertFalse(C.valid_mac('00:00:00:00:00:00'))
 def test_name(self):
  self.assertNotIn('<',C.safe_name('<a href="/">hello</a>'))
  self.assertEqual(len(C.safe_name('安'*90)),30)
 @mock.patch('mirrors.resolve',return_value='192.0.2.1')
 def test_speed(self,_dns):
  import speed
  obj=speed.Tests();obj.current={}
  def stub(args,timeout=5,data=None):
   if 'speedtest' in args[0]:return 0,json.dumps({'type':'result','server':dict(id=30852,name='Test',country='CN'),'download':dict(bytes=8000000,bandwidth=90000000),'upload':dict(bytes=9000000,bandwidth=11000000)}).encode(),b''
   if data:return 0,('size=%d\n200'%len(data)).encode(),b''
   return 0,('206 '+str(int(args[args.index('--range')+1][2:])+1)).encode(),b''
  obj.exec=stub
  with mock.patch('speed.shutil.which',return_value='/usr/bin/speedtest'):
   self.assertEqual(obj.full(30852),'ok')
   self.assertEqual(obj.current['down'],720);self.assertEqual(obj.current['up'],88)
  self.assertEqual(obj.upload(2000),2000)
  obj.exec=lambda *kw:(0,b'size=30\n200',b'')
  with self.assertRaises(ValueError):obj.upload(500)
  obj.exec=lambda *kw:(0,b'size=30\n403',b'')
  with self.assertRaisesRegex(ValueError,'403'):obj.upload(30)
  with self.assertRaises(ValueError):obj.upload(7*1024**2+1)

import mirrors as M
import speed
class MirrorTests(unittest.TestCase):
 def setUp(self):
  self.job=speed.Tests();self.job.current=dict(kind='small',mirror='auto',direction='both')
  self.calls=[];self.sizes=[];self.paths=[]
  self.job.exec=self.reply
  for func,v in [('speed.ping_one',dict(mean=11,jitter=1)),('mirrors.resolve','203.0.113.7')]:
   p=mock.patch(func,return_value=v);p.start();self.addCleanup(p.stop)
 def tearDown(self):
  self.assertFalse(any(q.exists() for q in self.paths))
 def reply(self,args,timeout=20,data=None,code=0,status=206,total=19500000,body=None,reported=None,span=None):
  self.assertIn('--noproxy',args);self.assertNotIn('-L',args);self.assertNotIn('-k',args)
  self.assertEqual(args[args.index('--interface')+1],C.WAN)
  if data is not None:
    self.assertIn('--data-binary',args);self.assertEqual(args[-1],'https://speedtest.dukekunshan.edu.cn:8080/speedtest/upload.php')
    self.calls.append(('up',len(data)));return 0,('size=%d\n200'%len(data)).encode(),b''
  self.assertNotIn('--data-binary',args);self.assertIn('--resolve',args)
  n=int(args[args.index('--range')+1][2:])+1
  self.assertEqual(n,int(args[args.index('--max-filesize')+1]))
  file=Path(args[args.index('-o')+1]);self.paths.append(file)
  self.calls.append(('down',n));self.sizes.append(args[-1])
  if body is None:body=b'\x1f\x8b\x08'
  with open(file,'wb') as f:
    f.write(body);f.truncate(n if reported is None else reported)
  count=n if reported is None else reported
  if span is None:span=f'0-{n-1}/{total}'
  out=f'HTTP/1.1 {status} Partial Content\r\nContent-Range: bytes {span}\r\n\r\n\nUG-STAT {status:03d} {count}'.encode()
  return code,out,b''
 def test_range(self):
  self.assertEqual(M.retrieve(self.reply,'pku',3000),3000)
  self.assertTrue(self.sizes[0].endswith('mirrors.pku.edu.cn/debian/ls-lR.gz'))
  for n in [0,-1,True,8388609]:
    with self.assertRaises(ValueError):M.retrieve(self.reply,'pku',n)
 def test_reject_wrong_content_and_error(self):
  for opts,reason in [(dict(status=429,reported=17),'429'),(dict(status=301),'301'),(dict(status=200),'分段'),(dict(status=403),'403'),(dict(span='1-1024/16000'),'分段'),(dict(span='0-1023/300'),'分段'),(dict(body=b'<html>'),'预期'),(dict(reported=19),'收齐'),(dict(code=28,reported=246),'超时'),(dict(status=0,code=60,reported=0),'证书')]:
    with self.subTest(opts=opts):
     with self.assertRaisesRegex(M.Problem,reason) as ctx:M.retrieve(lambda *args:self.reply(*args,**opts),'ustc',1024)
     self.assertEqual(ctx.exception.count,opts.get('reported',1024))
  with self.assertRaisesRegex(M.Problem,'响应'):M.retrieve(lambda *a:(0,b'',b''),'tencent',4096)
  with self.assertRaises(M.Problem):M.retrieve(mock.Mock(side_effect=ValueError('timeout')),'pku',1024)
 def test_catalog(self):
  self.assertGreaterEqual(len(M.LOOKUP),20)
  self.assertEqual(len(M.LOOKUP),len(set(q['host'] for q in M.LOOKUP.values())))
  self.assertTrue(set(M.LOOKUP)==set(M.PRIORITY))
  for name,meta in M.LOOKUP.items():
   self.assertRegex(name,r'^[a-z]+$');self.assertRegex(meta['host'],r'^[a-z0-9.-]+$')
   self.assertIn(meta['mib'],(1,2,8))
   M.validate(name,'down')
  for key in [None,[],True,42,{},'https://example.invalid','../','auto ','','file:///aaa']:
    with self.assertRaises(ValueError):M.validate(key,'up')
  for direction in ['post','',[],{},None,1]:
    with self.assertRaises(ValueError):M.validate('auto',direction)
 def test_serial_dl(self):
  self.assertEqual(self.job.limited(),'ok')
  self.assertEqual([n for d,n in self.calls if d=='down'],[8388608])
  self.assertLess(sum(n for d,n in self.calls if d=='up'),29*1024**2)
  self.assertEqual(len(self.calls),6)
  self.assertIn('昆山杜克',self.job.current['server'])
 def test_upload_only(self):
  self.job.current.update(mirror='sau',direction='up')
  self.assertEqual(self.job.limited(),'ok')
  self.assertTrue(all(d=='up' for d,n in self.calls))
  self.assertNotIn('down',self.job.current)
 def test_down_only_and_caps(self):
  for site,cap in [('sau',8),('aliyun',2)]:
   self.job.current=dict(mirror=site,direction='down');self.calls=[]
   self.assertEqual(self.job.limited(),'ok')
   self.assertEqual(self.calls,[('down',cap*M.MIB)])
   self.assertEqual(self.job.current['down_id'],site);self.assertNotIn('up',self.job.current)
 def test_strict_manual(self):
  self.job.current.update(mirror='ustc',direction='down')
  self.job.exec=lambda *x:self.reply(*x,status=429,reported=275)
  self.assertEqual(self.job.limited(),'failed')
  self.assertEqual(len(self.calls),1);self.assertIn('429',self.job.current['detail'])
  self.assertEqual(M.candidates('ustc',self.job.pause_until,0),['ustc'])
  self.assertNotIn('down',self.job.current)
 def test_budget_switch(self):
  self.job.current.update(direction='down')
  def get(*a):
   if not self.calls:return self.reply(*a,code=28,reported=2*M.MIB)
   return self.reply(*a)
  self.job.exec=get
  self.assertEqual(self.job.limited(),'ok')
  self.assertEqual(self.calls,[('down',8*M.MIB),('down',6*M.MIB)])
  r=self.job.current
  self.assertEqual(r['down_id'],M.PRIORITY[1]);self.assertEqual(r['down_total_bytes'],8*M.MIB)
  self.assertEqual(r['down_bytes'],6*M.MIB)
  self.assertEqual(r['mirror_failures'][0]['bytes'],2*M.MIB)
  self.assertNotIn(M.PRIORITY[0],M.candidates('auto',self.job.pause_until,time.monotonic()))
  self.assertIn(M.PRIORITY[0],M.candidates('auto',self.job.pause_until,time.monotonic()+901))
 def test_retry_limits(self):
  for amount,attempts in [(0,3),(7*M.MIB+1,1),(8*M.MIB,1),(3*M.MIB,3)]:
   self.job.current=dict(mirror='auto',direction='down');self.calls=[];self.job.pause_until={}
   self.job.exec=lambda *x:self.reply(*x,code=28,reported=min(amount,int(x[0][x[0].index('--max-filesize')+1])))
   self.assertEqual(self.job.limited(),'failed')
   self.assertEqual(len(self.calls),attempts)
   self.assertLessEqual(self.job.current['down_total_bytes'],M.MAX_BYTES)
  self.job.pause_until={i:time.monotonic()+60 for i in M.LOOKUP}
  self.assertRaisesRegex(ValueError,'冷却',M.measure,self.job,'auto')
 def test_partials(self):
  self.job.upload=mock.Mock(side_effect=ValueError('no receipt'))
  self.assertEqual(self.job.limited(),'partial')
  self.assertIn('down',self.job.current);self.assertNotIn('up',self.job.current)
  self.job.current=dict(direction='both',mirror='ustc')
  self.job.upload=lambda n:n
  with mock.patch('mirrors.retrieve',side_effect=M.Problem('HTTP 404')):
   self.assertEqual(self.job.limited(),'partial')
   self.assertIn('up',self.job.current);self.assertNotIn('down',self.job.current)
 def test_stop(self):
  self.job.exec=mock.Mock(side_effect=InterruptedError('stop'))
  with self.assertRaises(InterruptedError):self.job.limited()
  self.assertEqual(self.job.exec.call_count,1)
  self.assertFalse(self.job.pause_until)
class DNSTests(unittest.TestCase):
 def test_public_only(self):
  for addr in ['198.18.0.99','192.168.77.1','0.0.0.0','127.0.0.1','100.64.0.1','224.0.0.1','169.254.1.2','10.0.0.1','255.255.255.255']:
    with mock.patch('mirrors.socket.getaddrinfo',return_value=[(None,None,None,None,(addr,443))]):
     with self.assertRaises(M.Problem):M.resolve('test.invalid')
  with mock.patch('mirrors.socket.getaddrinfo',return_value=[(None,None,None,None,('114.114.114.114',443))]):
    self.assertEqual(M.resolve('test.invalid'),'114.114.114.114')
if __name__=='__main__':unittest.main(verbosity=2)
