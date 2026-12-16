"""Read-only reporting. Neither device estimates nor Windows totals affect the WAN budget."""
import time,collections,json,re,statistics
import core as C
from core import ensure

def protocols(period,mac=None):
    ensure(mac is None or C.valid_mac(mac),'设备无效')
    group='family,mac,layer7' if mac else 'family,layer7'
    args=['nlbw','-c','json','-g',group,'-o','-tx_bytes']
    if period:args.extend(['-t',period])
    obj=json.loads(C.run(*args,timeout=6))
    fam={'4':[0,0,0],'6':[0,0,0]}
    rows=collections.defaultdict(lambda:[0,0,0])
    for row in obj.get('data',[]):
        rec=dict(zip(obj['columns'],row))
        if mac and str(rec.get('mac','')).lower()!=mac:continue
        ip=str(rec.get('family',0))
        if ip not in fam:continue
        name=C.safe_name(str(rec.get('layer7') or '未分类'))
        if not name or name.lower() in ('other','unknown','-'):name='未分类'
        for i,col in enumerate(['tx_bytes','rx_bytes','conns']):
            value=max(0,int(rec.get(col,0)))
            fam[ip][i]+=value;rows[name][i]+=value
    return dict(family=fam,protocols=sorted([[n,*v] for n,v in rows.items()],key=lambda r:-r[1])[:160])

