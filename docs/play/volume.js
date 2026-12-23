'use strict';
// Register sheets after the last v1 ID. No v1 path or photo is fetched by this edition.
function unpackGeometry(encoded,n){
 const bytes=atob(encoded),map=new Uint8Array(n);
 let offset=0;
 for(let i=0;i<bytes.length;i+=3){
  const end=offset+bytes.charCodeAt(i+1)+256*bytes.charCodeAt(i+2);
  map.fill(bytes.charCodeAt(i),offset,end);offset=end
 }
 if(offset!==n)throw Error('Bad geometry');
 return map
}
for(const v of illustrations){
 if(!v.packed)continue;
 Object.defineProperty(v,'map',{get(){
  const raw=unpackGeometry(v.packed,384*384);
  let body='';
  for(let start=0;start<raw.length;start+=8192)body+=String.fromCharCode(...raw.subarray(start,start+8192));
  return 'data:application/octet-stream;base64,'+btoa(body)
 }})
}
function readMap(v){
 return v.packed?Promise.resolve(unpackGeometry(v.packed,384*384).buffer):fetch(v.map).then(r=>r.arrayBuffer())
}
function modelLine(v){
 if(v.story)return storyLine(v.shape,v.story,v.gaze,v.friend);
 const shape=v.shape,outline=new Path2D();
 const source={outline,curves:new Map(),exposed:new Set()};
 if(shape.d){
  const [x,y,w,h]=shape.box;
  outline.addPath(new Path2D(shape.d),new DOMMatrix().scale(1152/w,1152/h).translate(-x,-y));
 }else{
  source.edge=new Path2D(shape.border);
  const scale=new DOMMatrix().scale(1152/272);
  const path=d=>{const p=new Path2D();p.addPath(new Path2D(d),scale);return p};
  source.parts=shape.layers.map(d=>{
   const line=path(d),behind=new Path2D();
   behind.rect(-1,-1,1154,1154);behind.addPath(line);
   return {line,behind}
  });
  for(const part of ['ink','white','marks','details'])source[part]=path(shape[part]);
 }
 return source
}
function drawCharacterInk(ctx,line){
 const color='#37283b';
 ctx.save();ctx.lineJoin=ctx.lineCap='round';ctx.lineWidth=7.9;
 ctx.strokeStyle=color;
 ctx.save();ctx.clip(line.edge);
 for(let k=line.parts.length-1;k>=0;k--){
  const {line:part,behind}=line.parts[k];
  ctx.stroke(part);ctx.clip(behind,'evenodd')
 }
 ctx.restore();
 ctx.save();ctx.clip(line.edge);
 ctx.fillStyle='#fff';ctx.fill(line.white);ctx.stroke(line.white);
 ctx.stroke(line.marks);ctx.lineWidth=5.5;ctx.stroke(line.details);
 ctx.fillStyle=color;ctx.fill(line.ink,'evenodd');
 ctx.restore();
 ctx.lineWidth=10;ctx.stroke(line.edge);
 ctx.restore()
}
// Recreate the v1 stroke mask contract (owner, path progress, antialias coverage)
// at 1440 x 900 without a separate bitmap dependency. Every intersection keeps
// its first stroke owner. Distance is to the segment, not to a sampled point.
function strokeChannels(routes,word){
 const W=1440,H=900,out=new Uint8ClampedArray(W*H*4);
 const radius=word.length===1?23:word.length===2?20:17;
 const d2=new Float32Array(W*H);d2.fill(Infinity);
 for(let k=0;k<routes.length;k++){
  const xy=routes[k],id=k+1;
  for(let p=2;p<xy.length;p+=2){
   const x=xy[p-2],y=xy[p-1],u=xy[p]-x,v=xy[p+1]-y,len=u*u+v*v;
   const left=Math.max(0,Math.floor(Math.min(x,x+u)-radius-1));
   const right=Math.min(W-1,Math.ceil(Math.max(x,x+u)+radius+1));
   const top=Math.max(0,Math.floor(Math.min(y,y+v)-radius-1));
   const bottom=Math.min(H-1,Math.ceil(Math.max(y,y+v)+radius+1));
   for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
    const a=j*W+i,o=a*4,dx=i+.5-x,dy=j+.5-y;
    const t=len?Math.max(0,Math.min(1,(dx*u+dy*v)/len)):0;
    const dist=(dx-t*u)**2+(dy-t*v)**2;
    if(dist>=(radius+.5)**2||dist>=d2[a]||(out[o]&&out[o]!==id&&out[o+2]===255))continue;
    d2[a]=dist;out[o]=id;
    out[o+1]=Math.round(247*(p-2+2*t)/(xy.length-2));
    out[o+2]=255*(radius+.5-Math.sqrt(dist));out[o+3]=255
   }
  }
 }
 return out
}
// The saved 384px painting is immutable. Render from the actual pigment at each
// texel so different choices within one cell stay distinct. Returning the exact
// reference pigment is an identity mapping, including face highlights.
const colorTriplet=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
function finishVolume(canvasOut,v,mask,paint,model,untouched=null){
 const w=canvasOut.width,h=canvasOut.height;
 const ctx=canvasOut.getContext('2d',{willReadFrequently:true});
 ctx.save();ctx.setTransform(1,0,0,1,0,0);
 ctx.clearRect(0,0,w,h);ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
 ctx.imageSmoothingQuality='high';ctx.drawImage(model,0,0,w,h);
 const frame=ctx.getImageData(0,0,w,h),pixels=frame.data;
 const ids=v.large?unpackGeometry(v.large,1152*1152):null;
 const base=[null,...v.studio.preview.map(colorTriplet)];
 // Resolve antialiased boundaries from nearby wet ink of the same cell.
 // A multicoloured stripe should not pick up a distant colour at its edge.
 const fallback=new Int32Array(v.count+1);fallback.fill(-1);
 const multitone=new Uint8Array(v.count+1);
 for(let i=0;i<mask.length;i++){
  const id=mask[i],p=i*4;
  if(!id||id>=128||paint[p+3]<paintCompleteAlpha)continue;
  if(fallback[id]<0)fallback[id]=i;
  const a=fallback[id]*4;
  if(paint[p]!==paint[a]||paint[p+1]!==paint[a+1]||paint[p+2]!==paint[a+2])multitone[id]=1
 }
 function localPaint(id,x,y){
  if(!multitone[id])return fallback[id];
  for(let d=1;d<=14;d++){
   const lo=Math.max(0,x-d),hi=Math.min(383,x+d);
   for(let row=Math.max(0,y-d);row<=Math.min(383,y+d);row++){
    const step=Math.abs(row-y)===d?1:Math.max(1,hi-lo);
    for(let col=lo;col<=hi;col+=step){
     const k=row*384+col;
     if(mask[k]===id&&paint[4*k+3]>=paintCompleteAlpha)return k
    }
   }
  }
  return fallback[id]
 }
 for(let j=0;j<h;j++){
  const y=Math.floor((j+.5)*384/h),iy=Math.floor((j+.5)*1152/h);
  for(let i=0;i<w;i++){
   const x=Math.floor((i+.5)*384/w),a=(j*w+i)*4;
   let pos=y*384+x;
   const id=ids?ids[iy*1152+Math.floor((i+.5)*1152/w)]:mask[pos]&127;
   if(!id)continue;
   if(mask[pos]>=128&&mask.inMark?.((i+.5)*384/w,(j+.5)*384/h))continue;
   const paper=base[id];
   // A committed page can deliberately retain an eraser cutout. Reveal
   // paper at that texel without borrowing the colour of another stroke.
   if(untouched?.has(id))continue;
   if(mask[pos]===id&&paint[pos*4+3]<paintCompleteAlpha){
    const alpha=paint[pos*4+3]/255;
    for(let c=0;c<3;c++)pixels[a+c]=255+(paint[pos*4+c]-255)*alpha;
    continue
   }
   // No pigment is required under a pre-coloured mark. If the child
   // brushed around it, do not read transparent black as their colour.
   if((mask[pos]&127)!==id||(mask.inMark&&mask[pos]>=128&&paint[pos*4+3]<paintCompleteAlpha))pos=localPaint(id,x,y);
   if(pos<0)continue;
   const p=pos*4;
   if(paint[p]===paper[0]&&paint[p+1]===paper[1]&&paint[p+2]===paper[2])continue;


   const light=.26*pixels[a]+.62*pixels[a+1]+.12*pixels[a+2];
   const diffuse=.26*paper[0]+.62*paper[1]+.12*paper[2];
   if(!v.mode&&!v.story){
    // Keep sculpted shading continuous across a hairline between two swatches.
    // The matching-pigment case above bypasses this transfer entirely.
    const gain=Math.min(1.045,(light+16)/(177+.12*diffuse));
    const gleam=.83*Math.pow(Math.max(0,(light-180)/75),1.7);
    for(let c=0;c<3;c++){
     const tint=paint[p+c]*gain;
     pixels[a+c]=tint+(255-tint)*gleam
    }
    continue
   }
   const factor=Math.max(.27,Math.min(1.35,light/Math.max(1,diffuse)));
   const shine=Math.max(0,Math.min(.88,(light-diffuse)/Math.max(48,255-diffuse)));
   for(let c=0;c<3;c++){
    const ink=paint[p+c],depth=ink*Math.min(1,factor)+shine*(255-ink);
    const delta=pixels[a+c]-paper[c]*Math.min(1,factor)-shine*(255-paper[c]);
    pixels[a+c]=depth+delta*.23
   }
  }
 }
 ctx.putImageData(frame,0,0);ctx.restore()
}
async function finishedView(target,ink,v,labels,earned=false){
 const small=canvas(384),g=small.getContext('2d',{willReadFrequently:true});
 g.drawImage(ink,0,0,384,384);
 const frame=g.getImageData(0,0,384,384).data,stats=countZones(v,labels,frame);
 small.width=1;
 if(stats.covered<stats.required&&(!earned||!readyForStar(v,labels,frame,stats)))return false;
 const sample=$('.leftRef img');
 const model=sample?.complete&&sample.naturalWidth&&sample.getAttribute('src')===v.im?sample:await srcImage(v.im);
 if(!target.isConnected)return false;
 finishVolume(target,v,labels,frame,model,stats.paper);
 return true
}
function showVolume(s){
 const target=canvas(1152);
 target.className='sculpture';
 const art=$('.art');
 if(!art||!s.v.relief)return;
 art.append(target);
 finishedView(target,s.buf,s.v,s.labels,true).then(ok=>{if(ok)target.classList.add('ready');else target.remove()}).catch(()=>target.remove())
}
