"""Only manage our private IFB and filters. WAN changes are conditional leases."""
import os,json,math,time,subprocess,fcntl,contextlib,ipaddress
from pathlib import Path
from core import run,save,load,RUN,WAN,LAN,IFACE,valid_mac,ensure
IFB='ifbuguard0'
DL=('ifb4'+WAN)[:15]
LEASE=RUN/'qdisc.json'
LOCK=RUN/'filter.lock'
FIRST=47300
TAG='7d30:'
def js(*cmd,missing=False):
    return json.loads(run(*cmd,allow=missing) or '[]')
def link(name):
    found=js('ip','-j','-d','link','show','dev',name,missing=True)
    return found[0] if found else {}
def qdiscs(name):
    return js('tc','-j','qdisc','show','dev',name)
def ingress(name,hook='ingress'):
    return js('tc','-j','filter','show','dev',name,hook)
def cake(dev):
    if not link(dev):return {}
    q=next((q for q in qdiscs(dev) if q.get('root') and q['kind']=='cake'),None)
    if not q:return {}
    return dict(handle=q['handle'],rate=round(q['options'].get('bandwidth',0)/125))
def change(dev,kbit):
    ensure(dev in (WAN,DL),'忽略未知接口')
    ensure(500<=kbit<=10000000,'带宽无效')
    run('tc','qdisc','change','dev',dev,'root','cake','bandwidth',str(kbit)+'kbit')
    ensure(abs(cake(dev).get('rate',-1)-kbit)<2,'队列速度读回不匹配')
@contextlib.contextmanager
def locked():
    RUN.mkdir(exist_ok=True,mode=0o700)
    with open(LOCK,'a+b') as f:
        fcntl.flock(f,fcntl.LOCK_EX)
        try:yield
        finally:fcntl.flock(f,fcntl.LOCK_UN)

def topology():
    gw=link(LAN).get('address','')
    ensure(valid_mac(gw),'找不到局域网桥')
    paths=Path('/sys/class/net')/LAN/'brif'
    ports=sorted(p.name for p in paths.iterdir() if IFACE.fullmatch(p.name) and p.name!=WAN and (Path('/sys/class/net')/p.name/'carrier').read_text().strip()=='1')
    ensure(ports,'没有活动的局域网端口')
    local4={'10.0.0.0/8','172.16.0.0/12','192.168.0.0/16','127.0.0.0/8','169.254.0.0/16','224.0.0.0/4','255.255.255.255/32','100.64.0.0/10'}
    local6=set()
    for item in js('ip','-j','addr','show'):
        for a in item.get('addr_info',[]):
            if a.get('scope')!='global' or not a.get('local'):continue
            addr=ipaddress.ip_address(a['local'])
            if addr.version==4:
                if addr in ipaddress.ip_network('198.18.0.0/15'):continue
                if not any(addr in ipaddress.ip_network(x) for x in local4):
                    local4.add(str(addr)+'/32')
            elif addr in ipaddress.ip_network('2000::/3'):
                mask=a['prefixlen'] if item['ifname']==LAN else 128
                local6.add(str(ipaddress.ip_network((addr,mask),strict=False)))
    return dict(gw=gw,ports=ports,v4=sorted(local4),v6=sorted(local6))

def intended(stage,mac,cfg,topo=None):
    if not cfg['enabled'] or not stage:return {}
    if mac:ensure(valid_mac(mac),'设备标识无效')
    strict=bool(cfg['strict'])
    target=0;whole=0;bulk=0
    if stage in (1,2):
        if not mac:return {}
        bulk=cfg['rate1' if stage==1 else 'rate2']
    elif stage==3:
        if strict:
            whole=cfg['group']
            if mac:bulk=cfg['rate3']
        else:
            bulk=cfg['group']
            if mac:target=cfg['rate3']
    elif stage==4:
        mac=''
        if strict:whole=cfg['emergency']
        else:bulk=cfg['emergency']
    if not mac:target=0
    return dict(bulk=bulk,mac=mac,target=target,whole=whole,all=bool(stage>=3 and not strict),
                topo=(topo or topology()) if bulk else {})

