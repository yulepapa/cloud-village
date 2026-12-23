'use strict';
const at=(x,y)=>y*384+x;
function fixedInkAt(labels,x,y){
 return labels.inEye?.(x,y)||labels.inMark?.(x,y)
}
function areaAt(v,labels,x,y,pen=false,assist=true,scale=1){
 const u=x,w=y;
 x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=384||y>=384)return 0;
 const index=at(x,y),k=labels[index];
 if(fixedInkAt(labels,u,w)||(!k&&labels.excluded?.has(index)))return 0;
 const fitted=labels.projection?.lookup(u,w)??-1;
 if(fitted>=0)return labels[fitted]&127;
 const direct=labels.hit?labels.hit(index,u-x,w-y):k&127;
 // Inside a visible region, the selected pixel always wins, for both touch and pen.
 if((direct&&(k<128||labels.exposed?.has(index)))||pen||!assist)return direct;
 // Enlarge tiny targets only on the adjacent ink. Never steal a tap inside a different piece.
 if(k>=128&&(v.hot||v.studio?.fine?.length)){
  let best=Infinity,small=0;
  for(let i=0;i<v.count;i++){
   const [a,b,r]=v.centers[i];if(r>=6||labels.owner&&labels.owner[i+1]!==i+1)continue;
   if(!v.hot&&!v.studio.fine.includes(i+1))continue;
   let d=(a-x)**2+(b-y)**2;
   if(d<best&&d<=(r+4/scale)**2){small=i+1;best=d}
  }
  if(small)return small
 }
 let nearest=direct,limit=Math.ceil((v.mode?6:9)/scale),dist=limit*limit+1;
 for(let j=-limit;j<=limit;j++)for(let i=-limit;i<=limit;i++){
  if(x+i<0||x+i>=384||y+j<0||y+j>=384)continue;
  let d=i*i+j*j;if(d>=dist)continue;
  let q=labels[at(x+i,y+j)];if(q>0&&q<128){nearest=q;dist=d}
 }
 return nearest
}
// The map's high bit denotes under-line paint bleed or an isolated fleck.
// Count only the visible required pixels, independently of tap-fill grouping.
function countZones(v,labels,rgba){
 const misses=new Int32Array(v.count+1),sizes=new Int32Array(v.count+1);let hits=0,total=0,covered=0,amount=0;
 const touched=v.studio?.white?new Uint8Array(v.count+1):null;
 for(let i=0;i<labels.length;i++){
  const label=labels[i];if(!label||label>127)continue;
  total++;sizes[label]++;
  amount+=rgba[4*i+3];
  if(touched&&rgba[4*i+3])touched[label]=1;
  if(rgba[4*i+3]>=paintCompleteAlpha)covered++;
  else if(!misses[label]++)hits++
 }
 const targets=labels.targets??v.count;
 // White paper is a valid choice only in a completely untouched white
 // reference cell. A partial stroke still participates in normal gap checks.
 const paper=touched?new Set(v.studio.white.filter(k=>!touched[k])):null;
 let required=total;
 if(paper)for(const id of paper)required-=sizes[id];
 return {misses,sizes,targets,filled:targets-hits,total,covered,amount,paper,required}
}
// Batch rapid Android strokes. Saving a new revision, leaving or pausing
// invalidates earlier encodes. A stale PNG can never replace a newer page.
let nextInkToken=0;
function cancelInk(s){
 clearTimeout(s.saveTimer);
 s.saveToken=0
}
function persistInk(s,staged){
 if(!s)return true;
 cancelInk(s);s.saveBy=0;
 if(!s.dirty)return canSave||save();
 const blank=s.restoring&&!s.amount;
 const hash=blank?'':staged||snapshot(s.buf);if(!blank&&!hash)return false;
 const p=s.p,prior={...p},backup=current.older.slice();
 // Opening an empty sheet never overwrites a previous painting. Archive on the first real mark.
 if(s.fresh&&p.ink&&!keepPrevious(s.v.i,p))return false;
 // Keep the last finished copy when resuming a separate draft from v1.2.18.
 if(s.fresh)p.finished='';
 p.ink=hash;p.prior=false;p.eraser=s.eraserRuns();
 if(!save()){current.older=backup;delete p.eraser;Object.assign(p,prior);p.prior=!!prior.prior;return false}
 s.fresh=false;$('.continueInk')?.remove();
 s.dirty=false;return true
}
window.inkStored=(token,hash)=>{
 const s=painting;
 if(!s||!token||token!==s.saveToken)return;
 if(s.drawing()){queueInk(s);return}
 if(!persistInk(s,validHash(hash)?hash:null))s.cancelHint()
};
function queueInk(s){
 cancelInk(s);
 const token=s.saveToken=++nextInkToken;
 const valid=()=>painting===s&&s.saveToken===token;
 const fallback=()=>window.inkStored(token,'');
 s.saveBy||=performance.now()+1100;
 function encode(){
  if(!valid())return;
  if(s.drawing()){s.saveTimer=setTimeout(encode,120);return}
  // Also covers a lost native callback or a suspended FileReader.
  s.saveTimer=setTimeout(fallback,1500);
  try{
   s.buf.toBlob(blob=>{
    if(!valid())return;
    if(!blob)return fallback();
    const reader=new FileReader();
    reader.onerror=reader.onabort=fallback;
    reader.onload=()=>{
     if(!valid())return;
     try{if(!bridge.stageInk(token,reader.result.split(',')[1]))fallback()}
     catch{fallback()}
    };
    reader.readAsDataURL(blob)
   },'image/png')
  }catch{fallback()}
 }
 s.saveTimer=setTimeout(encode,Math.max(0,Math.min(220,s.saveBy-performance.now())))
}
function confirmClear(){
 const s=painting;
 if(!s||s.celebrating||locked||root.inert)return;
 const practice=s.v.mode?'':row('practice','replay','낱말 다시 쓰기','색칠한 그림을 그대로 두고 연습해요');
 const note=s.amount||s.p.ink?'지금 그림은 내 작품에 남아요.':'같은 그림을 처음부터 칠해요.';
 popup('새로 칠할까요?', '<p>'+note+'</p>'+actionBtns('새로 칠하기')+practice,cmd=>{
  if(s!==painting||sessionPause)return;
  if(cmd==='practice'&&!s.v.mode){closeDialog();chooseAction('practice');return}
  if(cmd==='yes'&&persistInk(s)){
   closeDialog();newPage(s.v.i,true)
  }
 })
}
async function paint(v,p,stamp=linkStamp,resume=false){
 const partial=p.ink&&p.ink!==p.finished&&!(p.prior&&v.redrawn);
 const [source,bytes,saved]=await Promise.all([loadLine(v),readMap(v),resume&&partial?srcImage(urlFor(p.ink)):null]);
 if(stamp!==linkStamp||currentArt!==v||!current)return;
 const labels=regionMap(v,bytes),line=boardLine(v,source,labels);
 const buf=canvas(384),ig=buf.getContext('2d',{willReadFrequently:true});
 if(saved)ig.drawImage(saved,0,0);
 screen='paint';tracing=null;
 const reference='<div class="refInline"><img draggable="false" alt="'+esc(v.title)+' 예시" aria-description="꾹 눌러 물감을 찾고, 두 손가락으로 확대하거나 옮기고, 두 번 눌러 원래 크기로 돌아와요." src="'+v.im+'"></div>';
 const meterBar='<div class="barMeter" role="progressbar" aria-label="색칠한 넓이" aria-valuemin="0" aria-valuemax="100"><i id="meter"></i></div>';
 const left='<div class="leftRef"><figure class="paper">'+reference+meterBar+'</figure>'+
  (partial&&!saved?btn('continueInk','이어서 칠하기',icon('brush')+'이어서 칠하기','ticket green continueInk'):'')+'</div>';
 const title='<div class="namebar"><h1 class="heading" style="--letters:'+lengthOf(v.title)+'">'+esc(v.title)+'</h1>'+speaker()+'</div>';
 const art='<div class="paper art"><canvas width="1152" height="1152" id="painting" aria-label="'+esc(v.title)+' 색칠판"></canvas><div id="gapHint" aria-hidden="true" hidden><canvas width="384" height="384" id="glimmer"></canvas><i></i></div></div>';
 view('boardPane paintPane '+(v.mode?'evening':''),toolbar()+title+'<div class="easel">'+left+art+paintTray()+'</div>');
 const example=$('.leftRef img');
 if(!v.relief&&v.studio?.preview)renderExample(example,v,labels,line);
 else showSample(example,v.i);
 const preview=referenceViewport($('.refInline'),(img,x,y)=>{
  if(!drag&&!gesture&&controls.size===1&&painting===s&&!s.celebrating)s.findInk(img,x,y)
 });
 const el=$('#painting'),g=el.getContext('2d'),bar=$('#meter'),trackBar=$('.barMeter'),guide=$('#gapHint');
 const s=painting={v,p,line,labels,buf,ig,frame:ig.getImageData(0,0,384,384),colors:artistColors(v),choice:0,lastInk:0,scale:1,ox:0,oy:0,dirty:false};
 s.fresh=!saved;
 // A resumed drawing uses only the current outline's paintable pixels.
 if(saved&&(p.prior||labels.excluded||labels.backing)){
  if(p.prior){
   for(let j=0;j<labels.length;j++){
    if(!labels[j]&&!(v.retainBackgroundInk&&labels.excluded?.has(j)))s.frame.data[j*4+3]=0
   }
  }else if(!v.retainBackgroundInk)clearHoles(s.frame.data,labels.excluded);
  restoreBacking(s.frame.data,labels);
  ig.putImageData(s.frame,0,0)
 }
 Object.assign(s,countZones(v,labels,s.frame.data));
 const sheet=brushSheet(labels,ig,saved,v),outline=paperOutline(line);
 if(saved)sheet.sync(s.frame,s);
 const edges=canvas(1),scratch=canvas(1);
 let edgeKey='',releaseScratch=0;
 function dropScratch(){
  clearTimeout(releaseScratch);
  if(scratch.width!==1)scratch.width=scratch.height=1
 }
 let drag=null,erased=saved&&!p.prior?readEraser(p.eraser,labels.length):null;
 let raf=0,idleTime=0,lastPercent=-1,gesture=null;
 s.ready=readyForStar(v,labels,s.frame.data,s);
 // Before 1.2.27 a PNG could not distinguish tiny eraser marks from gaps.
 if(saved&&(p.prior||erased===undefined))visitGaps(labels,s.frame.data,()=>true,(points,n,id)=>{
  if(n>16||s.sizes[id]===n)return;
  erased??=new Uint8Array(labels.length);
  for(let k=0;k<n;k++)erased[points[k]]=1
 });
 s.eraserRuns=()=>eraserRuns(erased);
 const fingers=new Map();
 // Use exactly the same test for the 100% meter and the fast finish.
 // An untouched optional white cell qualifies for the grace period only.
 function fullyPainted(){return s.total>0&&s.covered===s.total&&s.filled===s.targets}
 function meter(){
  const all=s.celebrating||fullyPainted();
  const ratio=all?1:Math.min(.99,s.amount/(255*s.total));
  const value=Math.floor(100*ratio);
  bar.style.transform='scaleX('+ratio+')';
  if(value!==lastPercent){
   trackBar.setAttribute('aria-valuenow',String(value));
   trackBar.classList.toggle('full',all);lastPercent=value
  }
 }
 function draw(){
  raf=0;if(s!==painting)return;
  const w=384/s.scale,x=s.ox,y=s.oy;
  const size=Math.min(2048,Math.max(1152,Math.round(el.clientWidth*Math.max(2,devicePixelRatio))));
  const key=[size,x,y,w,!!gesture].join('/');
  if(key!==edgeKey){
   if(edges.width!==size){el.width=el.height=edges.width=edges.height=size}
   const edge=edges.getContext('2d');
   edge.resetTransform();edge.clearRect(0,0,size,size);
   const render=ctx=>{
    ctx.scale(size/(3*w),size/(3*w));ctx.translate(-3*x,-3*y);
    drawSeams(ctx,sheet.lines,s.misses);
    drawOutline(ctx,line,outline)
   };
   if(gesture)render(edge);
   else{
    smoothEdges(edge,size,render,scratch);
    clearTimeout(releaseScratch);
    releaseScratch=setTimeout(dropScratch,1200)
   }
   edgeKey=key
  }
  g.fillStyle='white';g.fillRect(0,0,size,size);
  g.imageSmoothingQuality='high';
  const k=sheet.density;
  if(drag?.moved&&drag.area)s.amount=sheet.liveAmount(drag,s.frame);
  if(v.strokeMap){g.save();clipStory(g,line,size,x,y,w)}
  g.drawImage(sheet.paper,x*k,y*k,w*k,w*k,0,0,size,size);
  if(sheet.wash){
   g.save();g.scale(size/w,size/w);g.translate(-x,-y);
   sheet.wash(g,drag,s.frame);g.restore()
  }
  if(v.strokeMap)g.restore();
  g.drawImage(edges,0,0);
  meter()
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(draw)}
 const controls=new Set();
 function cancelHint(){
  clearTimeout(idleTime);guide.hidden=true;s.hint=null
 }
 function handsFree(held=null){
  const free=held===null?!controls.size:controls.size===1&&controls.has(held);
  return free&&painting===s&&screen==='paint'&&stamp===linkStamp&&guide.isConnected&&
   !drag&&!gesture&&!s.celebrating&&!locked&&
   !sessionPause&&!document.hidden&&!root.inert&&!$('#dialog').childElementCount
 }
 function resting(){return handsFree()&&s.choice!==10}
 function layoutTools(){
  const left=!!current.leftHanded,button=$('.handSwitch');
  $('.paintPane').classList.toggle('leftHanded',left);
  button.setAttribute('aria-pressed',String(left));
  button.title=left?'오른손 모드로 바꾸기':'왼손 모드로 바꾸기'
 }
 s.swapHand=()=>{
  // Commit the preference once. Animate the existing panels, never the canvas.
  const rack=$('.paintPane .easel');
  if(!handsFree()||rack.classList.contains('switching'))return;
  const previous=current.leftHanded;
  current.leftHanded=!previous;
  if(!save()){current.leftHanded=previous;idle();return}
  const panels=[$('.leftRef'),$('.rightPalette')];
  const motion=panels[0].animate&&matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const before=motion&&panels.map(el=>el.getBoundingClientRect().left);
  layoutTools();idle();
  if(!motion)return;
  rack.classList.add('switching');
  const moves=panels.map((panel,i)=>{
   const dx=before[i]-panel.getBoundingClientRect().left;
   // Fade out a short distance towards the paper, then emerge on the other side.
   const inset=dx*.065;
   return panel.animate([
    {transform:'translateX('+dx+'px)',opacity:1,easing:'ease-in'},
    {transform:'translateX('+(dx-inset)+'px) scale(.94)',opacity:0,offset:.43},
    {transform:'translateX('+inset+'px) scale(.94)',opacity:0,offset:.44,easing:'ease-out'},
    {transform:'none',opacity:1}
   ],440).finished
  });
  Promise.allSettled(moves).then(()=>rack.classList.remove('switching'))
 };
 function finishPicture(){
  if(!s.ready||!resting()||s.dirty||s.fresh||!p.ink)return;
  const {ink,done,finished,eraser,fixedDetails}=p;
  let hash=ink,repair=null;
  if(s.covered<s.required){
   // Stage the repaired PNG separately. Keep the child's draft and visible
   // canvas intact if either encoding or the final book commit fails.
   const frame=ig.getImageData(0,0,384,384);
   const patches=finishGaps(labels,frame.data,s,erased,(id,q)=>detailColour(s,example,id,q));
   if(patches===null){
    if(!example.complete)example.addEventListener('load',idle,{once:true});
    else showGapHint(s,guide);
    return
   }
   if(patches){
    const buffer=canvas(384);
    buffer.getContext('2d').putImageData(frame,0,0);
    hash=snapshot(buffer);
    if(!hash)return;
    repair={frame,patches}
   }
  }
  p.done=true;p.ink=p.finished=hash;p.fixedDetails=true;delete p.eraser;
  if(!save()){Object.assign(p,{ink,done,finished,eraser,fixedDetails});return}
  if(repair){
   const {frame,patches}=repair,active=new Uint8Array(v.count+1);
   for(let i=0;i<patches.length;i+=2)active[labels[patches[i]/4]]=1;
   s.frame=frame;ig.putImageData(frame,0,0);
   Object.assign(s,countZones(v,labels,frame.data));
   const prepared=sheet.settle(frame,s,active,erased,patches);
   sheet.sync(frame,s,erased,prepared);edgeKey='';draw()
  }
  showVolume(s);celebrate(v);meter()
 }
 function idle(){
  cancelHint();
  if(!resting())return;
  // Let pointerup and the final save finish first. Both paths still check
  // the board, active pointers, dialog, eraser and saved ink at dispatch.
  if(s.ready)idleTime=setTimeout(finishPicture,fullyPainted()?0:3000);
  else if(current?.help&&s.covered>=s.required*.87){
   idleTime=setTimeout(()=>{if(resting()&&!s.ready&&current?.help)showGapHint(s,guide)},3000)
  }
 }
 // A held palette button or a two-finger look at the reference also means
 // the child is still working. Capture releases even outside the control.
 s.cancelEraser=bindEraser(handsFree);
 s.controlDown=id=>{controls.add(id);cancelHint()};
 s.controlUp=id=>{if(controls.delete(id))idle()};
 // Keep eight small ink frames per open board. Never store the large display
 // bitmap or undo stack in a child's profile. A mend belongs to its stroke.
 const undo=[],undoButton=$('[data-do=undo]');
 s.undo=()=>{
  if(!handsFree()||!undo.length)return;
  cancelHint();
  const previous=undo.pop();
  erased=previous.erased;
  ig.putImageData(previous.frame,0,0);sheet.restore();
  s.restoring=s.dirty=true;
  refresh();
  s.restoring=false
 };
 function refresh(allowMend=false,assisted=null,freehand=false){
  const before=s.filled,old=s.frame,previous=old.data;
  s.frame=ig.getImageData(0,0,384,384);
  const pix=s.frame.data;
  let stats=countZones(v,labels,pix);
  const advanced=new Uint8Array(v.count+1);
  // Protect an eraser's path until that pixel is deliberately painted again.
  // Cancelled touch strokes have already been rolled back by the brush.
  const protectedPixels=s.dirty&&!s.restoring?erased?.slice():null;
  if(s.dirty&&!s.restoring){
   for(let i=0,j=3;i<labels.length;i++,j+=4){
    if(pix[j]<previous[j]){
     erased??=new Uint8Array(labels.length);erased[i]=1
    }else if(pix[j]>previous[j]){
     if(labels[i]<128)advanced[labels[i]]=1;
     if(erased&&pix[j]>=paintCompleteAlpha)erased[i]=0
    }
   }
  }
  let prepared;
  if(allowMend&&s.dirty&&s.choice!==10&&stats.covered>=s.covered){
   let patches=mendEdges(labels,pix,stats,advanced,erased);
   if(patches){
    ig.putImageData(s.frame,0,0);
    stats=countZones(v,labels,pix)
   }
   if(assisted)patches=patches?patches.concat(assisted):assisted;
   prepared=sheet.settle(s.frame,stats,advanced,erased,patches)
  }
  if(s.dirty&&!s.restoring){
   const a=new Uint32Array(previous.buffer),b=new Uint32Array(pix.buffer);
   for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
    undo.push({frame:old,erased:protectedPixels});
    if(undo.length>8)undo.shift();
    break
   }
  }
  undoButton.disabled=!undo.length;
  sheet.sync(s.frame,stats,erased,prepared);
  // Visibility changes only when a whole side becomes complete or reopens.
  if(sheet.lines.some(({a,b})=>!!(s.misses[a]||s.misses[b])!==!!(stats.misses[a]||stats.misses[b])))edgeKey='';
  Object.assign(s,stats);s.ready=readyForStar(v,labels,pix,stats);
  if(raf)cancelAnimationFrame(raf);
  draw();
  if(s.dirty){
   if(freehand&&bridge?.stageInk&&!s.ready&&(!s.saveBy||performance.now()<s.saveBy))queueInk(s);
   else if(!persistInk(s)){cancelHint();return}
  }
  idle();
  if(s.filled!==before&&!s.ready)ding([s.choice===10?392:659],.024)
 }
 function fill(area,c){
  area=labels.owner[area];
  if(!area)return;
  sheet.fill(area,c);
  s.dirty=true;
 }
 // A tap on the ring is a request to finish only its connected gap.
 // Keep existing colours intact, even when the tap lands on a painted pixel.
 function assist(area,c,seed){
  const frame=ig.getImageData(0,0,384,384),pix=frame.data,patches=[];
  const rgb=[1,3,5].map(j=>parseInt(c.slice(j,j+2),16));
  visitGaps(labels,pix,id=>id===area,(points,n)=>{
   if(seed!=null&&!points.subarray(0,n).includes(seed))return;
   for(let j=0;j<n;j++){
    const p=points[j],a=p*4;
    if(erased?.[p]&&seed!==p)continue;
    const alpha=pix[a+3]/255;
    for(let k=0;k<3;k++)pix[a+k]=pix[a+k]*alpha+rgb[k]*(1-alpha);
    pix[a+3]=255;patches.push(a,a)
   }
  });
  if(!patches.length)return null;
  ig.putImageData(frame,0,0);s.dirty=true;
  return patches
 }
 function stopStroke(cancel=false){
  const d=drag;drag=null;
  if(!d?.moved||!d.area)return;
  const undo=cancel&&d.touch;
  if(!undo)sheet.stroke(d,d.lastx,d.lasty,0,true);
  sheet.end(undo?s.frame:null);
  if(undo){s.dirty=d.wasDirty;s.amount=d.wasAmount;schedule()}
 }
 s.fill=fill;s.refresh=refresh;
 const clamp=(x,max)=>Math.min(max,Math.max(0,x));
 function twoPoints(){
  const [a,b]=fingers.values(),r=el.getBoundingClientRect();
  return {x:((a.x+b.x)/2-r.left)/r.width,y:((a.y+b.y)/2-r.top)/r.width,dist:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y))}
 }
 function beginPinch(){
  stopStroke(true);
  const c=twoPoints(),w=384/s.scale;
  gesture={anchorX:s.ox+c.x*w,anchorY:s.oy+c.y*w,scale:s.scale,dist:c.dist}
 }
 function pan(){
  const c=twoPoints();
  s.scale=Math.min(3,Math.max(1,gesture.scale*c.dist/gesture.dist));
  const w=384/s.scale;
  s.ox=clamp(gesture.anchorX-c.x*w,384-w);s.oy=clamp(gesture.anchorY-c.y*w,384-w);schedule()
 }
 function move(e){
  if(s!==painting)return;
  if(fingers.has(e.pointerId)){
   fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(gesture){if(fingers.size===2)pan();return}
  }
  if(!drag||drag.id!==e.pointerId)return;
  const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(!d.moved&&Math.hypot(dx,dy)<(e.pointerType==='pen'?4:9))return;
  if(!d.moved&&d.area)sheet.begin(d,s.frame,erased);
  d.moved=true;
  if(d.area){
   sheet.stroke(d,clamp(d.u+dx*d.unit,384),clamp(d.v+dy*d.unit,384),e.pressure,e.type==='pointerup');
   s.dirty=true
  }
  schedule()
 }
 function finish(e){
  if(s!==painting)return;
  if(fingers.has(e.pointerId)){
   fingers.delete(e.pointerId);
   if(gesture){
    if(fingers.size===2)beginPinch();
    if(!fingers.size){
     gesture=null;
     if(s.scale<1.07){s.scale=1;s.ox=s.oy=0}
     schedule();
     idle()
    }
    return
   }
  }
  if(!drag||drag.id!==e.pointerId)return;
  if(e.type==='pointerup')move(e);
  const d=drag;stopStroke();
  let assisted=null;
  if(e.type==='pointerup'){
   if(!d.moved&&d.seed!=null)assisted=assist(labels[d.seed],d.c,d.seed);
   else if(!d.moved&&d.area)fill(d.area,d.c);
   else if(d.moved&&d.area&&d.c&&(s.sizes[d.area]<=tinyPiece||
           (current.help&&d.zoom===1&&v.studio?.fine?.includes(d.area)))&&s.misses[d.area]===s.sizes[d.area]){
    assisted=assist(d.area,d.c)
   }
  }
  if(s.dirty)refresh(!!d.c&&e.type==='pointerup',assisted,d.moved&&d.area);else idle()
 }
 function pause(){
  s.cancelEraser();preview.cancel();cancelHint();controls.clear();fingers.clear();gesture=null;stopStroke();
  if(s.dirty)refresh()
 }
 el.addEventListener('pointerdown',e=>{
  if(s.celebrating||locked||$('#dialog').childElementCount||painting!==s||e.button!==0)return;
  if(e.pointerType==='pen'){
   stopStroke(true);
   fingers.clear();gesture=null
  }else if(drag?.pen)return;
  const hint=s.hint;
  preview.cancel();cancelHint();
  if(e.pointerType==='touch'){
   el.setPointerCapture(e.pointerId);
   fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(fingers.size>=2){if(fingers.size===2)beginPinch();return}
   if(gesture)return
  }
  if(drag)return;
  const r=el.getBoundingClientRect(),unit=384/s.scale/r.width;
  const x=s.ox+unit*(e.clientX-r.left),y=s.oy+unit*(e.clientY-r.top),pen=e.pointerType==='pen',c=s.colors[s.choice];
  const seed=c&&hint&&!hint.outside&&current.help&&!fixedInkAt(labels,x,y)&&
   Math.hypot(e.clientX-r.left-hint.x*r.width,e.clientY-r.top-hint.y*r.height)<=32?hint.index:null;
  el.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,pen,touch:e.pointerType==='touch',seed,x:e.clientX,y:e.clientY,
   u:x,v:y,lastx:x,lasty:y,tipX:x,tipY:y,moved:false,unit,c,zoom:s.scale,diameter:[10,24,48][current.brush],
   pressure:pen&&c&&e.pressure>0?e.pressure:.5,
   area:areaAt(v,labels,x,y,pen,current.help,s.scale),wasAmount:s.amount,wasDirty:s.dirty}
 });
 el.addEventListener('pointermove',e=>{
  const points=e.pointerType==='pen'?e.getCoalescedEvents?.():null;
  if(points?.length){for(const pt of points)move(pt)}else move(e)
 });
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(evt,finish);
 s.drawing=()=>!!drag;
 s.trim=()=>{
  if(drag||gesture)return;
  sheet.trim();dropScratch()
 };
 releaseBoard=()=>{
  s.cancelEraser();cancelInk(s);cancelHint();preview.cancel();
  if(raf)cancelAnimationFrame(raf);
  sheet.trim();dropScratch();undo.length=0;
  for(const c of [sheet.paper,edges,el])c.width=c.height=1
 };
 s.pause=pause;s.draw=draw;s.idle=idle;s.cancelHint=cancelHint;
 layoutTools();draw();setupTray(s);idle();
}
document.addEventListener('pointerdown',e=>{
 if(screen!=='paint')return;
 // Any second pointer, even a pen on the board, interrupts the hold.
 painting?.cancelEraser?.();
 if(e.target.id!=='painting')painting?.controlDown?.(e.pointerId)
},true);
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{
 painting?.controlUp?.(e.pointerId)
},true);
function celebrate(v){
 const winner=painting;
 if(!winner||winner.v!==v||winner.celebrating||screen!=='paint')return;
 winner.celebrating=true;winner.cancelHint();locked=true;root.inert=true;
 const layer=$('#party'),token=sceneId;
 let out=v.mode?'<div class="crown">'+icon('star')+icon('star')+icon('star')+'</div>':'<div class="word">'+esc(v.title)+'</div>';
 for(let i=0;i<38;i++){let a=2*Math.PI*i/38,r=20+Math.random()*35;out+='<i style="--dx:'+Math.cos(a)*r+'rem;--dy:'+Math.sin(a)*r+'rem;--size:'+(Math.random()*.8+.7)+';--conf:'+['#ffc32b','#f28ecd','#2adbb1','#ce99fa','#5fdafc'][i%5]+';animation-delay:'+Math.random()*.2+'s">'+icon(v.mode&&i%3===0?'heart':'star')+'</i>'}
 layer.innerHTML=out;
 if(data.sound&&data.effects&&ctxAudio)sample('audio/'+(v.mode?'finish':'pop')+'.mp3').then(buf=>{if(token===sceneId&&data.sound&&data.effects)track(buf,.55)}).catch(()=>ding([523,659,784,1047]));
 if(!v.mode)setTimeout(()=>{if(token===sceneId)say(v)},290);
 setTimeout(()=>{
  if(token!==sceneId||painting!==winner||screen!=='paint')return;
  layer.replaceChildren();root.inert=false;locked=false;
  // Return to the very same stack and leaf after the last star fades.
  library(true)
 },2220)
}

