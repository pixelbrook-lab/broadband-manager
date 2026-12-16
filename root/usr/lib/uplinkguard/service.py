"""Single-writer service. RPC is restricted to a local root socket and named LuCI methods."""
import sys,os,time,json,sqlite3,contextlib,errno,signal,socket,stat,traceback,subprocess,fcntl,base64,collections
from pathlib import Path
import core as C
from core import DATA,RUN,WAN,ensure,save,load,run
import shaper as S
import speed as SPEED
import trends,ookla as O
import mirrors as M
import insights as I, pcsync as PC, queues as Q
SOCK=RUN/'control.sock'
stopping=False

def private_dir(path):
    path.mkdir(mode=0o700,parents=True,exist_ok=True)
    check=path.lstat()
    ensure(stat.S_ISDIR(check.st_mode) and check.st_uid==os.geteuid(),'运行目录不安全')
    path.chmod(0o700)
def eh(e):
    if isinstance(e,(ValueError,RuntimeError)):return str(e)[:180]
    return type(e).__name__

def bootstrap():
    os.umask(0o077)
    os.environ['LC_ALL']='C'
    os.environ['PATH']='/usr/sbin:/usr/bin:/sbin:/bin'
    private_dir(RUN);private_dir(DATA)

def lockfile(name):
    f=open(RUN/name,'a+b')
    fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)
    return f
def terminate(*_):
    global stopping
    stopping=True

def qrate(n):
    try:return S.cake(n).get('rate')
    except Exception:return None

def linkrate(dev):
    try:return max(0,int(Path('/sys/class/net',dev,'speed').read_text()))
    except (OSError,ValueError):return None

def hardware():
    up=qrate(WAN);down=qrate(S.DL)
    try:
        nic=C.get('network.wan.device')
        lan=sorted([(x.name,linkrate(x.name)) for x in (Path('/sys/class/net')/C.LAN/'brif').iterdir()])
        wan=linkrate(nic) if C.IFACE.fullmatch(nic) else None
    except Exception:nic='';lan=[];wan=None
    return dict(upload=up,download=down,wan=wan,lan=lan,nic=nic)

def sysstate():
    free=0
    with contextlib.suppress(Exception):free=os.statvfs(str(DATA)).f_bavail*os.statvfs(str(DATA)).f_frsize
    return dict(free=free,load=round(os.getloadavg()[0],2),cores=os.cpu_count() or 1)

def validate_prefs(p):
    ensure(type(p)==dict,'参数错误')
    key=p.get('mac')
    ensure(C.valid_mac(key),'只能设置已识别的局域网设备')
    vals={k:p.get(k,0) for k in ('exempt','daily','cap')}
    for k,lo,hi in [('exempt',0,1),('daily',0,1000),('cap',0,1000000)]:
        ensure(type(vals[k])==int and lo<=vals[k]<=hi,'设备参数无效')
    ensure(vals['cap']==0 or vals['cap']>=500,'单机限速至少 0.5 Mbps')
    vals['name']=C.safe_name(p.get('name',''))
    return key,vals

