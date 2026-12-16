const spans=[600,3600,21600,86400,259200,604800];
const spanLabels=['10 分钟','1 小时','6 小时','24 小时','3 天','1 周'];
const rangeLabel=()=>spanLabels[spans.indexOf(seconds)];
let trendState=null,trendKey='',trendRequest=0,trendBusy='',edge=0,showPeaks=true,plotGeometry=null;
const savedSpan='broadband.chart.seconds';
try{const saved=Number(localStorage.getItem(savedSpan));if(spans.includes(saved))seconds=saved}catch(e){}
function exactClock(epoch){return ts(epoch).slice(-8)}
function graphLabel(epoch){
 const stamp=ts(epoch);
 if(seconds<=600)return stamp.slice(-8,-3);
 if(seconds<=21600)return stamp.slice(-8,-3);
 if(seconds<=86400)return stamp.slice(-8,-3);
 return stamp.slice(0,5)+' '+stamp.slice(-8,-6)+'时'
}
function progressText(secs){
 const mins=Math.floor(Math.max(0,secs)/60);
 if(mins<1)return Math.max(0,Math.floor(secs))+' 秒';
 if(mins<60)return mins+' 分';
 return (mins>=1440?Math.floor(mins/1440)+' 天 ':'')+Math.floor(mins%1440/60)+' 小时'+(mins%60?' '+mins%60+' 分':'')
}
function liveTrend(){
 const end=D.now,start=end-600;
 let by=0,t=0,peak=null,at=null;const a=D.rateGraph||[],rows=[];
 for(let i=0;i<a.length;i++){
   const [stamp,up]=a[i],prior=a[i-1]?.[0];
   if(stamp<=start||stamp>end)continue;
   if(prior!=null&&stamp-prior>18)rows.push([stamp-1,null,null,null,0,null,null]);
   if(up==null){rows.push([stamp,null,null,null,0,null,null]);continue}
   const gap=(prior!=null&&stamp-prior<=18)?stamp-Math.max(prior,start):0;
   const b=gap*up*125000;by+=b;t+=gap;
   if(peak==null||up>peak){peak=up;at=stamp}
   rows.push([stamp,up,null,b,gap,stamp,null])
 }
 return {span:600,step:0,begin:start,now:end,points:rows,mean:t?by*8e-6/t:null,bytes:by,peak:peak,peakAt:at,seconds:t,minuteMax:null,covered:t/60,peakMinutes:t/60}
}
function fillTrend(t,error){
 const live=seconds===600,valid=!error&&t&&t.span===seconds;
 trendState=valid?t:null;points=valid?t.points:[];edge=valid?t.now:0;
 const loaded=valid&&points.some(p=>p[1]!=null),measured=valid&&t.peak!=null;
 show('gap',!loaded);show('plot',loaded);text('gap',error||(!valid?'正在读取用量记录…':'这个时段尚未记录数据。'));
 $('graph').classList.toggle('pending',!loaded);
 text('avgLabel',loaded&&t.seconds<seconds*.96?'已记录均速':'区间均速');
 text('avg',loaded?unit(t.mean):'—');
 text('peakLabel',measured?'采样峰值':'最高分钟均速');
 text('peak',loaded?unit(measured?t.peak:t.minuteMax):'—');
 text('chartBytes',loaded?(live?'约 ':'')+size(t.bytes):'—');
 text('spanUsed',rangeLabel()+'上传');
 show('peakToggle',!!(loaded&&!live&&measured));
 $('peakToggle').setAttribute('aria-pressed',String(showPeaks));
 const partial=loaded&&t.seconds<seconds*.96;
 const hint=loaded?join([live?'约 5 秒采样':t.step+' 分钟均值',partial?'覆盖 '+progressText(t.seconds)+'，空白无记录':'',
  measured&&t.peakAt?('峰值 '+ts(t.peakAt).slice(seconds>86400?0:-8)):'',
  !live&&measured&&t.peakMinutes<t.covered*.96?'部分时段有秒级峰值':'']):'';
 text('coverageNote',hint);show('inspectPeak',!!(loaded&&t.peakAt));
 $('graph').tabIndex=loaded?0:-1;
 $('graph').setAttribute('role',loaded?'slider':'group');
 $('graph').setAttribute('aria-label',loaded?rangeLabel()+'上行曲线，方向键选择，按回车查设备':'等待用量记录');
 for(const a of ['aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext'])$('graph').removeAttribute(a);
 if(loaded){$('graph').setAttribute('aria-valuemin','1');$('graph').setAttribute('aria-valuemax',points.length)}
 if(active>=points.length)active=-1;
 plot()
}
async function setRange(n){
 if(!D||!spans.includes(n))return;
 const changed=n!==seconds;
 seconds=n;mark('range5','range',seconds);
 if(changed){active=-1;trendRequest++;trendBusy='';trendKey='';showRank();showBudget()}
 if(n===600){fillTrend(liveTrend());return}
 const key=n+'-'+Math.floor(D.now/30);
 if(trendKey===key||trendBusy===key)return;
 const id=++trendRequest;trendBusy=key;
 if(changed||!trendState)fillTrend(null);
 try{
   const result=await withTimeout(history('trend',{span:n}),7500);
   if(id!==trendRequest||n!==seconds||!host.isConnected)return;
   if(!result||result.span!==n||!Array.isArray(result.points))throw new Error('记录格式有误');
   trendKey=key;fillTrend(result)
 }catch(e){
   if(id===trendRequest)fillTrend(null,'历史读取失败，正在自动重试。')
 }finally{if(id===trendRequest)trendBusy=''}
}
function chartSelectText(i){
 const [at,m,hi,b,coverage,tPeak,minute]=points[i];
 const label=seconds===600?exactClock(at):(seconds>=86400?ts(at).slice(0,-3):exactClock(at).slice(0,5))+'–'+exactClock(Math.min(edge,at+trendState.step*60)).slice(0,5);
 if(m==null)return [label,'没有记录'];
 return [label,join([seconds===600?unit(m):'均速 '+unit(m),hi!=null?'峰值 '+unit(hi)+(tPeak?'（'+exactClock(tPeak)+'）':''):minute!=null&&trendState.step>1?'分钟最高 '+unit(minute):'',seconds===600?'':size(b)])]
}
function plot(){
 const node=$('graph'),cv=$('plot'),tip=$('tip');tip.hidden=true;plotGeometry=null;
 if(!trendState||!points.length||cv.hidden||!node.clientWidth)return;
 const W=node.clientWidth,H=node.clientHeight,pixel=Math.min(3,window.devicePixelRatio||1);
 cv.width=Math.ceil(W*pixel);cv.height=Math.ceil(H*pixel);
 const c=cv.getContext('2d');c.scale(pixel,pixel);
 const main=points.filter(p=>p[1]!=null);
 if(!main.length)return;
 const avgPeak=Math.max(...main.map(p=>p[1])),tracePeak=trendState.peak||0;
 const split=seconds>600&&showPeaks&&tracePeak>2*avgPeak&&tracePeak>1;
 const high=split?avgPeak:Math.max(...main.map(p=>Math.max(p[1],showPeaks?(p[2]||0):0)));
 const ymax=[.3,.6,1.5,3,6,9,12,15,18,24,30,45,60,90,120,150,300,600,900,1200].find(v=>v>=high*1.02)||Math.ceil(high*1.05/300)*300;
 const pad=ymax>=1000?40:ymax>=100?31:26,right=W-7,top=split?42:10,low=H-25;
 const start=trendState.begin,live=seconds===600,finish=live?edge:start+seconds;
 const width=(right-pad),dx=width/points.length;
 const x=i=>live?pad+width*(points[i][0]-start)/seconds:pad+(i+.5)*dx;
 const y=v=>low-(low-top)*v/ymax;
 plotGeometry={pad,right,x};
 c.font='12px "Segoe UI",Arial,sans-serif';c.fillStyle='#c4deda';c.lineWidth=1;c.textBaseline='middle';c.textAlign='left';
 for(let i=0;i<=3;i++){const v=ymax*i/3,j=y(v);c.fillText(String(+v.toFixed(1)),0,j);
  c.strokeStyle=i?'#ffffff24':'#ffffff45';c.beginPath();c.moveTo(pad,j);c.lineTo(right,j);c.stroke()}
 const ticks=W<420?(seconds>86400?2:4):seconds>86400?4:6;
 for(let i=0;i<=ticks;i++){
  const f=i/ticks;const epoch=i===ticks?edge:Math.floor(start+f*(finish-start));
  c.textAlign=i===0?'left':i===ticks?'right':'center';
  c.fillText(graphLabel(epoch),pad+width*f,H-8)
 }
 const grad=c.createLinearGradient(0,top,0,low);grad.addColorStop(0,'rgba(70,229,188,.38)');grad.addColorStop(1,'rgba(70,229,188,.045)');
 let i=0,last=-1;
 while(i<points.length){
   if(points[i][1]==null){i++;continue}
   const first=i,curve=new Path2D();
   curve.moveTo(x(i),y(points[i][1]));i++;
   while(i<points.length&&points[i][1]!=null){curve.lineTo(x(i),y(points[i][1]));i++}
   last=i-1;
   const area=new Path2D(curve);area.lineTo(x(last),low);area.lineTo(x(first),low);area.closePath();
   c.fillStyle=grad;c.fill(area);c.lineWidth=2.25;c.lineJoin='round';c.lineCap='round';c.strokeStyle='#63eacc';c.stroke(curve);
   if(first===last){c.fillStyle='#63eacc';c.beginPath();c.arc(x(first),y(points[first][1]),2,0,Math.PI*2);c.fill()}
 }
 if(!live&&showPeaks){
   if(split){
     // A separate peak strip prevents an isolated 5s burst from flattening the long-term mean curve.
     c.fillStyle='#ffc986';c.textAlign='left';c.fillText('峰',1,15);
     c.strokeStyle='#ffc98655';c.lineWidth=1;c.beginPath();c.moveTo(pad,29);c.lineTo(right,29);c.stroke();
     const j=points.findIndex(p=>p[2]===tracePeak);
     if(j>=0){
       const value=unit(tracePeak),pos=x(j),tw=c.measureText(value).width;
       c.fillStyle='#ffcf8b';c.textAlign='left';c.fillText(value,pos+tw+14<right?pos+9:Math.max(pad,pos-9-tw),10);
     }
   }
   c.lineWidth=1.2;
   for(let j=0;j<points.length;j++){
     const [_,mean,peak]=points[j];if(mean==null||peak==null||(!split&&peak<=mean))continue;
     const px=x(j),py=split?28-20*peak/tracePeak:y(peak);
     c.strokeStyle=split?'#ffce85b8':'#f8c47861';c.beginPath();c.moveTo(px,split?29:y(mean));c.lineTo(px,py);c.stroke();
     c.fillStyle='#ffcf8b';c.beginPath();c.arc(px,py,peak===tracePeak?3.4:1.4,0,2*Math.PI);c.fill()
   }
 }
 const index=active===-1?last:Math.min(active,points.length-1);
 if(index<0)return;
 const point=points[index],xx=x(index),lines=chartSelectText(index);
 if(active!==-1){
  c.save();c.strokeStyle='#b2dad6';c.lineWidth=1;c.setLineDash([4,3]);c.beginPath();c.moveTo(xx,top);c.lineTo(xx,low);c.stroke();c.restore();
  tip.textContent=lines.join('\n');tip.hidden=false;tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,xx-tip.offsetWidth/2))+'px'
 }
 if(point[1]!=null)for(const [r,col] of [[6.4,'#5fe4bf4d'],[3.9,'#76ffcd'],[1.7,'#15454c']]){
  c.fillStyle=col;c.beginPath();c.arc(xx,y(point[1]),r,0,Math.PI*2);c.fill()
 }
 node.setAttribute('aria-valuenow',String(index+1));node.setAttribute('aria-valuetext',lines.join(' '))
}
function focusAt(e){
 if(!plotGeometry)return;const xx=e.clientX-$('graph').getBoundingClientRect().left;
 active=points.reduce((best,q,i)=>Math.abs(plotGeometry.x(i)-xx)<Math.abs(plotGeometry.x(best)-xx)?i:best,0);plot()
}
$('graph').onpointerdown=focusAt;$('graph').onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)focusAt(e)};
$('graph').onpointerleave=()=>{active=-1;plot()};$('graph').onblur=()=>{active=-1;plot()};
$('graph').onkeydown=e=>{if(!points.length)return;const at=active<0?points.length-1:active,m={ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:points.length-1};
if(e.key==='Enter'||e.key===' '){e.preventDefault();inspectPoint(at);return}if(e.key==='Escape'){active=-1;plot();return}if(m[e.key]==null)return;e.preventDefault();active=Math.min(points.length-1,Math.max(0,m[e.key]));plot()};
$('peakToggle').onclick=()=>{showPeaks=!showPeaks;$('peakToggle').setAttribute('aria-pressed',String(showPeaks));plot()};
new ResizeObserver(plot).observe($('graph'));

