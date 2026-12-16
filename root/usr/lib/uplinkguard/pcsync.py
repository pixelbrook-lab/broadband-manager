"""One-time pairing for a numeric, per-PC ledger. No access to LuCI or router command execution."""
import datetime as dt,hashlib,hmac,ipaddress,json,re,secrets,ssl,time,collections
from pathlib import Path
import core as C
from core import ensure

CLIENT_ID=re.compile(r'[0-9a-f]{24}')
KEY=re.compile(r'[0-9a-f]{64}')
PRIVATE=tuple(ipaddress.ip_network(x) for x in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16'))
MAX_PCS=8
VALID_FOR=300
def lan_info():
    result=[]
    for dev in json.loads(C.run('ip','-j','-4','addr','show','dev',C.LAN,timeout=3)):
        for v in dev.get('addr_info',[]):
            if v.get('scope')!='global' or not v.get('local'):continue
            src=ipaddress.IPv4Interface(v['local']+'/'+str(v['prefixlen']))
            if any(src.ip in nw for nw in PRIVATE):result.append(src)
    return result

def source_allowed(peer,interfaces):
    try:addr=ipaddress.IPv4Address(peer)
    except ValueError:return False
    return any(addr in p for p in PRIVATE) and any(addr in i.network and addr not in (i.ip,i.network.network_address,i.network.broadcast_address) for i in interfaces)

def https_info():
    lan=lan_info();ensure(lan,'未找到专用局域网 IPv4 地址')
    cert=C.get('uhttpd.main.cert')
    ports=[int(m[1]) for a in C.get('uhttpd.main.listen_https').split() if (m:=re.fullmatch(r'(?:[^ ]+:)?([0-9]{1,5})',a))]
    ensure(ports and cert and Path(cert).is_file(),'请先为 LuCI 启用 HTTPS')
    data=Path(cert).read_bytes()
    if b'-----BEGIN CERTIFICATE-----' in data:
        pem=re.search(br'-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----',data,re.S)
        ensure(pem,'证书格式有误')
        data=ssl.PEM_cert_to_DER_cert(pem[0].decode('ascii'))
    ensure(data[:1]==b'\x30' and len(data)>=100,'证书格式有误')
    return str(lan[0].ip),ports[0],hashlib.sha256(data).hexdigest()

def hashed(s):return hashlib.sha256(s.encode('ascii')).hexdigest()

def valid_days(rows):
    ensure(type(rows)==list and 0<len(rows)<=45,'日账数量错误')
    now=dt.date.today()
    for row in rows:
        ensure(type(row)==dict and set(row)=={'day','hours','parts'},'仅接受七类发送量和分时计数')
        ensure(isinstance(row['hours'],list) and len(row['hours'])==24,'分时数据无效')
        ensure(type(row['day'])==str,'日期无效')
        age=(now-dt.date.fromisoformat(row['day'])).days
        ensure(-1<=age<=93,'日期不在允许的窗口')
    return C.sanitize_pc({'days':rows})['days']

class Registry:
    def __init__(self,folder):
        self.folder=Path(folder)
        self.file=self.folder/'computers.json'
        self.clients=C.load(self.file,{})
        self.pending=None
        self.attempts=collections.deque(maxlen=80)
        self.last={}
        self.activity={}
    def _save(self,items):
        C.save(self.file,items)
        self.clients=items
    def _path(self,key):
        ensure(type(key)==str and CLIENT_ID.fullmatch(key),'设备编号无效')
        return self.folder/('ledger-'+key+'.json')
    def expire(self):
        if self.pending and time.monotonic()>=self.pending['deadline']:self.pending=None
    def list(self):
        self.expire()
        out=[]
        for k,z in self.clients.items():
            out.append(dict(id=k,label=z['label'],created=z['created'],revoked=not bool(z.get('hash')),
              updated=z.get('updated',0),count=z.get('count',0),seen=self.activity.get(k,0)))
        return sorted(out,key=lambda q:-q['created'])
    def issue(self,label):
        ensure(len(self.clients)<MAX_PCS,'最多保留 8 台电脑，先移除旧记录')
        ensure(type(label)==str and C.safe_name(label),'请填写电脑昵称')
        addr,port,pin=https_info()
        key=secrets.token_hex(12);proof=secrets.token_hex(32)
        self.pending=dict(key=key,label=C.safe_name(label),digest=hashed(proof),deadline=time.monotonic()+VALID_FOR)
        return dict(code=':'.join(['BM2',addr,str(port),pin,key,proof]),seconds=VALID_FOR,id=key)
    def cancel(self,key):
        if self.pending and self.pending['key']==key:self.pending=None
        return True
    def forget(self,key):
        path=self._path(key)
        ensure(key in self.clients,'找不到该电脑')
        self._save({k:v for k,v in self.clients.items() if k!=key})
        path.unlink(missing_ok=True)
        self.last.pop(key,None);self.activity.pop(key,None)
    def ledger(self,key=None):
        if key is None or key=='legacy':
            return C.load(self.folder/'pc.json',dict(days=[]))
        path=self._path(key)
        ensure(key in self.clients,'找不到该电脑')
        return C.load(path,dict(days=[]))
    def receive(self,payload):
        now=int(time.time());when=time.monotonic()
        self.expire()
        while self.attempts and self.attempts[0]<when-60:self.attempts.popleft()
        ensure(len(self.attempts)<60,'busy')
        self.attempts.append(when)
        ensure(type(payload)==dict,'denied')
        op=payload.get('op');k=payload.get('id');token=payload.get('token')
        ensure(type(k)==str and CLIENT_ID.fullmatch(k) and type(token)==str and KEY.fullmatch(token),'denied')
        keys={'op','id','token'}
        c=self.clients.get(k,{})
        authed=hmac.compare_digest(c.get('hash',''),hashed(token))
        if op=='pair':
            ensure(set(payload)==keys|{'proof'},'denied')
            if authed:return {'ok':True}
            z=self.pending
            ensure(z and not c and z['key']==k and len(self.clients)<MAX_PCS,'denied')
            proof=payload['proof']
            ensure(type(proof)==str and KEY.fullmatch(proof) and hmac.compare_digest(z['digest'],hashed(proof)),'denied')
            ensure(proof!=token,'denied')
            self._save({**self.clients,k:dict(hash=hashed(token),label=z['label'],created=now)})
            self.pending=None;self.activity[k]=now
            return dict(ok=True)
        ensure(authed and op in ('status','push','leave'),'denied')
        ensure(set(payload)==(keys|({'days'} if op=='push' else set())),'denied')
        if op=='leave':
            self._save({**self.clients,k:{**c,'hash':''}})
            self.activity.pop(k,None)
            return dict(ok=True)
        self.activity[k]=now
        if op=='status':return dict(ok=True,updated=c.get('updated',0))
        ensure(when-self.last.get(k,-100)>20,'busy')
        rows=valid_days(payload['days'])
        merged={row['day']:row for row in self.ledger(k).get('days',[])}
        for row in rows:
            # Upsert cumulative values. Missing hours must not erase a more complete day.
            prev=merged.get(row['day'])
            if prev and sum(x is not None for x in row['hours'])<sum(x is not None for x in prev['hours']):continue
            merged[row['day']]=row
        result=sorted(merged.values(),key=lambda row:row['day'])[-90:]
        C.save(self._path(k),dict(updated=now,days=result))
        self._save({**self.clients,k:{**c,'updated':now,'count':len(result)}})
        self.last[k]=when
        return dict(ok=True,updated=now,count=len(result))

