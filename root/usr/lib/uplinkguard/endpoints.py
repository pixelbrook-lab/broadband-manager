"""Static destinations for deliberate tests. There is no user-supplied address or port."""
import time,ipaddress,socket,json,subprocess,concurrent.futures as cf
import core as C,mirrors as M

UPLOADS={
 'duke':dict(id='duke',name='昆山杜克大学',host='speedtest.dukekunshan.edu.cn',area='江苏昆山'),
 'cmhk':dict(id='cmhk',name='中国移动香港',host='speedtest.hk.chinamobile.com',area='香港'),
 'hgc':dict(id='hgc',name='HGC 环球全域电讯',host='ookla-speedtest-central.hgconair.hgc.com.hk',area='香港'),
 'twf':dict(id='twf',name='远传电信',host='fetyl1.seed.net.tw',area='台湾'),
 'jpn':dict(id='jpn',name='IPA CyberLab',host='speed.udx.icscoe.jp',area='日本'),
 'rakuten':dict(id='rakuten',name='乐天移动',host='ookla.mbspeed.net',area='日本')
}

def resolve_upload(key):
    node=UPLOADS[key]
    try:return M.resolve(node['host'])
    except M.Problem:
        # Only explicitly selected cross-region hosts that returned a synthetic DNS address.
        if key not in ('hgc','twf','jpn','rakuten'):raise
    def answer(url):
        arguments=['curl','-q','--noproxy','*','-fsS','-4','--connect-timeout','3','--max-time','4','--max-filesize','8192',
                   '--proto','=https','--interface',C.WAN,'-H','Accept: application/dns-json',url+node['host']+'&type=A']
        raw=subprocess.run(arguments,timeout=5,capture_output=True,check=True).stdout
        for r in json.loads(raw).get('Answer',[]):
            if r.get('type')!=1:continue
            ip=ipaddress.IPv4Address(r.get('data'))
            if ip.is_global and not ip.is_multicast and not ip.is_reserved:return str(ip)
    for p in ['https://dns.alidns.com/resolve?name=','https://doh.pub/dns-query?name=']:
        try:
            addr=answer(p)
            if addr:return addr
        except (TypeError,ValueError,AttributeError,OSError,subprocess.SubprocessError):pass
    raise M.Problem('无法解析测速站的公网地址')

def one(job,key,side):
    job.cancelled()
    try:
        ip=resolve_upload(key) if side=='up' else M.resolve(M.LOOKUP[key]['host'])
        port=8080 if side=='up' else 443
        job.cancelled()
        with socket.socket(socket.AF_INET,socket.SOCK_STREAM) as sock:
            sock.settimeout(2.5)
            sock.setsockopt(socket.SOL_SOCKET,socket.SO_BINDTODEVICE,C.WAN.encode()+b'\0')
            start=time.monotonic()
            sock.connect((ip,port))
            return round((time.monotonic()-start)*1000,1)
    except InterruptedError:raise
    except (OSError,ValueError):return None

def measure(job,scope):
    C.ensure(scope in ('up','down'),'请选择测速方向')
    options=UPLOADS if scope=='up' else M.LOOKUP
    times={};job.step(phase='测试节点延迟',node_times=times)
    with cf.ThreadPoolExecutor(max_workers=4) as pool:
        pending={pool.submit(one,job,k,scope):k for k in options}
        for f in cf.as_completed(pending):
            job.cancelled()
            times[pending[f]]=f.result()
            job.step(node_times=dict(times),phase='节点延迟 · %d / %d'%(len(times),len(options)))
    return 'ok' if any(t is not None for t in times.values()) else 'failed'
