"""Run a disconnected Edge session with a stalled global poller. Skip all outbound probes."""
import sys,os,time,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from fixtures import fixtures
base=Path(__file__).resolve().parents[1]
src=(base/'root/www/luci-static/resources/view/uplinkguard/overview.js').read_text('utf8')
status,_=fixtures()
calls=[];errors=[];frozen=False
def handle(method,params):
 if method=='status':
  if not frozen:status['now']=int(time.time())
  calls.append((time.monotonic(),status['now']))
  return {'ok':True,'data':status}
 if method=='history':
  t=json.loads(params[-1])['tab']
  if t=='window':
   a=json.loads(params[-1])
   return {'ok':True,'data':dict(rows=[],begin=a['begin'],end=a['end'],minutes=0,seconds=0,tx=0,rx=0,coarse=0)}
  if t=='trend':
   return {'ok':True,'data':dict(span=86400,points=[],begin=0,step=10,now=status['now'])}
  return {'ok':True,'data':[]}
 raise AssertionError(method)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('EDGE_EXE',r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'),headless=True,args=['--disable-background-networking','--disable-sync'])
 ctx=b.new_context(offline=True,viewport={'width':390,'height':844})
 p=ctx.new_page();p.set_default_timeout(4500)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.expose_function('localRead',handle)
 p.set_content('<!doctype html><main id="container"></main>')
 # Deliberately invoke the startup callback before DOM attachment, then provide no further LuCI pulses.
 p.evaluate("""s=>{const v=new Function('view','rpc','poll',s)({extend:x=>x},{declare:d=>(...vals)=>localRead(d.method,vals)},{add:f=>{window.monitor=f; f()},remove:()=>{}});document.getElementById('container').append(v.render())}""",src)
 p.wait_for_timeout(21200)
 assert 3<=len(calls)<=6 and len(set(t[1] for t in calls))>=3,calls
 assert not p.locator('#alert').is_visible() and not errors,(p.locator('#alert').inner_text(),errors)
 print('PASS continued updates after early callback and missing poller',len(calls),flush=True)
 frozen=True
 p.wait_for_timeout(28600)
 assert p.locator('#alert').is_visible() and p.locator('#quick').is_disabled()
 print('PASS timestamp stall reflected',flush=True)
 frozen=False
 p.evaluate("()=>document.dispatchEvent(new Event('visibilitychange'))")
 p.locator('#alert').wait_for(state='hidden')
 assert not p.locator('#quick').is_disabled()
 print('PASS foreground recovery',flush=True)
 p.evaluate("()=>document.getElementById('container').replaceChildren()")
 n=len(calls);p.wait_for_timeout(1100)
 assert len(calls)==n and not errors
 print('PASS detached views stop polling',flush=True)
 ctx.close();b.close()
