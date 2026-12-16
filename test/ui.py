"""Offline Edge checks. All modifying operations are intercepted by the in-memory fixture."""
from pathlib import Path
import time,sys,copy,json,os
from playwright.sync_api import sync_playwright
from fixtures import fixtures
base=Path(__file__).resolve().parents[1]; folder=base/'local'/'mock'
folder.mkdir(parents=True,exist_ok=True)
source=(base/'root/www/luci-static/resources/view/uplinkguard/overview.js').read_text('utf8')
def run():
 errors=[];leaks=[];posts=[]
 with sync_playwright() as api:
  browser=api.chromium.launch(executable_path=os.getenv('EDGE_EXE',r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'),headless=True,args=['--no-first-run','--disable-sync','--disable-background-networking'])
  configs=[(1440,900,'light'),(390,844,'light'),(1180,760,'light'),(1024,768,'light'),(920,860,'light'),(826,955,'light'),(768,1024,'light'),(600,800,'light'),(412,888,'light'),(375,812,'light'),(360,780,'light'),(320,680,'light'),(1440,900,'dark'),(390,844,'dark')]
  if '--quick' in sys.argv:configs=configs[:2]
  for w,h,theme in configs:
   status,pc=fixtures();pc['updated']=status['now']
   for d in pc['days']:d['gb']=sum(d['parts'])
   def mock(method,vals):
    if method=='meter':
     t=status['testing']
     return dict(ok=True,data=None if not t else dict(t,side='up',rate=32.1,down=269.12,phase='上传 · 演示站',idle=dict(mean=35.4,jitter=.45),up_name='模拟站点',transferred=600000,expected=1048576,trace=dict(up=[10,15,30,18,32],down=[110,180,280,258,269])))
    if method=='status':return dict(ok=True,data=status)
    args=json.loads(vals[-1]) if vals else {}
    if method=='history':
     z=args['tab']
     if z=='window':
      n=args['end']-args['begin']
      rows=[dict(mac=r['mac'],name=r['name'],tx=int(r['tx']*n/1e6),rx=int(r['rx']*n/1e6),peak=3.141) for r in status['devices']]
      return dict(ok=True,data=dict(begin=args['begin'],end=args['end'],rows=rows,seconds=n,devices=len(rows),minutes=n//60,tx=sum(r['tx'] for r in rows),rx=sum(r['rx'] for r in rows),point=args.get('point')))
     if z=='deviceDaily':return dict(ok=True,data=[['2026-01-03',444400,5566]])
     if z=='trend':
      span=args['span'];step={3600:1,21600:3,86400:10,259200:30,604800:60}[span]
      count=span//(step*60);now=status['now']
      points=[]
      for i in range(count):
       v=round((i%15)*.4+((i//6)%3)*1.6+.25,3);at=now-span+i*60*step
       points.append([at,v,v*3,int(v*125000*step*60),step,at+2,v*1.5] if i>count*.16 else [at,None,None,None,0,None,None])
      return dict(ok=True,data=dict(begin=now-span,now=now,span=span,step=step,covered=span//60-9,peakMinutes=span//60-29,bytes=11150000000,peak=26.7,peakAt=now-120,points=points,mean=2.81,seconds=span-200))
     val={'pc':pc,'tests':status['last'],'days':status['daily'],'events':status['events'],'hourly':[[i,20000000,3600] for i in range(24*4)],'month':status['devices'],'protocols':{'family':{'4':[20,30,2],'6':[31,12,1]},'protocols':[['HTTPS',23,78,11]]},'deviceDays':[[450000,44,22]],'hours':[[450001,380,580,60]],'minutes':[[1230000,32,57,60]],'testarchive':status['last'] if not args.get('before') or args['before']>status['now'] else []}[z]
     return dict(ok=True,data=val)
    assert method=='control'
    kind=vals[0];posts.append((kind,args))
    if kind=='test':status['testing']=dict(args,state='running',phase='连接服务器',started=status['now'])
    if kind=='cancel':status['testing']=None
    if kind=='config':status['cfg']=args
    if kind=='pair':return dict(ok=True,data={'code':'EXAMPLE-ONLY-NOT-A-PAIRING-KEY','seconds':300,'id':'1'*24})
    if kind=='sqm-start':
     status['trial']=dict(id='example',original=status['sqm'],rates=args,until=status['now']+60)
    if kind in ('sqm-confirm','sqm-cancel'):status['trial']=None
    if kind=='forget':status['computers']=[]
    return dict(ok=True,data=True)
   c=browser.new_context(viewport=dict(width=w,height=h),offline=True,locale='zh-CN',color_scheme=theme,has_touch=w<600)
   q=c.new_page();q.set_default_timeout(3600)
   q.on('pageerror',lambda e:errors.append(str(e)));q.on('request',lambda e:leaks.append(e.url[:6]) if e.url.startswith('http') else None)
   q.expose_function('localcall',mock)
   q.set_content('<!doctype html><html lang=zh-CN><meta charset=utf-8><body style="margin:0;background:#edf2f6"><div id="frame"></div></body></html>')
   q.evaluate("""s=>{let v=new Function('view','rpc','poll',s)({extend:x=>x},{declare:d=>(...p)=>localcall(d.method,p)},{add:f=>window.bg=f,remove:()=>{}});document.querySelector('#frame').append(v.render())}""",source)
   def txt(sel):return q.locator(sel).first.inner_text()
   def until(sel,text):
    q.locator(sel).get_by_text(text,exact=False).first.wait_for()
   def refresh():q.evaluate('async()=>await window.bg(true)')
   def click(sel):
    a=q.locator(sel).first
    if w<600:a.tap()
    else:a.click()
   def shape(tag):
    q.wait_for_timeout(80)
    assert not errors,errors
    v=q.evaluate("""()=>{const r=document.querySelector('#frame>div').shadowRoot;return [document.documentElement.scrollWidth,[...r.querySelectorAll('*')].filter(n=>n.clientWidth>10&&n.scrollWidth-n.clientWidth>4&&n.offsetHeight>0&&!['SELECT','svg','INPUT','CANVAS'].includes(n.tagName)&&!n.closest('.scrollbox')&&!n.closest('.rank .group')).map(n=>[n.id||n.className,n.scrollWidth-n.clientWidth]).slice(0,7)]}""")
    if v[0]>w or v[1]:print('overflow',w,tag,v,flush=True)
    assert v[0]<=w
    if (w in (1440,390) or (tag=='home' and w in (320,826))) and theme=='light' or (theme=='dark' and tag in ('home','test','rules')):
     q.evaluate('scrollTo(0,0)');q.screenshot(path=str(folder/f'{tag}-{w}-{theme}.png'),full_page=not q.locator('#modal[open]').count())
   def confirm():
    click('#confirm');q.locator('#modal').wait_for(state='hidden')
   def cancel():
    click('#cancel');q.locator('#run').wait_for()
   q.wait_for_timeout(330);assert not errors,errors
   assert '宽带管家' in txt('#version'),txt('#alert')
   assert txt('#rate')=='0.90' and txt('#measured')=='6.720'
   shape('home')
   assert q.locator('[data-range="86400"]').get_attribute('aria-pressed')=='true'
   for t in [600,3600,21600,259200,604800,86400]:
    click('[data-range="'+str(t)+'"]')
    q.locator('#plot').wait_for()
   q.locator('#graph').press('Home');assert q.locator('#tip').is_visible()
   if w in (1440,390):
    click('#peakToggle');assert q.locator('#peakToggle').get_attribute('aria-pressed')=='false';click('#peakToggle')
   until('#devicesNote','24 小时')
   if w in (1440,390):
    q.locator('#deviceBucket').select_option('custom');confirm();until('#devicesNote','分钟账')
    locked=txt('#devicesNote')
    click('#whoLink');until('#devSummary','所选时段')
    q.locator('#devPeriod').select_option('custom');q.locator('#modal[open]').wait_for();click('#close')
    click('nav [data-page="home"]');until('#devicesNote','分钟账')
    assert locked==txt('#devicesNote')
    q.locator('#deviceBucket').select_option('follow')
   click('#inspectPeak');until('#modal','采集');confirm();until('#devSummary','所选时段')
   q.locator('#devPeriod').select_option('3600');until('#devSummary','1 小时')
   click('nav [data-page="home"]')
   q.locator('#deviceBucket').select_option('month');until('#devicesNote','本月')
   click('#whoLink');until('#devSummary','本月')
   click('nav [data-page="home"]');click('[data-window="604800"]')
   until('#devicesNote','1 周');assert q.locator('[data-range="604800"]').get_attribute('aria-pressed')=='true'
   click('[data-range="86400"]')
   click('#quick');q.locator('#quickProfile').select_option('micro');confirm()
   assert posts[-1][1]['direction']=='up' and posts[-1][1]['profile']=='micro'
   q.locator('#cancel').wait_for()
   if w in (390,1440):
    until('#meterUp','32.1');shape('gauge')
   cancel()
   click('nav [data-page="usage"]');shape('devices')
   click('[data-details]');q.locator('#modal[open]').wait_for();click('#close')
   click('[data-edit]');q.locator('#nickname').fill('客厅电脑');q.locator('#deviceCap').fill('2.5');q.locator('#mins').select_option('15');confirm()
   assert posts[-1][0]=='pass' and posts[-2][0]=='device' and posts[-2][1]['cap']==2500
   click('[data-u="bills"]');until('#protocolRows','HTTPS');shape('protocols')
   q.locator('#period').select_option('2026-11-01');q.wait_for_timeout(80)
   click('[data-u="history"]');click('[data-g="1"]');assert '实时' in txt('#curveTitle');shape('history')
   click('#histBody [data-date]');q.locator('dialog[open]').wait_for();click('#close')
   click('[data-u="pc"]');q.locator('#daily svg').wait_for();shape('pc')
   click('#pairBtn');click('#confirm');q.locator('#pairCode').wait_for();assert 'EXAMPLE' in q.locator('#pairCode').input_value()
   status['computers']=[dict(id='1'*24,label='卧室电脑',count=4,updated=status['now'])]
   refresh();until('#modal','配对完成');click('#close')
   q.locator('#pcDevice').select_option('1'*24)
   click('#forgetPC');confirm()
   click('nav [data-page="rules"]');until('#prediction','公网小时账');shape('rules')
   q.locator('#sqmDown').fill('500');refresh();assert q.locator('#sqmDown').input_value()=='500'
   click('#tryRates');confirm();q.locator('#revert').wait_for();click('#revert');q.locator('#trialBox').wait_for(state='hidden')
   click('[data-s="1"]');assert '严格模式' in txt('#ruleTip')
   q.locator('#hour').press('Home');assert q.locator('#hour').input_value()=='2'
   click('#reset');assert q.locator('#hour').input_value()=='8';click('#commit');confirm()
   click('nav [data-page="test"]');click('[data-t="1"]');q.locator('#selectUp').wait_for();shape('test')
   q.locator('#historyVisual').press('Home');assert 'Mbps' in txt('#historyFocus')
   click('#selectUp');q.locator('#stationFilter').fill('乐天');click('[data-station="rakuten"]')
   assert q.locator('#upNode').input_value()=='rakuten'
   click('#run');assert '日本' in txt('#modal');click('#close')
   click('#latencyQuick');assert 'TCP' in txt('#modal');click('#close')
   click('#selectUp');click('[data-station="duke"]')
   q.locator('#benchDirection').select_option('down');click('#selectDown');q.locator('#stationFilter').fill('163');click('[data-station="netease"]')
   assert q.locator('#mirror').input_value()=='netease'
   assert q.locator('#mirror option').count()==29
   q.locator('#benchDirection').select_option('down');click('#selectDown');click('[data-station="aliyun"]')
   assert '2 MiB' in txt('#smallBudget') and '上传' not in txt('#smallBudget')
   refresh();assert q.locator('#mirror').input_value()=='aliyun'
   click('#run');confirm();assert posts[-1][1]['mirror']=='aliyun';cancel()
   q.locator('#benchDirection').select_option('up');q.locator('#profile').select_option('compare')
   click('#run');assert '香港' in txt('#modal') and '1 MiB' in txt('#modal');confirm()
   assert posts[-1][1]['second']=='cmhk' and posts[-1][1]['confirm_region'];cancel()
   q.locator('#secondNode').select_option('twf');click('#run');assert '台湾' in txt('#modal');click('#close')
   q.locator('#profile').select_option('normal')
   assert txt('#dialValue')=='6.72' and q.locator('#cellDown').is_hidden()
   click('#selectUp');click('[data-station="cmhk"]')
   assert txt('#dialValue')=='4.586'
   click('#selectUp');click('[data-station="duke"]')
   assert txt('#dialValue')=='6.72' and '香港' not in txt('#dialSource')
   shape('up')
   click('[data-t="0"]');shape('probe')
   assert q.locator('#speedMetrics').is_hidden() and '1400 B' in txt('#probeMetrics')
   q.locator('#family').select_option('v6')
   assert '国内 IPv4' not in txt('#probeMetrics') and txt('#dialValue')=='—'
   click('[data-t="2"]');shape('full')
   assert q.locator('#node option').count()==4
   assert '超时' in txt('#errorPane') and '30 秒' in txt('#errorPane')
   click('#selectFull');q.locator('#stationArea').select_option('away')
   q.locator('#stationFilter').fill('45678');assert q.locator('[data-full]').count()==1
   click('[data-full="45678"]')
   assert txt('#dialValue')=='—' and q.locator('#errorPane').is_hidden()
   click('#run');assert '跨区' in txt('#modal') and '数 GB' in txt('#modal');click('#close')
   click('#directoryRefresh');assert '不会开始测速' in txt('#modal');click('#close')
   click('#directoryPing');assert 'TCP' in txt('#modal');click('#close')
   q.locator('#fullRoute').select_option('system');assert txt('#dialValue')=='75.6'
   shape('fullDone')
   click('#cal');assert q.locator('#calInfo').is_visible() and txt('#dialValue')=='—'
   click('#run');assert '单次校准' in txt('#modal');click('#close')
   click('#cal');q.locator('#fullRoute').select_option('wan')
   assert q.locator('#node').input_value()=='45678'
   click('#run');confirm()
   assert posts[-1][1]['confirm_region'] and posts[-1][1]['confirm_full'] and posts[-1][1]['node']==45678
   cancel()
   click('nav [data-page="home"]')
   status['stage']=1;status['targetName']='客厅电脑';status['plan']=dict(mac='02:00:00:00:01:01',bulk=12000)
   refresh();assert '12 Mbps' in txt('#guard5')
   status['sample_ok']=False;status['now']+=2;refresh()
   assert txt('#rate')=='—' and q.locator('#quick').is_disabled();shape('stale')
   assert not errors and not leaks,(errors,leaks)
   print('OK',w,theme,flush=True);c.close()
  print('validated',len(configs),'viewports/themes,',len(posts),'simulated actions, zero browser network or page errors')
  browser.close()
if __name__=='__main__':run()
