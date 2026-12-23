'use strict';
// Only the 384 x 384 scoring map participates. Pixels under the ink, holes
// and the display-only colour wash are never donors or repair targets.
const paintCompleteAlpha=246;
// Optional draft-only ranges [start, end). An empty list means the child
// did not erase anything. Older drafts lack this information.
function eraserRuns(mask){
 const runs=[];
 if(mask)for(let p=0;p<mask.length;){
  if(!mask[p]){p++;continue}
  const start=p++;
  while(mask[p])p++;
  runs.push(start,p)
 }
 return runs
}
function readEraser(runs,size){
 if(!Array.isArray(runs)||runs.length%2||runs.length>size)return;
 if(!runs.length)return null;
 const mask=new Uint8Array(size);
 for(let i=0;i<runs.length;i+=2){
  const start=runs[i],end=runs[i+1];
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<(runs[i-1]??0)||end<=start||end>size)return;
  mask.fill(1,start,end)
 }
 return mask
}
function visitGaps(labels,rgba,include,visit){
 const seen=new Uint8Array(labels.length),queue=new Int32Array(labels.length);
 let tail;
 function add(p,id){
  if(!seen[p]&&labels[p]===id&&rgba[p*4+3]<paintCompleteAlpha){
   seen[p]=1;queue[tail++]=p
  }
 }
 for(let p=0;p<labels.length;p++){
  const id=labels[p];
  if(!id||id>=128||seen[p]||rgba[p*4+3]>=paintCompleteAlpha||!include(id))continue;
  tail=0;add(p,id);
  for(let j=0;j<tail;j++){
   const t=queue[j],x=t%384;
   if(x)add(t-1,id);
   if(x<383)add(t+1,id);
   if(t>=384)add(t-384,id);
   if(t<labels.length-384)add(t+384,id)
  }
  visit(queue,tail,id)
 }
}

// Sizes are measured in the saved map, independent of zoom, DPI or pen pressure.
const tinyPiece=64;
function repairPercent(size){return size<400?90:size<1600?95:97}
function bookPercent(v){return v.mode?97:95}

// A fine fringe may follow an outline for dozens of pixels. Measure its
// depth from the original ink rather than the length of its bounding box.
// Breadth-first growth never crosses a region boundary, even diagonally.
function mendEdges(labels,pix,stats,advanced,erased){
 const {misses,sizes}=stats;
 const ready=id=>advanced[id]&&misses[id]>0&&misses[id]<sizes[id]&&
   100*misses[id]<=(100-repairPercent(sizes[id]))*sizes[id];
 if(!misses.some((n,id)=>n&&ready(id)))return false;
 const patches=[],donors=new Int32Array(labels.length),queue=new Int32Array(labels.length);
 visitGaps(labels,pix,ready,(points,n,id)=>{
  let tail=0,edge=false;
  function neighbor(p,q){
   if(labels[q]!==id){edge=true;return}
   if(pix[4*q+3]>=paintCompleteAlpha&&!erased?.[q]&&!donors[p]){
    donors[p]=q+1;queue[tail++]=p
   }
  }
  for(let j=0;j<n;j++){
   const p=points[j],x=p%384;
   if(erased?.[p])return;
   if(x)neighbor(p,p-1);else edge=true;
   if(x<383)neighbor(p,p+1);else edge=true;
   neighbor(p,p-384);neighbor(p,p+384)
  }
  function extend(p,q){
   if(labels[q]===id&&!donors[q]&&pix[4*q+3]<paintCompleteAlpha){
    donors[q]=donors[p];queue[tail++]=q
   }
  }
  let head=0;
  for(let depth=1;depth<(edge?3:2)&&head<tail&&tail<n;depth++){
   const end=tail;
   while(head<end){
    const p=queue[head++],x=p%384;
    if(x)extend(p,p-1);
    if(x<383)extend(p,p+1);
    extend(p,p-384);extend(p,p+384)
   }
  }
  // Never leave half a repair inside a wider, intentional opening.
  if(tail!==n)return;
  for(let j=0;j<n;j++){
   const p=points[j];patches.push(4*p,4*(donors[p]-1))
  }
 });
 return applyPatches(pix,patches)
}

function applyPatches(pix,patches){
 for(let j=0;j<patches.length;j+=2){
  const dest=patches[j],src=patches[j+1];
  // Back the original translucent brush colour instead of replacing it.
  const a=pix[dest+3]/255;
  for(let c=0;c<3;c++)pix[dest+c]=pix[dest+c]*a+pix[src+c]*(1-a);
  pix[dest+3]=255
 }
 return patches.length?patches:false
}