class Daemon:
    def __init__(self):
        self.db=C.Usage(DATA/'usage.db')
        ts=int(time.time())
        try:self.db.bootstrap(ts)
        except Exception as ex:self.db.log('记录','未导入旧记录，开始本机采集 '+eh(ex))
        config_fault=''
        try:self.cfg=C.config()
        except Exception as ex:
            config_fault='配置读取异常，保留统计并暂停限速。'+eh(ex)
            self.cfg=dict(C.DEFAULTS,enabled=0)
        self.host=C.Devices(self.db)
        self.policy=C.Policy(self.db.read('stage',0))
        self.prefs=self.db.read('prefs',{})
        self.passes=self.db.read('passes',{})
        self.running=SPEED.Tests()
        self.directory=O.Directory(DATA)
        self.previous=self.db.tests()
        self.latest=self.db.latest_upload()
        self.latency=C.load(RUN/'latency.json',{});self.meter_at=0
        self.trial=Q.Trial()
        self.sqm={}
        self.pc=PC.Registry(DATA)
        self.baselines=self.db.read('baselines',[])
        self.sample_ok=False
        self.deviceMonths=[];self.monthList=[]
        self.lastTest=self.previous[0].get('ended',0) if self.previous else 0
        self.rate=(0,0);self.hard={};self.nxt=0;self.hb=0;self.start=ts
        self.lasttick=0;self.lasthost=0;self.lasthw=0;self.lastsave=0
        self.topo=None;self.error='';self.cfgerror=config_fault;self.applied={}
        self.selected='';self.lastcheck=0;self.laststate=0;self.warn=None
        self.prevCPU=SPEED.cpu();self.topCPU=0;self.recentRates=collections.deque(maxlen=120)
        self.reloadAt=0;self.lastProblem=0;self.calib=False
        self.log('启动','宽带管家启动 · '+C.VERSION)
        self.restore()
        self.history_cache=[];self.prevgrade=self.policy.stage
    def log(self,kind,msg):
        self.db.log(kind,msg)
    def restore(self):
        S.restore()
        self.applied={}
    def persistence(self,ts):
        self.db.flush(ts,{'stage':self.policy.stage,'hostlast':[self.host.last,self.host.prev],'hostscope':self.host.scope})
        self.lastsave=ts
    def reload_cfg(self,ts):
        try:
            live=C.config();self.cfgerror=''
            if live!=self.cfg:
                self.cfg=live;self.policy.since=0;self.log('设置','已读取外部 UCI 变更')
        except Exception as ex:
            msg='无法读取设置，已撤销临时限速。'+eh(ex)
            if msg!=self.cfgerror:self.log('异常',msg)
            self.cfgerror=msg
            self.cfg=dict(self.cfg,enabled=0)
        self.reloadAt=ts+45
    def tags(self,mac):
        if not mac:return ''
        row=self.host.current.get(mac,{})
        return self.prefs.get(mac,{}).get('name') or row.get('name') or mac
    def exclude(self,ts):
        return {k for k,v in self.passes.items() if v>ts}|{k for k,v in self.prefs.items() if v.get('exempt')}
    def choose(self,ts):
        return self.host.choose(ts,self.exclude(ts))
    def tick(self):
        ts=int(time.time());mono=time.monotonic()
        save(RUN/'heart',mono)
        gap=mono-self.lasttick if self.lasttick else 5
        self.lasttick=mono
        if ts>=self.reloadAt:self.reload_cfg(ts)
        if (RUN/'recovered').exists():
            if self.trial.state:self.trial.cancel()
            if self.calib:
                self.running.cancel();self.calib=False
            (RUN/'recovered').unlink(missing_ok=True)
            self.applied={};self.calib=False
            self.log('恢复','保护看门狗已撤销超时的临时规则')
        net=C.net_bytes()
        tx,rx,msg=self.db.record(ts,net,max(1,round(gap)))
        if msg:self.log('记录',msg)
        self.rate=(round(tx*8/max(gap,1)/1e6,3),round(rx*8/max(gap,1)/1e6,3)) if self.recentRates and gap<20 and not msg else (0,0)
        self.connected=bool(net)
        self.sample_ok=bool(net and self.recentRates and gap<20 and not msg)
        if not self.connected and self.running.current:self.running.cancel()
        if self.sample_ok:self.db.peak(ts,self.rate[0])
        if self.recentRates and ts==self.recentRates[-1][0]:self.recentRates.pop()
        self.recentRates.append([ts,*(self.rate if self.sample_ok else (None,None))])
        self.topCPU=SPEED.peak(self.prevCPU);self.prevCPU=SPEED.cpu()
        if ts-self.lasthost>=30 or ts<self.lasthost:
            self.host.sample(ts);self.lasthost=ts
            self.monthList=C.run('nlbw','-c','list',allow=True).splitlines()[:12]
        if ts-self.lasthw>=30 or ts<self.lasthw:
            self.hard=hardware();self.sqm=Q.public();self.lasthw=ts
        for key,t in list(self.passes.items()):
            if t<=ts:
                del self.passes[key]
                self.log('放行',self.tags(key)+' 临时放行到期')
                with self.db.db:self.db.put('passes',self.passes)
        if self.running.current:
            v=self.running.current.get('peak',0)
            self.running.step(peak=max(v,self.topCPU))
        self.manage(ts)
        if ts-self.lastsave>=60 or ts<self.lastsave:
            self.persistence(ts)
            self.history_cache=self.db.history(ts,90)
        self.publish(ts);self.nxt=mono+5
    def manage(self,ts,force=False):
        amounts=self.db.totals(ts);cfg=self.cfg
        prev=self.policy.stage
        warning=cfg['enabled'] and C.warning(cfg,amounts)
        if self.warn!=warning and warning:self.log('预警','接近上传预算，请检查持续上传。')
        self.warn=warning
        # Never let an automatic speed change erase accounting. Mark running tests if a threshold is crossed.
        pl=self.policy.tick(ts,cfg,amounts,self.rate[0]*1000)
        if prev!=pl:
            self.log('分级','保护档位 %d → %d，近 24 小时已发 %.2f GB'%(prev,pl,amounts[2]/C.GB))
            if self.running.current:self.running.step(changed=True)
        if self.trial.state:
            watch_age=time.monotonic()-load(RUN/'watch',-100)
            if pl or not self.connected or not 0<=watch_age<22 or not self.trial.active():
                self.trial.cancel();self.hard=hardware();self.sqm=Q.public();self.laststate=None
                self.log('控速','试用到期、保护介入或队列变化，已撤销试用')
            else:return
        if self.calib and (pl or not self.connected):
            self.running.cancel();self.calib=False;self.restore()
            self.log('校准','达到保护门槛或线路变化，提前终止校准并恢复')
        if self.calib:return
        target=self.choose(ts)
        self.selected=target
        if not self.connected:target=''
        monitor=load(RUN/'watch',-100)
        if pl and not 0<=time.monotonic()-monitor<22:
            if self.applied or S.LEASE.exists():self.restore()
            if not self.error:self.log('恢复','独立看门狗未就绪，暂停执行临时规则')
            self.error='看门狗没有更新，已暂停限速'
            self.laststate=None
            return
        if not force and self.laststate==(pl,target,str(cfg),self.connected) and ts-self.lastcheck<30 and ts>=self.lastcheck:return
        self.laststate=(pl,target,str(cfg),self.connected);self.lastcheck=ts
        try:
            active=dict(cfg)
            cap=self.prefs.get(target,{}).get('cap') or 0
            if cap:
                for opt in ('rate1','rate2','rate3'):active[opt]=min(active[opt],cap)
            plan=S.intended(pl,target,active) if self.connected else {}
            mutated=S.apply(plan)
            if mutated or self.error or plan!=self.applied:
                if plan:
                    self.log('执行','已执行 '+('全家 %g Mbps '%(plan['whole']/1000) if plan['whole'] else '')+
                             ('大包合计 %g Mbps '%(plan['bulk']/1000) if plan['all'] else '')+
                             (self.tags(target)+' %g Mbps'%((plan['target'] or plan['bulk'])/1000) if target and plan['mac'] else ''))
                else:self.log('恢复','已撤销插件临时限速，保留原有 SQM')
                self.hard=hardware()
            self.applied=plan;self.error=''
        except Exception as ex:
            msg='限速未执行，已请求清理。'+eh(ex)
            try:self.restore()
            except Exception as e:msg='清理失败，请检查。'+eh(e)
            if self.error!=msg or ts-self.lastProblem>600:self.log('异常',msg);self.lastProblem=ts
            self.error=msg;self.applied={};self.hard=hardware()
    def publish(self,ts):
        amounts=self.db.totals(ts);stage=self.policy.stage
        rows=self.host.display(ts)
        for r in rows:
            key=r['mac']
            r['name']=self.tags(key);r['pref']=self.prefs.get(key,{})
            r['until']=self.passes.get(key,0)
            r['warn']=bool(r['pref'].get('daily') and r['day']>=r['pref']['daily']*C.GB)
        plan={k:v for k,v in self.applied.items() if k!='topo'}
        report=dict(now=ts,version=C.VERSION,ts_text=C.now_str(ts),online=self.connected,started=self.start,origin=self.db.origin,
            cfg=self.cfg,hardware=self.hard,system=sysstate(),cpu=self.topCPU,up=self.rate[0],down=self.rate[1],rateGraph=list(self.recentRates),
            amount=amounts,coverage=self.db.coverage(ts),stage=stage,warning=bool(self.warn),plan=plan,
            target=self.selected,targetName=self.tags(self.selected),until=self.policy.since+self.cfg['cooldown']*60 if self.policy.since else 0,
            restoreBelow=round(C.exit_line(self.cfg,stage),2),problem=self.cfgerror or self.error,deviceError=self.host.error,
            graph=self.db.graph(ts),devices=rows,months=self.monthList,daily=self.history_cache,events=self.db.logs()[:20],
            node_times=self.latency,mirrors=list(M.LOOKUP.values()),testing=self.running.status(),calibrating=self.calib,last=self.previous[:3],helper=C.load(DATA/'pc-info.json',{}),
            watchdog=bool(0<=time.monotonic()-load(RUN/'watch',-100)<22))
        recent=[r[1] for r in self.recentRates if ts-60<r[0]<=ts and r[1] is not None]
        busy=bool(len(recent)>=6 and sum(recent)/len(recent)>max(1,(self.hard.get('upload') or 0)*.00012))
        report.update(directory=self.directory.view(),last_test_time=self.lastTest,sqm=self.sqm,trial=self.trial.info(),last_upload=self.latest,computers=self.pc.list(),
                      uploads=list(SPEED.UPLOADS.values()),baselines=self.baselines,
                      sample_ok=self.sample_ok,busy_line=busy,device_time=self.lasthost,
                      timezone=int(time.strftime('%z',time.localtime(ts)) or '+0800'),
                      device_span=sum(x[1] for x in self.host.activity))
        report['diagnosis']=I.diagnose(report,self.latest,self.baselines)
        save(RUN/'status.json',report)
    def finish(self):
        done=self.running.consume()
        if done:
            if self.calib:
                self.calib=False;self.restore();self.hard=hardware()
                self.log('校准','校准结束，已恢复原有下载带宽')
            self.lastTest=done['ended']
            if done['kind']=='latency':
                if done.get('state')!='cancelled':
                    self.latency[done['scope']]=dict(at=done['ended'],rows=done.get('node_times',{}))
                    save(RUN/'latency.json',self.latency)
                self.log('延迟','手动节点延迟检查结束，只建立 TCP 连接')
                self.nxt=0
                return
            self.db.append_test(done);self.previous=self.db.tests()
            if I.valid(done):self.latest=done
            self.log('测速',{'probe':'线路体检','small':'小流量测速','full':'完整测速'}[done['kind']]+
                     ' '+{'ok':'完成','partial':'部分完成','failed':'失败','cancelled':'已停止'}.get(done['state'],'结束')+
                     (' · '+done.get('server','') if done['kind']=='small' else '')+'，期间公网发送 %.2f MB'%(done['wan_tx']/1e6))
            self.nxt=0
    def action(self,method,x):
        ts=int(time.time())
        ensure(type(x)==dict,'输入无效')
        if method=='history':
            tab=x.get('tab')
            if tab=='days':return self.db.history(ts,x.get('days',30))
            if tab=='hours':
                q=x.get('date','')
                ensure(type(q)==str and len(q)==10,'时间不合法')
                return self.db.history_hours(q)
            if tab=='events':return self.db.logs()
            if tab=='tests':return self.previous
            if tab=='testarchive':
                limit=x.get('limit',120);before=x.get('before',ts+86400)
                ensure(type(limit)==int and 1<=limit<=120 and type(before)==int and 0<before<10**11,'历史参数无效')
                return [json.loads(r[0]) for r in self.db.db.execute('select body from tests where ts<? order by ts desc limit ?',(before,limit))]
            if tab=='pc':return self.pc.ledger(x.get('id'))
            if tab=='hourly':return I.hourly_model(self.db,ts)
            if tab=='trend':return trends.series(self.db,ts,x.get('span',86400))
            if tab=='minutes':return I.minutes(self.db,ts,x.get('minutes',60))
            if tab=='protocols':
                v=x.get('period') or None
                ensure(not v or v in self.monthList,'账期不存在')
                return I.protocols(v,x.get('mac'))
            if tab=='window':
                result=self.db.rollup.read(x,ts,self.db.hostbuf)
                for row in result['rows']:
                    key=row['mac'];row['name']=self.tags(key) if key not in ('local','wg') else {'local':'路由器及未归类','wg':'WireGuard'}[key]
                return result
            if tab=='deviceDaily':
                mac=x.get('mac')
                ensure(C.valid_mac(mac) or mac in ('local','wg'),'设备无效')
                return self.db.rollup.days(mac,ts,x.get('days',30),self.db.hostbuf)
            if tab=='deviceDays':
                mac=x.get('mac')
                ensure(C.valid_mac(mac),'设备无效')
                return [list(i) for i in self.db.db.execute('select h,tx,rx from devices where mac=? and h>=? order by h',(mac,ts//3600-24*30))]

            if tab=='month':
                period=x.get('period')
                ensure(period in self.monthList,'没有该月记录')
                return sorted(C.hosts(period).values(),key=lambda r:-r['tx'])[:90]
            raise ValueError('未支持的记录类型')
        if method=='directory':
            ensure(not self.running.current and not self.calib and not self.trial.state,'请先结束测速或带宽试用')
            ensure(self.connected and x.get('confirm') is True,'请确认联网获取官方目录')
            latency=x.get('latency') is True
            if latency:ensure(x.get('confirm_region') is True,'节点延迟检测可能包含跨区路径')
            self.directory.start(x.get('source','wan'),latency)
            self.publish(ts);return True
        if method=='receive':
            ans=self.pc.receive(x)
            if x.get('op') in ('pair','leave','push'):self.publish(ts)
            return ans
        if method=='pair':
            ensure(x.get('confirm') is True,'请确认电脑授权')
            return self.pc.issue(x.get('name',''))
        if method=='unpair-pending':return self.pc.cancel(x.get('id'))
        if method=='forget':
            ensure(x.get('confirm') is True,'请确认移除')
            self.pc.forget(x.get('id'));self.log('电脑','已撤销指定电脑并移除其账本');self.publish(ts)
            return True
        if method=='baseline':
            ensure(x.get('confirm') is True,'需要确认所选记录代表正常上行')
            new=[]
            if x.get('reset') is not True:
                b=I.choose_baseline(self.previous,self.cfg,x.get('starts'))
                new=[b]+[z for z in self.baselines if z['key']!=b['key']][:15]
            with self.db.db:self.db.put('baselines',new)
            self.baselines=new;self.log('基准','已更新明确确认的健康样本');self.publish(ts)
            return True
        if method=='sqm-start':
            ensure(self.connected and not self.policy.stage and not self.applied and not self.running.current and not self.calib and not self.error and not self.cfgerror,'测速、断线或保护期间不能调整 SQM')
            ensure(0<=time.monotonic()-load(RUN/'watch',-100)<22,'看门狗未就绪')
            result=self.trial.start(x);self.hard=hardware();self.log('控速','开始 60 秒试用，等待确认');self.publish(ts)
            return result
        if method in ('sqm-confirm','sqm-cancel'):
            ensure(self.trial.state and self.trial.state['id']==x.get('id'),'试用已经结束')
            try:
                if method=='sqm-confirm':
                    ensure(x.get('confirm') is True and self.connected and not self.policy.stage and not self.running.current,'当前不能确认')
                    ensure(0<=time.monotonic()-load(RUN/'watch',-100)<22,'看门狗未就绪')
                    self.trial.confirm(x['id']);self.log('控速','已确认并保存 SQM 基础带宽')
                else:
                    self.trial.cancel();self.log('控速','已取消试用并恢复原有队列')
            finally:
                self.laststate=None;self.hard=hardware();self.sqm=Q.public();self.publish(ts)
            return True
        if method=='pc':
            item=C.sanitize_pc(x);save(DATA/'pc.json',item)
            save(DATA/'pc-info.json',{'updated':ts,'count':len(item['days'])})
            self.log('电脑','已接收本机匿名程序日账 %d 天'%len(item['days']))
            self.nxt=0;return len(item['days'])
        if self.trial.state and method!='release':raise ValueError('请先确认或取消控速试用')
        if method=='test':
            mode=x.get('kind');cal=x.get('calibration') is True
            ensure(not self.running.current,'已有测速任务')
            ensure(ts-self.lastTest>=15,'两次测试请间隔至少 15 秒')
            ensure(self.connected,'当前未拨号')
            ensure(mode in ['probe','small','full','latency'],'无此测速模式')
            node=x.get('node',0)
            ensure(type(node)==int and (mode=='full' or node==0),'节点无效')
            ctx={}
            if mode=='full':
                ensure(not self.directory.active,'请等待官方目录更新完成')
                route=x.get('source','wan')
                req=self.directory.lookup(route,node)
                ensure(x.get('confirm_full') is True,'完整测速需要单独确认数据量')
                if not req['local']:ensure(x.get('confirm_region') is True,'自动选点及跨区站需确认')
                if route=='wan':O.source_ip()
                ctx=dict(source=route,requested=req)
            if mode=='probe':
                family=x.get('family','both');depth=x.get('depth','standard')
                ensure(family in ('both','v4','v6') and depth in ('fast','standard','deep'),'无效体检参数')
                ctx=dict(family=family,depth=depth)
            mirror=x.get('mirror','auto');direction=x.get('direction','both')
            if mode=='small':M.validate(mirror,direction)
            else:ensure(mirror=='auto' and direction=='both','仅小流量测速可指定镜像与方向')
            if mode!='probe':ensure(x.get('confirm') is True,'请先确认流量消耗')
            profile=x.get('profile','normal');upload=x.get('upload','duke');second=x.get('second','')
            SPEED.validate_options(mode,profile,upload,second,direction)
            scope=x.get('scope','down')
            if mode=='latency':ensure(scope in ('down','up'),'延迟目标无效')
            if upload!='duke' or second or (mode=='latency' and scope=='up'):
                ensure(x.get('confirm_region') is True,'跨区节点需要明确确认')
            if cal:
                ensure(mode=='full' and x.get('confirm_calibration') is True,'校准需要明确确认')
                ensure(not self.policy.stage and not self.error and not self.cfgerror,'保护期间不能校准')
                ensure(0<=time.monotonic()-load(RUN/'watch',-100)<22,'看门狗未就绪，请稍后再试')
                target=min(2500000,int(self.cfg['plan_down']*1100))
                ensure(target>qrate(S.DL),'临时校准上限无需提高')
                S.calibrate(target);self.calib=True
                self.log('校准','临时提高下载测试上限，上传设置保持原样')
            if mode!='small':
                ensure(profile=='normal' and upload=='duke' and not second,'该模式不支持额外选项')
            samples=[r[1] for r in self.recentRates if ts-60<r[0]<=ts and r[1] is not None]
            quiet=len(samples)>=6 and sum(samples)/len(samples)<=max(1,(self.hard.get('upload') or 0)*.00005)
            try:
                self.running.start(mode,hardware(),node,cal,mirror,direction,profile,upload,second,
                    {'stage':self.policy.stage,'quiet':quiet,'plan_up':self.cfg['plan_up'],'scope':scope if mode=='latency' else '',**ctx})
            except Exception:
                if self.calib:self.calib=False;self.restore()
                raise
        elif method=='cancel':
            ensure(self.running.current,'没有正在运行的测速')
            self.running.cancel()
            if self.calib:self.calib=False;self.restore()
        elif method=='config':
            ensure(not self.running.current,'请先完成或停止测速')
            ensure(x and set(x)<=set(C.DEFAULTS),'配置无效')
            v=C.parse_config(dict(self.cfg,**x))
            before=self.cfg
            self.cfg=C.save_config(v);self.policy.since=0;self.cfgerror=''
            self.log('设置','已更新 '+','.join(k for k in x if v[k]!=before[k]))
        elif method=='device':
            key,p=validate_prefs(x)
            ensure(key in self.host.current,'当前设备不存在')
            self.prefs[key]=p
            with self.db.db:self.db.put('prefs',self.prefs)
            self.log('设备',self.tags(key)+' 已更新偏好')
        elif method=='pass':
            key=x.get('mac')
            ensure(C.valid_mac(key) and key in self.host.current,'设备不存在')
            mins=x.get('minutes')
            ensure(type(mins)==int and mins in (0,15,30,60),'无效时长')
            if mins:self.passes[key]=ts+mins*60
            else:self.passes.pop(key,None)
            with self.db.db:self.db.put('passes',self.passes)
            self.log('放行',self.tags(key)+(' 仅解除单机限制 %d 分钟'%mins if mins else ' 取消单机放行'))
        elif method=='release':
            if self.trial.state:self.trial.cancel();self.hard=hardware()
            if self.running.current:self.running.cancel()
            self.calib=False
            self.restore()
            self.cfg=C.save_config(dict(self.cfg,enabled=0))
            self.log('恢复','手动关闭限速，继续统计')
        else:raise ValueError('未知操作')
        self.manage(ts,True);self.publish(ts);self.nxt=0
        return True
    def close(self):
        try:
            self.directory.stop();self.running.cancel();self.restore()
            self.persistence(int(time.time()))
            self.log('服务','已退出并撤销临时限速')
        finally:
            (RUN/'meter.json').unlink(missing_ok=True)
            self.db.db.close();(RUN/'heart').unlink(missing_ok=True);(RUN/'status.json').unlink(missing_ok=True)
    def serve(self):
        with socket.socket(socket.AF_UNIX,socket.SOCK_STREAM) as s:
            SOCK.unlink(missing_ok=True);s.bind(str(SOCK));s.listen(6);s.settimeout(.6)
            while not stopping:
                self.finish()
                active=self.running.status()
                now=time.monotonic()
                if active and now-self.meter_at>=.32:
                    save(RUN/'meter.json',self.running.meter.public(active))
                    self.meter_at=now
                elif not active and self.meter_at:
                    (RUN/'meter.json').unlink(missing_ok=True);self.meter_at=0
                s.settimeout(.2 if active else .6)
                if time.monotonic()>=self.nxt:self.tick()
                try:c,_=s.accept()
                except socket.timeout:continue
                with c:
                    c.settimeout(2)
                    try:
                        b=c.makefile('rb').readline(130000)
                        ensure(0<len(b)<130000,'内容过长')
                        payload=json.loads(b)
                        result=self.action(payload['method'],payload.get('data',{}))
                        ans=dict(ok=True,data=result)
                    except Exception as e:ans=dict(ok=False,error=eh(e))
                    with contextlib.suppress(OSError):c.sendall(json.dumps(ans,ensure_ascii=False,allow_nan=False).encode())

def send(method,data):
    with socket.socket(socket.AF_UNIX,socket.SOCK_STREAM) as s:
        s.settimeout(8);s.connect(str(SOCK))
        s.sendall(json.dumps(dict(method=method,data=data),ensure_ascii=False).encode()+b'\n')
        return json.loads(s.makefile('rb').read(512000))

def main(args):
    bootstrap()
    op=args[0] if args else ''
    if op=='daemon':
        lock=lockfile('daemon.lock')
        signal.signal(signal.SIGTERM,terminate);signal.signal(signal.SIGINT,terminate)
        svc=Daemon()
        try:svc.serve()
        finally:
            svc.close();SOCK.unlink(missing_ok=True)
    elif op=='watch':
        lock=lockfile('watch.lock')
        while True:
            try:
                save(RUN/'watch',time.monotonic())
                S.watch_once()
            except Exception as e:print('guard watch:',eh(e),file=sys.stderr,flush=True)
            time.sleep(6)
    elif op=='restore':S.restore()
    elif op in ('rpc','import-pc'):
        try:
            if op=='rpc':
                ensure(len(args)==2 and len(args[1])<10000,'请求长度错误')
                item=json.loads(base64.b64decode(args[1],validate=True))
                method=item.get('method')
                ensure(method in ('history','test','config','pass','release','cancel','device','pair','unpair-pending','forget','baseline','sqm-start','sqm-confirm','sqm-cancel','directory'),'不支持该操作')
                payload=json.loads(item.get('body') or '{}')
                ans=send(method,payload)
            else:ans=send('pc',json.loads(sys.stdin.buffer.read(120000)))
        except Exception as e:ans=dict(ok=False,error=eh(e))
        print(json.dumps(ans,ensure_ascii=False))
    else:raise ValueError('invalid action')
if __name__=='__main__':main(sys.argv[1:])

