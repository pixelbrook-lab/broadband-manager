"""Official CLI directory and live results. List queries never start bandwidth tests."""
import time,math,json,os,re,ipaddress,selectors,shutil,socket,threading,subprocess
import concurrent.futures as cf
from pathlib import Path
from functools import partial
import core as C
from core import ensure
MODES=('wan','system')
CITIES={'Kunshan':'昆山','Seoul':'首尔','Yongin-si':'龙仁','Khabarovsk':'哈巴罗夫斯克','Sapporo':'札幌','Sanda':'三田','Osaka':'大阪','Ulaanbaatar':'乌兰巴托','Tokyo':'东京','Singapore':'新加坡','Beijing':'北京','Shanghai':'上海','Shenyang':'沈阳','Dalian':'大连','Nanjing':'南京','Tianjin':'天津','Changchun':'长春','Hong Kong':'香港','Taipei':'台北'}
COUNTRIES={'China':'中国大陆','South Korea':'韩国','Korea, Republic of':'韩国','Japan':'日本','Russia':'俄罗斯','Mongolia':'蒙古国','Taiwan':'台湾','Hong Kong':'香港','Singapore':'新加坡','United States':'美国'}
FALLBACK=dict(id=30852,name='昆山杜克大学',location='Kunshan',country='China',region='中国大陆 · 昆山',local=True,host='speedtest.dukekunshan.edu.cn',port=8080)

def clean(s,n=72):
    if not isinstance(s,str):return ''
    return re.sub(r'[\x00-\x1f\x7f<>\x60\\]', '',s).strip()[:n]
def station(row):
    if not isinstance(row,dict):return None
    i=row.get('id');host=clean(row.get('host'),255).lower()
    if isinstance(i,str) and re.fullmatch('[1-9][0-9]{0,8}',i):i=int(i)
    if type(i)!=int or not 1<=i<=999999999:return None
    port=row.get('port')
    if type(port)==str and len(port)<=5 and port.isdecimal():port=int(port)
    if type(port)!=int or not 1<=port<=65535:return None
    if not re.fullmatch(r'(?:[a-z0-9][a-z0-9-]{0,62}\.)+[a-z]{2,24}',host):return None
    name=clean(row.get('name'));country=clean(row.get('country'),40);city=clean(row.get('location'),54)
    if not name or not city or not country:return None
    local=country.lower() in ('china','cn','中国','中国大陆') and city.lower() not in ('hong kong','taipei','macau','macao','香港','台北','澳门')
    region=' · '.join(dict.fromkeys([COUNTRIES.get(country,country),CITIES.get(city,city)]))
    return dict(id=i,name='昆山杜克大学' if i==30852 else name,host=host,port=port,location=city,country=country,region=region,local=local)
def parse_directory(raw):
    try:rows=json.loads(raw)['servers']
    except (ValueError,KeyError,TypeError):raise ValueError('官方目录没有返回有效列表')
    ensure(type(rows)==list,'测速节点目录格式错误')
    out={}
    for item in rows[:100]:
        s=station(item)
        if s:out.setdefault(s['id'],s)
    ensure(out,'未取得可用的官方候选站点')
    return sorted(out.values(),key=lambda s:(not s['local'],s['region'],s['id']))[:60]
def public_rows(rows):
    return [{k:v for k,v in row.items() if k not in ('host','port')} for row in rows]
def source_ip():
    try:
        for dev in json.loads(C.run('ip','-j','-4','addr','show','dev',C.WAN,timeout=3)):
            for a in dev.get('addr_info',[]):
                if a.get('scope')=='global':
                    ip=ipaddress.IPv4Address(a.get('local',''))
                    if not (ip.is_multicast or ip.is_unspecified or ip.is_loopback or ip.is_link_local):return str(ip)
    except Exception:pass
    raise ValueError('当前宽带口没有可绑定的 IPv4 地址')
def route_args(route):
    ensure(type(route)==str and route in MODES,'测速路径无效')
    return ['--ip='+source_ip()] if route=='wan' else []
def list_args(path,route):
    return [path,'--servers','--format=json','--progress=no']+route_args(route)
def test_args(path,route,node):
    ensure(type(node)==int and 0<=node<=999999999,'测速节点编号无效')
    return [path,'--format=json','--progress=yes','--progress-update-interval=300']+route_args(route)+(['--server-id='+str(node)] if node else [])
