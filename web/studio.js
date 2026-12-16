let upListKey='',preference='duke',meterTimer,liveMeter=null,meterWait=false,
    gaugeTarget=0,gaugeRead=0,anim=0,topValue=100,historyIndex=-1,historyRows=[],historyDays=7,lastChartData='',historyFocusId=0;
const allNodes=()=>D.uploads||[];
const otherNode=first=>allNodes().find(x=>x.id!==first)?.id||'';
const labelByKey=key=>allNodes().find(v=>v.id===key)?.name||'未选择';
const areaByKey=key=>allNodes().find(v=>v.id===key)?.area||'';
const regionInfo=ids=>{
 const key=ids.filter(k=>k&&k!=='duke');
 if(!key.length)return '';
 const areas=Array.from(new Set(key.map(areaByKey)));
 return '本次包含'+areas.join('、')+'路径，结果受跨区线路影响。'+(key.some(k=>k!=='cmhk')?'本地无法解析所选公开站点时，会使用阿里或腾讯的 HTTPS DNS 仅查询该站域名。':'')
};
function latencyLabel(scope,key){
 const t=D.node_times?.[scope];if(!t||D.now-t.at>1800||!Object.hasOwn(t.rows||{},key))return '';
 const n=t.rows[key];return n==null?' · 未连通':' · '+n+' ms'
}
function nodeOptions(active='',omit=''){
 return allNodes().filter(q=>q.id!==omit).map(v=>'<option value="'+esc(v.id)+'" '+(active===v.id?'selected':'')+'>'+esc(v.area+' · '+v.name+latencyLabel('up',v.id))+'</option>').join('')
}
function uploadOptions(){
 const key=JSON.stringify([allNodes(),D.node_times?.up?.at,Math.floor(D.now/1800)]);
 const first=$('upNode').value||preference,second=$('secondNode').value||otherNode(first);
 if(key!==upListKey){html('upNode',nodeOptions(first));upListKey=key}
 if($('secondNode').dataset.key!==key+first){
  html('secondNode',nodeOptions(second===first?otherNode(first):second,first));
  $('secondNode').dataset.key=key+first
 }
}
function stationChooser(side){
 const upload=side==='up',list=upload?allNodes():D.mirrors;
 const current=upload?$('upNode').value:$('mirror').value,times=D.node_times?.[side]||{},known=D.now-times.at<=1800?times.rows||{}:{};
 modal(upload?'选择上传站':'选择下载镜像','<div class="stationFilters"><input id="stationFilter" type="search" aria-label="筛选节点" placeholder="输入地区、站名或域名"><button class="textbtn" id="pingList">测延迟</button></div><p class="small" id="stationMeta"></p><div class="stations" id="stationList"></div><p class="small">延迟是路由器到节点的 TCP 建连时间，保留 30 分钟。只在你点击并确认后检测。</p>','关闭');
 const sorted=list.slice().sort((a,b)=>(known[a.id]??Infinity)-(known[b.id]??Infinity));
 function results(){
  const term=$('stationFilter').value.trim().toLowerCase();
  const rows=sorted.filter(v=>(v.name+' '+v.host+' '+v.id+' '+(v.area||v.group)).toLowerCase().includes(term));
  const line=x=>'<button type="button" data-station="'+esc(x.id)+'" aria-pressed="'+(x.id===current)+'"><span><b>'+esc(x.name)+'</b><small>'+esc((x.group||x.area)+(x.mib?' · '+x.mib+' MiB':''))+'</small></span><span class="'+(known[x.id]!=null?'passNode':'')+'">'+(x.id==='auto'?'':known[x.id]!=null?known[x.id]+' ms':Object.hasOwn(known,x.id)?'未连通':'未测')+'</span></button>';
  text('stationMeta',rows.length+' / '+list.length+' 个站点'+(Object.keys(known).length?' · 按建连时间排序 · '+ts(times.at):''));
  html('stationList',(!upload&&term===''?line({id:'auto',name:'自动换站',area:'最多 3 站共用下载额度'}):'')+(rows.map(line).join('')||blank('没有匹配节点。')));
  root.querySelectorAll('[data-station]').forEach(b=>b.onclick=()=>{
   $(upload?'upNode':'mirror').value=b.dataset.station;
   if(upload)preference=b.dataset.station;
   $('modal').close();drawTest()
  })
 }
 $('stationFilter').oninput=results;results();
 $('pingList').onclick=()=>{
  $('modal').close();askLatency(side)
 }
}
function quickDialog(){
 modal('只测上行',blank('由软路由本机发起，不测试下载，数据量计入公网用量。')+
  '<label class="lab">上传站<select id="quickHost">'+nodeOptions('duke')+'</select></label>'+
  '<label class="lab">检测方式<select id="quickProfile"><option value="normal">自适应短测 · 低于 29 MiB</option><option value="micro">微量预检 · 256 KiB</option><option value="compare">双站对比 · 共 1 MiB</option></select></label>'+
  '<label class="lab" id="quickSecondBox" hidden>对照站<select id="quickSecond"></select></label><div class="tip" id="quickAdvice"></div>','确认测速',async()=>{
    if(off()||D.trial)throw new Error('当前状态已变化，请刷新后重试');
    const profile=$('quickProfile').value,upload=$('quickHost').value,second=profile==='compare'?$('quickSecond').value:'';
    await control('test',{kind:'small',direction:'up',mirror:'auto',profile,upload,second,confirm_region:upload!=='duke'||!!second,confirm:true},'上行检测已启动');
    direction='up';testKind=1;uploadOptions();$('upNode').value=upload;$('profile').value=profile;uploadOptions();if(second)$('secondNode').value=second;
    page('test')
  });
 const redraw=()=>{
  const key=$('quickHost').value,kind=$('quickProfile').value,isCompare=kind==='compare';
  if($('quickSecond').dataset.first!==key){html('quickSecond',nodeOptions(otherNode(key),key));$('quickSecond').dataset.first=key}
  $('quickSecondBox').hidden=!isCompare;
  text('quickAdvice',join([D.busy_line?'当前已有上传负载，建议空闲再测。':'',D.stage?'当前正在保护，结果不代表终端速度。':'',
   isCompare?'两站分别测试 512 KiB，依次执行。':kind==='micro'?'只验证小样本连通性，不能说明套餐峰值。':'先进行 256 KiB 预检，再分配正式样本。',
   regionInfo([key,isCompare?$('quickSecond').value:''])]))
 };
 $('quickHost').onchange=$('quickProfile').onchange=$('quickSecond').onchange=redraw;redraw()
}
function goTrend(){$('trendCard').scrollIntoView({block:'start',behavior:'auto'})}
$('jumpHistory').onclick=goTrend;
function canvasFor(id){
 const canvas=$(id),w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return null;
 const scale=Math.min(window.devicePixelRatio||1,3);
 const sw=Math.ceil(w*scale),sh=Math.ceil(h*scale);
 if(canvas.width!==sw||canvas.height!==sh){canvas.width=sw;canvas.height=sh}
 const c=canvas.getContext('2d');c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);
 return {c,w,h}
}
const nightUI=()=>window.matchMedia('(prefers-color-scheme: dark)').matches;
function gauge(speed,scale,stage){
 const canvas=canvasFor('dial');if(!canvas)return;
 const {c,w,h}=canvas;
 const cx=w/2,cy=h*.535,r=Math.min(w*.408,h*.45),from=.77*Math.PI,span=1.46*Math.PI;
 const fraction=Math.min(1,Math.max(0,speed/scale)),end=from+fraction*span;
 const dark=nightUI(),mainColor=stage==='up'?(dark?'#c2aaff':'#744adc'):stage==='down'?(dark?'#49cefc':'#0085c7'):(dark?'#57e5c7':'#0b8478');
 const ink=dark?'#bbd3df':'#526e82',line=dark?'#567384':'#b6cbd6';
 c.lineCap='round';
 const stroke=(radius,a,b,width,color)=>{c.beginPath();c.arc(cx,cy,radius,a,b);c.lineWidth=width;c.strokeStyle=color;c.stroke()};
 const dot=(a,rr)=>[cx+rr*Math.cos(a),cy+rr*Math.sin(a)];
 const grad=c.createLinearGradient(cx-r,cy+r,cx+r,cy-r);
 grad.addColorStop(0,stage==='up'?'#e36699':'#5a70df');grad.addColorStop(.55,mainColor);grad.addColorStop(1,stage==='up'?'#9456f6':'#20c2c8');
 stroke(r*.85,from,from+span,r*.064,dark?'#284954':'#dbe7ed');
 stroke(r*.745,from,from+span,1,dark?'#335463':'#d7e4e9');
 if(fraction>0)stroke(r*.85,from,end,r*.064,grad);
 for(let i=0;i<=60;i++){
  const a=from+span*i/60,major=i%15===0;
  const [x1,y1]=dot(a,r*(major?.93:.972)),[x2,y2]=dot(a,r*1.015);
  c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=a<=end?mainColor:line;c.lineWidth=major?2:1;c.stroke();
  if(major){
   const [x,y]=dot(a,r*.665);
   c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;c.font='550 '+Math.min(14,Math.max(10,r*.087))+'px "Segoe UI",sans-serif';
   c.fillText(String(+(scale*i/60).toFixed(2)),x,y)
  }
 }
 if(speed>=0){
  const [x,y]=dot(end,r*.85);c.fillStyle=dark?'#162e42':'#fff';c.strokeStyle=mainColor;c.lineWidth=3.4;
  c.beginPath();c.arc(x,y,r*.059,0,Math.PI*2);c.fill();c.stroke()
 }
}
function stopAnimation(){if(anim)cancelAnimationFrame(anim);anim=0}
function updateDial(v,max,dir){
 const next=v??-1,key=dir+'-'+max;
 if($('dial').dataset.key!==key){gaugeRead=0;$('dial').dataset.key=key}
 const start=gaugeRead;gaugeTarget=next;topValue=max;stopAnimation();
 if(next<0||window.matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(next-start)<.005){gaugeRead=next;gauge(next,max,dir);return}
 const t=performance.now();
 function step(now){
   const ratio=Math.min(1,(now-t)/300);
   gaugeRead=Math.max(0,start)+(gaugeTarget-Math.max(0,start))*(1-Math.pow(1-ratio,3));gauge(gaugeRead,max,dir);
   if(ratio<1)anim=requestAnimationFrame(step);else anim=0
 }
 anim=requestAnimationFrame(step)
}
function spark(id,list,side){
 const canvas=canvasFor(id);if(!canvas)return;
 const {c,w,h}=canvas,up=side==='up';
 if(list.length<1)return;
 const max=Math.max(.01,...list),color=up?(nightUI()?'#c6aaff':'#8055df'):(nightUI()?'#60d6ff':'#038ad4');
 const a=new Path2D();
 list.forEach((v,i)=>{
    const x=list.length>1?3+(w-6)*i/(list.length-1):w/2,y=5+(h-9)*(1-v/max);
    if(i===0)a.moveTo(x,y);else a.lineTo(x,y);
    if(i===list.length-1){c.fillStyle=color;c.beginPath();c.arc(x,y,2.8,0,Math.PI*2);c.fill()}
 });
 if(list.length<2)return;
 const b=new Path2D(a);b.lineTo(w-3,h);b.lineTo(3,h);b.closePath();
 const gradient=c.createLinearGradient(0,0,0,h);
 gradient.addColorStop(0,up?'rgba(152,93,241,.28)':'rgba(25,153,228,.29)');gradient.addColorStop(1,'rgba(64,172,240,0)');
 c.fillStyle=gradient;c.fill(b);c.lineJoin='round';c.lineWidth=2;c.strokeStyle=color;c.stroke(a)
}
function relevant(){
 if(!D)return null;
 if(D.testing)return D.testing;
 const all=(records.length?records:D.last);
 return all.find(t=>t.kind===kinds[testKind]&&(testKind!==1||
   (direction==='up'?(t.up!=null||t.direction==='up'):direction==='down'?(t.down!=null||t.direction==='down'):t.direction==='both'||!t.direction)))||
   (testKind===1&&direction==='up'?D.last_upload:null)
}
function renderMeter(){
 if(!D||tab!=='test')return;
 const r=relevant(),pending=D.testing;
 const m=pending&&liveMeter?.started===pending.started?Object.assign({},pending,liveMeter):r;
 const running=!!pending,mode=m?.kind,trace=m?.trace||{};
 if(running&&mode==='latency')text('pingProgress',m.phase+' · 延迟为 TCP 建连耗时');

 let side=running?(m?.side||'probe'):m?.up!=null?'up':m?.down!=null?'down':'probe';
 if(!m&&testKind===1)side=direction==='down'?'down':'up';
 let speed=(running?m?.rate:side==='probe'?m?.idle?.mean:m?.[side])??null;
 let scale=side==='probe'?200:side==='up'?D.cfg.plan_up:D.cfg.plan_down;
 if(speed!=null&&speed>scale)scale=[10,20,50,100,200,500,1000,2500,5000,10000].find(n=>n>=speed)||Math.ceil(speed/100)*100;
 if(!(scale>0))scale=100;
 $('bench').dataset.stage=side;
 for(const [s,k] of [['probe','Ping'],['down','Down'],['up','Up']])$('phase'+k).classList.toggle('on',s===side);
 const number=v=>v==null?'—':String(+(+v).toFixed(v<10?3:v<100?2:1));
 txtMeter('dialValue',number(speed));$('dialValue').style.fontSize=number(speed).length>6?'2.1em':'';
 txtMeter('dialUnit',side==='probe'?'ms':'Mbps');
 txtMeter('dialAlt',speed==null?'':side==='probe'?'公网延迟':'约 '+fmt(speed/8)+' MB/s');
 txtMeter('dialLabel',running?(m?.phase||'准备中'):!r?'准备就绪':r.state==='cancelled'?'已停止':r.state==='failed'?'未完成':side==='up'?'上次上传':side==='down'?'上次下载':'最近体检');
 txtMeter('dialSource',running?(mode==='latency'?'TCP 建连测试':join([m.down_name||'',m.up_name||''])||'正在连接所选站点'):r?join([ts(r.started),r.server||perfName(r)]):'选择下方选项后开始');
 const amount=running&&m?.expected?'传输进度约 '+size(m.transferred)+' / '+size(m.expected):r?join([r.down_bytes?'下载 '+size(r.down_bytes):'',r.up_bytes?'确认上传 '+size(r.confirmed_bytes||r.up_bytes):'']):'';
 txtMeter('dialUse',amount||(running?'等待返回数据':'按方向分别显示实测结果'));
 const avg=m?.idle?.mean??(mode==='probe'?m?.probes?.find(p=>p.size===56&&p.target==='国内 IPv4')?.mean:null);
 const jitter=m?.idle?.jitter??(mode==='probe'?m?.probes?.find(p=>p.size===56&&p.target==='国内 IPv4')?.jitter:null);
 if(!running&&side==='probe'&&avg!=null){speed=avg;txtMeter('dialValue',number(avg));txtMeter('dialAlt','公网延迟')}
 txtMeter('meterPing',number(avg));txtMeter('meterJitter',number(jitter));
 for(const [k,n] of [['down','Down'],['up','Up']]){
   const active=running&&k===side;
   const value=active?(m.rate??m[k]):m?.[k];
   $('cell'+n).classList.toggle('current',active);
   txtMeter('meter'+n,number(value));
   const series=trace[k]||[];
   txtMeter('tag'+n,active?'阶段估算':value==null?'':r?.state==='cancelled'?'已停止':'实测');
   txtMeter('convert'+n,value!=null?'约 '+fmt(value/8)+' MB/s':running?'等待结果':((k==='up'&&r?.direction==='down')||(k==='down'&&r?.direction==='up'))?'未测试':'未取得样本');
   spark('line'+n,series,k)
 }
 updateDial(speed,scale,side);
}
function txtMeter(id,value){if($(id).textContent!==String(value))text(id,value)}
function syncMeter(){
 clearTimeout(meterTimer);
 if(!D?.testing||tab!=='test'||document.hidden||disposed||stale){if(!D?.testing)liveMeter=null;return}
 if(meterWait)return;
 const t=D.testing.started;
 meterTimer=setTimeout(async()=>{
    if(document.hidden||!host.isConnected||!D.testing||D.testing.started!==t||tab!=='test')return;
    meterWait=true;
    try{
      const packet=check(await withTimeout(UGmeter(),2300));
      if(packet&&packet.started===D.testing?.started&&!stale){liveMeter=packet;renderMeter()}
      else if(!packet&&D.testing?.started===t&&!refreshing&&performance.now()-lastRead>700)await updateView(true)
    }catch(e){liveMeter=null}
    finally{meterWait=false;syncMeter()}
 },460)
}
new ResizeObserver(()=>{if(tab==='test'&&D){renderMeter();drawHistoryPlot()}}).observe($('bench'));


