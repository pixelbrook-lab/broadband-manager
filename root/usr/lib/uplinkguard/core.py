"""Uplink Guard. Local, byte-based accounting; no external reporting."""
import hashlib,collections, contextlib, datetime as dt, ipaddress, json, math, os, re, socket
import sqlite3, subprocess, tempfile, time
from pathlib import Path

import accounting

VERSION='2.2.0-1'
RUN=Path('/tmp/uplinkguard')
DATA=Path('/etc/uplinkguard')
def interface(name,default):
    if os.name!='posix' or not Path('/etc/openwrt_release').exists():return default
    try:
        info=json.loads(subprocess.check_output(['ubus','call','network.interface.'+name,'status'],timeout=2,stderr=subprocess.DEVNULL))
        v=info.get('l3_device') or info.get('device') or ''
        return v if re.fullmatch(r'[A-Za-z0-9_.-]{1,15}',v) else default
    except Exception:return default
WAN=interface('wan','pppoe-wan')
LAN=interface('lan','br-lan')
GB=10**9
SLOTS=(60,360,1440,10080)
MAC=re.compile(r'^[0-9a-f]{2}(?::[0-9a-f]{2}){5}$')
IFACE=re.compile('^[A-Za-z0-9_.-]{1,15}$')
DEFAULTS=dict(enabled=1,strict=0,hour=8,six=18,day=35,budget=40,week=150,
              rate1=12000,rate2=4000,rate3=2000,group=4000,emergency=2000,
              cooldown=10,plan_down=500,plan_up=100)
BOUNDS=dict(enabled=(0,1),strict=(0,1),hour=(2,100),six=(4,300),day=(6,500),budget=(8,1000),
            week=(20,5000),rate1=(1000,1000000),rate2=(500,1000000),rate3=(500,1000000),
            group=(1000,1000000),emergency=(500,1000000),cooldown=(2,60),
            plan_down=(10,10000),plan_up=(1,10000))
def valid_mac(s):
    return isinstance(s,str) and bool(MAC.fullmatch(s)) and s!='00:00:00:00:00:00' and not int(s[:2],16)&1

def ensure(cond,message):
    if not cond: raise ValueError(message)

def run(*args,timeout=5,allow=False,stdin=None):
    p=subprocess.run([str(x) for x in args],text=True,encoding='utf8',errors='replace',
                     capture_output=True,timeout=timeout,input=stdin)
    if p.returncode and not allow:
        raise RuntimeError(str(args[0])+' 执行失败 '+(p.stderr.strip() or str(p.returncode))[:140])
    return p.stdout.strip() if not p.returncode else ''

def get(key):
    return run('uci','-q','get',key,allow=True)
def parse_config(values):
    ensure(type(values)==dict and set(values)<=set(DEFAULTS),'配置字段不识别')
    z=dict(DEFAULTS)
    for k,x in values.items():
        if type(x)==str and x.isdecimal(): x=int(x)
        lo,hi=BOUNDS[k]
        ensure(type(x)==int and lo<=x<=hi, k+' 范围 '+str(lo)+'–'+str(hi))
        z[k]=x
    ensure(z['hour']<z['six']<z['day']<z['budget']<=z['week'],'用量门槛必须逐级增加')
    ensure(z['rate1']>=z['rate2']>=z['rate3']>=z['emergency'] and z['group']>=z['rate3'] and z['rate2']>=z['group'],'速率需逐级下降，三级总上限不能低于单机值')
    return z

def config():
    lines=run('uci','-q','show','uplinkguard.main').splitlines()
    kv={k.split('.')[-1]:v.strip("'") for k,v in (x.split('=',1) for x in lines if '=' in x) if k.count('.')==2}
    ensure('enabled' in kv,'缺少配置')
    return parse_config(kv)

def atomic(path,buf):
    path=Path(path)
    path.parent.mkdir(parents=True,exist_ok=True,mode=0o700)
    fd,name=tempfile.mkstemp(dir=path.parent,prefix='._ug')
    try:
        with os.fdopen(fd,'wb') as w:w.write(buf)
        os.replace(name,path)
    finally:
        if os.path.exists(name):os.unlink(name)
