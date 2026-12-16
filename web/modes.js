// One configuration strip, one measurement panel. Persist selectors but never consent.
const pickStore='broadband.speed.selections.v2';
const routeLabel=s=>s==='wan'?'绑定 WAN 地址':s==='system'?'系统默认路径':'旧版接口绑定';
const durationText=r=>r?.ended&&r?.started?'用时 '+Math.max(0,r.ended-r.started)+' 秒':'';
const phasesFor=['probe','small','full'];
const defaultDuke={id:30852,name:'昆山杜克大学',region:'中国大陆 · 昆山',local:true};
const autoStation={id:0,name:'Ookla 自动选择',region:'可能跨区',local:false};
let restored=false,sessionSeen=0,savedFull={wan:30852,system:30852},nodeListKey='',cachedPrefs='';
function restoreModes(){
 if(restored||!D)return;
 restored=true;
 let saved={};try{saved=JSON.parse(localStorage.getItem(pickStore))||{}}catch(e){}
 const use=(id,v)=>{if([...$(id).options].some(a=>a.value===v))$(id).value=v};
 if(['up','down','both'].includes(saved.direction))direction=saved.direction;
 use('profile',saved.profile);use('depth',saved.depth);use('family',saved.family);use('fullRoute',saved.route);
 if(allNodes().some(s=>s.id===saved.up))preference=saved.up;
 catalogOptions();uploadOptions();
 use('upNode',saved.up);use('mirror',saved.mirror);use('secondNode',saved.second);
 for(const key of ['wan','system']){
   const id=saved.full?.[key];
   if(Number.isInteger(id)&&id>=0&&id<=999999999)savedFull[key]=id
 }
}
function saveModes(){
 if(!restored||D.testing)return;
 const data=JSON.stringify({direction,profile:$('profile').value,up:$('upNode').value,second:$('secondNode').value,
    mirror:$('mirror').value,depth:$('depth').value,family:$('family').value,route:$('fullRoute').value,full:savedFull});
 if(cachedPrefs!==data){try{localStorage.setItem(pickStore,data);cachedPrefs=data}catch(e){}}
}
function followJob(){
 const task=D.testing;
 root.querySelectorAll('#testModes button').forEach(el=>el.disabled=!!task);
 if(!task){if(sessionSeen)$('cal').checked=false;sessionSeen=0;return}
 const index=task.kind==='latency'?1:phasesFor.indexOf(task.kind);
 if(index<0)return;
 testKind=index;mark('testModes','t',index);
 if(sessionSeen===task.started)return;
 sessionSeen=task.started;
 if(index===0){
   $('family').value=task.family||'both';$('depth').value=task.depth||'standard'
 }else if(index===2){
   $('fullRoute').value=task.source||'wan';savedFull[$('fullRoute').value]=task.node??30852;$('cal').checked=!!task.calibration
 }else if(task.kind==='small'){
   if(task.direction)direction=task.direction;
   if(direction!=='up'&&task.mirror)$('mirror').value=task.mirror;
   if(direction!=='down'&&task.upload){preference=task.upload;$('upNode').value=task.upload}
   if(direction==='up'&&task.profile)$('profile').value=task.profile;
   uploadOptions();if(task.second)$('secondNode').value=task.second
 }
}
const currentRoute=()=>$('fullRoute').value;
const directory=()=>D.directory?.[currentRoute()]||{};
const fullRows=()=>directory().rows?.length?directory().rows:[defaultDuke];
const currentStation=()=>[...fullRows(),autoStation].find(v=>v.id===savedFull[currentRoute()]);
function delayOf(v){
 const a=directory().measured;
 if(!v.id||!a?.at||D.now-a.at>1800||!Object.hasOwn(a.values||{},v.id))return '';
 return a.values[v.id]==null?'未连通':a.values[v.id]+' ms'
}
const shortStation=v=>!v?'请选择节点':v.id?v.name+' · '+v.id:v.name;
function fullTools(){
 const a=directory(),rows=fullRows(),route=currentRoute(),key=JSON.stringify([route,rows]),selected=currentStation();
 if(key!==nodeListKey){
   html('node',[...rows,autoStation].map(v=>'<option value="'+v.id+'">'+esc(v.region+' · '+shortStation(v))+'</option>').join(''));
   nodeListKey=key
 }
 $('node').value=String(savedFull[route]);
 const known=selected&&delayOf(selected);
 html('selectFull','<small>'+rows.length+' 站</small><span>'+esc(shortStation(selected))+'</span>'+(known?'<b>'+esc(known)+'</b>':'')+'<span aria-hidden="true">⌄</span>');
 $('selectFull').title=selected?selected.region+' · '+shortStation(selected):'此前选择的站点已离开目录，请重新选择';
 const disabled=!!(D.testing||D.directory?.loading);
 for(const id of ['selectFull','node','fullRoute','cal'])$(id).disabled=disabled;
 for(const id of ['directoryRefresh','directoryPing'])$(id).disabled=disabled||stale||!D.online||!!D.trial||D.directory?.installed===false;
 text('directoryRefresh',D.directory?.loading?'更新中…':'刷新节点');
 text('testDesc',route==='wan'?'Ookla · 绑定当前 WAN 的 IPv4 地址，实际出口受路由影响。':'Ookla · 由路由器选择出口，可能经过代理。');
 const status=D.directory?.installed===false?'未安装 Ookla CLI':D.directory?.loading?'正在获取目录或检查节点 TCP 延迟…':
    a.error?a.error+'。已保留可用列表。':!selected?'先前选择的编号已离开列表，请重新选站。':!a.at?'仅有内置站，点「刷新节点」获取官方列表。':
    join(['官方目录 '+a.count+' 站',ts(a.at),D.now-a.at>86400?'建议刷新':'',selected.local?'':'可能跨区']);
 text('directoryState',status);
 $('directoryState').classList.toggle('attention',!!a.error||!selected||!a.at);
}
function modeTools(){
 const k=testKind,small=k===1,full=k===2,disabled=!!D.testing;
 for(const [i,id] of ['probeOptions','compactNodes','fullOptions'].entries())show(id,k===i);
 show('setupHeadline',!small);show('smallOptions',small);show('testDesc',!small);show('directoryState',full);
 text('cost',['少量探测','限定载荷','可能数 GB'][k]);
 $('bench').dataset.mode=kinds[k];
 if(small){drawSmall();conciseNodes()}
 else{
   show('pingProgress',false);
   if(full)fullTools();
   else{
     const v6=$('family').value==='v6';
     text('probeScope',(v6?'DNS · IPv6 公网':'DNS · 网关 · 公网')+'　56 B / 1400 B');
     text('testDesc','对比小包和大包的回包情况。单个目标未回应时，建议换时段再测。');
     $('family').disabled=$('depth').disabled=disabled
   }
 }
 saveModes()
}
$('aboutProbe').onclick=()=>modal('体检怎么看',blank('检查 DNS 解析和公网连通性。IPv4 会同时检查可用的运营商网关。每个目标分别发送 56 和 1400 字节的探测包。')+blank('回包偏少时，延迟只能代表已收到的回应。单次体检无法确认运营商限速。'),'知道了');
$('family').onchange=$('depth').onchange=$('fullRoute').onchange=drawTest;
$('node').onchange=()=>{if($('node').value!==''){savedFull[currentRoute()]=+$('node').value;drawTest()}};
function askDirectory(latency=false){
 const route=currentRoute(),n=fullRows().length;
 modal(latency?'检查 '+n+' 个节点的 TCP 延迟？':'刷新官方节点？',
   blank(routeLabel(route)+'。'+(latency?'逐站建立 TCP 连接，可能访问境外站点。只比较连接时间，不传输测速文件。':'向 Ookla 请求当前可用的官方站点列表。失败时保留已有目录，不会开始测速。')),
   latency?'测延迟':'刷新列表',()=>control('directory',{source:route,latency,confirm:true,confirm_region:latency},latency?'正在检查节点延迟':'正在读取官方目录'))
}
$('directoryRefresh').onclick=()=>askDirectory();
$('directoryPing').onclick=()=>askDirectory(true);
function openDirectory(){
 const route=currentRoute(),rows=fullRows().slice(),selected=savedFull[route],a=directory();
 const measured=a.measured&&D.now-a.measured.at<=1800?a.measured.values||{}:{};
 rows.sort((x,y)=>(measured[x.id]??Infinity)-(measured[y.id]??Infinity));
 modal('选择完整测速节点',
 '<div class="stationFilters fullFilter"><input id="stationFilter" type="search" aria-label="筛选完整节点" placeholder="地区、站名或编号"><select id="stationArea" aria-label="节点区域"><option value="all">全部地区</option><option value="home">中国大陆</option><option value="away">其他地区</option></select></div>'+
 '<div class="row"><small id="stationMeta"></small><button type="button" class="textbtn" id="pingList">测延迟</button></div><div class="stations" id="stationList"></div>'+
 '<p class="small">完整测速只列 Ookla 站点。连接延迟保留 30 分钟，自动选择可能跨区。</p>','关闭');
 function results(){
   const term=$('stationFilter').value.trim().toLowerCase(),scope=$('stationArea').value;
   const list=rows.filter(v=>(scope==='all'||v.local===(scope==='home'))&&[v.name,v.region,v.location,v.country,v.id].join(' ').toLowerCase().includes(term));
   text('stationMeta',join([list.length+' / '+rows.length+' 站',Object.keys(measured).length?'按建连时间排序':routeLabel(route)]));
   const line=v=>'<button type="button" data-full="'+v.id+'" aria-pressed="'+(v.id===selected)+'"><span><b>'+esc(v.name)+'</b><small>'+esc(join([v.region,v.id?'#'+v.id:'']))+'</small></span><span class="'+(measured[v.id]!=null?'passNode':'')+'">'+esc(v.id?delayOf(v)||'未测':'自动')+'</span></button>';
   html('stationList',(list.map(line).join('')||blank('没有符合条件的官方站点。'))+(!term&&scope==='all'?line(autoStation):''))
 }
 $('stationList').onclick=e=>{
   const b=e.target.closest('button[data-full]');if(!b||route!==currentRoute()||D.testing)return;
   savedFull[route]=+b.dataset.full;$('modal').close();drawTest()
 };
 $('pingList').disabled=$('directoryPing').disabled;
 $('pingList').onclick=()=>{$('modal').close();askDirectory(true)};
 $('stationFilter').oninput=$('stationArea').onchange=results;results()
}
$('selectFull').onclick=openDirectory;
function confirmFull(body,cal){
 const selected=currentStation(),route=currentRoute();
 if(!selected||D.testing||D.directory?.loading||!D.online||stale)return;
 Object.assign(body,{source:route,node:selected.id,confirm_full:true,confirm_region:!selected.local});
 const option=join([selected.region,shortStation(selected),routeLabel(route)]);
 modal(cal?'确认单次校准？':'确认完整测速？',blank(option)+
   '<div class="tip caution">会实际测试下载和上传，可能产生数 GB 流量，短时占满家中带宽。'+(!selected.local?'本次允许跨区，结果受跨境路径影响。':'')+'</div>'+
   blank('测试将向 Ookla 与测速服务器发送必要的网络测试数据。'+(route==='system'?'系统路径可能经过代理。':'绑定源地址，实际出口由路由决定。'))+
   (cal?blank($('calInfo').textContent):''),'开始完整测速',async()=>{
    if(currentRoute()!==route||currentStation()?.id!==selected.id||stale)throw new Error('路径或节点已变化，请重新确认。');
    await control('test',body,'已开始完整测速');$('cal').checked=false
   })
}
function sameSelection(t){
 if(!t||t.kind!==kinds[testKind])return false;
 if(testKind===0)return (t.family||'both')===$('family').value&&(t.depth||'standard')===$('depth').value;
 if(testKind===2)return !!currentStation()&&t.node===currentStation().id&&t.source===currentRoute()&&!!t.calibration===$('cal').checked;
 const p=smallPlan();
 if(t.direction!==direction||(t.profile||'normal')!==p.profile)return false;
 if(p.down&&(t.mirror||t.down_id)!==p.key)return false;
 if(p.up&&(t.upload?t.upload!==p.upload:!t.up_name||t.up_name!==labelByKey(p.upload)))return false;
 return (t.second||'')===p.second
}
function recentRecords(){
 // Keep the freshest status visible until the asynchronous archive read catches up.
 const seen=new Set();
 return [...(D.last||[]),...records].filter(v=>v&&!seen.has(v.started)&&seen.add(v.started)).sort((a,b)=>b.started-a.started)
}
function relevant(){
 if(!D)return null;
 if(D.testing)return D.testing;
 return recentRecords().find(sameSelection)||null
}

