// Keep a single in-flight status read. LuCI may call a poll callback during rendering
// before the new host is attached, or suspend a request while the tab is hidden.
let lastProgress=0,lastKick=0,refreshing=null,connected=false,disposed=false,guardTimer;
function withTimeout(promise,ms){
 let id;return Promise.race([promise,new Promise((resolve,reject)=>{id=setTimeout(()=>reject(new Error('路由器没有及时回复')),ms)})]).finally(()=>clearTimeout(id))
}
function cleanup(){
 if(disposed)return;
 disposed=true;clearInterval(guardTimer);clearTimeout(countTimer);clearTimeout(quickTimer);clearTimeout(trialTimer);clearTimeout(meterTimer);stopAnimation();stopCode();
 poll.remove(updateView);document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('pageshow',onVisible);
 window.removeEventListener('online',onVisible);window.removeEventListener('focus',onVisible)
}
function updateView(force=false){
 if(disposed)return;
 if(!host.isConnected){if(connected)cleanup();return}
 connected=true;
 if(document.hidden&&!force)return;
 const now=performance.now();
 if(refreshing&&!force)return refreshing;
 if(!force&&lastKick&&now-lastKick<(D?.testing?850:3100))return;
 lastKick=now;
 const work=refresh(!!force).finally(()=>{if(refreshing===work)refreshing=null;mount.querySelector('main').inert=false});
 refreshing=work;return work
}
function onVisible(){
 if(document.hidden)return;
 // Only invalidate a read that has actually stopped advancing.
 if(refreshing&&performance.now()-lastKick<2200)return;
 if(host.isConnected){trendKey='';updateView(true)}
}
$('retryState').onclick=()=>updateView(true);
document.addEventListener('visibilitychange',onVisible);
window.addEventListener('pageshow',onVisible);window.addEventListener('online',onVisible);window.addEventListener('focus',onVisible);
guardTimer=setInterval(()=>{
 if(!host.isConnected){if(connected)cleanup();return}
 connected=true;
 if(document.hidden)return;
 const elapsed=performance.now()-lastKick;
 if(!refreshing&&(!D||elapsed>(D.testing?1500:6300)))updateView();
 if(D&&!stale&&!refreshing&&performance.now()-lastRead>20000){
  stale=true;text('topState','正在重新读取');show('retryState',true);
  text('alert','未能取得当前数据，正在重连。');show('alert',true);
  if(tab==='home')home();$('tryRates').disabled=true;$('persist').disabled=true;$('run').disabled=true
 }
},1000);
mount.querySelector('main').inert=true;
poll.add(updateView,5);
setTimeout(()=>{if(!host.isConnected&&!connected)return;updateView()},0);
