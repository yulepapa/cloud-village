'use strict';
// Approximate distance to the nearest visible boundary in thirds of a map
// pixel. Two passes per sheet, 144 KiB, no image reads while the pen moves.
function brushClearance(labels){
 const dist=new Uint8Array(labels.length);
 for(const dir of [1,-1]){
  const dy=dir*384;
  for(let i=dir===1?0:labels.length-1;i>=0&&i<labels.length;i+=dir){
   const id=labels[i];
   if(!id||id>=128)continue;
   const x=i%384;
   if(x===0||x===383||i<384||i>=labels.length-384){dist[i]=3;continue}
   dist[i]=Math.min(dir===1?255:dist[i],
    labels[i-dir]===id?dist[i-dir]+3:3,
    labels[i-dy]===id?dist[i-dy]+3:3,
    labels[i-dy-dir]===id?dist[i-dy-dir]+4:4,
    labels[i-dy+dir]===id?dist[i-dy+dir]+4:4)
  }
 }
 return dist
}
function pressureScale(pressure){
 // Keep a light stroke visible and reach full width without pushing hard.
 const p=Math.max(0,Math.min(1,(pressure-.06)/.88));
 return .42+1.16*p*p*(3-2*p)
}
// The seam compositor samples both sides, including unscored pixels under
// the outline. Link only touching pixels of the same mapped colour region.
// In particular, never jump over a cutout or into a detached fleck.
function bleedLinks(labels){
 const marked=new Uint8Array(labels.length),pairs=[];
 function link(from,to){
  if(labels[to]!==(labels[from]|128)||marked[to])return;
  marked[to]=1;pairs.push(to,from)
 }
 function extend(i){
  if(i%384)link(i,i-1);
  if(i%384!==383)link(i,i+1);
  link(i,i-384);link(i,i+384)
 }
 for(let i=0;i<labels.length;i++)if(labels[i]&&labels[i]<128)extend(i);
 // Breadth first, so each support pixel takes its nearest local colour.
 for(let j=0;j<pairs.length;j+=2)extend(pairs[j]);
 return {pairs:Int32Array.from(pairs),marked}
}

// Display only. Keep saved alpha, progress, eraser marks and open pieces
// intact. A part-painted support sample keeps its own colour on top.
function displayInk(labels,pix,misses,erased){
 let out=pix;
 for(let p=0;p<labels.length;p++){
  const id=labels[p],a=4*p+3;
  if(!id||id>=128||misses[id]||erased?.[p]||pix[a]===255||pix[a]<paintCompleteAlpha)continue;
  if(out===pix)out=pix.slice();
  out[a]=255
 }
 const {pairs}=labels.bleedLinks??=bleedLinks(labels);
 for(let t=0;t<pairs.length;t+=2){
  const p=pairs[t],q=pairs[t+1],a=4*p,b=4*q,alpha=pix[a+3];
  if(alpha===255||misses[labels[p]&127]||erased?.[p]||erased?.[q]||out[b+3]!==255)continue;
  if(out===pix)out=pix.slice();
  for(let c=0;c<3;c++)out[a+c]=(pix[a+c]*alpha+out[b+c]*(255-alpha))/255;
  out[a+3]=255
 }
 return out
}

function backFinished(g,labels,pix,misses,active,erased){
 // Batch equal-colour runs on the small map. No fine-canvas readback.
 const rgba=new Uint32Array(pix.buffer,pix.byteOffset,labels.length);
 const {marked}=labels.bleedLinks;
 const attached=p=>labels[p]<128||marked[p];
 g.save();g.globalCompositeOperation='destination-over';
 for(let p=0;p<labels.length;){
  const id=labels[p]&127,j=p*4;
  if(!id||!attached(p)||misses[id]||(active&&!active[id])||erased?.[p]||pix[j+3]!==255){p++;continue}
  const start=p++;
  while(p%384&&(labels[p]&127)===id&&attached(p)&&!erased?.[p]&&rgba[p]===rgba[start])p++;
  g.fillStyle='rgb('+pix[j]+','+pix[j+1]+','+pix[j+2]+')';
  g.fillRect(start%384,start/384|0,p-start,1)
 }
 g.restore()
}

