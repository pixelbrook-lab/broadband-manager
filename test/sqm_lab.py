"""Run on iStoreOS only. All traffic changes are inside an unshared network namespace.
A private UCI copy and a synthetic queue are used. No interface restart or WAN access.
"""
import os,sys,ctypes,time,tempfile,hashlib,subprocess
from pathlib import Path
sys.path.insert(0,os.getenv('UG_SOURCE',str(Path(__file__).resolve().parent)))
import core as C,shaper as S,queues as Q

def main():
 original=Path('/etc/config/sqm').read_bytes()
 assert ctypes.CDLL(None).unshare(0x40000000)==0
 assert S.WAN not in C.run('ip','link') and S.DL not in C.run('ip','link')
 with tempfile.TemporaryDirectory(dir=Path(__file__).parent) as tmp:
  root=Path(tmp)
  C.RUN=S.RUN=root/'run';C.DATA=S.DATA=root/'data'
  S.LEASE=S.RUN/'qdisc.json';S.LOCK=S.RUN/'filter.lock'
  cfg=root/'etc';cfg.mkdir();delta=root/'changes';delta.mkdir()
  Q.CONFIG=cfg/'sqm'
  Q.CONFIG.write_text("config queue 'lab'\n option enabled '1'\n option interface '"+S.WAN+"'\n option qdisc 'cake'\n option download '450000'\n option upload '90000'\n option overhead '35'\n")
  def run(*args,**kw):
   if args[0]=='uci' and '-c' not in args:args=['uci','-c',str(cfg),'-P',str(delta),*args[1:]]
   return old(*args,**kw)
  old=C.run;C.run=run
  for dev,rate in [(S.WAN,'90'),(S.DL,'450')]:
   run('ip','link','add','name',dev,'type','dummy')
   run('ip','link','set',dev,'up')
   run('tc','qdisc','add','dev',dev,'root','cake','bandwidth',rate+'Mbit')
  q=Q.Trial()
  request=dict(download=515000,upload=83000,confirm=True)
  def rates(d,u):assert S.cake(S.WAN)['rate']==u and S.cake(S.DL)['rate']==d
  def ensure_config(d,u):
   a=Q.read();assert a['upload']==u and a['download']==d and run('uci','get','sqm.lab.overhead')=='35'
  rates(450000,90000);ensure_config(450000,90000)
  q.start(request);rates(515000,83000);ensure_config(450000,90000)
  q.cancel();rates(450000,90000)
  print('cancel: restored')
  trial=q.start(request)
  C.save(S.RUN/'heart',time.monotonic())
  z=C.load(S.LEASE);z['deadline']=time.monotonic()-1;C.save(S.LEASE,z)
  assert S.watch_once()
  assert not q.active()
  q.cancel();rates(450000,90000);ensure_config(450000,90000)
  print('watchdog: restored')
  q.start(request)
  S.change(S.WAN,65000)
  assert not q.active()
  q.cancel();rates(450000,65000)
  S.change(S.WAN,90000);rates(450000,90000)
  print('externally changed bandwidth preserved')
  trial=q.start(request)
  prior=Q.CONFIG.read_bytes()
  Q.CONFIG.write_bytes(prior+b'# changed by someone else\n')
  try:q.confirm(trial['id'])
  except ValueError:pass
  else:raise AssertionError('failed to reject external configuration')
  assert Q.CONFIG.read_bytes()==prior+b'# changed by someone else\n'
  rates(450000,90000)
  trial=q.start(request)
  q.confirm(trial['id']);rates(515000,83000);ensure_config(515000,83000)
  assert not S.LEASE.exists()
  assert Path('/etc/config/sqm').read_bytes()==original
  print('confirmed: runtime and staged UCI agree, untouched router config verified')
if __name__=='__main__':main()
