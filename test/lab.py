"""End-to-end using unshared kernel network stacks on the target; no route to the WAN."""
import ctypes,subprocess,time,os,sys,socket,json,signal,traceback
from pathlib import Path
from core import run,DEFAULTS
import shaper as sh
def isolate():
    if ctypes.CDLL(None,use_errno=True).unshare(0x40000000)!=0:raise OSError(ctypes.get_errno())
    assert not any(k in run('ip','link','show') for k in ('pppoe-wan','eth0','br-lan','uglan'))
    run('ip','link','set','lo','up')
def call(cmd):return run(*cmd.split())
def transfer(host,rate='18M',size=None):
    args=['iperf3','-c',host,'-b',rate,'-t','3','-J','--connect-timeout','3000']
    if size=='udp':args+=['-u','-l','128']
    if size=='down':args+=['-R']
    if type(size)==int:args+=['-M',str(size)]
    s=subprocess.run(args,capture_output=True,text=True,timeout=14)
    result=json.loads(s.stdout)
    if 'error' in result:raise RuntimeError(result['error'])
    return round((result['end'].get('sum_received') or result['end']['sum'])['bits_per_second']/1e6,3)
def child(r,w):
    isolate();os.write(w,b'R');os.read(r,1)
    call('ip link set dev ugsrc address 02:01:02:03:04:05')
    call('ip link set dev ugsrc up')
    for a in ('198.18.5.2/24','192.168.77.155/24','2001:db8:11::2/64'):
        call('ip addr add '+a+' dev ugsrc'+(' nodad' if ':' in a else ''))
    os.write(w,b'S')
    while True:
        cmd=os.read(r,1)
        if not cmd or cmd==b'X':break
        try:
            host={b'4':'198.18.5.1',b'6':'2001:db8:11::1',b'L':'192.168.77.1',b's':'198.18.5.1',b't':'198.18.5.1',b'd':'198.18.5.1'}[cmd]
            result=transfer(host,'9M' if cmd==b's' else '18M',{b's':'udp',b'd':'down',b't':136}.get(cmd))
            os.write(w,str(result).encode())
        except Exception as e:os.write(w,('ERR '+str(e)[:110]).encode())
def main():
    isolate()
    sh.RUN=Path(__file__).resolve().parent/('run'+str(os.getpid()))
    sh.RUN.mkdir();sh.LEASE=sh.RUN/'lease';sh.LOCK=sh.RUN/'lock'
    x,y=os.pipe();u,v=os.pipe()
    pid=os.fork()
    if not pid:
        os.close(y);os.close(u)
        try:child(x,v)
        except Exception:traceback.print_exc()
        os._exit(0)
    os.close(x);os.close(v)
    assert os.read(u,1)==b'R'
    proc=None
    try:
        call('ip link add uglan type veth peer name ugsrc')
        call('ip link set dev uglan address 02:aa:bb:cc:dd:ee')
        call('ip link set dev uglan up')
        call('ip link set dev ugsrc netns '+str(pid))
        for a in ('198.18.5.1/24','192.168.77.1/24','2001:db8:11::1/64'):
            call('ip addr add '+a+' dev uglan'+(' nodad' if ':' in a else ''))
        os.write(y,b'R');assert os.read(u,1)==b'S'
        topo=dict(gw='02:aa:bb:cc:dd:ee',ports=['uglan'],v4=['192.168.0.0/16','10.0.0.0/8'],v6=['2001:db8:22::/64'])
        src='02:01:02:03:04:05'
        proc=subprocess.Popen(['iperf3','-s'],stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
        time.sleep(.4)
        results={}
        def check(tag,which=b'4',lo=0,hi=40):
            os.write(y,which);z=os.read(u,120).decode();print(tag,z,'Mbps',flush=True)
            results[tag]=float(z)
            if not lo<float(z)<hi: print('OUTSIDE',tag,lo,hi,flush=True)
        check('baseline',lo=10);check('small_tcp_baseline',b't',0)
        def setq(st,mac=src):
            pl=sh.intended(st,mac,DEFAULTS,topo);sh.apply(pl);assert not sh.apply(pl)
        setq(1);check('stage1',lo=8,hi=14.4)
        setq(2);check('stage2',lo=2,hi=5.6);check('v6',b'6',2,5.6);check('lan',b'L',10);check('small_udp',b's',5);check('tcp_payload_small_mss',b't',0);check('download',b'd',10)
        setq(2,'02:01:02:03:04:06');check('other',lo=10)
        setq(3);check('stage3_target',lo=1,hi=2.9)
        print('HTB',[(r['handle'],r.get('bytes')) for r in sh.js('tc','-s','-j','class','show','dev',sh.IFB)])
        setq(3,'02:01:02:03:04:06');check('stage3_shared',lo=2.8,hi=5.6)
        setq(4);check('emergency',lo=1,hi=2.9)
        assert sh.watch_once()
        assert not sh.link(sh.IFB) and not sh.LEASE.exists() and not any(q['kind']=='clsact' for q in sh.qdiscs('uglan'))
        check('watchdog_restored',lo=10)
        call('ip link add name pppoe-wan type dummy');call('ip link set pppoe-wan up')
        call('tc qdisc add dev pppoe-wan root cake bandwidth 90Mbit overhead 44')
        call('ip link add name ifb4pppoe-wan type ifb');call('ip link set ifb4pppoe-wan up')
        call('tc qdisc add dev ifb4pppoe-wan root cake bandwidth 450Mbit overhead 44')
        strict=dict(DEFAULTS,strict=1)
        sh.apply(sh.intended(4,'',strict,topo));assert sh.cake(sh.WAN)['rate']==2000
        sh.restore();assert sh.cake(sh.WAN)['rate']==90000
        sh.apply(sh.intended(4,'',strict,topo));sh.change(sh.WAN,88000);sh.restore();assert sh.cake(sh.WAN)['rate']==88000
        sh.calibrate(1100000);assert sh.cake(sh.DL)['rate']==1100000;assert sh.watch_once();assert sh.cake(sh.DL)['rate']==450000
        call('tc qdisc add dev uglan clsact')
        call('tc filter add dev uglan ingress protocol ip pref 1234 flower src_mac 02:01:02:03:04:01 action pass')
        try:setq(1);raise AssertionError('conflict silently accepted')
        except ValueError:pass
        assert sh.ingress('uglan')[0]['pref']==1234 and not sh.link(sh.IFB)
        print('strict, manual edit, calibration rollback, ingress conflict OK',flush=True)
    finally:
        os.close(y)
        if proc:proc.terminate();proc.wait(timeout=5)
        try:os.kill(pid,signal.SIGTERM)
        except ProcessLookupError:pass
        os.waitpid(pid,0)
if __name__=='__main__':main()

