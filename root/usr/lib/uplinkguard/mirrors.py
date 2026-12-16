"""Curated read-only mainland mirror endpoints for one bounded HTTPS range.
Only local IDs are accepted from LuCI. No URL, port, shell arguments or request bodies
are supplied by the page. The upload test is a separate, fixed service.
"""
import ipaddress, os, re, socket, tempfile, time
from core import WAN,ensure

MIB=1<<20
MAX_BYTES=8*MIB
MAX_TRIES=3
# The labels describe mirror operators, not an inferred ISP or data center location.
SOURCES=(
    ('tencent','腾讯云','mirrors.cloud.tencent.com','云服务商'),
    ('huawei','华为云','mirrors.huaweicloud.com','云服务商'),
    ('volces','火山引擎','mirrors.volces.com','云服务商'),
    ('netease','网易 163','mirrors.163.com','云服务商'),
    ('ctyun','天翼云','mirrors.ctyun.cn','云服务商'),
    ('aliyun','阿里云','mirrors.aliyun.com','云服务商'),
    ('sau','沈阳航空航天大学','mirrors.sau.edu.cn','东北'),
    ('hit','哈尔滨工业大学','mirrors.hit.edu.cn','东北'),
    ('tuna','清华大学 TUNA','mirrors.tuna.tsinghua.edu.cn','华北'),
    ('pku','北京大学','mirrors.pku.edu.cn','华北'),
    ('bfsu','北京外国语大学','mirrors.bfsu.edu.cn','华北'),
    ('iscas','中科院软件所','mirror.iscas.ac.cn','华北'),
    ('ustc','中国科学技术大学','mirrors.ustc.edu.cn','华东'),
    ('sjtu','上海交通大学','mirror.sjtu.edu.cn','华东'),
    ('nju','南京大学','mirrors.nju.edu.cn','华东'),
    ('njtech','南京工业大学','mirrors.njtech.edu.cn','华东'),
    ('zju','浙江大学','mirrors.zju.edu.cn','华东'),
    ('sdu','山东大学','mirrors.sdu.edu.cn','华东'),
    ('qlu','齐鲁工业大学','mirrors.qlu.edu.cn','华东'),
    ('ha','河南教育网','mirrors.ha.edu.cn','华中与华南'),
    ('hust','华中科技大学','mirrors.hust.edu.cn','华中与华南'),
    ('nyist','南阳理工学院','mirror.nyist.edu.cn','华中与华南'),
    ('sysu','中山大学','mirror.sysu.edu.cn','华中与华南'),
    ('sustech','南方科技大学','mirrors.sustech.edu.cn','华中与华南'),
    ('cqupt','重庆邮电大学','mirrors.cqupt.edu.cn','西南'),
    ('xjtu','西安交通大学','mirrors.xjtu.edu.cn','西北'),
    ('nwafu','西北农林科技大学','mirrors.nwafu.edu.cn','西北'),
    ('lzu','兰州大学','mirror.lzu.edu.cn','西北'),
)
LOOKUP={key:{'id':key,'name':name,'host':host,'group':area,'mib':{'aliyun':2,'zju':1,'njtech':1,'hust':1}.get(key,8)} for key,name,host,area in SOURCES}
PRIORITY=('tencent','sau','ustc','huawei','hit','bfsu','volces','sjtu','nju','sdu','pku','qlu','iscas','tuna','sysu','cqupt','lzu','sustech','nyist','xjtu','nwafu','netease','ctyun','ha','aliyun','njtech','zju','hust')
assert len(LOOKUP)==len(SOURCES)==len(PRIORITY) and set(PRIORITY)==set(LOOKUP)
def validate(key,direction):
    ensure(type(key)==str and (key=='auto' or key in LOOKUP),'下载镜像不在列表中，请刷新页面')
    ensure(type(direction)==str and direction in ('both','down','up'),'测速方向无效')

def candidates(key,paused,now):
    validate(key,'down')
    if key!='auto':return [key]
    usable=[i for i in PRIORITY if paused.get(i,0)<=now]
    return usable[:MAX_TRIES]

class Problem(ValueError):
    def __init__(self,reason,count=0):
        self.count=max(0,int(count))
        super().__init__(reason)

