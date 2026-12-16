"""On-demand tests. Fixed destinations; only constants or validated numbers reach subprocess."""
import concurrent.futures as cf, os, sys, re, json, time, signal, threading, socket, ipaddress
import subprocess, shutil, statistics
from pathlib import Path
from core import WAN,net_bytes,offset,run,ensure
import mirrors as M
import endpoints as E,ookla as O
from endpoints import UPLOADS
from meter import Meter

def validate_options(kind,profile,upload,second,direction):
    ensure(type(upload)==str and upload in UPLOADS and type(second)==str,'上传站无效')
    ensure(type(profile)==str and profile in ('normal','micro','compare'),'未知测速规格')
    if kind!='small' or direction=='down':
        ensure(profile=='normal' and upload=='duke' and not second,'当前测试不使用上传站')
    if profile!='normal':ensure(kind=='small' and direction=='up','微量预检和双站对比仅测上传')
    if profile=='compare':ensure(second in UPLOADS and second!=upload,'请选择两个不同的上传站')
    else:ensure(not second,'非双站模式只可指定一个站点')


def ping_one(name,host,size,count=4):
    out={'target':name,'size':size,'sent':count,'received':0,'mean':None,'jitter':None}
    try:
        p=subprocess.run(['ping','-I',WAN,'-c',str(count),'-W','2','-s',str(size),host],
                         capture_output=True,text=True,timeout=count+4)
        times=[float(i) for i in re.findall(r'time[=<]([\d.]+)',p.stdout)]
        out.update(received=len(times),mean=round(statistics.mean(times),2) if times else None,
                   jitter=round(statistics.pstdev(times),2) if times else None)
        if not times:out['note']='本轮未收到回包'
    except (OSError,ValueError,subprocess.TimeoutExpired):out['note']='探测超时或不支持'
    return out

def probes(family='both',depth='standard',step=None):
    ensure(family in ('both','v4','v6') and depth in ('fast','standard','deep'),'探测选项无效')
    count={'fast':2,'standard':4,'deep':8}[depth]
    if step:step(phase='检查 DNS')
    dest=[('国内 IPv4','223.5.5.5'),('国内 IPv6','2400:3200::1')]
    if family=='v4':dest=dest[:1]
    if family=='v6':dest=dest[1:]
    for r in json.loads(run('ip','-j','-4','route','show','default')) if family!='v6' else ():
        if r.get('dev')==WAN and r.get('gateway'):
            dest.insert(0,('运营商网关',str(ipaddress.IPv4Address(r['gateway']))));break
    t=time.monotonic()
    dns=False
    try:dns=bool(run('nslookup','www.baidu.com','127.0.0.1',timeout=4,allow=True).count('Address')>=2)
    except subprocess.TimeoutExpired:pass
    ms=round((time.monotonic()-t)*1000)
    with cf.ThreadPoolExecutor(max_workers=6) as pool:
        if step:step(phase='检查网关与公网' if family!='v6' else '检查 IPv6 公网',dns_ok=dns,dns_ms=ms)
        futures=[pool.submit(ping_one,n,ip,s,count) for n,ip in dest for s in [56,1400]]
        return dict(probes=[q.result() for q in futures],dns_ok=dns,dns_ms=ms)

def tcp():
    try:
        v=[l.split()[1:] for l in Path('/proc/net/snmp').read_text().splitlines() if l.startswith('Tcp:')]
        return {k:int(x) for k,x in zip(*v)}
    except Exception:return {}

def cpu():
    result={}
    for row in Path('/proc/stat').read_text().splitlines():
        a=row.split()
        if a and re.fullmatch('cpu[0-9]+',a[0]):
            v=[int(n) for n in a[1:9]]
            result[a[0]]=(sum(v),v[3]+v[4])
    return result

def peak(old):
    nxt=cpu()
    return round(max([min(100,max(0,100*(1-(nxt[k][1]-v[1])/max(1,nxt[k][0]-v[0])))) for k,v in old.items() if k in nxt] or [0]),1)