def failure(raw,listing=False):
    low=raw.decode('utf8','ignore').lower() if isinstance(raw,bytes) else str(raw).lower()
    if 'license' in low or 'terms of use' in low:return '请先在路由器终端确认 Ookla 使用条款'
    if 'configur' in low:
        return 'Ookla 配置读取超时，请切换路径或刷新目录' if ('timeout' in low or 'timed out' in low) else 'Ookla 无法读取配置，请重新获取目录'
    if 'timeout' in low or 'timed out' in low:return '获取官方目录超时' if listing else '当前节点连接超时'
    if 'server' in low:return '官方节点目录不可用' if listing else '所选站点不可用，请刷新目录或更换站点'
    return '官方目录读取失败，保留旧列表' if listing else 'Ookla 未完成测试，建议检查节点和路径'
def probe(row,route):
    # Never accept an address from the UI or connect to local/synthetic addresses.
    try:
        if row['port'] not in (443,8080,8443):return None
        for val in socket.getaddrinfo(row['host'],row['port'],socket.AF_INET,socket.SOCK_STREAM):
            addr=ipaddress.IPv4Address(val[4][0])
            if not addr.is_global or addr.is_multicast or addr.is_reserved:continue
            with socket.socket(socket.AF_INET,socket.SOCK_STREAM) as sock:
                sock.settimeout(2.5)
                if route=='wan':sock.bind((source_ip(),0))
                start=time.monotonic();sock.connect((str(addr),row['port']))
                return round((time.monotonic()-start)*1000,1)
    except (ValueError,OSError,RuntimeError,subprocess.SubprocessError):pass
    return None

class Directory:
    def __init__(self,data):
        self.file=Path(data)/'ookla-directory.json'
        self.lock=threading.RLock()
        self.active='';self.stopping=False;self.child=None
        self.records={};self.errors={};self.last={};self.timings={};self.thread=None
        try:
            db=C.load(self.file,{})
            for path in MODES:
                v=db.get(path,{})
                if type(v.get('at'))==int and isinstance(v.get('rows'),list):
                    self.records[path]=dict(at=v['at'],rows=parse_directory(json.dumps({'servers':v['rows']})))
        except (OSError,ValueError,TypeError,AttributeError):self.records={}
    def items(self,route):
        ensure(route in MODES,'无效路径')
        items=self.records.get(route,{}).get('rows') or []
        return items if any(q['id']==30852 for q in items) else [FALLBACK]+items
    def view(self):
        with self.lock:
            output={'loading':self.active,'installed':bool(shutil.which('speedtest'))}
            for path in MODES:
                data=self.records.get(path,{})
                output[path]=dict(at=data.get('at',0),error=self.errors.get(path,''),measured=self.timings.get(path,{}),
                                  rows=public_rows(self.items(path)),count=len(data.get('rows',[])))
            return output
    def lookup(self,route,key):
        with self.lock:
            ensure(route in MODES and type(key)==int,'路径或节点格式无效')
            if key==0:return dict(id=0,name='Ookla 自动选择',region='可能跨区',local=False)
            found=next((row for row in self.items(route) if row['id']==key),None)
            ensure(found,'该节点不在当前目录，请先刷新')
            return public_rows([found])[0]
    def start(self,route,latency=False):
        ensure(type(route)==str and route in MODES,'路径无效')
        binary=shutil.which('speedtest')
        ensure(binary,'路由器未安装 Ookla CLI')
        with self.lock:
            ensure(not self.active and not self.stopping,'正在更新节点列表')
            tick=time.monotonic()
            ensure(tick-self.last.get((route,latency),-90)>=15,'两次目录操作请间隔 15 秒')
            self.active=route;self.last[route,latency]=tick;self.errors.pop(route,None)
            self.thread=threading.Thread(target=self.run,args=(binary,route,latency),daemon=True)
            self.thread.start()
        return True
    def run(self,binary,route,latency):
        try:
            if latency:
                rows=self.items(route)
                with cf.ThreadPoolExecutor(max_workers=4) as pool:
                    result=list(pool.map(partial(probe,route=route),rows))
                with self.lock:self.timings[route]=dict(at=int(time.time()),values={str(a['id']):t for a,t in zip(rows,result)})
                return
            cmd=list_args(binary,route)
            with self.lock:
                if self.stopping:return
                p=subprocess.Popen(cmd,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,
                     env=dict(os.environ,LC_ALL='C',NO_PROXY='*',no_proxy='*'),start_new_session=True)
                self.child=p
            try:out,err=p.communicate(timeout=36)
            except subprocess.TimeoutExpired:
                p.kill();p.communicate();raise ValueError('读取目录超时，请检查网络路径')
            if p.returncode:raise ValueError(failure(out+err,True))
            rows=parse_directory(out)
            with self.lock:
                if self.stopping:return
                data={**self.records,route:dict(at=int(time.time()),rows=rows)}
                C.save(self.file,data);self.records=data;self.timings.pop(route,None)
        except Exception as ex:
            with self.lock:self.errors[route]=str(ex)[:100] if type(ex)==ValueError else '无法刷新目录，仍保留上次缓存'
        finally:
            with self.lock:self.active='';self.child=None
    def stop(self):
        with self.lock:
            self.stopping=True
            if self.child and self.child.poll() is None:
                try:self.child.terminate()
                except OSError:pass