function updateHistoryPlot(){
 if(!D)return;
 const mode=$('historyKind').value,cut=historyDays?D.now-historyDays*86400:-Infinity;
 mark('filterRange','hspan',historyDays);
 const rows=[];
 for(const r of records){
   if(!['ok','partial'].includes(r.state)||r.changed||r.started<cut)continue;
   const type=r.kind==='full'?'full':r.kind==='small'?(r.profile||'normal'):'skip';
   if(type!==mode)continue;
   for(const point of (mode==='compare'?r.samples||[]:[r])){
     if(!Number.isFinite(point.up)||point.up<0)continue;
     rows.push({when:r.started,station:point.name||serverName(r),value:point.up,elapsed:point.seconds||r.up_sec,bytes:point.bytes||r.up_bytes,mode,partial:r.state==='partial'})
   }
 }
 const choices=[...new Set(rows.map(v=>v.station))],sel=$('historyHost'),old=sel.value;
 const options='<option value="">全部上传站</option>'+choices.map(k=>'<option value="'+esc(k)+'">'+esc(k)+'</option>').join('');
 if(sel.dataset.signature!==options){html('historyHost',options);if(choices.includes(old))sel.value=old;sel.dataset.signature=options}
 historyRows=rows.filter(r=>!sel.value||sel.value===r.station).sort((a,b)=>a.when-b.when);
 const count=historyRows.length;
 show('historyVisual',count>0);show('historyFocus',count>0);
 $('historyVisual').setAttribute('aria-valuemin',1);$('historyVisual').setAttribute('aria-valuemax',Math.max(1,count));
 if(!count){html('historyStats',blank('这个时段还没有符合条件的上传记录。可以切换规格或时间范围。'));text('historyHint','');return}
 const val=historyRows.map(x=>x.value),sorted=val.slice().sort((a,b)=>a-b),mid=Math.floor(count/2);
 const med=count%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
 const display=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:3});
 html('historyStats',[['最近一次',display(val.at(-1))+' Mbps'],['中位数',display(med)+' Mbps'],['最高',display(sorted.at(-1))+' Mbps'],['有效样本',count+' 次']].map(v=>'<div><small>'+v[0]+'</small><b>'+esc(v[1])+'</b></div>').join(''));
 const stamp=JSON.stringify([mode,historyDays,sel.value,count,historyRows.at(-1).when]);
 if(stamp!==lastChartData){lastChartData=stamp;historyIndex=count-1}
 const multiple=new Set(historyRows.map(r=>r.station)).size>1;
 text('historyHint',join(['按采样顺序等距排列，可点选查看',multiple?'不同节点分色，建议单站比较':'只比较同类测试',mode==='micro'?'微量样本不代表带宽上限':'',records.length>=60&&!allRead?'仅统计已加载记录，可在页尾加载更早样本':'']));
 drawHistoryPlot()
}
function drawHistoryPlot(){
 if(!historyRows.length||tab!=='test')return;
 const obj=canvasFor('historyCanvas');if(!obj)return;
 const {c,w,h}=obj,n=historyRows.length,dark=nightUI();
 const peak=Math.max(...historyRows.map(v=>v.value));
 const max=[.3,.6,1.2,1.5,2.4,3,5,10,15,30,50,90,100,150,250,500,1000,2500].find(z=>z>=peak*1.04)||peak*1.15;
 const left=47,right=w-12,base=h-30,top=15;
 const X=i=>n===1?(left+right)/2:left+i/(n-1)*(right-left);
 const Y=v=>base-(base-top)*v/max;const color=dark?'#bad0da':'#577182';
 const colors=dark?['#b79bff','#46d4e8','#f1b674','#92e698','#fb90b9','#80bffa']:['#7753d5','#008ea4','#be610c','#258c63','#bf457c','#2b70d3'];
 const idx=Math.max(0,Math.min(historyIndex,n-1));
 const stations=[...new Set(historyRows.map(r=>r.station))],multi=stations.length>1;
 c.font='12px "Segoe UI", Arial, sans-serif';c.textBaseline='middle';c.lineWidth=1;
 for(let i=0;i<4;i++){
   const v=max*i/3,y=Y(v);c.textAlign='right';c.fillStyle=color;c.fillText(String(+v.toFixed(2)),left-9,y);
   c.strokeStyle=dark?'#39505b':'#e2e9ef';c.beginPath();c.moveTo(left,y);c.lineTo(right,y);c.stroke()
 }
 if(!multi&&n>1){
   const line=new Path2D();
   historyRows.forEach((v,i)=>{if(i===0)line.moveTo(X(i),Y(v.value));else line.lineTo(X(i),Y(v.value))});
   const area=new Path2D(line);area.lineTo(right,base);area.lineTo(left,base);area.closePath();
   const fill=c.createLinearGradient(0,top,0,base);fill.addColorStop(0,'rgba(130,91,223,.25)');fill.addColorStop(1,'rgba(130,91,223,.02)');c.fillStyle=fill;c.fill(area);
   c.strokeStyle=colors[0];c.lineWidth=2;c.lineJoin='round';c.stroke(line)
 }
 c.strokeStyle=dark?'#a2b7cf':'#91a7bd';c.lineWidth=1;c.setLineDash([3,4]);c.beginPath();c.moveTo(X(idx),top);c.lineTo(X(idx),base);c.stroke();c.setLineDash([]);
 const step=Math.max(1,Math.ceil(n/(w<440?3:7)));
 const days=new Set(historyRows.map(v=>ts(v.when).slice(0,5))).size>1;
 for(let i=0;i<n;i++){
  const item=historyRows[i],xx=X(i),yy=Y(item.value);
  const tint=colors[stations.indexOf(item.station)%colors.length];
  if(multi){c.fillStyle=tint+'38';const bar=Math.max(2,Math.min(18,(right-left)/n*.46));c.fillRect(xx-bar/2,yy,bar,base-yy)}
  c.beginPath();c.arc(xx,yy,i===idx?6:n>50?2.6:4,0,Math.PI*2);c.fillStyle=tint;c.fill();
  if(i===idx){c.beginPath();c.arc(xx,yy,2.6,0,Math.PI*2);c.fillStyle='#fff';c.fill()}
  if(i===0||i===n-1||(i%step===0&&i*1.0/(n-1)>.15&&i/(n-1)<.84)){
   c.fillStyle=color;c.textAlign=n===1?'center':i===0?'left':i===n-1?'right':'center';
   c.fillText(days?ts(item.when).slice(0,5):ts(item.when).slice(-8,-3),xx,base+18)
  }
 }
 const point=historyRows[idx],label=join([ts(point.when),point.station,point.bytes?size(point.bytes):'',point.elapsed?point.elapsed+' 秒':'',point.partial?'上传有效，部分完成':'']);
 html('historyFocus','<span>'+esc(label)+'</span><b>'+esc(point.value)+' Mbps</b>');
 $('historyVisual').setAttribute('aria-valuenow',String(idx+1));$('historyVisual').setAttribute('aria-valuetext',label+' · '+point.value+' Mbps')
}
function historyPoint(e){
 const b=$('historyVisual').getBoundingClientRect();if(!historyRows.length)return;
 historyIndex=Math.round(Math.max(0,Math.min(1,(e.clientX-b.left-47)/Math.max(2,b.width-59)))*(historyRows.length-1));drawHistoryPlot()
}
$('historyVisual').onpointerdown=historyPoint;
$('historyVisual').onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)historyPoint(e)};
$('historyVisual').onkeydown=e=>{
 let i=({Home:0,End:historyRows.length-1,ArrowRight:historyIndex+1,ArrowLeft:historyIndex-1})[e.key];
 if(i==null)return;e.preventDefault();historyIndex=Math.max(0,Math.min(historyRows.length-1,i));drawHistoryPlot()
};
onButtons('filterRange','hspan',v=>{historyDays=+v;updateHistoryPlot()});
$('historyKind').onchange=$('historyHost').onchange=updateHistoryPlot;


