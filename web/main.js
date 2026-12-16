'use strict';
'require view';
'require rpc';
'require poll';

const UGstatus=rpc.declare({object:'luci.uplinkguard',method:'status',params:[],reject:true});
const UGhistory=rpc.declare({object:'luci.uplinkguard',method:'history',params:['body'],reject:true});
const UGcontrol=rpc.declare({object:'luci.uplinkguard',method:'control',params:['action','body'],reject:true});
const UGcss=__STYLE__, UGmarkup=__HTML__;
return view.extend({
 handleSave:null,handleSaveApply:null,handleReset:null,
 render:function(){
 const host=document.createElement('div'), root=host.attachShadow({mode:'open'}), style=document.createElement('style');
 style.textContent=UGcss;root.appendChild(style);
 const mount=document.createElement('div');mount.innerHTML=UGmarkup;root.appendChild(mount);
 const $=id=>root.getElementById(id);
 const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const text=(id,s)=>$(id).textContent=String(s);
 const html=(id,s)=>$(id).innerHTML=s;
 const fmt=x=>Number(x||0).toFixed(2);
 const gb=x=>fmt((+x||0)/1e9);
 const size=n=>n==null?'—':n>=1e9?gb(n)+' GB':n>=1e6?fmt(n/1e6)+' MB':n>=1e3?fmt(n/1e3)+' KB':Math.round(n)+' B';
 const rate=v=>v==null?'未知':(+v/1000)+' Mbps';
 const link=v=>!v?'未连接':v>=1000?(v/1000)+' Gbps':v+' Mbps';
 const join=a=>a.filter(Boolean).join(' · '),sum=a=>a.reduce((t,n)=>t+(n||0),0);
 const timeFull=s=>{
  const z=Number(D?.timezone??800),offset=(Math.trunc(z/100)*60+z%100)*60;
  return new Date((Number(s)+offset)*1000).toISOString().slice(0,19).replace('T',' ')
 };
 const ts=s=>timeFull(s).slice(5);
 const msg=e=>String(e&&e.message||e||'未知错误').slice(0,220);
 const blank=s=>'<p class="plain">'+esc(s)+'</p>';
 __ICONS__
 root.querySelectorAll('[data-icon]').forEach(i=>i.insertAdjacentHTML('afterbegin',symbol(i.dataset.icon)));
 let D=null,pc=[],tab='home',sub='devices',grain=0,testKind=0,strict=0,editing=false,month='',prior=[],busy=false,refreshId=0,noticeTimer,seenTest=0,activeDialog=null;
 const slots={wan:{i:23,follow:true},daily:{i:0}};
 function show(id,yes){$(id).hidden=!yes}
 function mark(id,key,value){for(const b of $(id).querySelectorAll('button[data-'+key+']'))b.setAttribute('aria-pressed',String(value)===b.dataset[key])}
 function onButtons(id,key,fn){for(const b of $(id).querySelectorAll('button[data-'+key+']'))b.onclick=()=>fn(b.dataset[key])}
 function notify(message,error=false){
   clearTimeout(noticeTimer);text('toast',message);$('toast').className='tip'+(error?' error':'');show('toast',true);
   noticeTimer=setTimeout(()=>show('toast',false),error?14000:5600);
 }
 function check(r){if(!r||!r.ok)throw new Error(r&&r.error||'路由器没有返回数据');return r.data}
 async function history(t,x){return check(await UGhistory(JSON.stringify(Object.assign({tab:t},x||{}))))}
 async function control(action,payload,info){
    if(busy)throw new Error('正在处理上一次操作');busy=true;
    try{
        check(await UGcontrol(action,JSON.stringify(payload||{})));if(info)notify(info);
        await refresh(true);return true
    }catch(e){notify(msg(e),true);throw e}finally{busy=false}
 }
 function modal(title,markup,btn,fn){
    text('modalTitle',title);html('body',markup);text('confirm',btn||'关闭');text('dialogNotice','');
    activeDialog=fn;$('modal').showModal()
 }
 $('close').onclick=()=>$('modal').close();
 $('confirm').onclick=async()=>{
    $('confirm').disabled=true;
    try{if(activeDialog&&await activeDialog()===false)return;$('modal').close()}
    catch(e){text('dialogNotice',msg(e))}
    finally{$('confirm').disabled=false}
 };
 function page(x){
    tab=x;for(const s of root.querySelectorAll('main>section'))s.hidden=s.id!==x;
    for(const b of root.querySelectorAll('nav button')){if(b.dataset.page===x)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
    if(D){if(x==='home')home();if(x==='usage')usage(sub);if(x==='test'){tests(testKind);testLog()}if(x==='rules'){if(!editing)loadRules();showSqm();rulesData()}}
    if(host.getBoundingClientRect().top<0)host.scrollIntoView({block:'start'})
 }
 root.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page));
 root.querySelector('[data-go="events"]').onclick=()=>{sub='events';page('usage')};
 function tieChart(id){
    const node=$(id),state=slots[id];
    const locate=e=>{if(!state.rows||!state.rows.length)return;state.follow=false;select(id,Math.floor((e.clientX-node.getBoundingClientRect().left-state.left)/state.dx))};
    node.onpointerdown=locate;node.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)locate(e)};
    node.onkeydown=e=>{if(!state.rows)return;const keys={Home:0,End:state.rows.length-1,ArrowLeft:state.i-1,ArrowRight:state.i+1};
      if(e.key in keys){e.preventDefault();state.follow=e.key==='End';select(id,keys[e.key])}};
    new ResizeObserver(()=>{if(D&&node.clientWidth)draw(id)}).observe(node);
 }
 function draw(id){
   const node=$(id),w=node.clientWidth,h=node.clientHeight;
   if(!w||!D)return;
   const state=slots[id],app=id==='daily',live=!app&&grain===1;
   const list=app?pc.map(v=>[v.day,v.parts[0]/1e9,v.parts[1]/1e9,(v.gb-v.parts[0]-v.parts[1])/1e9]):
        live?D.rateGraph.filter(s=>s[1]!=null&&s[2]!=null).map(s=>[ts(s[0]).slice(-8),s[1],s[2]]):D.graph.map(v=>[v[0]+':00',v[1]/1e9,v[2]/1e9,v[3]]);
   const n=list.length;if(!n)return;state.rows=list;
   const l=w<440?31:40,b=h-28,dx=(w-l-12)/n;
   state.left=l;state.dx=dx;
   const peak=Math.max(.001,...list.map(v=>app?sum(v.slice(1)):Math.max(v[1],v[2])));
   const scale=peak<1?.1:peak<5?.5:peak<50?5:20;
   const high=Math.ceil(peak/scale)*scale;
   const y=x=>b-(b-22)*x/high,xx=i=>l+dx*(i+.5);
   let svg='<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true"><text x="1" y="11">'+(live?'Mbps':'GB')+'</text>';
   for(let i=0;i<4;i++){const value=i*high/3;svg+='<path d="M'+l+' '+y(value)+' H'+(w-12)+'" stroke="#dfe7ed" stroke-dasharray="4 3"/><text x="'+(l-5)+'" y="'+(y(value)+4)+'" text-anchor="end">'+Number(value.toFixed(high<1?2:1))+'</text>'}
   svg+='<rect id="'+id+'Band" fill="#d7ede8" rx="2" y="17" height="'+(b-17)+'" width="'+Math.max(dx,2)+'"/>';
   const line=[];list.forEach((v,i)=>{
      let accum=0,x=xx(i);let bw=Math.max(1,Math.min(50,dx*.67));
      (app?v.slice(1):[v[1]]).forEach((num,k)=>{
       const old=accum;accum+=num;
       svg+='<rect x="'+(x-bw/2)+'" y="'+y(accum)+'" width="'+bw+'" height="'+Math.max(0,y(old)-y(accum))+'" rx="1.5" fill="'+['#078374','#6486c9','#98abb9'][k]+'"/>'
      });
      if(!app)line.push(x+','+y(v[2]));
      let step=Math.max(1,Math.ceil(list.length/(w<410?4:6)));
      if(i%step===0 && (i===0||x<w-26)){
        const label=app?v[0].slice(-5):live?v[0].slice(0,5):v[0].slice(-5);
        svg+='<text x="'+(i?x:l)+'" y="'+(h-7)+'" text-anchor="'+(i?'middle':'start')+'">'+esc(label)+'</text>'
      }
   });
   if(line.length)svg+='<polyline fill="none" stroke="#6280c1" stroke-width="2.25" stroke-linejoin="round" points="'+line.join(' ')+'"/>';
   if(line.length&&line.length<30)svg+=line.map(v=>{const z=v.split(',');return '<circle cx="'+z[0]+'" cy="'+z[1]+'" r="2.4" fill="white" stroke="#6486c9" stroke-width="1.3"/>'}).join('');
   node.innerHTML=svg+'</svg>';node.setAttribute('aria-valuemax',n);
   select(id,state.follow?n-1:state.i);
 }
 function select(id,i){
   const s=slots[id];s.i=Math.max(0,Math.min(i,s.rows.length-1));const v=s.rows[s.i];$(id+'Band').setAttribute('x',s.left+s.dx*s.i);
   const el=id==='daily'?'dailyPoint':'point';
   if(id==='daily'){
     const names=['语言服务','Codex 桌面','codex.exe','Antigravity','Node.js','Edge','其他'];
     const item=pc[s.i];const bars=item.parts.map((value,k)=>[names[k],value,'node']).sort((a,b)=>b[1]-a[1]);
     html(el,'<b>'+esc(item.day)+'</b><span>电脑发送 '+size(item.gb)+'</span><span class="teal">最多 · '+esc(bars[0][0])+'</span>');
     ranks('apps',bars,item.gb)
   }else{
     let f=n=>grain?fmt(n)+' Mbps':size(n*1e9);
     html(el,'<span class="time">'+esc(v[0])+'</span>'+(!grain&&!v[3]?'<span>该时段缺少记录</span>':'<span>上传 <b class="teal">'+f(v[1])+'</b></span><span>下载 <b class="blue">'+f(v[2])+'</b></span>'+(!grain&&v[3]<3480?'<span class="small">部分时段</span>':'')))
   }
   $(id).setAttribute('aria-valuenow',s.i+1);$(id).setAttribute('aria-valuetext',$(el).textContent)
 }
 tieChart('wan');tieChart('daily');
 onButtons('gran','g',v=>{grain=+v;slots.wan.follow=true;mark('gran','g',grain);text('curveTitle',grain?'实时公网速率 · Mbps':'每小时公网流量');draw('wan')});
 function ranks(el,rows,max){
   html(el,rows.map(([label,val,img],i)=>'<div class="rankRow"><span title="'+esc(label)+'" class="listname">'+symbol(img)+esc(label)+'</span><div class="track"><i style="--color:'+['#087f70','#6388c9','#8296ac','#96aab8'][Math.min(i,3)]+';width:'+Math.max(0,Math.min(100,100*val/Math.max(1,max)))+'%"></i></div><b>'+size(val)+'</b></div>').join('')||blank('等待设备记录'))
 }
 function months(){
   const rows=month?prior:D.devices;const count=sum(rows.map(r=>r.tx));const opts=D.months;
   if($('period').dataset.saved!==opts.join(',')){
    html('period',opts.map((k,i)=>'<option value="'+(i?esc(k):'')+'">'+esc(k.slice(0,7))+'</option>').join(''));
    $('period').dataset.saved=opts.join(',');$('period').value=month;
   }
   text('monthText','设备月账 · 共 '+size(count)+'，含 IPv4 和 IPv6');
   let bars=rows.slice(0,4).map(r=>[r.name||r.ip,r.tx,/电脑|pc/i.test(r.name)?'screen':/nas/i.test(r.name)?'server':'devices']);
   if(rows.length>4)bars.push(['其余设备',sum(rows.slice(4).map(v=>v.tx)),'network']);
   ranks('rank',bars,count);
   text('pctPC',rows.length?rows[0].name+'占 '+(rows[0].tx*100/Math.max(1,count)).toFixed(1)+'%':'暂无设备')
 }
 $('period').onchange=async()=>{
   const m=$('period').value;try{const a=m?await history('month',{period:m}):[];if($('period').value===m){month=m;prior=a;months();await protocols(true)}}
   catch(e){notify(msg(e),true);$('period').value=month}
 };
 function events(id,a){html(id,a.map(r=>'<div class="logline"><small>'+ts(r.ts)+'</small><span class="teal">'+esc(r.kind)+'</span><span>'+esc(r.detail)+'</span></div>').join('')||blank('暂时没有记录'))}
 function infoPair(k,v){return '<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>'}
 __MONITOR__
 __PLOT__
 __INTEGRATIONS__
 function deviceList(){
   const by=$('devSort').value,devices=D.devices.slice().sort((a,b)=>b[by]-a[by]);
   const canEdit=r=>/^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/.test(r.mac);
   const key=JSON.stringify(devices.map(a=>[a.mac,a.tx,a.rx,a.day,a.day_rx,a.recent,a.until,a.pref,a.ip,a.name,a.warn,a.mac===D.plan.mac,by]));
   if($('deviceRows')._key===key)return;
   $('deviceRows')._key=key;
   html('deviceRows',devices.map((r,i)=>{
     const info=join([r.mac===D.plan.mac?'单机保护中':'',r.until>D.now?'放行至 '+ts(r.until).slice(-8):'',r.pref.exempt?'免单机限制':'',r.warn?'已超设备参考值':'']);
     return '<div class="item"><div><b>'+esc(r.name)+'</b><small>'+esc(r.ip||r.mac)+'</small><small class="notice">'+esc(info)+'</small></div><div><small>本月上传 / 下载</small><span>'+size(r.tx)+' / '+size(r.rx)+'</span></div><div><small>近 24 整点上传 / 下载</small><span>'+size(r.day)+' / '+size(r.day_rx)+'</span><small>近 5 分钟上传 '+size(r.recent)+'</small><span>'+'</span></div>'+(canEdit(r)?'<div class="deviceActions"><button class="textbtn" data-edit="'+i+'">设置与放行</button><button class="textbtn" data-details="'+i+'">查看历史</button></div>':'<small>仅显示</small>')+'</div>'
   }).join('')||blank('暂时没有设备统计。'));
   $('deviceRows').querySelectorAll('button[data-details]').forEach(b=>b.onclick=()=>deviceHistory(devices[+b.dataset.details]));
   $('deviceRows').querySelectorAll('button[data-edit]').forEach(b=>b.onclick=()=>editDevice(devices[+b.dataset.edit]))
 }
 $('devSort').onchange=deviceList;
 function editDevice(r){
    const p=r.pref||{};
    modal('设备设置',blank(join([r.name,r.ip,r.mac]))+
        '<label class="lab">设备备注<input id="nickname" maxlength="30" type="text" value="'+esc(p.name||'')+'"></label>'+
        '<label class="lab">设备提醒线（GB）<input id="dailyLimit" type="number" min="0" max="1000" value="'+(p.daily||0)+'"></label>'+
        '<label class="lab">保护时单机最高 Mbps<input id="cap" type="number" min="0" step=".5" value="'+((p.cap||0)/1000)+'"></label>'+
        '<p class="small">0 表示不另设上限或不提醒。设备用量按最近 24 个整点时段估算。</p>'+
        '<label class="checkline"><input id="exempt" type="checkbox" '+(p.exempt?'checked':'')+'>免单机限制，保留公共保护</label>'+
        '<label class="lab">临时放行<select id="mins"><option value="-1">维持当前状态</option><option value="0">取消放行</option><option value="15">15 分钟</option><option value="30">30 分钟</option><option value="60">1 小时</option></select></label>'+
        '<p class="small">放行只撤销针对这台设备的单独限速。所有上传继续计入公网总量。</p>','保存',async()=>{
            const patch={mac:r.mac,name:$('nickname').value,daily:+$('dailyLimit').value,cap:Math.round(1000*+$('cap').value),exempt:+$('exempt').checked};
            const mins=+$('mins').value;
            await control('device',patch,'设备设置已保存');
            if(mins>=0)await control('pass',{mac:r.mac,minutes:mins},mins?'已开始临时放行':'放行已取消');
            deviceList()
        })
 }
 async function loadPC(display){
    try{
     const pick=pcPicker(),n=++pcLoadId;
     lastPcKey=pick?.id+'-'+pick?.updated;
     const rec=pick?await history('pc',{id:pick.id}):{days:[]};
     if(n!==pcLoadId)return;
     pc=rec.days||[];
     if(display){
       text('pcNote',pc.length?'Windows 日账 · '+pc[0].day+' 至 '+pc.at(-1).day+' · 同步时间 '+ts(rec.updated):'尚无日账。只使用路由器的上行监测和保护时，可以跳过电脑配对。');
       show('pcChartWrap',!!pc.length);
       if(pc.length){
         slots.daily.i=pc.length-1;
         draw('daily');
         text('pcSummary','这 '+pc.length+' 天中有 '+pc.filter(x=>x.gb>50e9).length+' 天发送量超过 50 GB。电脑统计与公网流量不可相加。')
       }
     }
     if(tab==='rules')model()
    }catch(e){if(display)text('pcNote',msg(e))}
 }
 $('pcReload').onclick=()=>loadPC(true);
 async function days(){
   try{
    const a=await history('days',{days:+$('span').value});
    html('histBody','<p class="plain">本机累计记录 '+a.length+' 天，共上传 '+size(sum(a.map(v=>v[1])))+'。点击日期可看各小时记录。</p><div class="scrollbox"><table><thead><tr><th>日期</th><th>上传</th><th>下载</th><th>记录时长</th></tr></thead><tbody>'+a.reverse().map(v=>'<tr><td><button class="textbtn" data-date="'+esc(v[0])+'">'+esc(v[0])+'</button></td><td>'+size(v[1])+'</td><td>'+size(v[2])+'</td><td>'+Math.min(24,v[3]/3600).toFixed(1)+' h</td></tr>').join('')+'</tbody></table></div><p class="subhead">按本地日期统计，首日和今天可能不满 24 小时。最近 180 天保留小时记录。</p>');
    $('histBody').querySelectorAll('[data-date]').forEach(x=>x.onclick=async()=>{
      try{const v=await history('hours',{date:x.dataset.date});
        modal(x.dataset.date+' 分时记录',v.length?'<table><thead><tr><th>时段起点</th><th>上传</th><th>下载</th></tr></thead><tbody>'+v.map(q=>'<tr><td>'+ts(q[0]*3600).slice(-8,-3)+'</td><td>'+size(q[1])+'</td><td>'+size(q[2])+'</td></tr>').join('')+'</tbody></table>':blank('没有小时数据。'),'关闭')
      }catch(e){notify(msg(e),true)}
    })
   }catch(e){html('histBody',blank(msg(e)))}
 }
 $('span').onchange=days;
 async function usage(n){
    sub=n;mark('usubs','u',n);root.querySelectorAll('.usection').forEach(s=>s.hidden=s.id!==n);
    if(n==='devices')deviceList();if(n==='pc')loadPC(true);if(n==='history'){days();draw('wan')}if(n==='bills'){months();protocols(true)}
    if(n==='events'){try{events('eventRows',await history('events'))}catch(e){html('eventRows',blank(msg(e)))}}
 }
 $('reloadEvents').onclick=()=>usage('events');onButtons('usubs','u',usage);
 const kinds=['probe','small','full'],labels=['线路体检','小流量测速','完整测速'];
 const desc=[
   '对比网关与国内公网 IPv4、IPv6 的 56 和 1400 字节探测，检查 DNS。部分节点可能少回包，不能单独据此判断运营商限速。',
   '比较不同镜像时，选「只测下载」就能省去上传测试。',
   '使用路由器上已装的 Ookla Speedtest CLI。完整测试可能产生数 GB 流量。使用自动选点时可能连接境外服务器。测试会向 Ookla 及节点发送必要的网络测试数据。'];
 function tests(i){
    testKind=+i;mark('testModes','t',i);text('testTitle',labels[i]);text('cost',['少量探测','限定载荷','大流量'][i]);
    text('testDesc',desc[i]);show('testDesc',true);show('smallOptions',+i===1);show('fullOptions',+i===2);if(+i!==2)$('cal').checked=false;
    if(D)drawTest()
 }
 let direction='both',catalog='',records=[],recentMarkup='',countTimer,coolEnd=0,lastEnded=0;
 function countDown(){
    clearTimeout(countTimer);
    if(!D||tab!=='test'||!host.isConnected)return;
    const ended=(D.last[0]||{}).ended||0,now=performance.now();
    const until=now+Math.max(0,Math.min(15,ended+15-D.now))*1000;
    if(ended!==lastEnded){coolEnd=until;lastEnded=ended}
    else if(ended)coolEnd=Math.min(until,coolEnd);
    const rest=D.testing?0:Math.max(0,Math.ceil((coolEnd-now)/1000));
    $('run').disabled=stale||!!D.trial||!D.online||!!D.testing||rest>0||(testKind===1&&!(D.mirrors||[]).length);
    text('testTime',D.testing?'可主动停止':rest?rest+' 秒后可再测':'两次测试间隔 15 秒');
    if(rest>0)countTimer=setTimeout(countDown,1000)
 }
 function showRecent(){
    const seen=new Set(),rows=[];
    for(const r of records){
       if(r.kind!=='small'||!r.down_id||!r.down_bytes||!(r.down>0)||!['ok','partial'].includes(r.state)||r.changed||seen.has(r.down_id))continue;
       seen.add(r.down_id);rows.push(r);if(rows.length===5)break
    }
    const visible=testKind===1&&direction!=='up'&&rows.length>0;
    show('recentMirrors',visible);if(!visible)return;
    const high=Math.max(...rows.map(r=>r.down));
    const comparable=rows.length>1&&rows.every(r=>r.down_bytes===rows[0].down_bytes&&(r.limits||{}).download===(rows[0].limits||{}).download);
    const body=rows.map(r=>'<div class="recSite"><div class="row"><b>'+esc(r.down_name)+'</b><strong>'+esc(r.down)+' Mbps</strong></div>'+
       '<small>'+esc(ts(r.started))+' · '+esc(mib(r.down_bytes))+'</small>'+
       (comparable?'<div class="track"><i style="width:'+(100*r.down/high).toFixed(2)+'%"></i></div>':'')+'</div>').join('');
    if(recentMarkup!==body){
        html('recentSites',body);recentMarkup=body
    }
    text('recentNote',rows.length===1?'再测一个镜像，就能在这里对比下载结果。':comparable?'每站取最近一次结果，短测速度包含建连时间。':'样本大小或下载上限不同，建议在相同条件下复测。')
 }
 const dirLabels={both:'双向测速',down:'只测下载',up:'只测上传'};
 const mib=n=>(Number(n)/1048576).toFixed(2).replace(/\.00$/,'')+' MiB';
 function catalogOptions(){
    const rows=D.mirrors||[],key=JSON.stringify(rows);
    if(key===catalog)return;
    const before=$('mirror').value,groups=new Map();
    for(const src of rows){
      if(!groups.has(src.group))groups.set(src.group,[]);
      groups.get(src.group).push('<option value="'+esc(src.id)+'">'+esc(src.name)+(src.mib<8?' · '+src.mib+' MiB':'')+'</option>');
    }
    html('mirror','<option value="auto">自动选择</option>'+Array.from(groups,([area,items])=>'<optgroup label="'+esc(area)+'">'+items.join('')+'</optgroup>').join(''));
    if(rows.some(m=>m.id===before))$('mirror').value=before;
    text('mirrorCount',rows.length?'可选 '+rows.length+' 站':'请刷新页面获取列表');
    catalog=key
 }
 function smallPlan(){
    const key=$('mirror').value,sel=(D.mirrors||[]).find(row=>row.id===key);
    const down=direction!=='up',up=direction!=='down';
    const target=down?(sel?sel.name+'（仅此站）':'自动选站，失败时最多尝试 3 站'):'';
    const profile=direction==='up'?$('profile').value:'normal';
    const upload=up?$('upNode').value:'duke';
    const second=profile==='compare'?(upload==='duke'?'cmhk':'duke'):'';
    const stations=[upload,second].filter(Boolean).map(k=>(D.uploads||[]).find(q=>q.id===k)?.name||(k==='duke'?'昆山杜克大学':'中国移动香港'));
    const budget=join([down?'下载最多 '+(sel?sel.mib:8)+' MiB':'',up?(profile==='compare'?'上传共 1 MiB':profile==='micro'?'上传 256 KiB':'上传低于 29 MiB'):'']);
    return {key:down?key:'auto',target,sel,down,up,budget,profile,upload,second,stations}
 }
 function drawSmall(){
    catalogOptions();
    const plan=smallPlan();
    mark('testDirection','dir',direction);
    show('downloadOptions',plan.down);show('uploadOptions',plan.up);
    text('mirrorHelp',plan.sel?plan.sel.host+' · 只测此站，失败不切换':'失败时自动换站，最多 3 站共用一次下载额度。');
    text('smallBudget',plan.budget);
    show('sampleLine',direction==='up');
    text('regionHint',plan.second?'依次向'+plan.stations.join('和')+'各传 512 KiB，包含香港路径，只用于对照。':plan.upload==='cmhk'?'将向香港节点发送测试载荷，跨区域结果仅供参考。':plan.profile==='micro'?'仅用于确认小样本能否上传，不代表带宽峰值。':'路由器发起，按服务端确认量计速。');
    $('upNode').disabled=$('profile').disabled=!!D.testing;
    text('testDesc',direction==='up'?'仅向上传测速站发送测试数据，按对端确认量计算。':desc[1]);
    show('testDesc',direction!=='down');
    $('mirror').disabled=!!D.testing;
    for(const b of $('testDirection').querySelectorAll('button'))b.disabled=!!D.testing;
 }
 onButtons('testDirection','dir',v=>{direction=v;drawTest()});
 $('mirror').onchange=$('upNode').onchange=$('profile').onchange=drawTest;
 function sampleDetails(r){
    if(r.kind!=='small'||!r.direction)return '';
    const list=r.mirror_failures||[];
    const extra=list.map(f=>f.name+' · '+f.reason+'（'+size(f.bytes)+'）');
    const details=join([r.down_id?(r.mirror==='auto'?'自动选站':'指定镜像'):'',r.down_bytes?'下载样本 '+mib(r.down_bytes):'',r.up_bytes?'上传样本 '+mib(r.up_bytes):'']);
    let body=details?'<p class="small sample">'+esc(details)+'</p>':'';
    if(list.length&&(r.down_id||list.length>1)){
       const note=r.down_id?'已换站，下载共用 '+mib(r.down_total_bytes):'未完成的镜像请求';
       body+='<div class="tip caution">'+esc(note)+'<br>'+extra.map(esc).join('<br>')+'</div>'
    }
    if(r.samples?.length)body+='<div class="inset spaced-sm">'+r.samples.map(s=>noteCell(s.name,s.up==null?(s.error||'无结果'):s.up+' Mbps · '+mib(s.bytes))).join('')+'</div>';
    if(r.profile==='micro')body+=blank('微量预检只验证可用性，不能说明套餐峰值。');
    return body
 }
 function displayTest(r){
   if(!r)return blank('尚无测试记录。');
   const state={ok:'已完成',partial:'部分完成',cancelled:'已停止',failed:'未完成',running:'测试中'};
   let body='<div class="row"><b>'+esc(labels[kinds.indexOf(r.kind)]||'测试')+' · '+esc(state[r.state])+'</b><small>'+ts(r.started)+'</small></div>';
   if(r.state==='running')return body+'<div class="spinner"></div>'+blank(r.phase+' · 已用 '+Math.max(0,D.now-r.started)+' 秒');
   if(r.kind==='probe'){
     body+='<p class="plain">DNS '+(r.dns_ok?'成功，约 '+r.dns_ms+' ms':'解析未通过')+'</p>';
     if(r.probes)body+='<table><thead><tr><th>目标 · 字节</th><th>回包</th><th>平均延迟</th></tr></thead><tbody>'+r.probes.map(q=>'<tr><td>'+esc(q.target)+' · '+q.size+'</td><td>'+q.received+'/'+q.sent+'</td><td>'+(q.mean==null?'无回包':q.mean+' ms')+'</td></tr>').join('')+'</tbody></table>';
     if(r.probes&&r.probes.some(q=>q.received<q.sent))body+='<div class="tip caution">存在丢包或节点不响应，建议换时段复测并结合真实上传判断。</div>';
   }else{
     if(r.server)body+=blank(r.server);body+=sampleDetails(r);
     body+='<div class="kpis">'+infoPair('下载',r.down!=null?r.down+' Mbps':r.direction==='up'?'未测试':'未取得')+infoPair('上传',r.up!=null?r.up+' Mbps':r.direction==='down'?'未测试':'未取得')+infoPair(r.kind==='small'?'公网空闲延迟':'空闲延迟',r.idle&&r.idle.mean!=null?r.idle.mean+' ms':'—')+infoPair('抖动',r.idle&&r.idle.jitter!=null?r.idle.jitter+' ms':'—')+'</div>';
     if(r.up_latency!=null||r.down_latency!=null)body+=blank('负载延迟 · 下载 '+(r.down_latency??'—')+' ms，上传 '+(r.up_latency??'—')+' ms');
     if(r.loss!=null)body+=blank('节点丢包率 '+Number(r.loss).toFixed(2)+'%');
     if(r.changed)body+='<div class="tip caution">测试中保护档位发生变化，此次结果不用于校准。</div>';
     if(r.calibration)body+=blank('本次为临时下载校准，实际恢复状态以首页的 SQM 上限为准。');
     if(r.limits)body+='<p class="small">测试时 SQM 下载 '+rate(r.limits.download)+'，上传 '+rate(r.limits.upload)+'</p>'
   }
   if(r.detail)body+='<div class="tip caution">'+esc(r.detail)+'</div>';
   return body+'<p class="small spaced-sm">期间全家公网 ↑ '+size(r.wan_tx)+'　↓ '+size(r.wan_rx)+'<br>路由器最高单核 '+(r.peak||0)+'% · 路由器本地 TCP 重传增加 '+(r.retrans||0)+' 段</p>'
 }
 function drawTest(){
   text('testTag',D.testing?'测试中':D.online?'宽带已连接':'宽带未连接');
   const h=D.hardware,cal=$('cal').checked&&testKind===2;
   show('run',!D.testing);show('cancel',!!D.testing);
   show('calInfo',cal);
   if(testKind===1)drawSmall();
   text('calInfo','本次将下载上限从 '+rate(h.download)+' 临时调到 '+Math.min(2500,D.cfg.plan_down*1.1).toFixed(0)+' Mbps，结束后自动恢复。不会解除上传限制。');
   html('run',symbol('speed')+(cal?'确认校准':testKind===1?'开始'+({both:'双向测速',down:'下载测速',up:'上传测速'})[direction]:'开始'+labels[testKind]));
   countDown();showRecent();
   const last=D.testing||records.find(q=>q.kind===kinds[testKind]&&(testKind!==1||(direction==='up'?q.up!=null:direction==='down'?q.down!=null:(!q.direction||q.direction==='both'))))||(testKind===1&&direction==='up'?D.last_upload:D.last.find(q=>q.kind===kinds[testKind]));
   html('result',(D.testing||!last?'':'<p class="eyebrow">最近相关测试</p>')+displayTest(last));
   html('upgrade',[
    '当前套餐记录为 '+D.cfg.plan_down+'M 下行、'+D.cfg.plan_up+'M 上行。套餐改变后先到保护设置中更新。',
    '宽带侧 '+link(h.wan)+'，局域网最快 '+link(Math.max(0,...h.lan.map(x=>x[1]||0)))+'。网口协商速度不能替代实际测速。',
    'SQM 限制为下载 '+rate(h.download)+'、上传 '+rate(h.upload)+'。当前 CPU 最忙单核约 '+D.cpu+'%。'
   ].map((s,i)=>'<div><b>'+(i+1)+'</b><span>'+esc(s)+'</span></div>').join(''));
   const m=D.last.find(t=>t.kind==='full'&&t.state==='ok'&&t.calibration&&!t.changed&&t.down);
   text('calSuggestion',m?'最近一次下载校准结果 '+m.down+' Mbps。参考下载上限 '+Math.floor(Math.min(m.down,D.cfg.plan_down)*.93)+' Mbps，需结合其他节点和满载延迟复核。':'建议先做线路体检。升级千兆后，若日常速度仍卡在旧上限，可主动选择下载校准。');
   if((D.last[0]||{}).started!==seenTest){seenTest=(D.last[0]||{}).started;testLog()}
 }
 $('cal').onchange=drawTest;onButtons('testModes','t',tests);
 $('run').onclick=()=>{
    const i=testKind,cal=i===2&&$('cal').checked;
    const body={kind:kinds[i],node:i===2?+$('node').value:0,calibration:cal,confirm_calibration:cal,confirm:true};
    if(!i){control('test',body,'开始体检').catch(()=>{});return}
    if(i===1){
       const plan=smallPlan();
       body.mirror=plan.key;body.direction=direction;
       Object.assign(body,{profile:plan.profile,upload:plan.upload,second:plan.second,confirm_region:!!plan.second||plan.upload==='cmhk'});
       const routes=[plan.down?'下载 · '+plan.target:'',plan.up?'上传 · '+plan.stations.join(' 和 '):''].filter(Boolean);
       const descText=routes.map(blank).join('')+'<div class="tip">'+esc(plan.budget)+'</div>'+blank('短时测速包含建连时间，结果会受节点和线路影响。流量照常计入全家用量。');
       modal('确认'+dirLabels[direction]+'？',descText,'开始测速',()=>control('test',body,'测速已启动'));return
    }
    modal(cal?'确认临时提高下载上限？':'确认测速？',blank(desc[i])+(cal?'<div class="tip caution">'+esc($('calInfo').textContent)+'</div>':'')+blank('可能短暂影响其他人的网络体验，产生的流量照常统计。'),'开始',()=>control('test',body,'测速已启动'))
 };
 $('cancel').onclick=()=>control('cancel',{},'正在停止').catch(()=>{});
 function historyTitle(r){
    const label=perfName(r);
    const site=r.down_name||(r.direction==='up'?r.up_name:'');
    const numbers=join([r.down!=null?'↓ '+r.down+' Mbps':'',r.up!=null?'↑ '+r.up+' Mbps':'']);
    const state={ok:numbers?'':'完成',failed:'未完成',partial:'部分完成',cancelled:'已停止'};
    return '<span>'+esc(join([ts(r.started),label,site]))+'</span><span>'+esc(join([numbers,state[r.state]]))+'</span>'
 }
 function paintLog(){
   const a=records;
   html('testLog',a.map(r=>'<details><summary>'+historyTitle(r)+'</summary><div class="dash">'+displayTest(r)+'</div></details>').join('')||blank('暂时没有测速历史。'));
   renderUpHistory();showRecent()
 }
 let logRequest=0;
 async function testLog(){
    const n=++logRequest;
    try{const a=await history('tests');if(n!==logRequest)return;records=a;allRead=false;paintLog();if(tab==='test')drawTest()}
    catch(e){records=[];showRecent();html('testLog',blank(msg(e)))}
 }
 $('reloadTests').onclick=testLog;


 const thresholds=[['hour','近 1 小时',2,25],['six','近 6 小时',4,65],['day','近 24 小时',6,120],['budget','紧急保护',8,200]];
 const fields=[['plan_down','套餐下载',500],['plan_up','套餐上传',100],['rate1','一级单机',12],['rate2','二级单机',4],['rate3','三级单机',2],['group','三级合计',4],['emergency','紧急合计',2]];
 const defaults={hour:8,six:18,day:35,budget:40,week:150,cooldown:10,rate1:12000,rate2:4000,rate3:2000,group:4000,emergency:2000,strict:0};
 html('ranges',thresholds.map(([key,label,min,max])=>'<label class="lab spaced">'+label+'<output id="v'+key+'" for="'+key+'"></output><input class="range" type="range" id="'+key+'" min="'+min+'" max="'+max+'" step="1"></label>').join(''));
 html('caps',fields.map(([key,name])=>'<label class="lab">'+name+'<input id="'+key+'" type="number" min="0.5" step="'+(key.startsWith('plan')?1:.5)+'"></label>').join(''));
 function edit(){editing=true;model()}
 function loadRules(input){
    const c=input||D.cfg;editing=!!input;strict=c.strict;
    for(const [k] of thresholds){$(k).max=Math.max(+$(k).max,c[k]);$(k).value=c[k]}
    for(const [k] of fields)$(k).value=c[k]/(k.startsWith('plan')?1:1000);
    $('enabled').checked=!!c.enabled;$('week').value=c.week;$('cooldown').value=c.cooldown;model()
 }
 function readRules(){
    let o={strict,enabled:+$('enabled').checked,week:+$('week').value,cooldown:+$('cooldown').value};
    for(const [k] of thresholds)o[k]=+$(k).value;
    for(const [k] of fields)o[k]=Math.round(+$(k).value*(k.startsWith('plan')?1:1000));
    return o
 }
 function model(){
    const c=readRules();
    for(const [k] of thresholds)text('v'+k,c[k]+' GB');
    mark('strict','s',strict);
    const labels=[['触发用量','主要设备',strict?'全家总上限':'大包合计'],['1 小时 '+c.hour+' GB',rate(c.rate1),'不另限'],['6 小时 '+c.six+' GB',rate(c.rate2),'不另限'],['24 小时 '+c.day+' GB',rate(c.rate3),rate(c.group)],['24 小时 '+c.budget+' GB','共享上限',rate(c.emergency)]];
    html('policy',labels.map((q,i)=>'<div class="rule '+(i?'':'head')+'">'+q.map(a=>'<span>'+esc(a)+'</span>').join('')+'</div>').join(''));
    text('ruleTip',strict?'严格模式会调整全家 CAKE 上限，可能影响下载、语音和 NAS 远程访问。':'先限制近 5 分钟上传占比至少一半且发送了 2 MB 的主要设备。三级和紧急档限制可识别的局域网外发大包。小包及路由器自身流量仍计入公网总量。软预算不会断网。');
    $('ruleTip').classList.toggle('caution',!!strict);
    text('recoveryText','提醒线为 1 小时 '+Number((c.hour*.75).toFixed(2))+' GB 或 24 小时 '+Number((c.budget*.5).toFixed(2))+' GB。恢复线依次为 '+[c.hour/2,c.six*2/3,c.day*6/7,c.budget*.9].map(x=>Number(x.toFixed(2))).join(' / ')+' GB。连续满足恢复条件后逐级解除。');
    let stats=estimate(c);
    if(!(c.hour<c.six&&c.six<c.day&&c.day<c.budget&&c.budget<=c.week))stats='门槛需按小时、6 小时、24 小时、紧急保护、7 天依次调高。';
    text('prediction',(editing?'未保存 · ':'')+stats)
 }
 $('rules').querySelectorAll('input:not(#sqmDown):not(#sqmUp)').forEach(k=>k.oninput=edit);
 onButtons('strict','s',x=>{strict=+x;edit()});
 $('reset').onclick=()=>loadRules(Object.assign({},D.cfg,defaults));
 $('undo').onclick=()=>loadRules();
 function commit(){
   const patch=readRules(),info=patch.enabled?'将根据现有滚动流量立即判断档位。':'将撤销临时限速，保留统计。';
   modal('保存上行保护设置？',blank(info)+blank(patch.strict?'已选择严格模式，三级或紧急档可能限制全家的上行速度。':'普通模式优先限制持续上传的设备。')+blank('套餐输入只用于比较，原有 SQM 配置不变。'),'保存并应用',async()=>{
       await control('config',patch,'设置已保存');loadRules();if(D.problem)notify(D.problem,true)
   })
 }
 $('commit').onclick=commit;$('commit2').onclick=commit;
 $('release').onclick=()=>modal('关闭自动限速？',blank('撤销本插件限速并停止正在进行的测速。继续记录用量，不关闭原有 SQM。'),'关闭并恢复',async()=>{await control('release',{},'已切为仅统计');loadRules()});
 async function refresh(forced){
   const serial=++refreshId;
   try{
      const state=check(await UGstatus());
      if(serial!==refreshId&&!forced)return;
      stale=Math.abs(Date.now()/1000-state.now)>55;lastRead=performance.now();
      D=state;
      const notes=[D.problem,D.deviceError,!D.watchdog?'保护看门狗尚未就绪':'',stale?'数据可能延迟，请核对电脑和路由器时钟':'',D.coverage[2]<1400?'记录还未覆盖完整 24 小时，未记录部分不会被估算。':''];
      text('alert',join(notes));show('alert',!!notes.some(Boolean));text('topState',stale?'数据延迟':D.online?'宽带在线':'离线');
      text('version','宽带管家 '+D.version+' · 记录起点 '+ts(D.origin)+' · 空闲空间 '+size(D.system.free));
      if(tab==='home')home();else if(tab==='usage'&&sub==='devices')deviceList();else if(tab==='test')drawTest();
      if(tab==='rules'){if(!editing)loadRules();showSqm()}
      if(tab==='usage'&&sub==='history')draw('wan');
      if(tab==='usage'&&sub==='bills')months();
      if(tab==='usage'&&sub==='pc'){const chosen=pcPicker();if(lastPcKey!==chosen?.id+'-'+chosen?.updated)loadPC(true)}
      clockTrial()
   }catch(e){
     stale=true;if(D){if(tab==='home')home();$('run').disabled=true;$('tryRates').disabled=true;$('persist').disabled=true}
     text('alert','数据暂不可用 · '+msg(e)+'。请稍后刷新或检查服务状态。');show('alert',true);text('topState','未取得状态')
   }
 }
 mount.querySelector('main').inert=true;
 const boot=async()=>{await refresh();mount.querySelector('main').inert=!D};
 const freshness=setInterval(()=>{
    if(!host.isConnected){clearInterval(freshness);stopCode();return}
    if(D&&!stale&&performance.now()-lastRead>20000){stale=true;text('topState','数据延迟');text('alert','超过 20 秒没有新采样，当前状态未知。');show('alert',true);if(tab==='home')home();$('tryRates').disabled=true;$('persist').disabled=true;$('run').disabled=true}
 },4000);
 boot(); const updater=()=>{if(!host.isConnected){poll.remove(updater);return}return boot()};poll.add(updater,5);
 return host;
}
});