def number(v):
    return v if type(v) in (float,int) and math.isfinite(v) and v>=0 else None

def server_label(record):
    return ' · '.join(dict.fromkeys(filter(None,(clean(record.get(k)) for k in ('name','location','country')))))

def process_message(job,obj):
    # Deliberately discard external addresses, coordinates, result URLs and account fields.
    if type(obj)!=dict:return
    event=obj.get('type')
    srv=obj.get('server')
    if type(srv)==dict:
        key=srv.get('id')
        if str(key).isdecimal() and len(str(key))<=9:job.step(actual_node=int(key))
        label=server_label(srv)
        if label:job.step(server=label)
    if event=='testStart':job.step(phase='连接测速站')
    elif event=='ping':
        ping=obj.get('ping') or {}
        if type(ping)==dict:job.step(phase='节点延迟',idle=dict(mean=number(ping.get('latency')),jitter=number(ping.get('jitter')),target='测速站'))
    elif event in ('download','upload'):
        block=obj.get(event) or {};side='down' if event=='download' else 'up'
        if type(block)!=dict:return
        if job.meter.side!=side:job.step(phase=('下载' if side=='down' else '上传')+' · Ookla')
        rate=number(block.get('bandwidth'))
        if rate is not None:
            job.meter.progress(side,rate*8/1e6,number(block.get('bytes')),number(block.get('progress')))
            if block.get('progress')==1:job.meter.metrics({side:round(rate*8/1e6,3)})

def stream(job,cmd,timeout):
    job.cancelled()
    with job.lock:
        job.cancelled()
        p=subprocess.Popen(cmd,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
          env=dict(os.environ,LC_ALL='C',NO_PROXY='*',no_proxy='*'),start_new_session=True)
        job.procs.add(p)
    deadline=time.monotonic()+timeout;buf=b'';messages=[];result=b''
    try:
        with selectors.DefaultSelector() as selector:
            selector.register(p.stdout,selectors.EVENT_READ)
            while True:
                job.cancelled()
                if time.monotonic()>=deadline:raise ValueError('完整测速超时，请刷新目录或换站')
                if not selector.select(.25):continue
                part=os.read(p.stdout.fileno(),16384)
                buf+=part
                ensure(len(buf)<262144,'测速返回的单条数据过长')
                if not part:buf+=b'\n'
                while b'\n' in buf:
                    line,buf=buf.split(b'\n',1)
                    try:item=json.loads(line)
                    except (ValueError,UnicodeError):
                        if line:messages.append(line[:256])
                        continue
                    if not isinstance(item,dict):continue
                    if item.get('type')=='result':result=line
                    elif item.get('type')=='log':messages.append(str(item.get('message','')).encode()[:256])
                    else:process_message(job,item)
                messages=messages[-16:]
                if not part:break
        rc=p.wait(timeout=max(.25,deadline-time.monotonic()))
        job.cancelled()
        return rc,result,b'\n'.join(messages)
    finally:
        if p.poll() is None:p.kill();p.wait(timeout=3)
        p.stdout.close()
        with job.lock:job.procs.discard(p)