const meterNumber=v=>Number.isFinite(v)?String(+v.toFixed(v<10?3:v<100?2:1)):'—';
function probeTiles(m,running){
 const family=$('family').value;
 const parts=m?.probes||[],ok=m?.dns_ok;
 const q=(test,bytes)=>parts.find(p=>p.target===test&&p.size===bytes);
 const empty=running?'探测中':m?'无记录':'待检测';
 const addr=family==='v6'?'国内 IPv6':'国内 IPv4';
 const chosen=q(addr,56)?.mean!=null?addr:family==='both'&&q('国内 IPv6',56)?.mean!=null?'国内 IPv6':addr;
 const value=q(chosen,56)?.mean??null;
 const packet=(v,short=false)=>v?v.received+'/'+v.sent+(short?'':' 回包'):empty;
 const delay=v=>v?.mean!=null?meterNumber(v.mean)+' ms':v?'未响应':'—';
 const dns='<div class="dialCell testDns"><label>DNS 解析</label><b>'+(ok==null?'—':ok?'正常':'未通过')+'</b><p>'+(ok==null?empty:'耗时 '+(m.dns_ms??'—')+' ms')+'</p></div>';
 const gw=q('运营商网关',56),big=q('运营商网关',1400);
 const gateway=family==='v6'?'<div class="dialCell"><label>探测范围</label><b>IPv6</b><p>不检查 IPv4 网关</p></div>':
    '<div class="dialCell"><label>运营商网关</label><b>'+delay(gw)+'</b><p>'+(gw?'56 B · '+packet(gw)+'<br>1400 B · '+delay(big)+' · '+packet(big,true):m&&!running?'未取得网关样本':empty)+'</p></div>';
 const panel=target=>{
   const rows=[q(target,56),q(target,1400)];
   const lost=rows.some(v=>v&&v.received<v.sent);
   return '<div class="dialCell packetTile"><div class="row"><label>'+target+'</label><span class="'+(lost?'attention':'')+'">'+(lost?'回包不全':rows.every(v=>v?.received)?'已连通':empty)+'</span></div>'+
    rows.map((v,i)=>'<div class="sampleRow"><span>'+(i?'1400':'56')+' B</span><b>'+delay(v)+'</b><span>'+packet(v)+'</span></div>').join('')+'</div>'
 };
 const markup=dns+gateway+(family!=='v6'?panel('国内 IPv4'):'')+(family!=='v4'?panel('国内 IPv6'):'');
 if($('probeMetrics')._html!==markup){html('probeMetrics',markup);$('probeMetrics')._html=markup}
 return {value,chosen}
}
function stepLabels(m,side,running,error){
 const p=$('profile').value,probe=testKind===0,full=testKind===2;
 const list=probe?[['dns','DNS'],...($('family').value==='v6'?[]:[['probe','网关']]),
    ...($('family').value==='v6'?[]:[['probe','IPv4']]),...($('family').value==='v4'?[]:[['probe','IPv6']])]:
   [...(full?[['config','配置']]:[]),['probe',full?'节点延迟':'公网延迟'],
    ...(full||direction!=='up'?[['down','下载']]:[]),...(full||direction!=='down'?[['up',!full&&direction==='up'&&p==='compare'?'双站上传':'上传']]:[])];
 const duringConfig=full&&running&&side==='probe'&&!m?.idle;
 const selected=duringConfig?'config':probe&&running&&m?.dns_ok==null?'dns':side;
 const signature=JSON.stringify([list,selected,running,error,!!m]);
 if($('steps')._key===signature)return;
 $('steps')._key=signature;
 html('steps',list.map(([tag,name],i)=>'<span class="'+(!error&&m&&tag===selected&&(!probe||running||name===($('family').value==='v6'?'IPv6':'IPv4'))?'on':'')+'">0'+(i+1)+'　'+name+'</span>').join(''))
}
function errorCard(m){
 const full=testKind===2,probe=testKind===0,cancelled=m.state==='cancelled';
 const note=m.detail||(probe?'未收到目标回应，可更换地址族或稍后重试。':'本次没有可用结果，请检查连接后再试。');
 const title=cancelled?'本次已停止':m.station_mismatch?'站点编号未能核对':/超时/.test(note)?'连接超时':'请检查连接';
 const signature=JSON.stringify([title,note,m.started]);
 if($('errorPane')._key===signature)return;
 $('errorPane')._key=signature;
 html('errorPane','<div class="failCard"><p>'+esc(join([full?'Ookla':perfName(m),durationText(m)]))+'</p><h3>'+title+'</h3><p>'+esc(note)+'</p>'+
  (full?'<div class="repair"><button type="button" id="switchStation">换个节点</button><button type="button" id="retryDirectory">刷新节点</button></div>':'')+'</div>');
 if(full){
  $('switchStation').onclick=()=>$('selectFull').click();
  $('retryDirectory').onclick=()=>$('directoryRefresh').click()
 }
}

