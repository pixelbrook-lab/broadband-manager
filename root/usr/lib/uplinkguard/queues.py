"""Two-stage edits of existing SQM CAKE rates. No interface or queue restart."""
import json,time,tempfile,os,secrets,shutil,hashlib,re
from pathlib import Path
import core as C,shaper as S
from core import ensure

CONFIG=Path('/etc/config/sqm')
TTL=60
def fingerprint():return hashlib.sha256(CONFIG.read_bytes()).hexdigest()
def read():
    lines=C.run('uci','-q','show','sqm').splitlines()
    keys=[s.split('=')[0] for s in lines if s.endswith('=queue') and re.fullmatch(r'sqm\.(?:[A-Za-z0-9_]+|@queue\[\d+\])',s.split('=')[0])]
    rows=[]
    for k in keys:
        d={s.split('=',1)[0][len(k)+1:]:s.split('=',1)[1].strip("'") for s in lines if s.startswith(k+'.')}
        if d.get('interface')==S.WAN and d.get('enabled')=='1':rows.append((k,d))
    ensure(len(rows)==1,'仅支持一个已启用的 WAN SQM 队列')
    key,d=rows[0]
    ensure(d.get('qdisc')=='cake','当前队列不是 CAKE，请使用 SQM 高级设置')
    out={k:int(d[k]) for k in ('download','upload')}
    ensure(out['download']>0 and out['upload']>0,'SQM 必须同时启用上下行')
    return dict(out,key=key,algorithm='CAKE',device=S.WAN,script=C.safe_name(d.get('script','')),digest=fingerprint())
def public():
    try:return {k:v for k,v in read().items() if k not in ('key','digest')}
    except Exception as ex:return dict(error=str(ex) if isinstance(ex,ValueError) else '无法读取 SQM 基础设置')
def stable(config,phase):
    ensure(CONFIG.is_file() and not CONFIG.is_symlink() and fingerprint()==config['digest'],'SQM 已由其他页面修改，请刷新')
    ensure(not C.run('uci','-q','changes','sqm',allow=True),'请先处理 SQM 尚未提交的修改')
    for name,dev in [('upload',S.WAN),('download',S.DL)]:
        ensure(S.cake(dev).get('rate')==phase[name],'实际队列与预期不一致，已暂停')
def write_rates(base,new):
    old=CONFIG.read_bytes()
    ensure(hashlib.sha256(old).hexdigest()==base['digest'],'配置已变化')
    with tempfile.TemporaryDirectory(prefix='bbm-sqm-',dir=C.RUN) as folder:
        stage=Path(folder)/'sqm';stage.write_bytes(old)
        delta=Path(folder)/'state';delta.mkdir(mode=0o700)
        override=Path(folder)/'override';override.mkdir(mode=0o700)
        # -P can leave a delta rather than committing the staged text. Keep the save directory private.
        cmd=['uci','-q','-c',folder,'-C',str(override),'-t',str(delta)]
        line=''.join('set '+base['key']+'.'+field+'='+str(new[field])+'\n' for field in ('download','upload'))
        C.run(*cmd,'batch',stdin=line+'commit sqm\n')
        for field in ('download','upload'):
            ensure(C.run(*cmd,'get',base['key']+'.'+field)==str(new[field]),'暂存校验不一致')
        ensure(stage.read_bytes()!=old,'没有生成新的暂存配置')
        stable(base,new)
        C.atomic(C.DATA/'sqm-before-last.conf',old)
        ensure(CONFIG.read_bytes()==old,'SQM 设置已改变')
        try:
            C.atomic(CONFIG,stage.read_bytes())
            current=read()
            ensure(all(current[k]==new[k] for k in ('download','upload')),'SQM 保存后读回失败')
        except Exception:
            if CONFIG.read_bytes()==stage.read_bytes():C.atomic(CONFIG,old)
            raise

class Trial:
    def __init__(self):self.state=None
    def start(self,request):
        ensure(not self.state,'有待确认的试用设置')
        ensure(set(request)=={'upload','download','confirm'} and request.get('confirm') is True,'请确认上下行设置')
        for k in ('download','upload'):ensure(type(request[k])==int and 500<=request[k]<=10000000,'速率不在 0.5–10000 Mbps 范围内')
        with S.locked():
            ensure(not S.LEASE.exists(),'已有临时队列，请稍后再试')
            base=read()
            stable(base,base)
            new={k:request[k] for k in ('download','upload')}
            ensure(any(new[k]!=base[k] for k in new),'与现有设置相同')
            key=secrets.token_hex(12);end=int(time.time())+TTL
            lease=dict(plan={'trial':key},cake={},ports={},until=end,deadline=time.monotonic()+TTL)
            C.save(S.LEASE,lease)
            try:
                S.lease_rate(lease,S.DL,new['download'],False)
                S.lease_rate(lease,S.WAN,new['upload'],False)
                stable(base,new)
                self.state=dict(id=key,base=base,rates=new,until=end,deadline=lease['deadline'])
            except Exception:
                S.restore_locked();raise
        return self.info()
    def info(self):
        x=self.state
        if not x:return None
        return dict(id=x['id'],until=x['until'],rates=x['rates'],original={k:x['base'][k] for k in ('upload','download')})
    def due(self):
        return self.state and (time.monotonic()>=self.state['deadline'] or time.time()>=self.state['until'])
    def active(self):
        v=C.load(S.LEASE,{})
        return bool(self.state and not self.due() and v.get('plan',{}).get('trial')==self.state['id'] and S.verify(v['plan'],v))
    def cancel(self):
        with S.locked():
            if self.state and C.load(S.LEASE,{}).get('plan',{}).get('trial')==self.state['id']:
                S.restore_locked()
            self.state=None
    def confirm(self,key):
        ensure(self.state and key==self.state['id'],'试用已结束，请刷新')
        with S.locked():
            try:
                ensure(self.active(),'试用已经过期或队列发生了变化')
                stable(self.state['base'],self.state['rates'])
                write_rates(self.state['base'],self.state['rates'])
                S.LEASE.unlink(missing_ok=True)
            except Exception:
                if C.load(S.LEASE,{}).get('plan',{}).get('trial')==key:S.restore_locked()
                raise
            finally:self.state=None

