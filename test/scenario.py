"""Run the installed decision logic and real tc in a fresh, disconnected network namespace."""
import os,sys,json,time,ctypes,tempfile,subprocess
from pathlib import Path
sys.path.insert(0,os.getenv('UG_SOURCE', '/usr/lib/uplinkguard'))
import core as C
import service as G
import shaper as S
def call(v):return C.run(*v.split())
def main():
    assert ctypes.CDLL(None).unshare(0x40000000)==0
    assert 'pppoe-wan' not in call('ip link') and 'eth1' not in call('ip link')
    temp=tempfile.TemporaryDirectory(dir=Path(__file__).parent)
    p=Path(temp.name)
    for m in (G,C,S):m.RUN=p/'run';m.DATA=p/'data'
    S.LEASE=S.RUN/'qdisc.json';S.LOCK=S.RUN/'filter.lock';G.SOCK=G.RUN/'control.sock'
    G.bootstrap()
    for name in ('pppoe-wan','ifb4pppoe-wan','lab0'):
        call('ip link add name '+name+' type dummy')
        call('ip link set '+name+' up')
    call('tc qdisc add dev pppoe-wan root cake bandwidth 90Mbit overhead 44')
    call('tc qdisc add dev ifb4pppoe-wan root cake bandwidth 450Mbit overhead 44')
    C.Usage.bootstrap=lambda self,ts:None
    C.config=lambda:dict(C.DEFAULTS)
    S.topology=lambda:dict(ports=['lab0'],gw='02:01:02:03:04:05',v4=['192.168.0.0/16'],v6=[])
    g=G.Daemon();g.connected=True;t=int(time.time());g.hard=G.hardware()
    pc='02:11:22:33:44:55';nas='02:11:22:33:44:56'
    def d(x,y):
        return {pc:dict(mac=pc,name='PC',tx=x,rx=100),nas:dict(mac=nas,name='NAS',tx=y,rx=300)}
    def step(volume,lev,cap,add=0,offset=0):
        if volume:g.db.add(t//60+offset,int(volume*C.GB),0,1)
        C.save(G.RUN/'watch',time.monotonic())
        g.host.last=t+add
        g.manage(t+add,True)
        g.publish(t+add)
        s=C.load(G.RUN/'status.json')
        print('level',s['stage'],'cap',s['plan'].get('bulk',0),'global',s['plan'].get('whole',0),'error',s['problem'])
        assert not s['problem'] and s['stage']==lev and s['plan'].get('bulk',0)==cap
        return s
    g.host.update(t-60,d(1000,1000))
    g.host.update(t,d(150000000,10000000))
    step(1,0,0);step(5,0,0)
    a=step(2.15,1,12000);assert a['target']==pc and S.cake(S.IFB)['rate']==12000
    C.save(G.RUN/'watch',time.monotonic()-80)
    g.manage(t,True)
    assert g.error and not g.applied and not S.link(S.IFB)
    C.save(G.RUN/'watch',time.monotonic())
    g.manage(t,True)
    assert S.cake(S.IFB)['rate']==12000
    g.action('pass',dict(mac=pc,minutes=15))
    assert not g.applied and not S.link(S.IFB)
    g.action('pass',dict(mac=pc,minutes=0))
    assert S.cake(S.IFB)['rate']==12000
    g.action('device',dict(mac=pc,daily=9,name='主力机',cap=6000,exempt=0))
    assert S.cake(S.IFB)['rate']==6000
    g.action('device',dict(mac=pc,exempt=1));assert not g.applied and not S.link(S.IFB)
    g.action('device',dict(mac=pc,exempt=0))
    step(10,2,4000);s=step(17,3,4000)
    assert s['plan']['target']==2000 and s['plan']['all'] and S.cake(S.WAN)['rate']==90000
    step(5,4,2000)
    g.cfg['strict']=1
    step(0,4,0);assert S.cake(S.WAN)['rate']==2000 and not S.link(S.IFB)
    g.cfg['enabled']=0;step(0,0,0)
    assert S.cake(S.WAN)['rate']==90000 and not S.link(S.IFB)
    g.cfg['enabled']=1;step(0,4,0)
    g.db.recent.clear()
    step(0,4,0,1);step(0,3,2000,601);step(0,3,2000,602);step(0,2,4000,1202)
    assert S.cake(S.WAN)['rate']==90000
    step(0,2,4000,1203);step(0,1,12000,1803);step(0,1,12000,1804);step(0,0,0,2404)
    assert not S.link(S.IFB) and not S.LEASE.exists()
    g.close();temp.cleanup()
    print('PASS integrated policy, actual qdisc enforcement, single exemption, temporary release, strict/soft, schedule, recovery')
if __name__=='__main__':main()

