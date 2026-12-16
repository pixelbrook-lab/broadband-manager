// Device windows share the chart's minute boundaries, never the protection input.
let rankPeriod='follow',listPeriod='follow',rankPicked=null,listPicked=null,deviceOrder=0,rankOrder=0;
const chartPeriod=n=>'近 '+spanLabels[spans.indexOf(Number(n))];
const periodName=n=>n==='month'?'本月':n==='recent'?'近 5 分钟':n==='picked'?'所选时段':chartPeriod(n==='follow'?seconds:n);
const windowCache=new Map();
function periodMenu(id,value){
 const el=$(id),key=seconds+'-'+(value==='picked');
 if(el.dataset.period!==key){
   html(id,'<option value="follow">跟随曲线 · '+rangeLabel()+'</option>'+
    spans.map(n=>'<option value="'+n+'">'+chartPeriod(n)+'</option>').join('')+
    '<option value="month">本月累计</option><option value="recent">保护观察 · 5 分钟</option>'+
    (value==='picked'?'<option value="picked">所选时段</option>':'')+'<option value="custom">自选时段…</option>');
   el.dataset.period=key
 }
 el.value=value
}
function deviceRange(period,picked){
 if(period==='picked')return picked;
 const span=period==='follow'?seconds:Number(period);
 const end=Math.floor(D.now/60)*60+60;
 return {begin:end-span,end}
}
async function readWindow(period,picked){
 if(period==='recent'||period==='month'){
  const recent=period==='recent';
  if(offDevices())throw new Error('设备账暂未更新，请稍后重试。');
  const rows=D.devices.map(r=>({mac:r.mac,name:r.name,tx:recent?r.recent:r.tx,rx:recent?r.recent_rx:r.rx,peak:null}));
  return {rows,tx:sum(rows.map(x=>x.tx)),rx:sum(rows.map(x=>x.rx)),minutes:1,period}
 }
 const q=deviceRange(period,picked);
 if(!q)throw new Error('请选择要查看的时间。');
 const key=JSON.stringify([q,D.device_time||Math.floor(D.now/30),D.started]);
 if(!windowCache.has(key)){
   if(windowCache.size>=8)windowCache.delete(windowCache.keys().next().value);
   windowCache.set(key,withTimeout(history('window',q),7500).then(r=>{
     if(!Array.isArray(r?.rows)||(!r.expanded&&(r.begin!==q.begin||r.end!==q.end)))throw new Error('设备记录未对齐，请刷新。');
     return r
   }).catch(e=>{windowCache.delete(key);throw e}))
 }
 return windowCache.get(key)
}
function windowText(d){
 if(d.period==='month')return '本月累计，仅用于查账。';
 if(d.period==='recent')return '保护观察窗口已采集 '+progressText(D.device_span||0)+'，独立于上方曲线。';
 const empty=!d.minutes&&!d.coarse;
 const coverage=empty?'暂无设备记录':d.expanded?'仅有该小时的设备汇总，无法判断峰值瞬间由谁上传。':
   join([d.minutes?'分钟账覆盖 '+progressText(d.seconds):'',d.coarse?'小时账补充 '+d.coarse+' 个时段':'',
     d.seconds<.95*(d.end-d.begin)?'记录不完整':'']);
 return join([coverage,stale||offDevices()?'采集未更新，显示历史记录':'',d.devices>d.rows.length?'仅显示上传量前 '+d.rows.length+' 台':''])
}
const pickedLabel=d=>ts(d.begin).slice(0,-3)+' – '+ts(d.end).slice(0,-3);
const nameFor=r=>D.devices.find(x=>x.mac===r.mac)?.name||r.name||'未识别设备';
const rankRows=d=>{
 const sorted=d.rows.filter(r=>r.tx>0).sort((a,b)=>b.tx-a.tx),n=sorted.slice(0,3);
 if(d.tx>sum(n.map(r=>r.tx)))n.push({name:'其他设备',tx:d.tx-sum(n.map(r=>r.tx))});
 return n.map((r,i)=>{
   const name=nameFor(r),pct=r.tx*100/d.tx,icon=i===3?'network':/电脑|pc|desktop/i.test(name)?'screen':/nas|存储/i.test(name)?'server':'devices';
   return '<div class="rank"><span class="group">'+symbol(icon)+'<span title="'+esc(name)+'">'+esc(name)+'</span></span><div class="track"><i style="width:'+pct+'%"></i></div><b class="num">'+size(r.tx)+'</b><small>'+pct.toFixed(1)+'%</small></div>'
 }).join('')||blank(d.minutes||d.coarse?'已记录时段内没有设备上传。':'这里还没有设备统计。')
};
async function showRank(){
 const id=++rankOrder;
 periodMenu('deviceBucket',rankPeriod);
 const sig=rankPeriod+'-'+JSON.stringify(deviceRange(rankPeriod,rankPicked));
 const box=$('rank5');if(box.dataset.range!==sig){box.dataset.range=sig;html('rank5',blank('正在读取设备记录…'));text('devicesNote','')}
 try{
  const d=await readWindow(rankPeriod,rankPicked);
  if(rankOrder!==id||disposed)return;
  html('rank5',rankRows(d));
  text('devicesNote',join([rankPeriod==='picked'?pickedLabel(d):periodName(rankPeriod),d.tx?'设备上传 '+size(d.tx):'',windowText(d)]))
 }catch(e){if(rankOrder===id){html('rank5',blank(msg(e)));text('devicesNote','采集恢复后自动重试。')}}
}
function selectChart(n){
 if(!spans.includes(n))return;
 active=-1;try{localStorage.setItem(savedSpan,n)}catch(e){}
 setRange(n)
}
onButtons('range5','range',k=>selectChart(+k));
$('windows5').onclick=e=>{
 const b=e.target.closest('[data-window]');if(!b)return;
 rankPeriod='follow';selectChart(+b.dataset.window);showRank();$('current').scrollIntoView({block:'start'})
};
function chooseDevicePeriod(where){
 const home=where==='deviceBucket',el=$(where),chosen=el.value;
 const set=value=>{if(home){rankPeriod=value;showRank()}else{listPeriod=value;deviceList()}};
 if(chosen!=='custom'){set(chosen);return}
 el.value=home?rankPeriod:listPeriod;
 const end=Math.floor(D.now/60)*60+60,min=end-14*86400;
 const fmtDate=t=>timeFull(t).slice(0,16).replace(' ','T');
 const field=(label,id,value)=>'<label class="lab">'+label+'<input type="datetime-local" min="'+fmtDate(min)+'" max="'+fmtDate(end)+'" id="'+id+'" value="'+fmtDate(value)+'"></label>';
 modal('自选设备时段',blank('使用路由器当地时间，最多回看 14 天。结束时间不计入所选范围。')+field('从','rangeStart',end-3600)+field('到','rangeEnd',end),'查看排行',()=>{
   const offset=Date.parse(fmtDate(end)+'Z')/1000-end;
   const stamp=id=>Date.parse($(id).value+'Z')/1000-offset;
   const begin=stamp('rangeStart'),finish=stamp('rangeEnd');
   if(!(Number.isInteger(begin)&&Number.isInteger(finish)&&begin<finish&&begin>=min&&finish<=end))throw new Error('请选择最近 14 天内的有效时段。');
   if(home)rankPicked={begin,end:finish};else listPicked={begin,end:finish};set('picked')
 })
}
$('deviceBucket').onchange=()=>chooseDevicePeriod('deviceBucket');
$('devPeriod').onchange=()=>chooseDevicePeriod('devPeriod');
$('devSort').onchange=deviceList;
function openDevices(period,picked=rankPicked){
 listPicked=picked;listPeriod=period;sub='devices';$('devSort').value='tx';page('usage')
}
$('whoLink').onclick=()=>openDevices(rankPeriod);
let pointRequest=0;
async function inspectWindow(q,title,summary){
 const seq=++pointRequest;
 modal(title,blank(summary)+blank('正在核对设备账…'),'关闭');
 try{
  const d=await withTimeout(history('window',q),7500);
  if(seq!==pointRequest||!$('modal').open||$('modalTitle').textContent!==title)return;
  const help=d.expanded?'升级前只有整小时统计。这里列的是这一小时的设备排名，不能据此认定峰值来自某一台设备。':
     '设备约每 30 秒采集，按分钟汇总。设备账与公网采样口径不同，不能精确定位到秒。';
  modal(title,blank(summary)+'<div class="inspectMeta"><b>'+esc(pickedLabel(d))+'</b><small>'+esc(d.expanded?'整小时参考':windowText(d))+'</small></div>'+
   '<div class="mm"><div class="ranklist">'+rankRows(d)+'</div></div>'+blank(help),'看完整排行',()=>{
     openDevices('picked',q)
   })
 }catch(e){if(seq===pointRequest&&$('modal').open&&$('modalTitle').textContent===title)text('dialogNotice',msg(e))}
}
$('inspectPeak').onclick=()=>{
 const t=trendState;if(!t?.peakAt)return;
 const begin=Math.floor(t.peakAt/60)*60;
 inspectWindow({begin,end:begin+60,point:t.peakAt},'峰值附近的设备',ts(t.peakAt)+' · 全家上行 '+unit(t.peak))
};
function inspectPoint(i){
 const p=points[i];if(!p||!trendState||p[1]==null)return;
 const begin=Math.floor(p[0]/60)*60,end=Math.min(begin+Math.max(1,trendState.step)*60,Math.floor(edge/60)*60+60);
 inspectWindow({begin,end,point:p[5]||p[0]},'所选时段的设备',chartSelectText(i).join(' · '))
}
let touchStart=null;
$('graph').addEventListener('pointerdown',e=>{touchStart=[e.clientX,e.clientY]});
$('graph').onclick=e=>{
 if(!touchStart||Math.hypot(e.clientX-touchStart[0],e.clientY-touchStart[1])>10)return;
 focusAt(e);inspectPoint(active);touchStart=null
};
async function deviceList(){
 if(!D)return;
 const id=++deviceOrder,byEl=$('devSort');
 periodMenu('devPeriod',listPeriod);
 const scoped=listPeriod!=='month'&&listPeriod!=='recent';
 byEl.querySelector('[value="peak"]').disabled=!scoped;
 if(!scoped&&byEl.value==='peak')byEl.value='tx';
 const by=byEl.value,wrap=$('deviceRows'),signature=listPeriod+'-'+JSON.stringify(deviceRange(listPeriod,listPicked));
 if(wrap.dataset.range!==signature){
   wrap.dataset.range=signature;wrap._key='';html('deviceRows',blank('正在读取设备记录…'));show('devPicked',false);
   text('devSummary','')
 }
 let d;
 try{d=await readWindow(listPeriod,listPicked)}
 catch(e){if(deviceOrder===id){wrap._key='';html('deviceRows',blank(msg(e)));text('devSummary','设备记录读取失败')}return}
 if(id!==deviceOrder||disposed)return;
 const known=!!(d.minutes||d.coarse),live=new Map(D.devices.map(r=>[r.mac,r]));
 const book=new Map(d.rows.map(r=>[r.mac,r]));
 const devices=[...new Set([...book.keys(),...live.keys()])].map(k=>{
   const v=book.get(k),r=live.get(k);
   return {...(r||{mac:k,name:v.name,pref:{}}),canManage:!!r&&/^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/.test(k),
     sent:v?v.tx:known&&d.devices<=d.rows.length?0:null,received:v?v.rx:known&&d.devices<=d.rows.length?0:null,
     score:v?(by==='all'?v.tx+v.rx:v[by])??-1:-1,windowPeak:v?.peak}
 }).sort((a,b)=>b.score-a.score||(b.sent||0)-(a.sent||0));
 text('devSummary',join([periodName(listPeriod),known?'上传 '+size(d.tx)+' / 下载 '+size(d.rx):'',windowText(d)]));
 show('devPicked',listPeriod==='picked');
 if(listPeriod==='picked')text('devPicked',join([pickedLabel(d),d.point?'选中 '+ts(d.point):'',d.expanded?'仅供整点参考':'按分钟统计']));
 const key=JSON.stringify([by,devices,d.tx,D.plan.mac,scoped,stale]);
 if(wrap._key===key)return;
 wrap._key=key;
 html('deviceRows',devices.map((r,i)=>{
  const info=join([r.mac===D.plan.mac?'单机保护中':'',r.until>D.now?'放行至 '+ts(r.until).slice(-8):'',r.pref?.exempt?'免单机限制':'',r.warn?'已超设备参考值':'']);
  const pct=d.tx&&r.sent!=null?r.sent/d.tx*100:null;
  return '<div class="item"><div class="idHead"><b>'+esc(r.name)+'</b><small>'+esc(r.ip||r.mac)+'</small>'+(info?'<small class="notice">'+esc(info)+'</small>':'')+'</div>'+
   '<div class="sentCol"><small>上传'+(pct!=null?' · '+pct.toFixed(1)+'%':'')+'</small><b>'+size(r.sent)+'</b><div class="track"><i style="width:'+(pct||0)+'%"></i></div></div>'+
   '<div><small>下载</small><b>'+size(r.received)+'</b>'+(scoped?'<small>峰值 '+unit(r.windowPeak)+'</small>':'')+'</div>'+
   '<div class="deviceActions"><button class="textbtn" data-details="'+i+'">历史</button>'+(r.canManage?'<button class="textbtn" data-edit="'+i+'">管理</button>':'')+'</div></div>'
 }).join('')||blank('暂时没有设备记录。'));
 wrap.querySelectorAll('button[data-details]').forEach(b=>b.onclick=()=>deviceHistory(devices[+b.dataset.details]));
 wrap.querySelectorAll('button[data-edit]').forEach(b=>b.onclick=()=>editDevice(devices[+b.dataset.edit]))
}
function deviceHistory(r){
 modal(r.name+' · 设备日账','<select id="deviceDays" aria-label="设备历史天数"><option value="7">近 7 天</option><option value="30" selected>近 30 天</option><option value="90">近 90 天</option><option value="365">近一年</option></select>'+blank('仅列已采集的设备增量，首尾日期可能不完整。')+'<div id="dailyItems"></div>','关闭');
 const target=$('dailyItems'),sel=$('deviceDays');
 const read=async()=>{
  const days=Number(sel.value);target.textContent='正在读取…';
  try{
    const rows=await history('deviceDaily',{mac:r.mac,days});
    if(Number(sel.value)!==days||!target.isConnected)return;
    const max=Math.max(1,...rows.map(v=>v[1]));
    target.innerHTML=rows.reverse().map(([date,up,down])=>noteCell(date,'↑ '+size(up)+'　↓ '+size(down))+'<div class="track"><i style="width:'+100*up/max+'%"></i></div>').join('')||blank('暂无设备历史。')
  }catch(e){target.textContent=msg(e)}
 };
 sel.onchange=read;read()
}
