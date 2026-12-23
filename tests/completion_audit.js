// Exercise each registered map through the production counting and repair code.
// Save pixels are separate from outline backing. Never give the latter credit.
async n=>{
 const v=getItem(n),labels=regionMap(v,await(await fetch(v.map)).arrayBuffer());
 const pix=new Uint8ClampedArray(4*labels.length),first=new Map(),all=[];
 const active=new Uint8Array(v.count+1).fill(1);
 const stats=()=>countZones(v,labels,pix);
 const ready=()=>readyForStar(v,labels,pix,stats());
 const fail=why=>{throw Error(n+' '+why)};
 const hide=i=>pix[4*i+3]=0,paint=i=>pix[4*i+3]=255;
 const patch=erased=>mendEdges(labels,pix,stats(),active,erased);
 for(let i=0;i<labels.length;i++){
  const id=labels[i];
  if(!id||id>=128)continue;
  if(!first.has(id))first.set(id,i);
  pix[4*i]=id;pix[4*i+1]=255-id;paint(i);all.push(i)
 }
 const {sizes,total,targets}=stats(),ids=[...first.keys()];
 if(!ready()||targets!==ids.length||total!==all.length)fail('solid reference');
 const original=pix.slice(),unchanged=()=>!pix.some((x,i)=>x!==original[i]);
 const erased=new Uint8Array(labels.length);
 for(const i of first.values()){hide(i);erased[i]=1}
 if(patch(erased)||stats().covered!==total-targets)fail('erased');
 patch();
 if(!unchanged())fail('single speck, leakage or changed pigments');

 // One thin edge gap in the largest piece. Search all four orientations.
 const white=new Set(v.studio?.white||[]);
 const required=ids.filter(id=>!white.has(id));
 const largest=required.reduce((a,b)=>sizes[a]>=sizes[b]?a:b);
 function strip(){
  for(const p of all){
   if(labels[p]!==largest)continue;
   for(const [step,side] of [[1,384],[1,-384],[384,1],[384,-1]]){
    const x=p%384;
    if(step===1?x>377:x===0||x===383)continue;
    let k=0;
    for(;k<7;k++){
     const q=p+k*step;
     if(labels[q]!==largest||labels[q-side]!==largest||labels[q+side]===largest)break
    }
    if(k===7)return Array.from({length:7},(_,i)=>p+step*i)
   }
  }
 }
 const line=strip();
 if(line){
  line.forEach(hide);patch();
  if(!unchanged())fail('7-pixel fringe')
 }

 // The threshold decides when only scattered flecks are left. The same
 // amount of empty space in one clearly visible detail still blocks a star.
 const allowance=Math.floor(total*(v.mode?3:5)/100);
 const gaps=Array.from({length:allowance+1},(_,j)=>all[Math.floor(j*total/(allowance+1))]);
 gaps.forEach(hide);
 if(ready())fail('below threshold');
 paint(gaps.pop());
 if(!ready())fail('exact threshold');
 // Completing at the threshold must repair the real frame. Use a distinct
 // colour for each region to catch paint crossing an outline or cutout.
 const close=(mask,colour)=>finishGaps(labels,pix,stats(),mask,colour);
 const synthetic=id=>[id,255-id,0];
 close(null,synthetic);
 if(!unchanged())fail('threshold finish crossed a region or left a hole');
 const protectedPoint=gaps.find(p=>!white.has(labels[p]));
 if(protectedPoint!==undefined){
  gaps.forEach(hide);erased.fill(0);erased[protectedPoint]=1;
  close(erased,synthetic);
  if(pix[4*protectedPoint+3])fail('finished over eraser');
  paint(protectedPoint);
  if(!unchanged())fail('unprotected gap left');
 }
 const visibleId=ids.find(id=>!white.has(id)&&sizes[id]>=200&&sizes[id]<=allowance);
 const smallest=ids.reduce((a,b)=>sizes[a]<sizes[b]?a:b);
 const skip=id=>{for(const p of all)if(labels[p]===id)hide(p)};
 const restore=id=>{for(const p of all)if(labels[p]===id)paint(p)};
 if(white.size){
  for(const id of white)skip(id);
  const open=stats();
  if(!ready()||open.paper.size!==white.size||open.covered!==open.required||
     patch()||open.covered===total)fail('untouched reference whites');
  if(close(null,synthetic)||stats().covered!==open.covered)fail('finished over optional white');
  if(gapFocus({labels,frame:{data:pix},ox:0,oy:0,scale:1,paper:open.paper}))
   fail('hint on optional white');
  for(const id of white){
   paint(first.get(id));
   if(stats().paper.has(id))fail('partial colour excused');
   restore(id)
  }
  if(!unchanged())fail('reference whites changed ink')
 }
 skip(largest);
 if(ready()||patch())fail('missing main piece');
 restore(largest);
 if(visibleId){
  skip(visibleId);
  if(patch()||ready())fail('skipped detail');
  restore(visibleId)
 }
 skip(smallest);
 const tolerated=ready(),size=sizes[smallest];
 if(patch()||stats().covered!==total-size)fail('auto-painted blank piece');
 if(size<=64&&size<=allowance&&!tolerated)fail('tiny detail blocked completion');
 let details=0;
 if(tolerated&&!white.has(smallest)){
  const img=await srcImage(v.im),s={v,labels,colors:artistColors(v)};
  close(null,(id,q)=>{details++;return detailColour(s,img,id,q)});
  if(stats().covered!==total||details!==1)fail('missing reference pigment');
  for(const p of all)if(labels[p]===smallest)pix.set(original.subarray(4*p,4*p+4),4*p)
 }
 restore(smallest);
 if(!unchanged())fail('map changed');
 return {areas:targets,optional:white.size,repaired:gaps.length,details,small:ids.filter(id=>sizes[id]<200).length,edge:+!!line,
         visible:+!!visibleId,tolerated:+tolerated,tiny:+(size<=64),senior:v.mode}
}
