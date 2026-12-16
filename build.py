"""Reproducible OpenWrt IPK builder, no browser bundle or external code download."""
import os,sys,io,tarfile,gzip,json,hashlib,ast,subprocess,shutil,re
from pathlib import Path
base=Path(__file__).resolve().parent
web=base/'web'
root=base/'root'
def read(p):return p.read_text(encoding='utf-8-sig').replace('\r\n','\n')
def write(p,t):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_bytes(t.encode('utf8'))
def view():
    template=json.loads(read(web/'parts.json'))
    chunks={'NAV':template['nav'].replace('离线预览','<span id="topState">正在连接</span>'),
            'METER':template['meter'].replace('10.76','—').replace('占预算 26.9%','等待数据').replace('<b>40 <em>','<b><span id="budget">—</span> <em>').replace('29.24','—'),
            'WANCHART':template['chart'],'TESTMODES':template['test']}
    markup=read(web/'panel.html')
    for k,z in chunks.items():markup=markup.replace('@@'+k+'@@',z)
    assert not re.search(r'@@|__DATA__|离线预览|真实记录|模拟场景|2026 年',markup)
    code=read(web/'main.js').replace('__HTML__',json.dumps(markup,ensure_ascii=False)).replace('__STYLE__',json.dumps('\n'.join(read(web/n) for n in ('theme.css','monitor.css','polish.css','studio.css','unified.css')),ensure_ascii=False)).replace('__ICONS__',read(web/'icons.js'))
    for module in ['monitor','plot','integrations','linkage','studio','modes','refresh']:
        code=code.replace('__'+module.upper()+'__',read(web/(module+'.js')))
    assert not re.search(r'__(MONITOR|PLOT|INTEGRATIONS|LINKAGE|MODES|STUDIO|REFRESH|HTML|STYLE)__',code)
    f=root/'www/luci-static/resources/view/uplinkguard/overview.js'
    write(f,code)
    subprocess.run(['node','--check',str(f)],check=True)
    print('view bytes',f.stat().st_size)
def pack(items):
    raw=io.BytesIO()
    with tarfile.open(fileobj=raw,mode='w',format=tarfile.GNU_FORMAT) as t:
        for n,data,mode in items:
            ti=tarfile.TarInfo('./'+n);ti.mtime=1797393600;ti.uid=ti.gid=0;ti.uname=ti.gname='root'
            if n.endswith('/'):
                ti.type=tarfile.DIRTYPE;ti.size=0;ti.mode=0o755;t.addfile(ti)
            else:
                ti.size=len(data);ti.mode=mode;t.addfile(ti,io.BytesIO(data))
    return gzip.compress(raw.getvalue(),compresslevel=9,mtime=0)
def make():
    (base/'local').mkdir(exist_ok=True)
    view()
    items=[]
    for p in sorted(root.rglob('*')):
        if not p.is_file() or '__pycache__' in p.parts or p.suffix=='.pyc':continue
        n=p.relative_to(root).as_posix()
        if p.suffix=='.py':ast.parse(read(p))
        if p.suffix=='.json':json.loads(read(p))
        items.append((n,read(p).encode('utf8'),0o755 if 'init.d/' in n or '/libexec/' in n or '/cgi-bin/' in n else (0o600 if 'etc/config/' in n else 0o644)))
    dirs=[("usr/lib/uplinkguard/",b"",0o755),("www/luci-static/resources/view/uplinkguard/",b"",0o755)]
    raw=pack(dirs+items)
    k='luci-app-uplinkguard';v=(base/'version').read_text().strip()
    control=f'''Package: {k}
Version: {v}
Architecture: all
Maintainer: Local Network
Section: luci
Priority: optional
Depends: libc, luci-base, rpcd-mod-ucode, ucode-mod-fs, python3, python3-sqlite3, ip-full, tc-tiny, kmod-sched-cake, kmod-sched-core, kmod-sched-flower, kmod-sched, kmod-ifb, nlbwmon, curl, ca-bundle, sqm-scripts
Installed-Size: {sum(len(q[1]) for q in items)}
Description: Broadband Manager - WAN usage, uplink checks, SQM controls and optional paired Windows statistics.
'''
    ctls=[('control',control.encode(),0o644)]+[(p.name,read(p).encode(),0o644 if p.name=='conffiles' else 0o755) for p in sorted((base/'control').iterdir()) if p.is_file()]
    out=pack([('debian-binary',b'2.0\n',0o644),('control.tar.gz',pack(ctls),0o644),('data.tar.gz',raw,0o644)])
    target=base/'dist'/f'{k}_{v}_all.ipk';target.parent.mkdir(exist_ok=True)
    target.write_bytes(out);print(target.name,len(out),hashlib.sha256(out).hexdigest())
    write(base/'local/filelist.txt','\n'.join(hashlib.sha256(q[1]).hexdigest()+'  /'+q[0] for q in items)+'\n')
if __name__=='__main__':make()