def hourly_model(db,ts):
    # Exclude incomplete clock hours and discontinuities. Do not import Windows accounting.
    return [list(r) for r in db.db.execute('select h,tx,seconds from hourly where h>=? and h<? order by h',(ts//3600-45*24,ts//3600))]

def minutes(db,ts,span):
    ensure(type(span)==int and span in (60,360,1440),'时间范围无效')
    start=ts//60-span+1
    rows={r[0]:list(r[1:]) for r in db.db.execute('select m,tx,rx,seconds from traffic where m>=? and m<=?',(start,ts//60))}
    for k,v in db.buf.items():
        if start<=k<=ts//60:
            old=rows.setdefault(k,[0,0,0])
            for i,c in enumerate(v):old[i]+=c
    return [[n*60,*rows.get(n,[None,None,0])] for n in range(start,ts//60+1)]

def valid(t):
    return t.get('up') is not None and t.get('state') in ('ok','partial') and not t.get('changed') and t.get('direction')!='down'
def station(t):
    return str(t.get('up_name') or (t.get('server','') if t.get('kind')=='full' else '昆山杜克大学'))[:90]

def healthkey(t,cfg):
    key=[t.get('kind'),station(t),t.get('profile','legacy'),(t.get('limits') or {}).get('upload'),cfg['plan_up']]
    if t.get('kind')=='full':
        key.extend([t.get('source','legacy'),t.get('actual_node'),t.get('node')])
    elif t.get('kind')=='small' and t.get('direction')!='up':
        key.extend([t.get('direction','legacy'),t.get('mirror')])
    return key

def choose_baseline(records,cfg,starts):
    ensure(type(starts)==list and 3<=len(starts)<=12 and all(type(i)==int for i in starts) and len(starts)==len(set(starts)),'请选择 3 至 12 次独立健康记录')
    tests=[t for t in records if t.get('started') in starts]
    ensure(len(tests)==len(starts),'记录已过期，请刷新')
    key=healthkey(tests[0],cfg)
    ensure(key[0] in ('small','full') and key[2] not in ('micro','compare','legacy') and key[3],'请选择升级后采集的常规测速')
    for t in tests:
        ensure(healthkey(t,cfg)==key and t.get('plan_up')==cfg['plan_up'],'节点、档位、套餐及上传上限必须一致')
        ensure(t.get('state')=='ok' and valid(t) and t['up']>0 and not t.get('stage') and not t.get('calibration') and t.get('quiet'),'仅可选空闲且没有额外限速的成功测试')
    return dict(key=key,mbps=round(statistics.median(t['up'] for t in tests),3),created=int(time.time()),count=len(tests))

def diagnose(r,latest,bases):
    full=r['cfg']['plan_up'];cap=r['hardware'].get('upload')
    ref=next((b for b in bases if latest and b['key']==healthkey(latest,r['cfg']) and latest.get('plan_up')==full and b['key'][3]==cap),None)
    def text(title,detail,state='note'):
        return dict(title=title,detail=detail,state=state,baseline=ref)
    if not r['online']:return text('公网接口离线','历史结果保留，当前无法判断速率。','error')
    if r['problem'] or not r['watchdog']:return text('保护执行状态待检查','先核对服务和队列状态，勿据此判断外部限速。','error')
    if r.get('trial'):return text('正在试用新上限','请在倒计时内确认，未确认将恢复原队列。','warn')
    if r['testing']:return text('检测进行中','上方保留上一次有效上传值。','note')
    if r['stage']:
        if r['plan'].get('whole'):return text('全家上行保护已介入','当前全家上传有额外上限，解除后再核对。','warn')
        if r['plan']:return text('设备保护已介入','路由器自己测速不能代表受保护设备的实际速率。','warn')
        return text('达到门槛，等待识别','没有符合条件的主要设备，暂未施加额外规则。','warn')
    if not cap:return text('未识别上传队列','请先核对 SQM 和实际拨号接口。','warn')
    if cap<full*700:return text('基础上限低于套餐的 70%','检查基础带宽是否仍沿用旧套餐设置。','warn')
    if not r.get('sample_ok'):return text('等待有效采样','恢复连续采样后再判断上行情况。')
    if r.get('busy_line'):return text('家里正在持续上传','建议暂停大流量任务或等到空闲时复测。','warn')
    if not latest:return text('还没有上行实测','平时无需跑满宽带。需要时可先做微量预检。')
    age=r['now']-latest['started']
    if age<0 or age>86400:return text('历史样本已过期','最近一次有效实测超过一天或时钟已变化，请在空闲时复测。')
    if latest.get('stage') or latest.get('quiet') is False or latest.get('calibration'):
        return text('样本受测试条件影响','测试前线路有负载、保护或校准正在生效，请另选时段。','warn')
    if latest.get('peak',0)>92:return text('测速时单核负载偏高','检查路由器资源占用，再复测。','warn')
    if latest.get('profile')=='compare':
        ok=[v for v in latest.get('samples',[]) if v.get('up') is not None]
        if len(ok)<2:return text('交叉检测不完整','仅一站取得有效结果，请稍后重试。','warn')
        if max(x['up'] for x in ok)<.35*min(cap/1000,full):return text('两条路径短测均偏低','短测含建连开销，换时段复核，并检查线路。无法据此确定运营商策略。','warn')
        if min(x['up'] for x in ok)<max(x['up'] for x in ok)*.45:return text('两个站点结果差异较大','优先检查节点、路径和时段，暂不判断线路上限。','warn')
        return text('交叉检测已完成','样本较小，结果供路径对照，不用于验收套餐峰值。')
    if latest.get('profile')=='micro':return text('微量预检已返回','这里只检查上传能否正常完成，数值包含建连开销。')
    if ref:
        ratio=latest['up']/max(.001,ref['mbps'])
        if ratio<.65:return text('低于同站健康参考','当前样本约为参考值的 %d%%。建议换站交叉验证。'%round(ratio*100),'warn')
        return text('与已确认的参考比较','本次约为同站参考的 %d%%。仅代表该次测试。'%round(ratio*100))
    if latest['up']<min(cap/1000,full)*.35:return text('单站结果偏低，建议复测','本机没有附加限制。单次短测不能确认线路上限或运营商策略。','warn')
    return text('已取得上传结果','该站尚无确认的健康参考。网络恢复后可在记录中手动选样。')