// studio.pack_ink records [skip, run] pairs, not paintable regions.
// Keep this separate from hit testing, clipping, undo and saved images.
function outlinePixels(encoded){
 const data=atob(encoded),points=new Set();
 let i=0,p=0;
 function read(){
  let value=0,shift=0,byte;
  do{
   if(i>=data.length||shift>14)throw Error('ink span');
   byte=data.charCodeAt(i++);value|=(byte&127)<<shift;shift+=7
  }while(byte&128);
  return value
 }
 while(i<data.length){
  p+=read();
  const end=p+read();
  if(end<=p||end>384*384)throw Error('ink range');
  while(p<end)points.add(p++)
 }
 return points
}

// The hit map and the saved PNG stay at 384. Replay each brush movement at
// the same subpixel coordinates on the finer sheet and on the save canvas.
function brushSheet(labels,ig,resume,v){
 const density=4,paper=canvas(384*density);
 // WebView can discard earlier marks when an accelerated canvas is sampled
 // by another canvas. Keep the persistent ink and its touch snapshot in RAM.
 const fine=paper.getContext('2d',{willReadFrequently:true});
 fine.scale(density,density);
 fine.imageSmoothingQuality='high';
 const lines=[],blend=inkSeams(v,labels,density,lines),wash=projectedWash(v,labels,gradientWash(v,labels));
 if(resume)drawStoredInk(fine,ig.canvas);
 let displayed=null;
 function sync(frame,stats,erased,prepared){
  if(!blend&&!resume)return;
  const {misses,filled}=stats||countZones(v,labels,frame.data);
  displayed=prepared||(filled?displayInk(labels,frame.data,misses,erased):frame.data);
  if(resume&&filled)backFinished(fine,labels,displayed,misses);
  resume=false;
  if(blend)blend(fine,displayed)
 }
 const layers=[fine,ig],clips=[],clearance=brushClearance(labels);
 function widthAt(d,x,y,pressure){
  if(!d.c)return d.diameter/d.zoom; // Same eraser footprint on screen.
  // Interpolate at cell centres so the brush does not step along a diagonal.
  x=Math.min(382.999,Math.max(0,x-.5));y=Math.min(382.999,Math.max(0,y-.5));
  const i=(y|0)*384+(x|0),a=x%1,b=y%1;
  const room=((clearance[i]*(1-a)+clearance[i+1]*a)*(1-b)
    +(clearance[i+384]*(1-a)+clearance[i+385]*a)*b)/3;
  // The user's three sizes remain distinct in tight spaces and in open areas.
  // A fine pen stays precise. Wider brushes can spread beyond their preset.
  const size=d.diameter;
  const base=size===10?Math.min(10,3+.52*room):
   size===24?Math.min(32,4+.83*room):Math.min(60,6+1.12*room);
  return base*(d.pen?pressureScale(pressure):1)*d.precision
 }
 let backup=null,livePixels=null;
 // Build one clip per region in a single pass. Include the overlap
 // beneath the outlines, but never a neighbouring ID.
 for(let y=0;y<384;y++){
  for(let x=0;x<384;){
   const start=x,id=labels[y*384+x]&127;
   do{x++}while(x<384&&(labels[y*384+x]&127)===id);
   if(id){
    clips[id]??=new Path2D();
    clips[id].rect(start,y,x-start,1)
   }
  }
 }
 function fill(area,c){
  if(!clips[area])return;
  for(const g of layers){
   g.save();
   if(!c)g.globalCompositeOperation='destination-out';
   g.fillStyle=c||'#000';
   g.fill(clips[area]);
   g.restore()
  }
 }
 function strokeBounds(d){
  const pad=d.maxRadius+2;
  const x=Math.max(0,Math.floor(d.left-pad)),y=Math.max(0,Math.floor(d.top-pad));
  const w=Math.min(384,Math.ceil(d.right+pad))-x,h=Math.min(384,Math.ceil(d.bottom+pad))-y;
  return {x,y,w,h}
 }
 // Canvas repeatedly rounds premultiplied RGB when a slow stroke overlaps
 // itself. On a fresh or same-colour pixel we know the selected pigment.
 // Preserve the actual coverage and never recolour a pre-existing mixture.
 function finishPigment(d,previous){
  const {x,y,w,h}=strokeBounds(d);
  if(w<=0||h<=0)return;
  const image=ig.getImageData(x,y,w,h),out=image.data,old=previous.data;
  const rgb=parseInt(d.c.slice(1),16),r=rgb>>16,g=(rgb>>8)&255,b=rgb&255;
  let changed=false;
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
   const p=(y+j)*384+x+i,a=p*4,alpha=out[k+3];
   if(!alpha||!d.visited.has(labels[p]&127))continue;
   if(old[a+3]===alpha&&old[a]===out[k]&&old[a+1]===out[k+1]&&old[a+2]===out[k+2])continue;
   if(!inkError(out,k,r,g,b))continue;
   if(old[a+3]&&inkError(old,a,r,g,b)*old[a+3]>128)continue;
   out[k]=r;out[k+1]=g;out[k+2]=b;changed=true
  }
  if(changed)ig.putImageData(image,x,y)
 }
 function inkError(pix,j,r,g,b){
  return Math.max(Math.abs(pix[j]-r),Math.abs(pix[j+1]-g),Math.abs(pix[j+2]-b))
 }
 const pigments=v?.studio?.links&&new Set(artistColors(v).filter(Boolean).map(c=>parseInt(c.slice(1),16)));
 const border=(a,b)=>Math.min(a,b)*128+Math.max(a,b);
 const bridges=new Map();
 for(const [a,b,encoded] of v?.studio?.bridges||[])bridges.set(border(a,b),outlinePixels(encoded));
 // Only the centre of a moving brush may cross a matching boundary.
 // Pick the next clip on entry, never flood a connected component.
 function crossing(d,frame,erased){
  const links=v?.studio?.links;
  if(!d.c||!links||!frame)return;
  const neighbours=new Map(),match=v.studio.linkColors?.[d.c]||d.c;
  for(const [a,b,colour] of links){
   if(colour!==match)continue;
   if(!neighbours.has(a))neighbours.set(a,new Set());
   if(!neighbours.has(b))neighbours.set(b,new Set());
   neighbours.get(a).add(b);neighbours.get(b).add(a)
  }
  if(!neighbours.has(d.area))return;
  const rgb=parseInt(d.c.slice(1),16),r=rgb>>16,g=(rgb>>8)&255,b=rgb&255,pix=frame.data;
  // Older PNGs have no stroke history. Accept a small rounding error
  // only at an edge next to a strong sample of this exact pigment.
  function oldFringe(p,id){
   let same=false,edge=false;
   const x=p%384,y=p/384|0;
   for(let j=Math.max(0,y-2);j<=Math.min(383,y+2);j++){
    for(let i=Math.max(0,x-2);i<=Math.min(383,x+2);i++){
     const q=j*384+i,a=q*4;
     if((labels[q]&127)!==id||!pix[a+3])edge=true;
     else if(pix[a+3]>=160&&inkError(pix,a,r,g,b)*pix[a+3]<=128)same=true
    }
   }
   return edge&&same
  }
  // Scan the committed 384px frame once. Protect even partially coloured
  // destinations and deliberate eraser marks for the whole stroke.
  for(let i=0,j=0;i<labels.length;i++,j+=4){
   if(!erased?.[i]&&!pix[j+3])continue;
   const id=labels[i]&127;
   if(id===d.area||!neighbours.has(id))continue;
   // Canvas stores premultiplied colours. On a feathered edge the decoded
   // RGB can differ substantially at low alpha, even with the same pigment.
   const delta=inkError(pix,j,r,g,b),error=delta*pix[j+3];
   const other=delta&&pix[j+3]===255&&pigments.has((pix[j]<<16)|(pix[j+1]<<8)|pix[j+2]);
   if(erased?.[i]||other||error>10*255||error>4*255&&!oldFringe(i,id))neighbours.delete(id)
  }
  d.visited=new Set([d.area]);
  let current=d.area,blocked=null,through=null;
  function enter(x,y,segment,vx,vy){
   const p=x>=0&&y>=0&&x<384&&y<384?(y|0)*384+(x|0):-1;
   const raw=labels[p]||0,id=raw&127;
   if(id===current){
    if(raw<128){
     through=null;
     // A hidden outline may be grazed in either direction. After crossing
     // real paper or another fill, require a turn back into the active
     // cell. A straight swipe across a cutout must not unlock the next cell.
     if(blocked&&(!blocked.hard||vx*blocked.x+vy*blocked.y<=0))blocked=null
    }
    return
   }
   // A zero may be the black core of a line or actual paper. Every
   // unowned point must belong to the SAME permitted pair, in order.
   if(!id&&!blocked){
    through=(through||[...neighbours.get(current)]).filter(next=>
     neighbours.has(next)&&bridges.get(border(current,next))?.has(p));
    if(!through.length)blocked={x:vx,y:vy,hard:true};
    return
   }
   // The original clip remains available, but no unrelated destination
   // can reopen a blocked crossing.
   if(id!==d.area&&(blocked||!neighbours.get(current)?.has(id)||!neighbours.has(id)
      ||through&&!through.includes(id))){
    blocked??={x:vx,y:vy,hard:false};
    if(raw<128)blocked.hard=true;
    return
   }
   if(raw>=128)return;
   current=id;through=null;d.visited.add(id);
   if(blend&&(id>v.count-v.splits.length||v.splits.includes(id)))d.split=true;
   for(const g of layers)g.restore();
   clipStroke(d,id);segment()
  }
  // Traverse each crossed map pixel, including thin separators on fast strokes.
  return (x,y,u,w,segment)=>{
   const dx=Math.sign(u-x),dy=Math.sign(w-y);
   // Half-open segments. At a corner that is also a sample endpoint,
   // defer both axis changes to the next segment, including negative steps.
   const cell=(value,step)=>Math.floor(value-step*1e-9);
   let i=cell(x,dx),j=cell(y,dy);
   const a=cell(u,dx),b=cell(w,dy);
   while(i!==a||j!==b){
    const tx=i===a?Infinity:(i+(dx>0)-x)/(u-x);
    const ty=j===b?Infinity:(j+(dy>0)-y)/(w-y);
    // Subdividing a diagonal Bezier can move an exact grid-corner tie
    // by a few floating point units. Visit that corner only once.
    if(tx<=ty+1e-9)i+=dx;
    if(ty<=tx+1e-9)j+=dy;
    enter(i,j,segment,u-x,w-y)
   }
  }
 }
 let activeInk=null;
 function begin(d,frame,erased){
  // Freeze zoom for this stroke. One inverse power cancels screen zoom,
  // the extra quarter makes the visible tip finer while retaining pressure.
  d.zoom=Math.max(1,d.zoom||1);
  d.precision=d.zoom**-1.25;
  d.left=d.right=d.u;d.top=d.bottom=d.v;
  d.maxRadius=0;
  d.split=blend&&(d.area>v.count-v.splits.length||v.splits.includes(d.area));
  if(d.touch){
   // A second finger or the pen may take over an unfinished touch stroke.
   backup??=canvas(paper.width);
   const copy=backup.getContext('2d',{willReadFrequently:true});
   copy.globalCompositeOperation='copy';
   copy.drawImage(paper,0,0)
  }
  d.cross=crossing(d,frame,erased);
  activeInk=d.cross?{d,frame}:null;
  clipStroke(d,d.area)
 }
 function clipStroke(d,id){
  for(const g of layers){
   g.save();
   g.clip(clips[id]);
   g.lineCap=g.lineJoin='round';
   g.strokeStyle=d.c||'#000';
   if(!d.c)g.globalCompositeOperation='destination-out'
  }
 }
 function end(undo){
  for(const g of layers)g.restore();
  if(activeInk&&!undo)finishPigment(activeInk.d,activeInk.frame);
  activeInk=null;
  if(undo){
   ig.putImageData(undo,0,0);
   fine.save();
   fine.globalCompositeOperation='copy';
   fine.drawImage(backup,0,0,384,384);
   fine.restore()
  }
 }
 function stroke(d,x,y,pressure,last){
  // Quadratic joins smooth noisy samples. Limit the trailing distance so a
  // quick turn stays close to the nib even if events arrive far apart.
  const dx=x-d.lastx,dy=y-d.lasty,len=Math.hypot(dx,dy);
  const lag=last||!len?0:Math.min(.5,1.5/(len*d.zoom));
  const tx=x-lag*dx,ty=y-lag*dy;
  if(tx===d.tipX&&ty===d.tipY&&!len)return;
  const prior=d.pressure;
  if(d.pen&&d.c&&pressure>0)d.pressure+=(pressure-d.pressure)*.42;
  d.left=Math.min(d.left,x);d.right=Math.max(d.right,x);
  d.top=Math.min(d.top,y);d.bottom=Math.max(d.bottom,y);
  // Sample along the quadratic even when a quick swipe skips across a
  // narrow part. Split at the same parameters on both canvases.
  const ax=d.tipX,ay=d.tipY,bx=d.lastx,by=d.lasty;
  const steps=d.c?Math.max(1,Math.ceil(Math.hypot(tx-ax,ty-ay)*d.zoom/1.5)):1;
  let px=ax,py=ay;
  for(let k=1;k<=steps;k++){
   const t=k/steps,u=1-t;
   const ex=u*u*ax+2*u*t*bx+t*t*tx,ey=u*u*ay+2*u*t*by+t*t*ty;
   const cx=ex-(u*(bx-ax)+t*(tx-bx))/steps,cy=ey-(u*(by-ay)+t*(ty-by))/steps;
   const width=widthAt(d,(px+ex)/2,(py+ey)/2,prior+(d.pressure-prior)*(k-.5)/steps);
   d.maxRadius=Math.max(d.maxRadius,width/2);
   // The segment straddling a boundary must cover both disjoint clips,
   // even if both visible pixels are just one map unit apart.
   const segment=()=>{
    for(const g of layers){
     g.lineWidth=width;
     g.beginPath();
     g.moveTo(px,py);
     g.quadraticCurveTo(cx,cy,ex,ey);
     g.stroke()
    }
   };
   segment();
   d.cross?.(px,py,ex,ey,segment)
   px=ex;py=ey
  }
  d.tipX=tx;d.tipY=ty;d.lastx=x;d.lasty=y
 }
 // During a drag, only read the stroke's bounds. Compare with the last
 // committed frame so retracing the same path cannot inflate the meter.
 function liveAmount(d,frame){
  const {x,y,w,h}=strokeBounds(d);
  const pix=ig.getImageData(x,y,w,h).data;
  if(d.split||wash?.uses(d.area)){
   // Reuse one preview buffer. Keep the saved frame intact for pinch undo.
   if(!d.preview){
    livePixels??=new Uint8ClampedArray(frame.data.length);
    livePixels.set(displayed||frame.data);d.preview=true
   }
   if(displayed&&displayed!==frame.data){
    // Read only the active piece. The rectangular stroke bounds also
    // cover neighbours whose display edges must survive the preview.
    const src=new Uint32Array(pix.buffer,pix.byteOffset,w*h);
    const dst=new Uint32Array(livePixels.buffer);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     const p=(y+j)*384+x+i;
     if((labels[p]&127)===d.area||d.visited?.has(labels[p]&127))dst[p]=src[j*w+i]
    }
   }else{
    for(let j=0;j<h;j++)livePixels.set(pix.subarray(j*w*4,(j+1)*w*4),((y+j)*384+x)*4)
   }
   if(d.split){
    const pad=blend.radius;
    blend(fine,livePixels,{left:x-pad,top:y-pad,right:x+w+pad,bottom:y+h+pad})
   }
  }
  let amount=d.wasAmount;
  for(let j=0,k=3;j<h;j++)for(let i=0;i<w;i++,k+=4){
   const at=(y+j)*384+x+i;
   if(labels[at]&&labels[at]<128)amount+=pix[k]-frame.data[at*4+3]
  }
  return amount
 }
 // Independent stroke rasterization can leave translucent subpixels even
 // where the saved sample is opaque. Composite the local colour BEHIND
 // the fine strokes, so opaque details and soft colour joins survive.
 function settle(frame,stats,advanced,erased,patches){
  const pix=frame.data,closed=id=>id>0&&id<128&&advanced[id]&&!stats.misses[id];
  const finished=advanced.some((active,id)=>active&&closed(id));
  const prepared=finished?displayInk(labels,pix,stats.misses,erased):null;
  if(finished)backFinished(fine,labels,prepared,stats.misses,advanced,erased);
  if(!patches)return prepared;
  fine.save();fine.globalCompositeOperation='destination-over';
  // Another gap may still be open in the same piece. Restrict the
  // backing to the repair and its immediate, already coloured neighbours.
  for(let j=0;j<patches.length;j+=2){
   const p=patches[j]/4,id=labels[p],x=p%384;
   if(closed(id))continue;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const q=p+384*dy+dx;
    if(x+dx<0||x+dx>=384||labels[q]!==id||erased?.[q]||pix[q*4+3]<paintCompleteAlpha)continue;
    const i=q*4;
    fine.fillStyle='rgb('+pix[i]+','+pix[i+1]+','+pix[i+2]+')';
    fine.fillRect(q%384,q/384|0,1,1)
   }
  }
  fine.restore();return prepared
 }
 function restore(){
  fine.clearRect(0,0,384,384);
  drawStoredInk(fine,ig.canvas);
  livePixels=null;resume=true
 }
 function trim(){
  if(backup)backup.width=backup.height=1;
  backup=livePixels=null
 }
 return {paper,density,lines,fill,begin,stroke,end,liveAmount,settle,sync,restore,trim,
  wash:wash&&((g,drag,frame)=>wash(g,drag?.preview?livePixels:frame.data))}
}