def save(path,obj):
    atomic(path,json.dumps(obj,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode())
def load(path,alt=None):
    try:return json.loads(Path(path).read_bytes())
    except FileNotFoundError:return alt

def save_config(cfg):
    cfg=parse_config(cfg)
    path=Path('/etc/config/uplinkguard')
    ensure(not run('uci','-q','changes','uplinkguard',allow=True),'请先处理未提交的 UCI 更改')
    backup=path.read_bytes()
    prefix="config guard 'main'\n"
    text=prefix+''.join("\toption %s '%d'\n"%(k,v) for k,v in cfg.items())
    atomic(DATA/'last-good.conf',backup)
    try:
        atomic(path,text.encode())
        ensure(config()==cfg,'保存后读回不一致')
    except Exception:
        atomic(path,backup)
        raise
    return cfg

def now_str(ts):
    return time.strftime('%Y-%m-%d %H:%M:%S',time.localtime(ts))
def day(ts):return now_str(ts)[:10]
def net_bytes(dev=WAN):
    folder=Path('/sys/class/net')/dev
    try:
        return [int((folder/'statistics'/f'{x}_bytes').read_text()) for x in ('tx','rx')]+[
            (folder/'ifindex').read_text().strip()+'-'+Path('/proc/sys/kernel/random/boot_id').read_text().strip()]
    except (FileNotFoundError,OSError,ValueError):return None

def offset(new,old):
    if not old or not new:return (0,0)
    return tuple(new[k] if new[2]!=old[2] or new[k]<old[k] else new[k]-old[k] for k in (0,1))

class Usage:
    def __init__(self,file):
        self.db=sqlite3.connect(str(file),timeout=4)
        self.db.row_factory=sqlite3.Row
        self.db.execute('PRAGMA journal_mode=WAL')
        self.db.execute('PRAGMA synchronous=NORMAL')
        self.db.execute('PRAGMA wal_autocheckpoint=128')
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS uplink_peaks(m INTEGER PRIMARY KEY,value REAL NOT NULL,at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS traffic(m INTEGER PRIMARY KEY,tx INTEGER,rx INTEGER,seconds INTEGER);
        CREATE TABLE IF NOT EXISTS hourly(h INTEGER PRIMARY KEY,tx INTEGER,rx INTEGER,seconds INTEGER);
        CREATE TABLE IF NOT EXISTS daily(d TEXT PRIMARY KEY,tx INTEGER,rx INTEGER,seconds INTEGER);
        CREATE TABLE IF NOT EXISTS devices(h INTEGER,mac TEXT,tx INTEGER,rx INTEGER,PRIMARY KEY(h,mac));
        CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,ts INTEGER,kind TEXT,detail TEXT);
        CREATE TABLE IF NOT EXISTS info(k TEXT PRIMARY KEY,v TEXT);
        CREATE TABLE IF NOT EXISTS tests(ts INTEGER PRIMARY KEY,body TEXT);
        """)
        self.rollup=accounting.Rollup(self.db)
        self.peaks={}
        self.buf=collections.defaultdict(lambda:[0,0,0]);self.hostbuf=collections.defaultdict(lambda:[0,0])
        self.recent={a[0]:a[1] for a in self.db.execute('select m,tx from traffic where m>=?',(int(time.time())//60-10100,))}
        self.minutes=set(self.recent)
        self.last=self.read('checkpoint')
        self.origin=self.read('origin',int(time.time()))
        self.last_flush=0;self.prune=0
    def read(self,k,default=None):
        v=self.db.execute('SELECT v FROM info WHERE k=?',(k,)).fetchone()
        return json.loads(v[0]) if v else default
    def put(self,k,v):
        self.db.execute('REPLACE INTO info VALUES (?,?)',(k,json.dumps(v,separators=(',',':'))))
    def log(self,kind,text,ts=None):
        with self.db:
            self.db.execute('INSERT INTO events(ts,kind,detail) VALUES(?,?,?)',(int(ts or time.time()),kind,str(text)[:240]))
    def logs(self):
        return [dict(a) for a in self.db.execute('select ts,kind,detail from events order by id desc limit 60')]
    def add(self,m,tx,rx,sec):
        b=self.buf[m];b[0]+=int(tx);b[1]+=int(rx);b[2]+=int(sec)
        self.recent[m]=self.recent.get(m,0)+int(tx);self.minutes.add(m)
    def record(self,ts,net,elapsed=5):
        ts=int(ts);prev=self.last
        if not net:return 0,0,''
        self.last=[ts,*net]
        if not prev:return 0,0,''
        gap=ts-prev[0];reset=prev[3]!=net[2] or prev[1]>net[0] or prev[2]>net[1]
        if gap<0 or gap>86400:return 0,0,'时钟或采集间隔异常，重新建立基线'
        tx,rx=offset(net,prev[1:])
        msg='接口计数重置，保留原有滚动记录' if reset else ''
        if gap>90:
            msg='采集中断 %d 秒，差值计入重连时刻，历史存在缺口'%gap
        secs=min(gap,int(max(1,elapsed)+1)) if gap>90 else gap
        self.add(ts//60,tx,rx,secs)
        return tx,rx,msg
    def totals(self,ts):
        m=int(ts)//60
        return [sum(v for k,v in self.recent.items() if m-n<k<=m) for n in SLOTS]
    def coverage(self,ts):
        m=int(ts)//60
        return [sum(1 for k in self.minutes if m-n<k<=m) for n in SLOTS]
    def peak(self,ts,rate):
        if not isinstance(rate,(int,float)) or not math.isfinite(rate) or rate<0:return
        m=int(ts)//60
        if m not in self.peaks or self.peaks[m][0]<rate:self.peaks[m]=(rate,int(ts))
    def device(self,ts,key,tx,rx):
        b=self.hostbuf[(int(ts)//3600,key)];b[0]+=tx;b[1]+=rx
    def flush(self,ts,extra=None):
        with self.db:
            self.db.executemany('INSERT INTO uplink_peaks VALUES(?,?,?) ON CONFLICT(m) DO UPDATE SET value=excluded.value,at=excluded.at WHERE excluded.value>uplink_peaks.value',[(k,*v) for k,v in self.peaks.items()])
            for m,(tx,rx,s) in self.buf.items():
                for table,col,k in (('traffic','m',m),('hourly','h',m//60),('daily','d',day(m*60))):
                    self.db.execute('INSERT INTO '+table+' VALUES(?,?,?,?) ON CONFLICT('+col+') DO UPDATE SET tx=tx+excluded.tx,rx=rx+excluded.rx,seconds=seconds+excluded.seconds',(k,tx,rx,s))
            self.db.executemany('INSERT INTO devices VALUES(?,?,?,?) ON CONFLICT(h,mac) DO UPDATE SET tx=tx+excluded.tx,rx=rx+excluded.rx',[(h,k,*v) for (h,k),v in self.hostbuf.items()])
            self.rollup.write(self.hostbuf)
            self.put('checkpoint',self.last);self.put('origin',self.origin)
            for k,v in (extra or {}).items():self.put(k,v)
            if ts-self.prune>=3600:
                for table,col,cut in [('uplink_peaks','m',int(ts)//60-30*1440),('traffic','m',int(ts)//60-30*1440),('hourly','h',int(ts)//3600-180*24),('devices','h',int(ts)//3600-180*24),('daily','d',day(ts-366*86400)),('events','ts',ts-366*86400),('tests','ts',ts-366*86400)]:
                    self.db.execute('delete from '+table+' where '+col+'<?',(cut,))
                self.rollup.prune(ts)
                self.prune=ts
        self.rollup.clear();self.peaks.clear();self.buf.clear();self.hostbuf.clear();self.last_flush=ts
        self.recent={k:v for k,v in self.recent.items() if k>=int(ts)//60-10100}
        self.minutes=set(self.recent)
    def graph(self,ts):
        now=int(ts)//60;h=now//60
        by={r[0]:list(r[1:]) for r in self.db.execute('select h,tx,rx,seconds from hourly where h between ? and ?',(h-23,h))}
        for key,r in self.buf.items():
            q=by.setdefault(key//60,[0,0,0])
            for i in range(3):q[i]+=r[i]
        return [[time.strftime('%m-%d %H',time.localtime(k*3600)),*by.get(k,[0,0,0])] for k in range(h-23,h+1)]
    def history(self,ts,span=30):
        ensure(span in (7,30,90,365),'无效日期范围')
        return [list(r) for r in self.db.execute('select d,tx,rx,seconds from daily where d>=? order by d',(day(ts-(span-1)*86400),))]
    def history_hours(self,date):
        t=int(time.mktime(time.strptime(date,'%Y-%m-%d')))//3600
        return [list(r) for r in self.db.execute('select h,tx,rx,seconds from hourly where h>=? and h<? order by h',(t,t+24))]
    def device_sums(self,ts):
        h=int(ts)//3600
        return {r[0]:[r[1],r[2]] for r in self.db.execute('select mac,sum(tx),sum(rx) from devices where h between ? and ? group by mac',(h-23,h))}
    def append_test(self,r):
        with self.db:self.db.execute('REPLACE INTO tests VALUES(?,?)',(r['started'],json.dumps(r,ensure_ascii=False)))
    def tests(self,n=60):
        return [json.loads(a[0]) for a in self.db.execute('select body from tests order by ts desc limit ?',(n,))]
    def latest_upload(self):
        for row in self.db.execute('SELECT body FROM tests ORDER BY ts DESC'):
            v=json.loads(row[0])
            if v.get('state') in ('ok','partial') and v.get('up') is not None and v.get('direction')!='down' and not v.get('changed'):
                return v
        return None
    def recent_hours(self,now,span=24):
        return [list(v) for v in self.db.execute('SELECT h,tx,rx,seconds FROM hourly WHERE h>=? ORDER BY h',(now//3600-span+1,))]

    def bootstrap(self,ts):
        # Trusted local rollups only. Never use a VPS total as a home's WAN counter.
        if self.read('initialized') or self.recent:return
        self.put('initialized',1);self.db.commit()
        base=Path('/etc/komari/data')
        if not (base/'metrics.db').is_file():return
        nic=run('uci','-q','show','komari_agent',allow=True)
        if not re.search(r"\.include_nics='"+re.escape(WAN)+"'$",nic,re.M):return
        def ro(name):
            db=sqlite3.connect('file:'+str(base/name)+'?mode=ro',uri=True,timeout=2)
            db.execute('pragma query_only=on');return db
        with contextlib.closing(ro('komari.db')) as k:
            rows=k.execute("select uuid from clients where os like 'iStoreOS%'").fetchall()
        if len(rows)!=1:return
        with contextlib.closing(ro('metrics.db')) as q:
            data=q.execute("""select s.metric_name,t.resolution_milli,r.bucket_milli,cast(r.sum as integer) from metric_series s join metric_rollups r on r.series_id=s.id join metric_resolutions t on t.id=r.resolution_id where s.entity_id=? and s.metric_name in ('traffic.up','traffic.down') and r.bucket_milli>=? order by t.resolution_milli,r.bucket_milli""",(rows[0][0],int(ts-86400)*1000)).fetchall()
        bins={};now=int(ts)//60
        for key,res,b,n in data:
            if res not in (60000,300000) or n<0:continue
            m=b//60000;length=res//60000
            if m+length>now:continue
            for i in range(length):
                cell=bins.setdefault(m+i,{})
                if key not in cell:cell[key]=n//length+int(i<n%length)
        valid={m:o for m,o in bins.items() if len(o)==2}
        if not valid or max(valid)<now-25:return
        for m,o in valid.items():self.add(m,o['traffic.up'],o['traffic.down'],60)
        self.origin=min(valid)*60;self.flush(ts)
        self.log('启动','从本机 Komari 续入 %d 分钟公网历史，5 分钟记录按分钟平均拆分'%len(valid))


def classify(cfg,total):
    a,b,c,d=[v/GB for v in total]
    if c>=cfg['budget']:return 4
    if c>=cfg['day']:return 3
    if b>=cfg['six']:return 2
    if a>=cfg['hour']:return 1
    return 0

def warning(cfg,z):
    return bool(z[0]>=cfg['hour']*.75*GB or z[2]>=cfg['budget']*.5*GB or z[3]>=cfg['week']*GB)

def exit_line(cfg,level):
    return (0,cfg['hour']*.5,cfg['six']*2/3,cfg['day']*6/7,cfg['budget']*.9)[level]

def rollback_index(l):return (0,0,1,2,2)[l]
class Policy:
    def __init__(self,old=None):
        self.stage=max(0,min(4,int(old or 0)));self.since=0
    def tick(self,now,cfg,totals,measured=0):
        want=classify(cfg,totals)
        if not cfg['enabled']:
            self.stage=0;self.since=0
        elif want>=self.stage:
            self.stage=want;self.since=0
        else:
            x=totals[rollback_index(self.stage)]/GB
            if x>=exit_line(cfg,self.stage) or (self.stage<=2 and measured>=(cfg['rate1'] if self.stage==1 else cfg['rate2'])*.88):
                self.since=0
            elif not self.since:self.since=now
            elif now-self.since>=cfg['cooldown']*60:
                self.stage=max(want,self.stage-1);self.since=0
        return self.stage

def safe_name(s):
    return re.sub(r'[^a-zA-Z0-9_\u4e00-\u9fff .·()+-]','',str(s))[:30].strip()
def names():
    out={}
    try:
        for line in Path('/tmp/dhcp.leases').read_text(errors='replace').splitlines():
            f=line.split()
            if len(f)>=4 and valid_mac(f[1].lower()) and f[3]!='*':out[f[1].lower()]=safe_name(f[3])
    except OSError:pass
    return out

def local_networks():
    try:
        items=json.loads(run('ip','-j','addr','show',timeout=2))
        local={v['local'] for i in items for v in i.get('addr_info',[]) if 'local' in v}
        wg=[]
        for i in items:
            if not i.get('ifname','').startswith('wg'):continue
            for v in i.get('addr_info',[]):
                if v.get('local') and v.get('prefixlen',0)>0:
                    wg.append(ipaddress.ip_interface(str(v['local'])+'/'+str(v['prefixlen'])).network)
        return local,wg
    except Exception:return set(),[]

class HostSnapshot(dict):
    """Keep the identity of the accounting scope separate from customer data."""
    scope=None

def hosts(period=None):
    args=['nlbw','-c','json','-g','mac,ip','-o','-tx_bytes']
    if period:args+=['-t',period]
    z=json.loads(run(*args,timeout=5));out=HostSnapshot();dhcp=names();local,wg=local_networks();labels=load(DATA/'aliases.json',{})
    ensure(local,'无法确认接口分组，暂停更新设备统计')
    scope=['v2-wg-first',sorted(local),sorted(map(str,wg))]
    out.scope=hashlib.sha256(json.dumps(scope).encode('ascii')).hexdigest()
    for row in z['data']:
        a=dict(zip(z['columns'],row));mac=a['mac'].lower();ip=a['ip']
        if wg and any(ipaddress.ip_address(ip) in nw for nw in wg):key='wg'
        elif not valid_mac(mac) or ip in local:key='local'
        else:key=mac
        item=out.setdefault(key,dict(mac=key,name='',ip='',tx=0,rx=0))
        if '.' in ip and ':' not in ip and not item['ip']:item['ip']=ip
        item['tx']+=max(0,a['tx_bytes']);item['rx']+=max(0,a['rx_bytes'])
    for key,a in out.items():
        name=dhcp.get(key,'');lower=name.lower()
        if 'xiaomi' in lower:name='小米手机'
        if 'ipad' in lower:name='iPad'
        a['name']=({'wg':'WireGuard','local':'路由器及未归类'}.get(key)
                   or safe_name(labels.get(key,''))
                   or name or a['ip'] or '设备 '+key[-5:])
    return out

class Devices:
    def __init__(self,db):
        self.db=db;self.current={};self.prev={};self.start=0;self.activity=collections.deque()
        self.target='';self.chosen=0;self.last=0;self.shares={};self.error=''
        self.scope=db.read('hostscope') if db else None
    def sample(self,ts):
        try:
            snap=hosts()
            self.update(ts,snap)
            self.error=''
        except Exception as e:
            self.error='设备统计暂不可用：'+type(e).__name__
            if ts-self.last>150:self.target='';self.shares={}
    def update(self,ts,snap):
        old=self.prev
        if not self.last and self.db:self.last,old=self.db.read('hostlast',[0,{}])
        epoch=getattr(snap,'scope',None)
        if epoch is not None and epoch!=self.scope:
            # IP or VPN grouping changed. Historical counters are not fresh transfer.
            old={};self.activity.clear();self.target='';self.chosen=0;self.scope=epoch
        cur={k:[d['tx'],d['rx']] for k,d in snap.items()}
        dtsec=ts-self.last
        if old and 0<dtsec<900:
            delta={}
            for k,(tx,rx) in cur.items():
                if k in old:
                    a,b=old[k]
                    if day(ts)[:7]!=day(self.last)[:7]:a=b=0
                    delta[k]=(max(0,tx-a),max(0,rx-b))
                    if self.db and any(delta[k]):self.db.device(ts,k,*delta[k])
            if self.db:self.db.rollup.sample(ts,dtsec,delta)
            self.activity.append((ts,dtsec,delta))
        self.prev=cur;self.last=ts;self.current=snap
        while self.activity and ts-self.activity[0][0]>=300:self.activity.popleft()
        self.shares=collections.Counter()
        for _,_,ds in self.activity:
            for k,(tx,_) in ds.items():self.shares[k]+=tx
    def choose(self,ts,skip):
        # Act only on a recent, identifiable dominant source. Never penalize a device solely for last month's volume.
        top=self.shares.most_common(1) if self.shares else []
        key,amount=top[0] if top else ('',0)
        if ts-self.last>120 or not valid_mac(key) or amount<2_000_000 or amount<sum(self.shares.values())*.50 or key in skip:
            key=''
        if self.target in skip or ts-self.last>120:self.target=''
        if key and key!=self.target and self.target and ts-self.chosen<90 and self.shares.get(self.target,0)>=2_000_000:
            key=self.target
        if key!=self.target:self.target=key;self.chosen=ts
        return key
    def display(self,ts):
        acc=self.db.device_sums(ts) if self.db else {}
        seconds=sum(v[1] for v in self.activity)
        items=[]
        for k,r in self.current.items():
            recent=self.shares.get(k,0)
            items.append(dict(r,recent=recent,recent_rx=sum(a.get(k,(0,0))[1] for _,_,a in self.activity),rate=round(8*recent/max(1,seconds)/1e6,3),day=acc.get(k,[0,0])[0],day_rx=acc.get(k,[0,0])[1]))
        return sorted(items,key=lambda a:-a['tx'])[:80]

def sanitize_pc(data):
    ensure(type(data)==dict and type(data.get('days'))==list and len(data['days'])<=92,'电脑统计格式错误')
    out=[];seen=set()
    for item in data['days']:
        ensure(type(item)==dict,'日期记录无效')
        key=item.get('day')
        ensure(type(key)==str and len(key)==10 and key not in seen and str(dt.date.fromisoformat(key))==key,'日期无效')
        vals=item.get('parts');hours=item.get('hours',[])
        ensure(isinstance(vals,list) and len(vals)==7 and all(type(n)==int and 0<=n<=10**14 for n in vals),'程序统计无效')
        ensure(type(hours)==list and len(hours) in (0,24) and all(n is None or type(n)==int and 0<=n<=10**14 for n in hours),'分时数据无效')
        if hours:ensure(sum(v or 0 for v in hours)==sum(vals),'小时合计与日账不符')
        out.append(dict(day=key,parts=vals,hours=hours,gb=sum(vals)));seen.add(key)
    ensure(out,'未收到电脑数据')
    return dict(days=sorted(out,key=lambda a:a['day']),updated=int(time.time()))

