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
    if method=='status':return dict(ok=True,data=status)
    args=json.loads(vals[-1]) if vals else {}
    if method=='history':
     z=args['tab']
     val={'pc':pc,'tests':status['last'],'days':status['daily'],'events':status['events'],'hourly':[[i,20000000,3600] for i in range(24*4)],'month':status['devices'],'protocols':{'family':{'4':[20,30,2],'6':[31,12,1]},'protocols':[['HTTPS',23,78,11]]},'deviceDays':[[450000,44,22]],'hours':[[450001,380,580,60]],'minutes':[[1230000,32,57,60]],'testarchive':status['last'] if not args.get('before') or args['before']>status['now'] else []}[z]
     return dict(ok=True,data=val)
    assert method=='control'
    kind=vals[0];posts.append((kind,args))
    if kind=='test':status['testing']=dict(kind=args['kind'],state='running',phase='连接服务器',started=status['now'])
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
   def refresh():q.evaluate('async()=>await window.bg()')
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
   q.wait_for_timeout(320);assert not errors,errors
   assert '宽带管家' in txt('#version'),txt('#alert')
   assert txt('#rate')=='0.90' and txt('#measured')=='6.720'
   shape('home')
   click('[data-range="60"]');q.locator('#graph').press('Home');assert q.locator('#tip').is_visible()
   click('[data-sort="1"]');assert '本月' in txt('#devicesNote')
   click('#quick');q.locator('#quickProfile').select_option('micro');confirm()
   assert posts[-1][1]['direction']=='up' and posts[-1][1]['profile']=='micro'
   click('#quick');cancel()
   click('nav [data-page="usage"]');shape('devices')
   click('[data-details]');q.locator('#modal[open]').wait_for();click('#close')
   click('[data-edit]');q.locator('#nickname').fill('客厅电脑');q.locator('#mins').select_option('15');confirm()
   assert posts[-1][0]=='pass'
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
   click('nav [data-page="test"]');click('[data-t="1"]');q.locator('#mirror').wait_for();shape('test')
   assert q.locator('#mirror option').count()==23
   click('[data-dir="down"]');q.locator('#mirror').select_option('aliyun')
   assert '2 MiB' in txt('#smallBudget') and '上传' not in txt('#smallBudget')
   refresh();assert q.locator('#mirror').input_value()=='aliyun'
   click('#run');confirm();assert posts[-1][1]['mirror']=='aliyun';cancel()
   click('[data-dir="up"]');q.locator('#profile').select_option('compare')
   click('#run');assert '香港' in txt('#modal') and '1 MiB' in txt('#modal');confirm()
   assert posts[-1][1]['second']=='cmhk' and posts[-1][1]['confirm_region'];cancel()
   click('[data-t="2"]');click('#cal');assert q.locator('#calInfo').is_visible()
   click('nav [data-page="home"]')
   status['stage']=1;status['targetName']='客厅电脑';status['plan']=dict(mac='02:00:00:00:01:01',bulk=12000)
   refresh();assert '12 Mbps' in txt('#guard5')
   status['now']-=100;refresh();assert txt('#rate')=='—' and q.locator('#quick').is_disabled();shape('stale')
   assert not errors and not leaks,(errors,leaks)
   print('OK',w,theme,flush=True);c.close()
  print('validated',len(configs),'viewports/themes,',len(posts),'simulated actions, zero browser network or page errors')
  browser.close()
if __name__=='__main__':run()
