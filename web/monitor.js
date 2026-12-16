let seconds=300,bucket=0,points=[],active=-1,lastRead=0,stale=false,quickTimer,trialTimer,renderPlan=false;
const unit=v=>Number.isFinite(v)?Number(v).toFixed(2)+' Mbps':'—';
const clock=n=>ts(D.now+n).slice(-8);
const off=()=>!D||stale||!D.online||!D.sample_ok;
const offDevices=()=>!D||stale||D.deviceError||D.now-(D.device_time||0)>100;
const humanAge=(n)=>n<0?'时钟待核对':n<60?'刚刚':n<3600?Math.floor(n/60)+' 分钟前':n<86400?Math.floor(n/3600)+' 小时前':Math.floor(n/86400)+' 天前';
const serverName=t=>t.up_name||(t.kind==='full'?t.server:'昆山杜克大学');
const stampTime=()=>D.now+Math.max(0,(performance.now()-lastRead)/1000);
function sortedRows(key){
 if(offDevices())return [];
 return D.devices.filter(d=>d[key]>0).map(d=>({n:d.name||'未识别设备',v:d[key],mac:d.mac})).sort((a,b)=>b.v-a.v)
}
function showRank(){
 mark('deviceBucket','sort',bucket);
 const current=sortedRows(bucket?'tx':'recent'),amount=sum(current.map(x=>x.v)),rows=current.slice(0,3);
 if(current.length>3)rows.push({n:'其他设备',v:sum(current.slice(3).map(a=>a.v)),mac:''});
 html('rank5',rows.map((x,i)=>'<div class="rank"><span class="group">'+symbol(i===3?'network':/电脑|pc|desktop/i.test(x.n)?'screen':/nas|存储/i.test(x.n)?'server':'devices')+'<span title="'+esc(x.n)+'">'+esc(x.n)+'</span></span><div class="track"><i style="width:'+100*x.v/amount+'%"></i></div><b class="num">'+size(x.v)+'</b><small>'+(100*x.v/amount).toFixed(1)+'%</small></div>').join('')||blank(offDevices()?'设备信息暂不可用。':'该时段没有可归属的上传。'));
 text('devicesNote',offDevices()?'暂不推断上传来源。':bucket?'本月累计只供查账，不用于判断此刻的上传来源。':'按设备账占比计算，约 30 秒更新。已覆盖 '+Math.round(D.device_span||0)+' 秒。')
}
function showBudget(){
 const c=D.cfg,a=D.amount;
 html('windows5',stale?blank('等待采集恢复。'):[0,1,2].map(i=>{
   const x=a[i]/1e9,max=[c.hour,c.six,c.budget][i],hot=x>=[c.hour,c.six,c.day][i];
   const coverage=D.coverage[i]<[60,360,1440][i]*.97?' · 部分':'';
   return '<div class="spanline'+(hot?' hot':'')+'"><div class="labels"><span>近 '+[1,6,24][i]+' 小时'+coverage+'</span><span><b class="num '+(hot?'over':'')+'">'+fmt(x)+'</b><small> / '+max+' GB</small></span></div><div class="track"><i style="width:'+Math.min(100,x/max*100)+'%"></i>'+(i===2?'<em style="left:'+100*c.day/c.budget+'%"></em>':'')+'</div></div>'
 }).join(''));
 const rem=[c.hour,c.six,c.day,c.budget].map((v,i)=>v-a[Math.min(2,i)]/1e9);
 text('spanNote',stale?'旧统计不代表现在的用量。':'24 小时 '+c.day+' GB 进入三级，'+c.budget+' GB 紧急保护。近 7 天 '+gb(a[3])+' / '+c.week+' GB，已覆盖 '+fmt(D.coverage[3]/1440)+' 天。');
 if(stale||!D.online||D.problem||!D.cfg.enabled)return;
 const last=(D.rateGraph||[]).slice(-12).filter(v=>v[1]!=null);
 if(last.length<10||sum(last.map(v=>v[1]))/last.length<.5)return;
 const avg=sum(last.map(v=>v[1]))/last.length;
 const choices=rem.map((v,i)=>({time:v*8000/avg,i})).filter(x=>x.i+1>D.stage&&x.time>0&&x.time<7200);
 if(choices.length){
   const x=choices.sort((a,b)=>a.time-b.time)[0];
   text('spanNote',$('spanNote').textContent+' 按最近一分钟速率、不扣除滚出窗口的旧量，最快约 '+Math.max(1,Math.ceil(x.time/60))+' 分钟触及'+['一级','二级','三级','紧急'][x.i]+'线。')
 }
}
function setRange(n){
 if(!D)return;
 seconds=n;mark('range5','range',seconds);
 const past=D.rateGraph||[],ok=!off();let v=0,period=0;
 points=[];
 for(let i=0;i<past.length;i++){
  const a=past[i],prev=past[i-1];
  if(a[0]<D.now-n||a[0]>D.now)continue;
  if(a[1]==null||!prev||a[0]-prev[0]>18){points=[];v=0;period=0;if(a[1]==null)continue}
  points.push([a[0]-D.now,a[1]]);
  if(prev&&a[0]-prev[0]<=18&&a[1]!=null){
    const sec=a[0]-Math.max(prev[0],D.now-n);
    v+=Math.max(0,sec)*a[1];period+=Math.max(0,sec)
  }
 }
 if(!ok)points=[];
 active=Math.min(active,points.length-1);
 const complete=period>=n-1;
 text('avgLabel',complete?n/60+' 分钟平均':'已采样平均');
 text('avg',points.length&&period?unit(v/period):'—');text('peak',points.length?unit(Math.max(...points.map(v=>v[1]))):'—');
 show('gap',!points.length);show('plot',points.length>0);$('graph').tabIndex=points.length?0:-1;
 $('graph').setAttribute('role',points.length?'slider':'group');
 $('graph').setAttribute('aria-label',points.length?'上行速率，方向键查看采样点':'等待采集恢复');
 for(const attr of ['aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext'])$('graph').removeAttribute(attr);
 if(points.length){$('graph').setAttribute('aria-valuemin','1');$('graph').setAttribute('aria-valuemax',points.length)}
 plot()
}
function quickState(){
 clearTimeout(quickTimer);if(!D||!host.isConnected||tab!=='home')return;
 const rest=Math.max(0,Math.ceil((D.last[0]?.ended||0)+15-stampTime()));
 $('quick').disabled=!!(off()||D.trial||(!D.testing&&rest));
 html('quick',symbol('speed')+(D.testing?'查看测试进度':rest?rest+' 秒后可再测':'测一次上行'));
 if(rest)quickTimer=setTimeout(quickState,1000)
}
function home(){
 if(!D)return;
 const p=D.plan||{},limit=D.hardware.upload,t=D.last_upload,b=D.diagnosis||{},waiting=off();
 text('stamp',D.ts_text);text('origin',stale?'采集已过期':D.online?'约 5 秒采样':'公网离线');text('currentDown',waiting?'下载 —':'下载 '+unit(D.down));
 text('rate',waiting?'—':fmt(D.up));text('altUnit',waiting?'等待采集':'约 '+fmt(D.up/8)+' MB/s');
 const label=stale||!D.online?'未知':!D.cfg.enabled?'仅统计':D.problem?'执行异常':D.trial?'带宽试用中':D.calibrating?'临时校准':p.whole?'全家 '+rate(p.whole):p.all?'合计 '+rate(p.bulk):p.mac?'单机 '+rate(p.bulk):D.stage?'等待识别':'未额外限速';
 text('guard5',label);$('guard5').className=(D.stage||D.problem||stale||D.trial)?'amber':'teal';
 text('measured',t?Number(t.up).toFixed(3):'—');
 text('measuredInfo',t?join([ts(t.started),serverName(t),t.profile==='micro'?'微量':t.profile==='compare'?'双站末次':t.kind==='full'?'完整':'短测',humanAge(D.now-t.started)]):'未获得有效上传样本');
 text('assessment',stale?'采集暂时中断':b.title||'等待采集');
 text('evidence',stale?'当前占用和保护状态未知，旧记录仍可查看。':b.detail||'');
 text('upStatus',stale?'历史记录':D.testing?'检测中':!t?'待检测':b.state==='warn'?'需要留意':b.state==='error'?'待检查':b.baseline?'已设参考':'上次结果');
 $('upStatus').className='badge '+(stale?'off':b.state==='warn'||b.state==='error'?'caution':'');
 text('cap',stale||!D.online?'未知':rate((D.sqm||{}).upload??limit));text('today',stale?'—':gb(D.amount[2])+' GB');
 const hot=sortedRows('recent'),total=sum(hot.map(v=>v.v));
 text('what',p.mac&&!stale?'保护对象':'近 5 分钟设备占比');text('who',stale?'未知':p.mac?D.targetName||'已识别设备':total?hot[0].n+' · '+(hot[0].v*100/total).toFixed(1)+'%':'暂无样本');
 $('policyStrip').className='strip'+(stale?' neutral':D.stage||D.problem?' warn':'');
 const note=[];
 if(!stale&&D.stage){
   note.push(['','一级','二级','三级','紧急'][D.stage]+'保护');
   if(p.mac)note.push((D.targetName||'该设备')+' 大包上限 '+rate(p.target||p.bulk));
   if(p.all)note.push('局域网大包合计 '+rate(p.bulk));
   if(p.whole)note.push('全家 '+rate(p.whole));
   if(!p.bulk&&!p.whole)note.push(D.problem?'规则未执行':'未识别主要设备，暂未加限');
   note.push(D.until?'恢复观察至 '+ts(D.until).slice(-8)+'，条件变化时重新计时':'对应窗口降至 '+D.restoreBelow+' GB 以下并满足持续负载条件，再观察 '+D.cfg.cooldown+' 分钟');
 }else if(!stale&&D.warning)note.push('用量已达到提醒线，尚未附加限速。');
 if(D.testing)note.push(D.testing.phase);
 text('healthMessage',join(note));show('healthMessage',!!note.length);
 showRank();showBudget();setRange(seconds);quickState()
}
onButtons('range5','range',k=>{active=-1;setRange(+k)});
onButtons('deviceBucket','sort',k=>{bucket=+k;showRank()});
$('whoLink').onclick=()=>{sub='devices';$('devSort').value='recent';page('usage')};
$('seeUploads').onclick=()=>{page('test');$('upHistory').scrollIntoView({block:'nearest'})};
$('quick').onclick=()=>{
 if(D.testing){page('test');$('result').scrollIntoView({block:'nearest'});return}
 if(off()||D.trial)return;
 modal('只测上行',blank('软路由本机发起。默认使用昆山杜克大学，不发送下载测速载荷。')+
  '<label class="lab">检测方式<select id="quickProfile"><option value="normal">自适应短测 · 低于 29 MiB</option><option value="micro">微量预检 · 256 KiB</option><option value="compare">昆山和香港双站 · 共 1 MiB</option></select></label>'+
  '<div class="tip" id="quickAdvice"></div>'+blank('用量计入家庭公网统计，短测包含建连开销。未主动选择双站时不联系香港节点。'),'确认测速',async()=>{
   const p=$('quickProfile').value;if(off()||D.trial)throw new Error('状态已变化，请刷新后重试');
   await control('test',{kind:'small',direction:'up',mirror:'auto',profile:p,upload:'duke',second:p==='compare'?'cmhk':'',confirm_region:p==='compare',confirm:true},'上行检测已启动')
 });
 const note=()=>text('quickAdvice',join([D.busy_line?'家庭负载较高，建议空闲时再测。':'',D.stage?'当前有保护，路由器速度不代表终端速度。':'',$('quickProfile').value==='compare'?'选定后会向中国移动香港发送 512 KiB 测试数据，两站顺序执行。':$('quickProfile').value==='micro'?'只验证能否完整上传，不估算带宽峰值。':'先进行 256 KiB 预检，再按速度分配正式样本。']));
 $('quickProfile').onchange=note;note()
};
$('how').onclick=()=>modal('怎样判断上行异常',blank('实时上行是全家此刻的发送量，空闲时接近零很常见。实测速率是指定站点的历史结果，不能直接代表现在的上限。')+blank('先看 SQM 基础上限、动态保护对象、最近设备和采样时间。正常时可以在测速记录里选取同条件样本作为个人参考。')+blank('单站慢可能是节点或路径问题。空闲时换时段复测，必要时再做双站对比。香港路径跨区域，不能把任一结果直接认作运营商限速。'),'关闭');