def resolve(host):
    try:
        ips=socket.getaddrinfo(host,443,socket.AF_INET,socket.SOCK_STREAM)
    except OSError:raise Problem('域名解析失败')
    for v in ips:
        ip=ipaddress.IPv4Address(v[4][0])
        if ip.is_global and not ip.is_multicast and not ip.is_reserved:
            return str(ip)
    raise Problem('没有可直连的公网 IPv4 地址')

def retrieve(executor,key,amount):
    ensure(type(key)==str and key in LOOKUP,'无效下载镜像')
    ensure(type(amount)==int and 0<amount<=MAX_BYTES,'超出小流量下载额度')
    host=LOOKUP[key]['host'];addr=resolve(host)
    # A separate tmpfs file bounds RAM consumption. It is removed on return or error.
    with tempfile.NamedTemporaryFile(prefix='.ug-download-',dir='/tmp' if os.name=='posix' else None,delete=False) as f:
        path=f.name
    try:
        cmd=['curl','-q','--noproxy','*','-sS','-4','--interface',WAN,'--http1.1','--connect-timeout','4',
             '--max-time','18','--proto','=https','--max-filesize',str(amount),'--resolve',host+':443:'+addr,
             '--range','0-'+str(amount-1),'-o',path,'-D','-','-w','\nUG-STAT %{http_code} %{size_download}',
             'https://'+host+'/debian/ls-lR.gz']
        try:
            status,out,_=executor(cmd,21)
        except InterruptedError:raise
        except (OSError,ValueError):raise Problem('请求超时或下载中断',os.path.getsize(path))
        size=os.path.getsize(path)
        report=re.search(rb'\nUG-STAT (\d{3}) (\d+)\s*\Z',out)
        if not report:raise Problem('无法核对服务器响应',size)
        rc=int(report[1]);size=max(size,int(report[2]))
        if rc==429:raise Problem('HTTP 429，站点限制频率',size)
        if rc==200:raise Problem('未按要求分段返回，已停止',size)
        if rc not in (0,206):raise Problem('HTTP '+str(rc)+'，节点暂不可用',size)
        if status or rc!=206:
            detail={6:'域名解析失败',7:'连接失败',28:'连接或下载超时',35:'TLS 连接失败',60:'证书核验失败',63:'返回体超过预算'}
            raise Problem(detail.get(status,'下载中断，curl '+str(status)),size)
        span=re.search(rb'(?im)^content-range:\s*bytes +0-(\d+)/(\d+)[ \t]*\r?$',out[:report.start()])
        if not span or int(span[1])!=amount-1 or int(span[2])<amount:
            raise Problem('响应分段不匹配',size)
        if int(report[2])!=amount or os.path.getsize(path)!=amount:raise Problem('未收齐指定字节',size)
        with open(path,'rb') as content:magic=content.read(3)
        if magic!=b'\x1f\x8b\x08':raise Problem('返回内容不是预期文件',size)
        return amount
    finally:
        try:os.unlink(path)
        except FileNotFoundError:pass

def measure(job,key,budget=MAX_BYTES):
    choices=candidates(key,job.pause_until,time.monotonic())
    if not choices:raise ValueError('可选镜像暂时都在冷却，请稍后重试或手动指定')
    spent=0;log=[];started=time.monotonic()
    for pos,item in enumerate(choices,1):
        job.cancelled();left=budget-spent
        if left<min(MIB,budget) or time.monotonic()-started>27:break
        meta=LOOKUP[item];left=min(left,meta['mib']*MIB)
        job.step(phase='下载 · '+meta['name']+('（第 '+str(pos)+' 站）' if pos>1 else ''),down_try=item)
        begin=time.monotonic()
        try:got=retrieve(job.exec,item,left)
        except Problem as er:
            job.cancelled()
            spent+=er.count
            job.pause_until[item]=time.monotonic()+900
            log.append(dict(id=item,name=meta['name'],reason=str(er),bytes=er.count))
            job.step(mirror_failures=list(log),down_total_bytes=spent)
            continue
        seconds=max(.001,time.monotonic()-begin)
        job.pause_until.pop(item,None)
        job.step(down_id=item,down_name=meta['name'],down_host=meta['host'],
                 down=round(got*8e-6/seconds,3),down_sec=round(seconds,3),down_bytes=got,
                 down_total_bytes=spent+got,mirror_failures=log)
        return meta['name']
    raise ValueError('下载未完成，'+(log[-1]['name']+' · '+log[-1]['reason'] if log else '请检查线路'))