function conciseNodes(){
 if(!D)return;
 const doing=!!D.testing;
 $('benchDirection').value=direction;
 $('benchDirection').disabled=doing;
 show('selectDown',direction!=='up');show('selectUp',direction!=='down');
 const up=$('upNode').value||'duke',down=$('mirror').value||'auto';
 const mirror=D.mirrors.find(v=>v.id===down);
 for(const [id,side,key,name] of [['selectDown','down',down,mirror?.name||'自动选择'],['selectUp','up',up,labelByKey(up)]]){
   const delay=latencyLabel(side,key).replace(' · ','');
   html(id,'<small>'+(side==='up'?'上传':'下载')+'</small><span>'+esc(name)+'</span>'+(delay?'<b>'+esc(delay)+'</b>':'')+'<span aria-hidden="true">⌄</span>');
   $(id).disabled=doing
 }
 $('latencyQuick').disabled=doing||stale||!!D.trial;
 const side=direction==='down'?'down':'up',last=D.node_times?.[side];
 text('latencyQuick',direction==='both'?'测上传延迟':'测延迟');
 show('pingProgress',testKind===1&&((doing&&D.testing.kind==='latency')||(!doing&&last&&D.now-last.at<1800)));
 if(!doing&&last){
  const a=Object.values(last.rows||{});text('pingProgress',join([ts(last.at).slice(-8),side==='up'?'上传站':'下载镜像',a.filter(v=>v!=null).length+' / '+a.length+' 可连接','点节点按延迟排序']))
 }
}
function askLatency(side){
 const up=side==='up',ids=(up?allNodes():D.mirrors).map(q=>q.id);
 const extra=up?regionInfo(ids):'只连接下载站的 HTTPS 端口。';
 modal('测量 '+ids.length+' 个节点的延迟？',blank('每站仅做一次 TCP 建连，测量握手耗时，不传输测速文件。'+extra),'开始检查',()=>control('test',{kind:'latency',scope:side,confirm:true,confirm_region:up},'正在测节点延迟'))
}
$('latencyQuick').onclick=()=>askLatency(direction==='down'?'down':'up');
$('benchDirection').onchange=()=>{direction=$('benchDirection').value;drawTest()};
$('selectDown').onclick=()=>stationChooser('down');
$('selectUp').onclick=()=>stationChooser('up');