// Keep this one-time hint in the book preferences, away from artwork and undo.
function referenceGuide(frame){
 if(data.refGuideSeen&&data.pickGuideSeen)return ()=>{};
 const first=!data.refGuideSeen;
 data.refGuideSeen=data.pickGuideSeen=true;save();
 const guide=document.createElement('div');
 guide.className='refGuide';
 guide.setAttribute('aria-hidden','true');
 guide.innerHTML=first?'<i></i><span>두 손가락으로 확대</span><span>톡톡 누르면 원래 크기</span><b>꾹 눌러 물감 찾기</b>':'<b>꾹 눌러 물감 찾기</b>';
 frame.after(guide);
 const timeout=setTimeout(dismiss,5000);
 function dismiss(){clearTimeout(timeout);guide.remove()}
 return dismiss
}

// Only the sample moves. Normalised offsets keep the crop across layout changes.
function referenceViewport(frame,findInk){
 const img=frame.querySelector('img'),fingers=new Map(),dismiss=referenceGuide(frame);
 let zoom=1,x=0,y=0,anchor=null,tap=null,previous=null,hold=0;
 frame.oncontextmenu=e=>e.preventDefault();
 function held(){
  if(!tap||fingers.size!==1||!img.naturalWidth||!frame.isConnected||
     document.hidden||sessionPause||root.inert||locked)return;
  const r=img.getBoundingClientRect();
  findInk(img,(tap.clientX-r.left)/r.width,(tap.clientY-r.top)/r.height);
  tap=previous=null
 }
 function render(){
  const bound=(zoom-1)/2;
  x=Math.min(bound,Math.max(-bound,x));y=Math.min(bound,Math.max(-bound,y));
  img.style.transform='translate('+x*100+'%,'+y*100+'%) scale('+zoom+')'
 }
 function position(){
  const [a,b=a]=fingers.values(),r=frame.getBoundingClientRect();
  return {x:((a.clientX+b.clientX)/2-r.left)/r.width-.5,y:((a.clientY+b.clientY)/2-r.top)/r.height-.5,
   distance:Math.max(12,Math.hypot(b.clientX-a.clientX,b.clientY-a.clientY))}
 }
 function rebase(){
  if(!fingers.size){anchor=null;return}
  const p=position();
  anchor={x:(p.x-x)/zoom,y:(p.y-y)/zoom,zoom,distance:p.distance}
 }
 function fit(){zoom=1;x=y=0;render()}
 const distance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
 frame.onpointerdown=e=>{
  if(e.button!==0||fingers.size>=2)return;
  dismiss();
  frame.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,e);rebase();
  clearTimeout(hold);
  if(fingers.size===1){tap=e;hold=setTimeout(held,500)}
  else tap=previous=null
 };
 frame.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return;
  if(tap&&distance(tap,e)<=9)return;
  clearTimeout(hold);
  tap=previous=null;
  fingers.set(e.pointerId,e);
  const p=position();
  zoom=Math.min(3,Math.max(1,anchor.zoom*p.distance/anchor.distance));
  x=p.x-anchor.x*zoom;y=p.y-anchor.y*zoom;render()
 };
 frame.onpointerup=frame.onpointercancel=frame.onlostpointercapture=e=>{
  if(!fingers.delete(e.pointerId))return;
  clearTimeout(hold);
  // A second finger, a drag or a cancelled pointer breaks the tap sequence.
  if(tap&&e.type==='pointerup'&&e.timeStamp-tap.timeStamp<330&&distance(tap,e)<=9){
   if(previous&&previous.pointerType===e.pointerType&&tap.timeStamp-previous.timeStamp<380&&distance(previous,e)<32){
    fit();previous=null
   }else previous=e
  }else previous=null;
  tap=null;
  if(!fingers.size&&zoom<1.04)fit();
  rebase()
 };
 render();
 return {cancel(){clearTimeout(hold);dismiss();fingers.clear();anchor=tap=previous=null}}
}
