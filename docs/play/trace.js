'use strict';
let guideReady=null;
function getRoutes(){if(typeof writingGuides!=='undefined')return Promise.resolve(writingGuides);return guideReady??=fetch('routes.json').then(r=>r.json()).catch(e=>{guideReady=null;throw e})}
async function strokeData(v){
 const W=1440,H=900,N=W*H;
 const guide=await getRoutes();
 let rgba;
 if(v.relief)rgba=strokeChannels(guide[v.title],v.title);
 else{
  const source=await srcImage(v.mask);
  const temp=canvas(W,H),g=temp.getContext('2d',{willReadFrequently:true});
  g.drawImage(source,0,0);rgba=g.getImageData(0,0,W,H).data;temp.width=1
 }
 const routes=guide[v.title];let counts=new Int32Array(routes.length+1);
 for(let i=0;i<N;i++)counts[rgba[i*4]]++;
 const inks=routes.map((route,n)=>{
   let points=[];for(let i=0;i<route.length;i+=2)points.push([route[i],route[i+1]]);
   let size=counts[n+1];
   if(!size||points.length<2)throw Error('invalid stroke');
   return {px:new Uint32Array(size),step:new Uint8Array(size),alpha:new Uint8Array(size),path:points,loX:W,loY:H,hiX:0,hiY:0,pos:0,max:0}
 });
 for(let i=0;i<N;i++){
   let lab=rgba[4*i];if(!lab)continue;
   let a=inks[lab-1],q=a.pos++,x=i%W,y=i/W|0;
   a.px[q]=i*4;a.alpha[q]=rgba[4*i+2];a.step[q]=rgba[4*i+1];a.max=Math.max(a.max,a.step[q]);
   if(x<a.loX)a.loX=x;if(y<a.loY)a.loY=y;if(x>a.hiX)a.hiX=x;if(y>a.hiY)a.hiY=y
 }
 return inks
}
async function trace(v,p,stamp=linkStamp){
 const W=1440,H=900,inks=await strokeData(v);
 if(!current||currentArt!==v||stamp!==linkStamp)return;
 screen='trace';painting=null;
 const controls='<div class="traceBtnRow"><div class="marks" role="progressbar" aria-label="획 쓰기"></div>'+btn('demo','시범 보기',icon('play')+'시범 보기','ticket')+'</div>';
 view('tracePan boardPane',toolbar()+'<div class="namebar"><img class="littleRef" src="'+v.im+'" alt="'+esc(v.title)+'"><h1 class="heading">따라 써 봐요</h1>'+speaker()+'</div><div class="booklet paper"><canvas id="inkpad" width="1440" height="900" aria-label="'+v.title+' 따라 쓰기"></canvas></div>'+controls);
 const token=sceneId,pad=$('#inkpad'),g=pad.getContext('2d'),base=canvas(W,H),c=base.getContext('2d'),ink=c.createImageData(W,H),raw=ink.data,brief=$('.marks'),demoBtn=$('[data-do=demo]');
 let active=-1,startTime=0,progress=-1,oldStroke=-1,origin=0,exiting=false;
 let state=tracing={v,p,inks,pad};
 const paintStroke=(a,limit,future=false,test=false)=>{
  const step=a.max*limit;
  for(let q=0;q<a.px.length;q++){
   let pos=a.px[q],mix=limit===1?1:limit<=0?0:Math.max(0,Math.min(1,(step*1.05-a.step[q])/10));
   mix=mix*mix*(3-2*mix);
   raw[pos]=future?222:165+mix*((test?255:9)-165);
   raw[pos+1]=future?227:221+mix*((test?158:160)-221);
   raw[pos+2]=229+mix*((test?50:204)-229);
   raw[pos+3]=a.alpha[q]
  }
 };
 state.raw=raw;state.paintStroke=paintStroke;function refresh(){
  for(let k=0;k<inks.length;k++)paintStroke(inks[k],k<p.stroke?1:k===p.stroke?p.level:-1,k>p.stroke);
  brief.innerHTML=inks.map((_,i)=>'<i class="'+(i<p.stroke?'past':i===p.stroke?'now':'')+'"></i>').join('');
  brief.setAttribute('aria-valuemax',inks.length);brief.setAttribute('aria-valuenow',p.stroke);
  oldStroke=p.stroke;progress=-1
 }
 function where(path,t){
  const k=Math.max(0,Math.min(t,1))*(path.length-1),lo=Math.floor(k),a=path[lo],b=path[Math.ceil(k)],f=k-lo;
  return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
 }
 function dot(x,y,r,color){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()}
 function draw(time){
  if(token!==sceneId)return;
  let refreshed=oldStroke!==p.stroke;if(refreshed)refresh();
  const a=inks[p.stroke];
  const portrait=false;
  if((portrait?900:1440)!==pad.width)pad.width=portrait?900:1440;
  origin=(W-pad.width)/2;
  if(startTime&&time-startTime>1620){startTime=0;demoBtn.setAttribute('aria-pressed','false');progress=-1}
  let line=startTime?Math.min(1,Math.max(0,(time-startTime)/1400)):p.level;
  if(progress!==line){
   if(a)paintStroke(a,line,false,!!startTime);
   if(!refreshed&&a)c.putImageData(ink,0,0,a.loX,a.loY,a.hiX-a.loX+1,a.hiY-a.loY+1);else c.putImageData(ink,0,0);progress=line
  }
  g.clearRect(0,0,pad.width,H);g.drawImage(base,-origin,0);
  if(a){
   let path=a.path;
   g.save();g.translate(-origin,0);
   g.beginPath();g.moveTo(...where(path,line));for(let k=Math.ceil((path.length-1)*line);k<path.length;k++)g.lineTo(...path[k]);
   g.lineWidth=7;g.strokeStyle='#23839b';g.setLineDash([2,20]);g.lineCap='round';g.stroke();g.setLineDash([]);
   if(!startTime&&active===-1&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
    const t=(time%2200)/1840;
    if(t<1){g.globalAlpha=.83;let [x,y]=where(path,line+(1-line)*t);dot(x,y,16,'#ffffff');dot(x,y,11,'#038a99');g.globalAlpha=1}
   }
   const [x,y]=where(path,line);const pulse=(active===-1&&!startTime)?Math.sin(time*.006)*3:0;
   dot(x,y,29+pulse,'#fff');dot(x,y,23+pulse,'#ea7450');dot(x,y,9+pulse*.5,'#fff6c9');
   g.restore()
  }
  if(!exiting)requestAnimationFrame(draw)
 }
 function advance(e){
  if(exiting||!inks[p.stroke]||active!==e.pointerId)return;
  const rect=pad.getBoundingClientRect(),x=(e.clientX-rect.left)*pad.width/rect.width+(W-pad.width)/2,y=(e.clientY-rect.top)*H/rect.height;
  const line=inks[p.stroke].path;
  let best=1e5,at=p.level;
  for(let i=Math.max(0,Math.floor((p.level-.08)*140));i<=Math.min(140,Math.ceil((p.level+.32)*140));i++){
   const [xx,yy]=where(line,i/140);let dist=Math.hypot(x-xx,y-yy);
   if(dist<best){best=dist;at=i/140}
  }
  if(best>(e.pointerType==='pen'?49:current.help?78:57)||at<=p.level)return;
  if(e.type==='pointerdown'&&at>p.level+.20)return;
  p.level=at;
  if(p.level>.938){
   active=-1;p.stroke++;p.level=0;
   ding([523+p.stroke*39],.029);
   if(p.stroke>=inks.length){
    exiting=true;p.traced=true;ding([659,784,1046]);say(v);
    requestAnimationFrame(draw);
    setTimeout(()=>{if(token===sceneId)paint(v,p,stamp,true).catch(artError)},790)
   }
   save()
  }
 }
 pad.addEventListener('pointerdown',e=>{
  if(exiting||active!==-1&&e.pointerType!=='pen')return;active=e.pointerId;startTime=0;demoBtn.setAttribute('aria-pressed','false');progress=-1;
  pad.setPointerCapture(e.pointerId);advance(e)
 });
 pad.addEventListener('pointermove',e=>{if(active!==e.pointerId)return;let trail=e.getCoalescedEvents?.();if(trail?.length)for(const m of trail)advance(m);advance(e)});
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(evt,e=>{
  if(active!==e.pointerId)return;
  if(evt==='pointerup')advance(e);if(active!==-1){active=-1;save()}
 });
 state.demo=()=>{if(exiting)return;startTime=performance.now();active=-1;progress=-1;demoBtn.setAttribute('aria-pressed','true');say(v)};
 requestAnimationFrame(draw);say(v)
}
