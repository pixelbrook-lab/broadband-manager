"""Regression tests for sampling, historical rollups, progress and station selection."""
import datetime as dt,sys,unittest,tempfile,time,json,os,subprocess,threading
from pathlib import Path
from unittest import mock
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'root/usr/lib/uplinkguard'))
import core as C, speed as S, meter, trends, endpoints as E, mirrors as M

class Buckets(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
  self.path=Path(self.tmp.name)/'data.db';self.db=C.Usage(self.path)
  self.now=int(time.time())//60*60+50;self.m=self.now//60
 def tearDown(self):self.db.db.close()
 def add(self,i,rate,sec=60):
  self.db.add(self.m-i,int(125000*sec*rate),100,sec)
 def test_periods(self):
  for i in range(10080):self.add(i,2)
  self.db.flush(self.now)
  for span,count in [(3600,60),(21600,120),(86400,144),(259200,144),(604800,168)]:
   z=trends.series(self.db,self.now,span)
   self.assertEqual(len(z['points']),count);self.assertEqual(z['covered'],span//60)
   self.assertEqual(z['mean'],2);self.assertEqual(z['bytes'],250000*span)
   self.assertIsNone(z['peak']);self.assertEqual(z['minuteMax'],2)
  self.assertEqual(trends.series(self.db,self.now,86400)['bytes'],self.db.totals(self.now)[2])
 def test_no_invented_peaks(self):
  self.add(4,10);self.add(2,0);self.add(0,1,30)
  z=trends.series(self.db,self.now,3600)
  self.assertIsNone(z['peak']);self.assertIsNone(z['points'][-2][1]);self.assertEqual(z['points'][-3][1],0)
  self.assertEqual(z['covered'],3);self.assertAlmostEqual(z['mean'],(600+30)/150)
  self.assertEqual(z['points'][-1][1],1.0)
 def test_preserve_spike(self):
  self.add(0,1,30);self.db.peak(self.now-4,86.442)
  self.db.peak(self.now-1,3);self.db.flush(self.now)
  self.db.peak(self.now,7);self.db.flush(self.now)
  self.db.db.close();self.db=C.Usage(self.path)
  z=trends.series(self.db,self.now,604800)
  self.assertEqual(z['peak'],86.442);self.assertEqual(z['peakAt'],self.now-4)
  self.assertEqual(z['peakMinutes'],1);self.assertEqual(z['covered'],1)
  self.assertIsNone(z['points'][0][1]);self.assertTrue(z['points'][-1][1]>0)
  self.db.peak(self.now,96)
  self.assertEqual(trends.series(self.db,self.now,3600)['peak'],96)
 def test_mixed_and_gaps(self):
  self.add(2,3);self.db.flush(self.now);self.add(2,1);self.add(0,3,0)
  z=trends.series(self.db,self.now,3600)
  self.assertEqual(z['points'][-3][1],2);self.assertIsNone(z['points'][-1][1])
  for invalid in (600,0,-3,True,'86400',None,[],10000000000):
   self.assertRaises(ValueError,trends.series,self.db,self.now,invalid)
 def test_empty(self):
  z=trends.series(self.db,self.now,86400)
  self.assertEqual(z['covered'],0);self.assertIsNone(z['mean']);self.assertIsNone(z['minuteMax'])
  self.assertFalse(any(r[1]!=None for r in z['points']))
class Meter(unittest.TestCase):
 def test_progress(self):
  a=b'IGNORE\n\r 50 1M 0 0 50  512k  0 186k    0   0     0 142k\r'
  self.assertEqual(meter.transferred(a,'up'),524288)
  self.assertEqual(meter.transferred(a,'down'),0)
  self.assertEqual(meter.curl_number(b'2.1M'),int(2.1*2**20))
  self.assertIsNone(meter.curl_number(b'--'))
  self.assertEqual(meter.transferred(b'error','up'),0)
 def test_trace_is_bounded(self):
  m=meter.Meter();m.phase('上传 · 测试')
  for j in range(100):m.metrics(dict(up=1+j/5))
  pkt=m.public(dict(phase='上传',started=100,kind='small'))
  self.assertEqual(pkt['side'],'up');self.assertEqual(len(pkt['trace']['up']),36)
  self.assertEqual(pkt['rate'],20.8);self.assertNotIn('token',pkt)
  m.phase('下载 · 测试');self.assertEqual(m.side,'down');self.assertIsNone(m.current)
 def test_node_counts(self):
  self.assertEqual(len(M.LOOKUP),28);self.assertEqual(len(E.UPLOADS),6)
  for node,n in [('zju',1),('netease',8),('ctyun',8),('hust',1),('aliyun',2)]:
   self.assertEqual(M.LOOKUP[node]['mib'],n)
  self.assertFalse(set(q['host'] for q in E.UPLOADS.values())&set(q['host'] for q in M.LOOKUP.values()))
 def test_latency(self):
  j=S.Tests();j.current={'kind':'latency'}
  with mock.patch.object(E,'one',side_effect=lambda job,k,scope:None if k=='twf' else 45):
   self.assertEqual(E.measure(j,'up'),'ok');self.assertEqual(len(j.current['node_times']),6)
   self.assertIsNone(j.current['node_times']['twf'])
  j.stop.set()
  self.assertRaises(InterruptedError,E.measure,j,'up')
 def test_secure_doh(self):
  with mock.patch('mirrors.resolve',side_effect=M.Problem('test')),mock.patch('endpoints.subprocess.run',return_value=mock.Mock(stdout=b'{"Answer":[{"type":1,"data":"127.0.0.1"}]}')) as p:
   self.assertRaises(M.Problem,E.resolve_upload,'duke')
   self.assertFalse(p.called)
   self.assertRaises(M.Problem,E.resolve_upload,'hgc')
   self.assertEqual(p.call_count,2)
   self.assertRaises(KeyError,E.resolve_upload,'https://bad.invalid')
 def test_only_named_combinations(self):
  for k in E.UPLOADS:
   for j in E.UPLOADS:
    if j==k:self.assertRaises(ValueError,S.validate_options,'small','compare',k,j,'up')
    else:S.validate_options('small','compare',k,j,'up')
if __name__=='__main__':unittest.main(verbosity=2)