function speedTiles(m,running,side){
 const full=testKind===2,compare=!full&&direction==='up'&&$('profile').value==='compare';
 const showUp=full||direction!=='down',showDown=full||direction!=='up';
 const k=showDown?'down':'up';
 const flat=!full&&direction!=='both'&&!compare&&!m?.trace?.[k]?.length;
 const cells=$('speedMetrics');
 cells.classList.toggle('plainSample',flat);
 show('singleFacts',flat);
 if(flat){
   const bytes=m?.[k+'_bytes'],elapsed=m?.[k+'_sec'],before=k==='up'?'upload':'download';
   const amount=m?size(bytes):k==='up'?$('profile').value==='micro'?'256 KiB':'低于 29 MiB':(smallPlan().sel?.mib||8)+' MiB';
   const ceiling=m?.limits?.[before]??(m?null:D.hardware[before]);
   const facts=[[m?'已确认样本':'样本预算',amount],[m?'传输用时':'测速方向',m?elapsed!=null?fmt(elapsed)+' 秒':'—':dirLabels[direction]],[m?'当时 SQM':'当前 SQM',ceiling?rate(ceiling):'—']];
   html('singleFacts',facts.map(([a,b])=>'<div><small>'+esc(a)+'</small><b>'+esc(b)+'</b></div>').join(''))
 }
 const tt=full?'节点':'公网 IPv4 ';
 txtMeter('pingName',tt+'延迟');txtMeter('jitterName',tt+'抖动');
 txtMeter('meterPing',meterNumber(m?.idle?.mean));txtMeter('meterJitter',meterNumber(m?.idle?.jitter));
 $('speedMetrics').classList.toggle('single',!showDown||!showUp);
 show('compareMetrics',compare);
 if(compare){
   const a=[smallPlan().upload,smallPlan().second];
   html('compareMetrics','<label>分别上传 512 KiB</label>'+a.map((id,i)=>{
     const s=m?.samples?.find(q=>q.id===id)||m?.samples?.[i];
     return '<div class="stationValue"><span>'+esc(labelByKey(id))+'</span><b>'+esc(s?.up!=null?meterNumber(s.up)+' Mbps':s?.error?'未完成':running?'等待结果':'—')+'</b></div>'
   }).join(''))
 }
 for(const [k,n] of [['down','Down'],['up','Up']]){
   const visible=!compare&&(k==='down'?showDown:showUp);
   show('cell'+n,visible);
   if(!visible)continue;
   const active=running&&k===side;
   const value=active?m?.rate??m?.[k]:m?.[k];
   const data=m?.trace?.[k]||[],num=meterNumber(value);
   $('cell'+n).classList.toggle('current',active);
   txtMeter('meter'+n,num);
   txtMeter('tag'+n,active?'实时估算':value==null?'':m?.changed?'仅供参考':'实测');
   const amount=m?.[k+'_bytes'];
   const empty=running?'等待该阶段数据':m?'未取得结果':full?(k==='up'?'上传到所选站点':'从所选站点下载'):'等待开始';
   const label=value!=null?join(['约 '+fmt(value/8)+' MB/s',amount&&!flat?size(amount):'']):empty;
   txtMeter('convert'+n,label);
   const canvas=$('line'+n);
   canvas.hidden=!data.length;
   if(data.length)spark('line'+n,data,k)
 }
}
function testTarget(m){
 if(m?.kind==='latency')return 'TCP 建连检查';
 if(testKind===2)return join([m?.actual_node&&m.actual_node!==m.node?(m.server||'实连站')+' #'+m.actual_node:shortStation(currentStation()),routeLabel(currentRoute())]);
 if(!testKind)return join([$('family').selectedOptions[0]?.textContent,$('depth').selectedOptions[0]?.textContent]);
 const plan=smallPlan();
 return join([plan.down?(m?.down_name||plan.sel?.name||'自动选站'):'',plan.up?plan.stations.join(' / '):''])
}
function renderMeter(){
 if(!D||tab!=='test')return;
 const r=relevant(),running=!!D.testing;
 const m=running&&liveMeter?.started===r?.started?Object.assign({},r,liveMeter):r;
 const checking=m?.kind==='latency',probe=testKind===0,full=testKind===2;
 const failed=!running&&['failed','cancelled'].includes(m?.state);
 const warn=!running&&(m?.state==='partial'||m?.changed||probe&&m&&(m.dns_ok===false||m.probes?.some(p=>p.received<p.sent)));
 const empty=!m||checking;
 const s=running?m.side||(m.phase?.startsWith('下载')?'down':/^(上传|对比上传)/.test(m.phase)?'up':'probe'):
   probe?'probe':m?.up!=null?'up':m?.down!=null?'down':!full&&direction==='up'?'up':'down';
 let value=failed||empty?null:running&&s!=='probe'?m.rate??m[s]:s==='probe'?m.idle?.mean:m[s];
 const tone=failed?m.state==='cancelled'?'ready':'error':warn?'warn':empty?'ready':s;
 $('bench').dataset.stage=tone;
 show('probeMetrics',probe&&!failed);show('speedMetrics',!probe&&!failed);show('errorPane',failed);
 show('partialResult',!!warn&&!failed);
 const warning=m?.detail|| (probe?'有目标未回应，请结合其他目标和时段复核。':'测试条件有变化，仅供参考。');
 if(warn)txtMeter('partialResult',warning);
 let desc='';
 if(failed){errorCard(m);if(full){$('switchStation').disabled=$('selectFull').disabled;$('retryDirectory').disabled=$('directoryRefresh').disabled}}
 else if(probe){
   const h=probeTiles(m,running);value=h.value;desc=h.chosen+' · 56 B'
 }else speedTiles(checking?null:m,running,s);
 if(checking)txtMeter('pingProgress',m.phase+' · 延迟为 TCP 建连耗时');
 stepLabels(checking?null:m,s,running,failed);
 let scale=s==='probe'?200:s==='up'?D.cfg.plan_up:D.cfg.plan_down;
 if(value!=null&&value>scale)scale=[10,20,50,100,200,500,1000,2500,5000,10000].find(n=>n>=value)||Math.ceil(value/100)*100;
 if(!(scale>0))scale=100;
 const label=stale?'状态待更新':running?m.phase||'准备中':failed?m.state==='cancelled'?'已停止':'测试失败':
   !m?full&&!currentStation()?'请重新选站':full&&D.directory?.installed===false?'测速工具未安装':'准备就绪':warn?'请检查结果':probe?'最近体检':s==='up'?m.profile==='compare'?'末次成功样本':'上次上传':'上次下载';
 const shortLabel=running&&label.length>11?(label.split(' · ')[0]||'测试中'):label;
 txtMeter('dialValue',meterNumber(value));
 $('dialValue').classList.toggle('longNumber',meterNumber(value).length>6);
 txtMeter('dialUnit',failed||empty?'':s==='probe'?'ms':'Mbps');
 txtMeter('dialAlt',failed?'未记录有效读数':checking?'TCP 建连':!m?'':s==='probe'?desc||(full?'节点延迟':'公网 IPv4'):(value!=null?'约 '+fmt(value/8)+' MB/s':''));
 txtMeter('dialLabel',shortLabel);
 txtMeter('dialSource',testTarget(m));
 const sent=join([m?.down_bytes?'↓ '+size(m.down_bytes):'',m?.up_bytes?'↑ '+size(m.confirmed_bytes||m.up_bytes):'']);
 const live=running?join(['已用 '+Math.floor(Math.max(0,stampTime()-m.started))+' 秒',m.expected?size(m.transferred)+' / '+size(m.expected):m.fraction!=null?Math.round(m.fraction*100)+'%':sent]):'';
 txtMeter('dialUse',running?live:m?join([ts(m.started),failed?'':sent||durationText(m)]):full?'此节点和路径暂无同条件记录':probe?'当前设置暂无体检记录':'当前组合暂无测速记录');
 updateDial(value??null,scale,tone);
 if(failed&&!running)html('run',symbol('speed')+(m.state==='failed'?'重试':'重新开始')+(full&&$('cal').checked?'单次校准':labels[testKind]))
}
