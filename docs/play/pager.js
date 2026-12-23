'use strict';
// Only three live page panels. The settled panel stays in the DOM, including its decoded bitmaps.
let deck=null,skipClickUntil=0;
// A second quick tap at the same spot must not activate a new screen
// underneath. Repeated input within a scene (including drawing) is unchanged.
let previousTap;
document.addEventListener('pointerdown',e=>{
 skipClickUntil=0;
 if(!e.isTrusted||!e.isPrimary||e.button!==0)return;
 if(previousTap&&e.timeStamp-previousTap.time<180&&
    (previousTap.scene!==sceneId||previousTap.dialog!==$('#dialog').firstElementChild)&&
    Math.hypot(previousTap.x-e.clientX,previousTap.y-e.clientY)<24){
  e.preventDefault();e.stopImmediatePropagation();skipClickUntil=performance.now()+380;
  previousTap=null;return
 }
 previousTap={scene:sceneId,dialog:$('#dialog').firstElementChild,x:e.clientX,y:e.clientY,time:e.timeStamp}
},true);
// A deliberate single tap, never a pinch, long press or drag. Use click
// for activation so the final pointer event cannot reach the next screen.
function simpleTap(el,action,backdrop=false){
 let start=null,ended=false,child=null;
 const hit=e=>!backdrop||e.target===el;
 const close=e=>start&&start.pointerId===e.pointerId&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<12;
 el.addEventListener('pointerdown',e=>{
  child=el.firstElementChild;
  start=e.button===0&&e.isPrimary&&hit(e)?e:null;
  ended=false
 });
 el.addEventListener('pointermove',e=>{if(!close(e))start=null});
 el.addEventListener('pointercancel',()=>{start=null;ended=false});
 el.addEventListener('pointerup',e=>{
  ended=hit(e)&&close(e)&&e.timeStamp-start.timeStamp<650;
  start=null
 });
 el.addEventListener('click',e=>{
  if(!hit(e))return;
  e.stopPropagation();
  if((ended&&child===el.firstElementChild)||(!backdrop&&!e.detail))action();
  ended=false
 })
}
document.addEventListener('click',e=>{
 if(e.isTrusted&&e.detail&&performance.now()<skipClickUntil){e.stopImmediatePropagation();e.preventDefault()}
},true);
function pager(host,total,index,render,commit,pictures=false){
 const loop=pictures&&total>1;
 // Keep adjacent slots one width apart even across the last/first seam.
 const page=i=>loop?(i%total+total)%total:i;
 const rail=document.createElement('div'),slots=new Map();
 rail.className='rail';host.append(rail);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let offset=0,width=host.clientWidth,frame=0,gesture=null,anim=null,block=false,dead=false,goal=0;
 const style=x=>'translate3d('+x+'px,0,0)';
 function mount(i){
  if((!loop&&(i<0||i>=total))||slots.has(i))return;
  const p=document.createElement('div');p.className='leaf';p.dataset.slot=i;
  slots.set(i,p);rail.append(p);render(p,page(i));
 }
 function position(){
  for(const [k,node] of slots){
   if(Math.abs(k-index)>1){node.remove();slots.delete(k);continue}
   node.style.left=(k-index)*100+'%';
   node.inert=k!==index;node.setAttribute('aria-hidden',String(k!==index));
   node.classList.toggle('present',k===index)
  }
 }
 function neighbors(){mount(index-1);mount(index+1);position()}
 function draw(){frame=0;rail.style.transform=style(offset)}
 function stop(){
  if(frame)cancelAnimationFrame(frame);frame=0;
  if(anim){
   const matrix=getComputedStyle(rail).transform;
   offset=matrix==='none'?0:new DOMMatrixReadOnly(matrix).m41;
   anim.onfinish=null;anim.cancel();anim=null;draw();
  }
 }
 function finish(dir){
  if(dead)return;
  const a=anim;anim=null;if(a){a.onfinish=null;a.cancel()}
  offset=0;draw();rail.classList.remove('moving');
  if(dir){index+=dir;position();commit(page(index));if(!dead)neighbors()}
 }
 function settle(dir,speed=0,touch=false){
  if(frame){cancelAnimationFrame(frame);draw()}
  if(!loop&&(index+dir<0||index+dir>=total))dir=0;
  goal=dir;
  const end=-dir*width,remain=Math.abs(end-offset);
  if(reduced.matches||remain<1||!rail.animate){finish(dir);return}
  // Keep arrow taps gentle. For a drag, match the first tangent to the
  // release velocity. Shorten only the tail of an almost completed turn.
  const fraction=Math.min(1,remain/width);
  let duration=loop?Math.round(dir?550+170*fraction:240+120*fraction):
   Math.round(Math.min(332,Math.max(155,135+198*fraction-26*Math.min(2,Math.abs(speed)))));
  let easing=loop?'cubic-bezier(.30,.17,.42,1)':'cubic-bezier(.22,.75,.22,1)';
  if(loop&&touch){
   if(dir&&fraction<.35)duration=Math.round(160+450*fraction/.35);
   const velocity=Math.max(0,Math.min(width/210,speed*Math.sign(end-offset)));
   const slope=velocity*duration/remain;
   // y1/x1 is the initial slope. Limit y1 so even a flick has a long glide.
   const x=Math.min(.30,.22/Math.max(.01,slope));
   easing='cubic-bezier('+x+','+x*slope+',.62,1)'
  }
  anim=rail.animate([{transform:style(offset)},{transform:style(end)}],{duration,easing,fill:'forwards'});
  // Use the last paint as time zero, not the next frame at the same offset.
  if(loop&&touch&&document.timeline?.currentTime!=null)anim.startTime=document.timeline.currentTime;
  anim.onfinish=()=>finish(dir)
 }
 function turn(dir){
  if(dead||gesture||anim)return;
  width=host.clientWidth;settle(dir)
 }
 function down(e){
  if(!e.isPrimary||e.button!==0||gesture||locked||root.inert)return;
  const intercept=!!anim;stop();width=host.clientWidth;
  block=intercept;
  gesture={button:e.target.closest("button"),id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,px:e.clientX,v:0,from:offset,drag:intercept,
   trail:loop?[{x:e.clientX,t:e.timeStamp}]:null};
  if(intercept)host.setPointerCapture(e.pointerId)
 }
 function move(e){
  const g=gesture;if(!g||e.pointerId!==g.id)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(!g.drag){
   if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
   if(Math.abs(dy)>Math.abs(dx)*.95){gesture=null;block=true;return}
   g.drag=true;block=true;if(e.type==='pointermove')host.setPointerCapture(g.id);
   rail.classList.add('moving')
  }
  if(pictures&&!loop)return; // A swipe on a single page must not open a card.
  const dt=e.timeStamp-g.t;
  if(dt>0){
   const dxSample=e.clientX-g.px;
   const reversed=loop&&dxSample*g.v<0&&Math.abs(dxSample)>=7;
   if(loop){
    // A deliberate reversal starts a new stroke. A very fast first sample
    // must not drag the page forward after the finger has pulled it back.
    if(reversed)g.trail=[{t:g.t,x:g.px}];
    while(g.trail.length>1&&g.trail[0].t<e.timeStamp-64)g.trail.shift();
    g.trail.push({x:e.clientX,t:e.timeStamp})
   }
   const instant=dxSample/Math.max(5,dt);
   g.v=dt>85||reversed?instant:g.v*.33+instant*.67;
   g.t=e.timeStamp;g.px=e.clientX
  }
  let d=g.from+dx;
  // Take up the tap threshold gradually, then track the finger exactly.
  if(loop&&!g.from&&Math.abs(dx)<35)d-=dx*Math.min(1,Math.pow((35-Math.abs(dx))/28,2));
  if(!loop&&((index===0&&d>0)||(index===total-1&&d<0)))d*=.12/(1+Math.abs(d)/width);
  offset=Math.min(width,Math.max(-width,d));
  if(loop)draw();
  else if(!frame)frame=requestAnimationFrame(draw)
 }
 function release(e){
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  const cancel=e.type!=='pointerup';
  if(!cancel&&Math.abs(e.clientX-g.px)>.5)move(e);
  gesture=null;
  // Some WebViews suppress the first synthesized tap after kinetic input.
  // Dispatch one tap on the original card only and ignore its compatibility click.
  if(e.pointerType!=='mouse')skipClickUntil=performance.now()+420;
  if(!g.drag){
   if(!cancel&&!block&&g.button&&e.pointerType!=='mouse'&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<8&&g.button.closest('.present')&&g.button.contains(document.elementFromPoint(e.clientX,e.clientY)))g.button.click();
   return
  }
  const v=e.timeStamp-g.t>88?0:g.v,dist=Math.abs(offset);
  const flick=loop?dist>=width*.10&&Math.abs(v)>.55:dist>Math.max(22,.038*width)&&Math.abs(v)>.42;
  const flip=dist>=width*.22||flick&&v*offset>0;
  const reverse=v*offset<0&&Math.abs(v)>.42&&dist<width*.76;
  let speed=v;
  if(loop&&v){
   const first=g.trail[0];
   const recent=(g.px-first.x)/Math.max(8,e.timeStamp-first.t);
   if(recent*v>0)speed=recent
  }
  settle(!cancel&&flip&&!reverse?-Math.sign(offset):0,cancel?0:speed,!cancel)
 }
 host.addEventListener('pointerdown',down);
 host.addEventListener('pointermove',move,{passive:true});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(name,e=>{
  if(e.type==='lostpointercapture'&&e.target!==host)return;
  release(e)
 });
 host.addEventListener('click',e=>{if((block&&e.detail!==0)||anim||gesture?.drag){e.preventDefault();e.stopImmediatePropagation()}},true);
 const resized=()=>{if(anim){const d=goal;stop();finish(d)}else if(gesture){gesture=null;stop();finish(0)}width=host.clientWidth};
 window.addEventListener('resize',resized);
 function goTo(i){
  if(dead||gesture||loop||i<0||i>=total)return false;
  stop();finish(0);index=i;mount(i);neighbors();commit(i);return true
 }
 deck={turn,goTo,dispose(){dead=true;window.removeEventListener('resize',resized);stop()},get sliding(){return !!anim||!!gesture?.drag}};
 mount(index);position();commit(index,true);neighbors();
}
