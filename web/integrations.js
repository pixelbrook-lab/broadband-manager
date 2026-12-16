let hourly=[],pendingCode=null,pairTimer,pcLoadId=0,lastPcKey='',billSeq=0,trialEdited=false;
function csv(name,values){
 const format=x=>{let s=String(x??'');if(/^[\s]*[-=+@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const raw=values.map(row=>row.map(format).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\ufeff',raw],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');
 a.href=url;a.download=name+'-'+D.now+'.csv';root.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function safeAction(fn){return async()=>{try{await fn()}catch(e){notify(msg(e),true)}}}
function noteCell(name,value){return '<div class="row fact"><span>'+esc(name)+'</span><b>'+esc(value)+'</b></div>'}
const perfName=r=>r.profile==='compare'?'双站对比':r.profile==='micro'?'微量预检':r.kind==='full'?'完整测速':r.kind==='probe'?'线路体检':r.kind==='small'?(dirLabels[r.direction]||'小流量测速'):'测试';
function renderUpHistory(){
 const valid=records.filter(r=>r.up!=null&&['ok','partial'].includes(r.state)&&!r.changed).slice(0,8);
 if(!valid.length)html('upHistory',blank('尚无有效的上传实测。可以先做一次微量预检。'));
 else{
  const max=Math.max(.01,...valid.map(t=>t.up));
  html('upHistory','<div class="measureRows">'+valid.map(r=>'<div class="measureLine"><div><b>'+esc(serverName(r))+'</b><small>'+esc(ts(r.started))+' · '+esc(perfName(r))+'</small></div><span class="track"><i style="width:'+Math.max(.5,r.up*100/max)+'%"></i></span><b>'+esc(r.up)+' Mbps</b></div>').join('')+'</div><p class="small">按时间排列，跨节点或不同规格只供参考。双站主值为最后取得的样本，两站数据见下方明细。</p>');
 }
 const refs=D.baselines||[];
 text('reference',refs.length?'已确认的健康参考 · '+refs.map(q=>q.key[1]+' '+q.mbps+' Mbps（'+q.count+' 次）').join('，'):'没有健康参考。请等线路正常后，选取相同条件下至少 3 次空闲实测。不会把异常时期的结果自动设为正常值。');
 show('clearRef',!!refs.length);show('moreTests',records.length>=60&&!allRead)
}
let allRead=false;
$('chooseRef').onclick=()=>{
 const eligible=records.slice(0,60).filter(r=>r.up>0&&r.state==='ok'&&r.quiet&&!r.changed&&!r.stage&&!r.calibration&&r.profile==='normal'&&r.plan_up===D.cfg.plan_up&&r.limits?.upload===D.hardware.upload);
 if(eligible.length<3){modal('健康参考',blank('至少需要三次升级后采集的空闲常规实测。不同节点、微量预检、双站对比、保护或校准中的记录均不能混用。'),'知道了');return}
 const list=eligible.map(r=>'<label class="checkline"><input type="checkbox" data-ref="'+r.started+'"><span>'+esc(ts(r.started))+' · '+esc(serverName(r))+' · '+esc(perfName(r))+' · '+esc(r.up)+' Mbps</span></label>').join('');
 modal('哪些记录代表正常上行？',blank('请选同一站点和规格的 3 至 12 次健康结果，取中位数。套餐或上限改变后原参考不再参与判断。')+'<div class="scrollbox">'+list+'</div>','确认设定',async()=>{
  const starts=Array.from($('body').querySelectorAll('input[data-ref]:checked')).map(v=>+v.dataset.ref);
  await control('baseline',{starts,confirm:true},'已保存健康参考');renderUpHistory()
 })
};
$('clearRef').onclick=()=>modal('清除健康参考？',blank('保留全部原始测速记录。'),'清除',async()=>{await control('baseline',{reset:true,confirm:true},'已清除参考');renderUpHistory()});
$('moreTests').onclick=safeAction(async()=>{
 const a=await history('testarchive',{before:records.at(-1)?.started||D.now,limit:60});
 records=records.concat(a);allRead=a.length<60;paintLog()
});
$('exportTests').onclick=safeAction(async()=>{
 const tests=[];let before=D.now+86400;
 while(tests.length<2400){
   const a=await history('testarchive',{before,limit:100});
   if(!a.length)break;
   tests.push(...a);
   if(a.length<100||a.at(-1).started>=before)break;
   before=a.at(-1).started
 }
 const names=['测试时间','项目','结果','服务器','上传 Mbps','下载 Mbps','确认上传字节','测试前空闲','SQM 上传 Kbps','SQM 下载 Kbps','保护档位','负载变化','峰值单核 %','本机 TCP 重传增量','公网发送字节','备注'];
 const lines=tests.flatMap(r=>(r.samples?.length?r.samples:[null]).map(v=>[timeFull(r.started),perfName(r),r.state,v?v.name:r.server,v?v.up:r.up,r.down,v?v.bytes:r.up_bytes,r.quiet,r.limits?.upload,r.limits?.download,r.stage,r.changed,r.peak,r.retrans,r.wan_tx,v?.error||r.detail]));
 csv('宽带管家-检测报告',[names,...lines]);notify('已导出最近 '+tests.length+' 条检测记录，单次最多 2400 条。')
});
$('exportBill').onclick=()=>csv('设备账单-'+(month||D.months[0]||'本期'),[['设备','上传字节','下载字节'],...(month?prior:D.devices).map(v=>[v.name,v.tx,v.rx])]);
$('dailyCsv').onclick=safeAction(async()=>csv('公网日账',[['日期','上传字节','下载字节','覆盖秒'],...await history('days',{days:+$('span').value})]));
$('exportMinutes').onclick=safeAction(async()=>csv('近24小时分钟账',[['起点','上传字节','下载字节','覆盖秒'],...(await history('minutes',{minutes:1440})).map(v=>[timeFull(v[0]),...v.slice(1)])]));
async function protocols(reset=false){
 const seq=++billSeq;
 const sel=$('protocolDevice');
 if(reset)html('protocolDevice','<option value="">全部设备</option>'+(month?prior:D.devices).filter(r=>/^[a-f0-9]{2}(:[a-f0-9]{2}){5}$/.test(r.mac)).map(r=>'<option value="'+esc(r.mac)+'">'+esc(r.name)+'</option>').join(''));
 html('protocolRows',blank('正在读取账期…'));
 try{
  const a=await history('protocols',{period:month,mac:sel.value||null});if(seq!==billSeq)return;
  const rows=[['IPv4',...a.family['4']],['IPv6',...a.family['6']],...a.protocols];
  html('protocolRows','<div class="scrollbox spaced-sm"><table><thead><tr><th>分类</th><th>上传</th><th>下载</th><th>连接</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r[0])+'</td><td>'+size(r[1])+'</td><td>'+size(r[2])+'</td><td>'+esc(r[3])+'</td></tr>').join('')+'</tbody></table></div>')
 }catch(e){if(seq===billSeq)html('protocolRows',blank(msg(e)))}
}
$('protocolDevice').onchange=()=>protocols();
async function deviceHistory(r){
 try{
  const a=await history('deviceDays',{mac:r.mac}),rows=new Map();
  for(const [h,up,down] of a){const day=timeFull(h*3600).slice(0,10);const v=rows.get(day)||[0,0];v[0]+=up;v[1]+=down;rows.set(day,v)}
  modal(r.name+' · 近 30 天',blank('仅列已采集的设备增量，首尾日期可能不完整。')+([...rows].reverse().map(([d,v])=>noteCell(d,'上传 '+size(v[0])+'　下载 '+size(v[1]))).join('')||blank('暂无设备历史。')),'关闭')
 }catch(e){notify(msg(e),true)}
}
async function rulesData(){
 try{hourly=await history('hourly');if(tab==='rules')model()}catch(e){hourly=[];if(tab==='rules')model()}
}
function estimate(c){
 const totals=[];let last=null;const hits=new Set(),valid=new Set();
 for(const [h,tx,coverage] of hourly){
   if(last!==h-1||coverage<3500||coverage>3690)totals.length=0;
   last=h;if(coverage<3500||coverage>3690)continue;
   totals.push(tx);if(totals.length>24)totals.shift();
   const date=timeFull(h*3600).slice(0,10);valid.add(date);
   if([[1,c.hour],[6,c.six],[24,c.day]].some(([n,max])=>totals.length>=n&&sum(totals.slice(-n))>=max*1e9))hits.add(date)
 }
 return valid.size?'近 '+valid.size+' 个有完整小时记录的日期中，按公网小时账试算，'+hits.size+' 天会碰线。按整点估算，已跳过不完整时段。':'公网小时记录还不足，采集后会自动试算。无需 Windows 工具。'
}
function showSqm(){
 const h=D.hardware,b=D.sqm||{},bad=!!(b.error||!b.upload||!b.download);
 text('sqmState',bad?'仅读取':b.algorithm+' · '+b.device);
 text('sqmRead',b.error||('当前实际队列 · 下载 '+rate(h.download)+'，上传 '+rate(h.upload)+'。套餐记录 '+D.cfg.plan_down+' / '+D.cfg.plan_up+' Mbps。'));
 if(!trialEdited&&!bad){$('sqmUp').value=b.upload/1000;$('sqmDown').value=b.download/1000}
 const locked=!!(D.trial||bad||D.stage||D.testing||D.calibrating||!D.online||!D.watchdog||stale||D.problem);
 for(const id of ['tryRates','sqmUp','sqmDown'])$(id).disabled=locked;
 $('tryRates').title=locked?'需在线、队列兼容、看门狗就绪且没有保护或测速。':''
}
function clockTrial(){
 clearTimeout(trialTimer);
 if(!host.isConnected)return;
 const a=D?.trial;
 show('trialBox',!!a);if(!a)return;
 const left=Math.max(0,Math.ceil(a.until-stampTime()));text('trialText','基础带宽试用 · '+left+' 秒后自动恢复');
 text('trialHelp','下载 '+rate(a.original.download)+' → '+rate(a.rates.download)+'，上传 '+rate(a.original.upload)+' → '+rate(a.rates.upload)+'。不确认就不会保存。');
 $('persist').disabled=left<=0||stale;
 if(left>0)trialTimer=setTimeout(clockTrial,1000)
}
$('sqmUp').oninput=$('sqmDown').oninput=()=>{trialEdited=true};
$('tryRates').onclick=()=>{
 const upload=Math.round(+$('sqmUp').value*1000),download=Math.round(+$('sqmDown').value*1000);
 if(!(Math.min(upload,download)>=500&&Math.max(upload,download)<=10000000)){notify('请输入 0.5 到 10000 之间的 Mbps 值。',true);return}
 modal('试用新的全家带宽上限？',noteCell('下载',rate(D.sqm.download)+' → '+rate(download))+noteCell('上传',rate(D.sqm.upload)+' → '+rate(upload))+blank('会立即影响家中所有设备。请在 60 秒内确认保存，否则自动撤销试用。期间不执行测速与其他限速变更。'),'开始试用',async()=>{await control('sqm-start',{download,upload,confirm:true});trialEdited=false;clockTrial();$('trialBox').scrollIntoView({block:'center'})})
};
for(const [id,cmd,success] of [['persist','sqm-confirm','新基础带宽已保存'],['revert','sqm-cancel','已请求恢复原队列']]){
 $(id).onclick=safeAction(async()=>{if(!D.trial)return;trialEdited=false;await control(cmd,{id:D.trial.id,confirm:true},success);showSqm()})
}
function pcPicker(){
 const rows=(D.computers||[]).slice(),s=$('pcDevice'),old=s.value;
 if(D.helper?.count)rows.push({id:'legacy',label:'原手动同步记录',count:D.helper.count,updated:D.helper.updated,legacy:true});
 const options=rows.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.label)+(r.revoked?' · 已注销':'')+'</option>').join('');
 if(options!==s.dataset.key){
  s.dataset.key=options;html('pcDevice',options);
  if(rows.some(v=>v.id===old))s.value=old;
  else if(rows.length)s.value=rows[0].id
 }
 const curr=rows.find(v=>v.id===s.value);
 show('pcDevice',!!curr);show('forgetPC',!!curr&&!curr.legacy);
 text('pcState',curr?join([curr.legacy?'保留原始日账':curr.revoked?'已注销，历史保留':curr.updated?'已授权':'已配对，等待首批数据',curr.seen?'最近联系 '+ts(curr.seen):'',curr.updated?'最近同步 '+ts(curr.updated):'']):'尚未配对。此功能可选。');
 return curr
}
$('pcDevice').onchange=()=>loadPC(true);
$('forgetPC').onclick=()=>{
 const pc=pcPicker();if(!pc||pc.legacy)return;
 modal('撤销 '+pc.label+' 的同步权限？',blank('这台电脑在路由器上的分类历史会被删除，其他电脑和家庭流量记录保留。重新接入需要新配对码。'),'撤销并删除',async()=>{await control('forget',{id:pc.id,confirm:true},'已移除该电脑');await loadPC(true)})
};
function stopCode(clear=true){
 clearTimeout(pairTimer);
 const key=pendingCode;pendingCode=null;
 if($('pairCode'))$('pairCode').value='';
 if(clear&&key)UGcontrol('unpair-pending',JSON.stringify({id:key})).catch(()=>{})
}
$('modal').addEventListener('close',()=>{if(pendingCode)stopCode()});
$('pairBtn').onclick=()=>{
 if(location.protocol!=='https:'&&!['about:','file:'].includes(location.protocol)){notify('请改用 HTTPS 登录路由器后再配对。',true);return}
 modal('添加 Windows 电脑',blank('电脑与路由器须在同一家庭内网。只授予提交数字统计的权限，不需要提供管理员密码。')+'<label class="lab">显示名称<input id="pcLabel" type="text" maxlength="30" value="电脑 '+((D.computers||[]).length+1)+'"></label><p class="small">下一步会生成单次有效的私密配对码。请勿转发或截图分享。</p>','生成配对码',async()=>{
  const reply=check(await UGcontrol('pair',JSON.stringify({name:$('pcLabel').value,confirm:true})));
  if(!$('modal').open){UGcontrol('unpair-pending',JSON.stringify({id:reply.id})).catch(()=>{});return}
  pendingCode=reply.id;const deadline=performance.now()+reply.seconds*1000;
  text('modalTitle','在电脑上粘贴配对码');
  html('body',blank('请在同步助手的配对窗口粘贴完整代码。关闭本窗口会撤销尚未使用的配对码。')+'<label class="codeLab">一次性配对码<textarea spellcheck="false" readonly id="pairCode"></textarea></label><button id="copyPair" class="action secondary">复制配对码</button><p class="small spaced-sm" id="pairLeft" role="status"></p>');
  $('pairCode').value=reply.code;$('pairCode').onclick=()=>$('pairCode').select();
  $('copyPair').onclick=async()=>{try{await navigator.clipboard.writeText($('pairCode').value);text('copyPair','已复制')}catch(e){$('pairCode').select();text('copyPair','请手动复制选中的内容')}};
  activeDialog=null;text('confirm','关闭配对窗口');
  const step=()=>{
    if(!pendingCode||!host.isConnected)return;
    const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));
    const found=(D.computers||[]).find(row=>row.id===pendingCode);
    if(found||left<=0){
      stopCode(false);html('body',blank(found?'配对成功，电脑已获得独立同步权限。':'配对码已过期，请重新生成。'));text('modalTitle',found?'配对完成':'已过期');
      if(found){$('pcDevice').value=found.id;loadPC(true)}
    }else{text('pairLeft','剩余 '+left+' 秒 · 等待电脑配对');pairTimer=setTimeout(step,1000)}
  };step();return false
 })
};