def create_ifb(plan,state):
    ensure(not link(IFB),'保留同名的非本插件设备')
    run('ip','link','add','name',IFB,'type','ifb')
    idx=link(IFB)['ifindex']
    state['dev']=idx;save(LEASE,state)
    run('ip','link','set','dev',IFB,'up')
    total=plan['bulk'];top=plan['target']
    if not top:
        run('tc','qdisc','add','dev',IFB,'root','handle',TAG,'cake','bandwidth',str(total)+'kbit','besteffort','flows','split-gso','rtt','65ms')
        ensure(cake(IFB).get('rate')==total,'IFB 带宽未生效')
    else:
        run('tc','qdisc','add','dev',IFB,'root','handle',TAG,'htb','default','20')
        def addclass(parent,suffix,rate,cap):
            run('tc','class','add','dev',IFB,'parent',TAG+parent,'classid',TAG+suffix,
                'htb','rate',str(rate)+'kbit','ceil',str(cap)+'kbit','burst','16k','cburst','16k')
        addclass('','1',total,total)
        share=min(top,max(1,total//2))
        addclass('1','10',share,top);addclass('1','20',total-share,total)
        for x in ('10','20'):
            run('tc','qdisc','add','dev',IFB,'parent',TAG+x,'fq_codel','limit','256')
        run('tc','filter','add','dev',IFB,'parent',TAG,'protocol','all','pref','1',
            'flower','src_mac',plan['mac'],'classid',TAG+'10')
        classes={x.get('handle'):x.get('ceil',0) for x in js('tc','-j','class','show','dev',IFB)}
        ensure(classes.get(TAG+'10')==top*125 and classes.get(TAG+'1')==total*125,'设备限速未生效')

def attach(plan,state):
    top=plan['topo']
    for dev in top['ports']:
        ensure(IFACE.fullmatch(dev) and dev not in (WAN,IFB,DL),'端口不适合限速')
        current=link(dev)
        q={i['kind'] for i in qdiscs(dev)}
        ensure('ingress' not in q,'存在其他入口队列，未覆盖')
        if 'clsact' in q:ensure(not ingress(dev),'已有入口规则，停止接管')
        saved=dict(idx=current['ifindex'],owned='clsact' not in q,filters=[])
        state['ports'][dev]=saved;save(LEASE,state)
        if saved['owned']:run('tc','qdisc','add','dev',dev,'clsact')
        def add(proto,*args):
            pref=FIRST+len(saved['filters'])
            ensure(pref<FIRST+200,'本地路由过多')
            saved['filters'].append([proto,pref]);save(LEASE,state)
            run('tc','filter','add','dev',dev,'ingress','protocol',proto,'pref',str(pref),*args)
        # IPv4 total length and IPv6 payload length. Do not match ACK flags alone:
        # virtually all TCP uploads also set ACK. L2 gateway match keeps LAN copies off this path.
        add('ip','u32','match','u8','0','0xff','at','2','action','pass')
        add('ipv6','u32','match','u8','0','0xff','at','4','action','pass')
        for proto,nets in [('ip',top['v4']),('ipv6',top['v6'])]:
            for prefix in nets:add(proto,'flower','skip_hw','dst_ip',prefix,'action','pass')
        for proto in ('ip','ipv6'):
            parts=['flower','skip_hw','dst_mac',top['gw']]
            if not plan['all']:parts+=['src_mac',plan['mac']]
            if proto=='ipv6':parts+=['dst_ip','2000::/3']
            add(proto,*parts,'action','mirred','egress','redirect','dev',IFB)
        active=ingress(dev)
        ensure(len({int(x['pref']) for x in active if 'pref' in x})==len(saved['filters']),'入口规则未完整生效')

def restore_locked():
    state=load(LEASE,{})
    if not state:return
    for name,r in state.get('cake',{}).items():
        cur=cake(name)
        if cur.get('handle')==r['handle'] and cur.get('rate')==r['set']:
            change(name,r['old'])
        # A changed handle or an administrator's different rate belongs to somebody else.
    for dev,d in state.get('ports',{}).items():
        if link(dev).get('ifindex')!=d['idx']:continue
        if 'clsact' not in [q.get('kind') for q in qdiscs(dev)]:continue
        current={(o.get('protocol'),o.get('pref')) for o in ingress(dev)}
        for proto,pref in reversed(d['filters']):
            if (proto,pref) in current and FIRST<=pref<FIRST+200:
                run('tc','filter','del','dev',dev,'ingress','protocol',proto,'pref',str(pref))
        if d['owned'] and not ingress(dev) and not ingress(dev,'egress'):
            run('tc','qdisc','del','dev',dev,'clsact')
    own=link(IFB) if state.get('dev') else {}
    if own.get('ifindex')==state.get('dev') and own.get('linkinfo',{}).get('info_kind')=='ifb':
        run('ip','link','del','dev',IFB)
    LEASE.unlink(missing_ok=True)

def restore():
    with locked():restore_locked()
def lease_rate(state,name,kbit,only_lower=True):
    cur=cake(name)
    ensure(cur.get('rate',0)>0,'未找到可接管的 CAKE 队列')
    if only_lower and kbit>=cur['rate']:return
    if kbit==cur['rate']:return
    state['cake'][name]=dict(handle=cur['handle'],old=cur['rate'],set=kbit)
    save(LEASE,state)
    change(name,kbit)

def verify(plan,lease):
    if not plan:return not lease
    if not lease or plan!=lease.get('plan'):return False
    if plan.get('bulk'):
        if link(IFB).get('ifindex')!=lease.get('dev'):return False
        if not any(x.get('handle')==TAG for x in qdiscs(IFB)):return False
        if set(lease.get('ports',{}))!=set(plan['topo']['ports']):return False
        for dev,d in lease['ports'].items():
            if link(dev).get('ifindex')!=d['idx']:return False
            found={(q.get('protocol'),q.get('pref')) for q in ingress(dev)}
            if any(tuple(k) not in found for k in d['filters']):return False
    for dev,r in lease.get('cake',{}).items():
        cur=cake(dev)
        if cur.get('handle')!=r['handle'] or cur.get('rate')!=r['set']:return False
    return True

def apply(plan):
    with locked():
        old=load(LEASE,{})
        if verify(plan,old):return False
        restore_locked()
        if not plan:return True
        state=dict(plan=plan,cake={},ports={})
        save(LEASE,state)
        try:
            if plan.get('bulk'):
                create_ifb(plan,state)
                attach(plan,state)
            if plan.get('whole'):lease_rate(state,WAN,plan['whole'])
            ensure(verify(plan,state),'限速规则未通过复核')
        except Exception:
            restore_locked()
            raise
        return True

def calibrate(down):
    # Only lift the old download ceiling. The WAN upload limiter and DNS always stay in place.
    with locked():
        ensure(not LEASE.exists(),'保护已在生效，不能校准')
        base=cake(DL).get('rate',0)
        ensure(0<base<down,'下载上限无需临时提高')
        state=dict(plan={'calibrate':down},cake={},ports={},until=int(time.time())+145)
        save(LEASE,state)
        try:lease_rate(state,DL,down,False)
        except Exception:
            restore_locked();raise

def watch_once():
    lease=load(LEASE,{})
    if not lease:return False
    heart=load(RUN/'heart',0)
    if lease.get('deadline',float('inf'))<=time.monotonic() or time.monotonic()-heart>40 or heart<=0 or time.monotonic()<heart or lease.get('until',time.time()+1)<=time.time():
        with locked():
            if load(LEASE,{})==lease:
                restore_locked()
                save(RUN/'recovered',int(time.time()))
                return True
    return False

