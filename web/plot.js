function plot(){
 const node=$('graph'),cv=$('plot'),tip=$('tip');tip.hidden=true;
 if(!points.length)return;
 const W=node.clientWidth,H=node.clientHeight,pixel=Math.min(3,window.devicePixelRatio||1);
 if(!W||!H)return;
 cv.width=Math.ceil(W*pixel);cv.height=Math.ceil(H*pixel);
 const c=cv.getContext('2d');c.scale(pixel,pixel);
 const pad=29,right=W-8,top=10,low=H-23;
 const maxv=Math.max(...points.map(p=>p[1])),ymax=[.3,.6,1.5,3,6,9,12,15,18,24,30,45,60,90,120].find(v=>v>=maxv*1.02)||Math.ceil(maxv/30)*30;
 const x=t=>pad+(t+seconds)/seconds*(right-pad),y=v=>low-(low-top)*v/ymax;
 c.font=(W<400?'11.5':'12')+'px "Segoe UI", Arial, sans-serif';c.fillStyle='#bbd7d6';c.lineWidth=1;c.textBaseline='middle';c.textAlign='left';
 for(let j=0;j<=3;j++){
  const k=ymax*j/3,yy=y(k);c.fillText(String(+k.toFixed(1)),0,yy);
  c.strokeStyle=j?'#ffffff20':'#ffffff38';c.beginPath();c.moveTo(pad,yy+.5);c.lineTo(right,yy+.5);c.stroke()
 }
 const ticks=seconds===300?5:seconds===600?5:W<420?2:4;
 for(let i=0;i<=ticks;i++){
  const t=-seconds+i*seconds/ticks;c.textAlign=i===0?'left':i===ticks?'right':'center';
  c.fillText(seconds===60?clock(t):clock(t).slice(0,5),x(t),H-7)
 }
 const grad=c.createLinearGradient(0,top,0,low);grad.addColorStop(0,'rgba(70,229,188,.32)');grad.addColorStop(1,'rgba(70,229,188,.015)');
 const path=new Path2D();path.moveTo(x(points[0][0]),y(points[0][1]));
 for(const a of points)path.lineTo(x(a[0]),y(a[1]));
 const area=new Path2D(path);area.lineTo(right,low);area.lineTo(x(points[0][0]),low);area.closePath();c.fillStyle=grad;c.fill(area);c.lineWidth=2.3;c.lineJoin='round';c.lineCap='round';c.strokeStyle='#5fe4bf';c.stroke(path);
 const index=active===-1?points.length-1:Math.min(active,points.length-1),v=points[index],xx=x(v[0]),yy=y(v[1]);
 if(active!==-1){
  c.save();c.strokeStyle='#93c6c2';c.lineWidth=1;c.setLineDash([4,3]);c.beginPath();c.moveTo(xx,top);c.lineTo(xx,low);c.stroke();c.restore();
  tip.textContent=clock(v[0])+'　'+unit(v[1]);tip.hidden=false;tip.style.left=Math.max(1,Math.min(W-tip.offsetWidth-1,xx-tip.offsetWidth/2))+'px';
 }
 for(const [r,col] of [[7,'#5fe4bf45'],[4,'#76ffcd'],[1.7,'#15454c']]){
  c.fillStyle=col;c.beginPath();c.arc(xx,yy,r,0,Math.PI*2);c.fill()
 }
 node.setAttribute('aria-valuenow',String(index+1));node.setAttribute('aria-valuetext',clock(v[0])+' '+unit(v[1]))
}
function focusAt(e){
 if(!points.length)return;const box=$('graph').getBoundingClientRect();const time=((e.clientX-box.x-29)/(box.width-37)-1)*seconds;
 active=points.reduce((best,q,i)=>Math.abs(q[0]-time)<Math.abs(points[best][0]-time)?i:best,0);plot()
}
$('graph').onpointerdown=focusAt;$('graph').onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)focusAt(e)};
$('graph').onpointerleave=()=>{active=-1;plot()};$('graph').onblur=()=>{active=-1;plot()};
$('graph').onkeydown=e=>{if(!points.length)return;const at=active<0?points.length-1:active,m={ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:points.length-1};
if(e.key==='Escape'){active=-1;plot();return}if(m[e.key]==null)return;e.preventDefault();active=Math.min(points.length-1,Math.max(0,m[e.key]));plot()};
new ResizeObserver(plot).observe($('graph'));