// Only run on a private copy after readyForStar and the idle deadline.
// Grow from every painted boundary at once, following the inside of each
// region. An overlapping colour in an adjacent region must never be sampled.
function finishGaps(labels,pix,stats,erased,exampleColour){
 const {misses,paper}=stats;
 const donor=new Int32Array(labels.length),queue=new Int32Array(labels.length);
 const strongest=new Int32Array(misses.length).fill(-1),patches=[];
 let tail=0;
 function seed(p,q){
  if(labels[p]===labels[q]&&!erased?.[q]&&pix[4*q+3]>=paintCompleteAlpha){
   donor[p]=q+1;queue[tail++]=p;return true
  }
 }
 const gaps=[];
 for(let p=0;p<labels.length;p++){
  const id=labels[p],a=pix[4*p+3];
  if(!id||id>=128||!misses[id]||paper?.has(id)||erased?.[p])continue;
  const old=strongest[id];
  if(a&&(old<0||a>pix[4*old+3]))strongest[id]=p;
  if(a>=paintCompleteAlpha)continue;
  gaps.push(p);
  const x=p%384;
  if(x&&seed(p,p-1)||x<383&&seed(p,p+1)||seed(p,p-384))continue;
  seed(p,p+384)
 }
 function extend(p,q){
  if(labels[q]===labels[p]&&!donor[q]&&!erased?.[q]&&pix[4*q+3]<paintCompleteAlpha){
   donor[q]=donor[p];queue[tail++]=q
  }
 }
 for(let j=0;j<tail;j++){
  const p=queue[j],x=p%384;
  if(x)extend(p,p-1);
  if(x<383)extend(p,p+1);
  extend(p,p-384);extend(p,p+384)
 }
 for(const p of gaps){
  const id=labels[p];
  // A detached part may have the same ID but no path to its painted part.
  // Consult the example only for an entirely untouched, tolerated detail.
  if(strongest[id]<0){
   const rgb=exampleColour(id,p);
   if(!rgb)return null;
   pix.set(rgb,4*p);strongest[id]=p
  }
  patches.push(4*p,4*(donor[p]?donor[p]-1:strongest[id]))
 }
 return applyPatches(pix,patches)
}

// Keep the actual ink and meter independent of the earned star. An empty
// substantial piece or a broad unpainted patch still needs attention.
// Look for a 7x7 unpainted core in a connected gap (not a long thin rim).
function readyForStar(v,labels,pix,stats){
 const {required:total=stats.total,covered,misses,sizes,paper}=stats;
 if(!total||100*covered<bookPercent(v)*total)return false;
 if(covered===total)return true;
 const visible=Math.min(200,Math.ceil(total/100));
 let check=false;
 for(let id=1;id<sizes.length;id++){
  if(paper?.has(id))continue;
  const n=misses[id];
  if(!n)continue;
  // Compact details (such as a cheek) can stand out even below 200 pixels.
  const radius=v.centers?.[id-1]?.[2]||0;
  if(n===sizes[id]&&n>=visible||radius>=6&&n>=100&&2*n>=sizes[id])return false;
  if(n>=visible)check=true
 }
 if(!check)return true;
 let large=false;
 visitGaps(labels,pix,id=>!paper?.has(id)&&misses[id]>=visible,(points,n,id)=>{
  if(large||n<visible)return;
  for(let j=0;j<n;j++){
   const p=points[j],x=p%384;
   if(x<3||x>380||p<1152||p>=labels.length-1152)continue;
   let core=true;
   for(let dy=-3;dy<=3&&core;dy++)for(let dx=-3;dx<=3;dx++){
    const q=p+dy*384+dx;
    if(labels[q]!==id||pix[4*q+3]>=paintCompleteAlpha){core=false;break}
   }
   if(core){large=true;return}
  }
 });
 return !large
}

// Pick a real missing pixel near the centre of the largest visible gap.
// The centroid alone may be on ink or inside a painted part of a curved gap.
function gapFocus(s){
 const left=s.ox,top=s.oy,span=384/s.scale;
 const sx=p=>(p%384+.5-left)/span,sy=p=>((p/384|0)+.5-top)/span;
 const inside=(x,y)=>x>=0&&x<1&&y>=0&&y<1;
 let focus=null,largest=0,nearest=Infinity;
 visitGaps(s.labels,s.frame.data,id=>!s.paper?.has(id),(points,n)=>{
  let cx=0,cy=0,count=0;
  for(let j=0;j<n;j++){
   const x=sx(points[j]),y=sy(points[j]);
   if(inside(x,y)){cx+=x;cy+=y;count++}
   else if(!largest){
    const d=(x-.5)**2+(y-.5)**2;
    if(d<nearest){nearest=d;focus={x,y,outside:true}}
   }
  }
  if(count<=largest)return;
  largest=count;cx/=count;cy/=count;
  let best=Infinity;
  for(let j=0;j<n;j++){
   const x=sx(points[j]),y=sy(points[j]),d=(x-cx)**2+(y-cy)**2;
   if(inside(x,y)&&d<best){best=d;focus={x,y,outside:false,index:points[j]}}
  }
 });
 return focus
}

function showGapHint(s,layer){
 const focus=gapFocus(s);
 if(!focus||s.ready)return;
 s.hint=focus;
 const mask=layer.querySelector('canvas'),ctx=mask.getContext('2d');
 const dot=layer.querySelector('i');
 let {x,y,outside}=focus;
 if(outside){
  const dx=x-.5,dy=y-.5,k=.42/Math.max(Math.abs(dx),Math.abs(dy));
  x=.5+dx*k;y=.5+dy*k;
  dot.style.setProperty('--angle',Math.atan2(dy,dx)+'rad')
 }else{
  const tint=ctx.createImageData(384,384);
  for(let i=0;i<s.labels.length;i++){
   const id=s.labels[i];
   if(id&&id<128&&!s.paper?.has(id)&&s.frame.data[4*i+3]<paintCompleteAlpha)tint.data.set([225,13,91,255],4*i)
  }
  ctx.putImageData(tint,0,0);
  mask.style.transform='scale('+s.scale+') translate('+(-s.ox/384*100)+'%,'+(-s.oy/384*100)+'%)'
 }
 dot.style.left=x*100+'%';dot.style.top=y*100+'%';
 layer.classList.toggle('outside',outside);layer.hidden=false
}