def secs():return int(time.time())
class Tests:
    def __init__(self):
        self.current=None;self.thread=None;self.meter=Meter();self.addresses={}
        self.lock=threading.RLock();self.stop=threading.Event();self.procs=set();self.pause_until={}
    def status(self):
        with self.lock:return dict(self.current) if self.current else None
    def step(self,**kv):
        with self.lock:
            self.current.update(kv)
            if 'phase' in kv:self.meter.phase(kv['phase'])
            self.meter.metrics(kv)
    def cancelled(self):
        if self.stop.is_set():raise InterruptedError('已停止测速')
    def exec(self,args,timeout=20,data=None):
        self.cancelled()
        if self.current and self.current.get('kind')=='full' and args[0]==shutil.which('speedtest'):
            return O.stream(self,args,timeout)
        if args[0]=='curl' and self.current and self.current.get('kind')=='small':
            return self.meter.transfer(self,args,timeout,data)
        with self.lock:
            self.cancelled()
            proc=subprocess.Popen(args,stdin=subprocess.PIPE if data is not None else subprocess.DEVNULL,
                stdout=subprocess.PIPE,stderr=subprocess.PIPE,start_new_session=True,
                env=dict(os.environ,LC_ALL='C',NO_PROXY='*',no_proxy='*'))
            self.procs.add(proc)
        try:
            try:out,err=proc.communicate(input=data,timeout=timeout)
            except subprocess.TimeoutExpired:
                proc.kill();proc.communicate();raise ValueError('测试超时')
            self.cancelled()
            return proc.returncode,out,err
        finally:
            with self.lock:self.procs.discard(proc)
    def cancel(self):
        with self.lock:
            self.stop.set()
            for p in self.procs:
                try:p.terminate()
                except OSError:pass
    def start(self,kind,limits,node=0,calibration=False,mirror='auto',direction='both',profile='normal',upload='duke',second='',context=None):
        ensure(not self.current,'已有测速任务')
        ensure(kind in ('probe','small','full','latency'),'未知测速类型')
        ensure(type(node)==int and ((kind!='full' and node==0) or
               (kind=='full' and (node in (0,30852) or (context or {}).get('requested',{}).get('id')==node))),'无效测速节点')
        if kind=='small':M.validate(mirror,direction)
        validate_options(kind,profile,upload,second,direction)
        self.stop.clear();self.meter=Meter();self.addresses={}
        self.current=dict(kind=kind,started=secs(),state='running',phase='准备',limits=limits,calibration=calibration,node=node)
        self.current.update(context or {})
        self.current['profile']=profile
        if kind=='small':
            self.current.update(mirror=mirror,direction=direction,mirror_failures=[],upload=upload,second=second)

        self.thread=threading.Thread(target=self.work,args=(kind,node),daemon=True)
        self.thread.start()
    def consume(self):
        if self.thread is None or self.thread.is_alive():return None
        self.thread.join(timeout=.1)
        with self.lock:
            r=self.current;self.current=None;self.thread=None
            return r
    def upload(self,n,key=None):
        key=key or (self.current or {}).get('upload','duke')
        ensure(type(key)==str and key in UPLOADS,'未知上传站')
        node=UPLOADS[key]
        # Public, purpose-built HTTPS upload services only. Never POST to a download mirror.
        host=node['host'];ip=self.addresses.get(key) or E.resolve_upload(key)
        self.addresses[key]=ip
        ensure(type(n)==int and 0<n<=7*M.MIB,'上传载荷不正确')
        cmd=['curl','-q','--noproxy','*','-sS','-4','--interface',WAN,'--http1.1',
             '--connect-timeout','5','--max-time','20','--proto','=https','--max-filesize','2048',
             '-H','Expect:','-H','Content-Type: application/octet-stream','--data-binary','@-',
             '-w','\n%{http_code}','--resolve',host+':8080:'+ip,'https://'+host+':8080/speedtest/upload.php']
        code,out,_=self.exec(cmd,23,b'\0'*n)
        status=out.strip().splitlines()[-1:]
        if status and status[0].isdigit() and status[0] not in (b'200',b'000'):
            raise ValueError('上传节点 HTTP '+status[0].decode()[:3]+'，本次上传无效')
        if code or not re.fullmatch(rb'\s*size='+str(n).encode()+rb'\s+200\s*',out):
            raise ValueError(node['name']+'未确认完整上传'+('，curl '+str(code) if code else ''))
        return n
    def measure_up(self,low=False):
        name=UPLOADS[self.current.get('upload','duke')]['name']
        self.step(phase='上传预检 · '+name)
        start=time.monotonic()
        total=self.upload(262144)
        dur=time.monotonic()-start
        if not low:
            each=min(7*M.MIB,max(128*1024,int(total/max(dur,.01)*1.8)))
            self.step(phase='上传 · '+name,warmup_bytes=total)
            start=time.monotonic()
            with cf.ThreadPoolExecutor(max_workers=4) as pool:
                jobs=[pool.submit(self.upload,each) for _ in range(4)]
                total=sum(job.result() for job in jobs)
            dur=time.monotonic()-start
        self.step(up=round(total*8e-6/max(dur,.001),3),up_bytes=total,up_sec=round(dur,3))
    def compare(self,a,b):
        results=[];self.step(server='双站对比',samples=[])
        for key in [a,b]:
            node=UPLOADS[key]
            self.cancelled();self.step(phase='对比上传 · '+node['name'])
            t=time.monotonic();item=dict(id=key,name=node['name'])
            try:
                n=self.upload(512*1024,key)
                seconds=max(.001,time.monotonic()-t)
                item.update(up=round(n*8e-6/seconds,3),bytes=n,seconds=round(seconds,3))
            except InterruptedError:raise
            except (ValueError,OSError) as e:item.update(error=str(e)[:100] if isinstance(e,ValueError) else '上传连接异常')
            results.append(item);self.step(samples=list(results))
            if item.get('up') is not None:self.meter.metrics({'up':item['up']})
        hits=[v for v in results if 'up' in v]
        if hits:
            # The headline is the last received sample, never the sum or mean of independent measurements.
            last=hits[-1]
            self.step(up=last['up'],up_name=last['name'],up_bytes=last['bytes'],up_sec=last['seconds'],
                      confirmed_bytes=sum(q['bytes'] for q in hits))
        if len(hits)!=2:self.step(detail='部分站点未确认接收，不能当成有效双站对照。')
        return 'ok' if len(hits)==2 else 'partial' if hits else 'failed'
    def limited(self,low=False):
        r=self.status() or {}
        key=r.get('mirror','auto');direction=r.get('direction','both')
        M.validate(key,direction)
        profile=r.get('profile','normal');upload=r.get('upload','duke');other=r.get('second','')
        validate_options('small',profile,upload,other,direction)
        errors=[];ok=0;sources=[]
        self.step(phase='测量空闲延迟',direction=direction,mirror=key)
        self.step(idle=ping_one('国内 IPv4','223.5.5.5',56,3))
        if profile=='compare':return self.compare(upload,other)
        if direction in ('both','down'):
            self.cancelled()
            try:
                source=M.measure(self,key,2*M.MIB if low else M.MAX_BYTES)
                sources.append(source+'下载')
                ok+=1
            except InterruptedError:raise
            except Exception as e:
                errors.append(str(e)[:136] if isinstance(e,ValueError) else '下载异常，未取得完整数据')
                sources.append(('自动选站' if key=='auto' else M.LOOKUP[key]['name'])+'下载未完成')
            self.step(server=' · '.join(sources))
        if direction in ('both','up'):
            self.cancelled();sources.append(UPLOADS[upload]['name']+'上传');self.step(server=' · '.join(sources),up_name=UPLOADS[upload]['name'])
            try:
                self.measure_up(low or profile=='micro');ok+=1
            except InterruptedError:raise
            except Exception as e:errors.append(str(e)[:100] if isinstance(e,ValueError) else '上传异常')
        if errors:self.step(detail='；'.join(errors))
        return 'ok' if not errors else 'partial' if ok else 'failed'
    def full(self,node):
        path=shutil.which('speedtest')
        ensure(path,'未安装可用的 Ookla CLI，请用小流量测速')
        src=self.current.get('source','system')
        req=self.current.get('requested') or {}
        label=req.get('name') or ('昆山杜克大学' if node==30852 else 'Ookla 自动选择')
        name=label+(' · '+str(node) if node else '')
        self.step(phase='读取 Ookla 配置',server=name)
        args=O.test_args(path,src,node)
        c,out,err=self.exec(args,112)
        if c or not out:raise ValueError(O.failure(out+err))
        try:x=json.loads(out)
        except Exception:raise ValueError('未收到可解析的完整结果')
        ensure(type(x)==dict and x.get('type')=='result','未取得完整测速结果')
        srv=x.get('server') or {}
        raw=srv.get('id');actual=int(raw) if str(raw).isdigit() and len(str(raw))<=9 else self.current.get('actual_node')
        rates={}
        for side,field in [('down','download'),('up','upload')]:
            v=x.get(field) or {}
            bw=O.number(v.get('bandwidth'));count=O.number(v.get('bytes'))
            ensure(bw is not None and count is not None,'测速结果缺少传输数据')
            rates[side]=round(bw*8/1e6,3);rates[side+'_bytes']=int(count)
            rates[side+'_latency']=O.number((v.get('latency') or {}).get('iqm'))
        self.step(server=O.server_label(srv) or name,actual_node=actual,
                  idle=dict(mean=O.number(x.get('ping',{}).get('latency')),jitter=O.number(x.get('ping',{}).get('jitter')),target='测速站'),
                  loss=O.number(x.get('packetLoss')),**rates)
        if not actual or (node and actual!=node):
            self.step(changed=True,station_mismatch=True,detail='未能核实实际站点，结果不用于基准或校准。')
            return 'partial'
        return 'ok'
    def work(self,kind,node):
        begin=net_bytes();stat=tcp();state='failed'
        try:
            self.cancelled()
            ensure(begin,'宽带接口当前未连接')
            if kind=='probe':
                self.step(phase='对照网关和公网的大小包')
                result=probes(self.current.get('family','both'),self.current.get('depth','standard'),self.step);self.step(**result)
                state='ok' if any(z['received'] for z in result['probes']) else 'failed'
            elif kind=='latency':state=E.measure(self,self.current['scope'])
            elif kind=='small':state=self.limited()
            else:state=self.full(node)
            self.cancelled()
        except BaseException as ex:
            state='cancelled' if self.stop.is_set() else 'failed'
            self.step(detail='已停止测速' if state=='cancelled' else (str(ex)[:144] if isinstance(ex,ValueError) else '测试异常 '+type(ex).__name__))
        finally:
            end=net_bytes();b=tcp()
            tx,rx=offset(end,begin)
            if begin and end and begin[2]!=end[2]:state='failed';self.step(detail='测试期间宽带重连，请重新测量')
            self.step(state=state,ended=secs(),wan_tx=tx,wan_rx=rx,trace=self.meter.result(),
                      retrans=max(0,b.get('RetransSegs',0)-stat.get('RetransSegs',0)),phase='已结束')