// A display-only layer, shared by the board and the album. Each local mask
// stores a mix per sample, never colours from the reference or saved image.
function gradientWash(v,labels){
 if(!v?.gradients?.length)return null;
 const areas=new Set();
 function prepare({ids,runs,mix}){
  const [a,b]=ids,first=[],second=[],shape=new Path2D();
  areas.add(a);areas.add(b);
  const ratios=atob(mix);
  let left=384,right=0;
  for(let j=0;j<runs.length;j+=2){
   const i=runs[j],x=i%384,length=runs[j+1];
   left=Math.min(left,x);right=Math.max(right,x+length);
   shape.rect(x,i/384|0,length,1)
  }
  const y=runs[0]/384|0,w=right-left,h=1+(runs[runs.length-2]/384|0)-y;
  const indices=new Uint32Array(ratios.length);
  let n=0;
  for(let j=0;j<runs.length;j+=2){
   for(let i=runs[j];i<runs[j]+runs[j+1];i++){
    const id=labels[i]&127;
    if(id!==a&&id!==b)return null;
    if(labels[i]<128)(id===a?first:second).push(i*4);
    indices[n++]=4*(((i/384|0)-y)*w+i%384-left)
   }
  }
  if(n!==ratios.length||!first.length||!second.length)return null;
  // Cache the tiny coloured patch while the user pans, zooms or paints
  // elsewhere. Never overwrite a blank, an erased pixel or pen detail.
  const tile=canvas(w,h),ctx=tile.getContext('2d'),image=ctx.createImageData(w,h);
  let lastA=-1,lastB=-1;
  return (g,pix)=>{
   const u=solid(pix,first),v=solid(pix,second);
   if(u<0||v<0||u===v)return;
   if(u!==lastA||v!==lastB){
    const out=image.data;
    for(let i=0;i<n;i++){
     const t=ratios.charCodeAt(i)/255,k=indices[i];
     for(let c=0;c<3;c++)out[k+c]=pix[first[0]+c]*(1-t)+pix[second[0]+c]*t;
     out[k+3]=255
    }
    ctx.putImageData(image,0,0);
    lastA=u;lastB=v
   }
   g.save();g.clip(shape);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='low';
   g.drawImage(tile,left,y);g.restore()
  }
 }
 function solid(p,offsets){
  const j=offsets[0];
  for(const i of offsets){
   if(p[i+3]!==255||p[i]!==p[j]||p[i+1]!==p[j+1]||p[i+2]!==p[j+2])return -1
  }
  return (p[j]<<16)|(p[j+1]<<8)|p[j+2]
 }
 const patches=v.gradients.map(prepare).filter(Boolean);
 const draw=(g,pix)=>{for(const patch of patches)patch(g,pix)};
 draw.uses=id=>areas.has(id);
 return draw
}
