'use strict';
// Follow the opacity contour of the original ink, including holes. Keep
// the paths in source pixels so zooming never magnifies the PNG's edge steps.
function paperOutline(line,boost=0){
 if(line.outline)return line.outline;
 const w=line.naturalWidth||line.width,h=line.naturalHeight||line.height;
 const source=line.getContext?line:canvas(w,h),ctx=source.getContext('2d',{willReadFrequently:true});
 if(source!==line)ctx.drawImage(line,0,0);
 const pixels=ctx.getImageData(0,0,w,h).data;
 if(source!==line)source.width=source.height=0;
 // A slightly wider contour keeps region joins under even the finer lines.
 return contours(pixels,w,h,7,.75,115.5,true,boost)
}

function contours(pixels,w,h,radius,limit,cutoff=127.5,balance=false,boost=0){
 const alpha=i=>pixels[4*i+3];
 const seen=new Uint8Array(w*h),path=new Path2D();
 // Only trace closed contours. Fall back to the source for edge-to-edge art.
 for(let i=0;i<w;i++)if(alpha(i)>=cutoff||alpha((h-1)*w+i)>=cutoff)return null;
 for(let i=0;i<h;i++)if(alpha(i*w)>=cutoff||alpha(i*w+w-1)>=cutoff)return null;
 for(let start=w+1;start<w*(h-1);start++){
  if(seen[start]||alpha(start)<cutoff||alpha(start-1)>=cutoff)continue;
  const xs=[],ys=[];
  let outside=start-1,inside=start;
  do{
   // Walk between a pair of pixels with ink on the right. At a diagonal
   // contact keep the two ink corners separate.
   const across=inside-outside;
   if(across===1)seen[inside]=1;
   const along=across===1?-w:across===-1?w:across===w?1:-1;
   const a=alpha(outside),t=(cutoff-a)/(alpha(inside)-a);
   xs.push(outside%w+.5+(across===1||across===-1?across*t:0));
   ys.push(Math.floor(outside/w)+.5+(across===w||across===-w?across*t/w:0));
   if(alpha(inside+along)<cutoff)outside=inside+along;
   else if(alpha(outside+along)>=cutoff)inside=outside+along;
   else{outside+=along;inside+=along}
  }while(inside!==start||outside!==start-1);
  roundContour(path,xs,ys,radius,limit,balance?pixels:null,w,cutoff,boost)
 }
 return path
}

function roundContour(path,xs,ys,radius,limit,ink,w,cutoff,boost){
 const n=xs.length,span=Math.min(radius,Math.floor(n/5));
 // Smooth along the edge, never across nearby lines. Limit displacement
 // at sharp tips and inside the small paintable spaces.
 const points=[];
 const step=n>24&&radius>=6?2:1;
 for(let i=0;i<n;i+=step){
  let dx=0,dy=0;
  for(let j=1;j<=span;j++){
   const l=(i+n-j)%n,r=(i+j)%n,weight=span+1-j;
   dx+=(xs[l]+xs[r]-2*xs[i])*weight;
   dy+=(ys[l]+ys[r]-2*ys[i])*weight
  }
  const divisor=Math.max((span+1)**2,Math.hypot(dx,dy)/limit);
  points.push([xs[i]+dx/divisor,ys[i]+dy/divisor])
 }
 if(ink)balanceStroke(points,ink,w,cutoff,boost);
 let [x,y]=points[points.length-1];
 path.moveTo((x+points[0][0])/2,(y+points[0][1])/2);
 for(let i=0;i<points.length;i++){
  [x,y]=points[i];
  const next=points[(i+1)%points.length];
  path.quadraticCurveTo(x,y,(x+next[0])/2,(y+next[1])/2)
 }
 path.closePath()
}

// For each side of a black stroke, look through the ink along its inward
// normal. Stop at the first half-opacity crossing, never at a farther line.
function balanceStroke(points,pixels,w,cutoff,boost){
 const n=points.length,h=pixels.length/(4*w);
 if(n<28)return;
 const nx=new Float32Array(n),ny=new Float32Array(n),width=new Float32Array(n);
 const change=new Float32Array(n),strength=new Float32Array(n);
 function alpha(x,y){
  x-=.5;y-=.5;
  const u=Math.floor(x),v=Math.floor(y),i=(v*w+u)*4+3;
  if(u<0||v<0||u>=w-1||v>=h-1)return 0;
  const a=x-u,b=y-v,j=i+4*w;
  return (pixels[i]*(1-a)+pixels[i+4]*a)*(1-b)+(pixels[j]*(1-a)+pixels[j+4]*a)*b
 }
 for(let i=0;i<n;i++){
  const a=points[(i+n-4)%n],b=points[(i+4)%n],p=points[i];
  const dx=a[1]-b[1],dy=b[0]-a[0],len=Math.sqrt(dx*dx+dy*dy);
  if(len<7)continue;
  nx[i]=dx/len;ny[i]=dy/len;
  const bend=Math.abs((p[0]-(a[0]+b[0])*.5)*nx[i]+(p[1]-(a[1]+b[1])*.5)*ny[i]);
  strength[i]=Math.min(1,Math.max(0,(3.2-bend)/1.8));
  if(!strength[i])continue;
  let last=255;
  for(let j=1;j<=22;j++){
   const v=alpha(p[0]+j*nx[i],p[1]+j*ny[i]);
   if(v<cutoff){
    const cross=j-(cutoff-v)/(last-v);
    if(cross>=2.6)width[i]=cross;
    break
   }
   last=v
  }
 }
 // Compare widths on both sides at the same distance. An even taper
 // cancels out. Do not bridge a corner, a junction or the end of a line.
 const span=Math.min(21,Math.floor((n-1)/2));
 for(let i=0;i<n;i++){
  const d=width[i];if(!d)continue;
  const p=points[i],ux=nx[i],uy=ny[i];
  let total=0,delta=0,curve=0,div=0;
  for(let j=1;j<=span;j++){
   const l=(i+n-j)%n,r=(i+j)%n;
   if(!width[l]||!width[r]||nx[l]*ux+ny[l]*uy<.60||nx[r]*ux+ny[r]*uy<.60)break;
   const avg=(width[l]+width[r])*.5;
   if(Math.abs(width[l]-width[r])>Math.max(4,d*.65)||Math.abs(avg-d)>Math.max(6,d*.56))break;
   const weight=(span+1-j)*Math.min(strength[l],strength[r]);
   delta+=weight*(d-avg);
   total+=weight;
   // A smooth arc's sag is proportional to distance squared. Subtract
   // that part so the rougher of the two edges moves farther.
   if(j>=6&&j<=12&&j%2===0){
    const u=points[l],v=points[r],f=points[(i+n-j/2)%n],g=points[(i+j/2)%n];
    const sag=(u[0]+v[0]-p[0]*2)*ux+(u[1]+v[1]-p[1]*2)*uy;
    const mid=(f[0]+g[0]-p[0]*2)*ux+(f[1]+g[1]-p[1]*2)*uy;
    curve+=weight*(4*mid-sag)/6;div+=weight
   }
  }
  if(!total)continue;
  // Broad flat fills (such as train roofs) should not be reshaped.
  const confidence=strength[i]*Math.min(1,total/(span*4.5),Math.max(0,19.3-d));
  const error=delta/total;
  const half=(.59+boost*Math.min(1,Math.max(0,Math.abs(error)-1.4)))*error;
  const edge=div?curve/div:half;
  const range=Math.abs(half);
  const move=half+.36*Math.max(-range,Math.min(range,edge-half));
  const limit=Math.min(2.55,d*.30);
  change[i]=Math.max(-limit,Math.min(limit,move))*confidence
 }
 // Filter displacements, not vertex coordinates. This prevents steps
 // where the confidence tapers out without rounding off the drawing.
 for(let i=0;i<n;i++){
  const delta=(change[(i+n-2)%n]+3*change[(i+n-1)%n]+4*change[i]+3*change[(i+1)%n]+change[(i+2)%n])/12;
  if(!strength[i])continue;
  points[i][0]+=nx[i]*delta;points[i][1]+=ny[i]*delta
 }
}

// Recover smooth outer edges on reopening a 384px painting. The silhouette
// clips the pigments, so extending their RGB by one sample cannot leave a
// pale fringe on the paper. Never write the reconstructed image to the save.
function drawStoredInk(g,ink,blend,labels){
 const colors=canvas(384),ctx=colors.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(ink,0,0);
 const frame=ctx.getImageData(0,0,384,384),pix=frame.data;
 clearHoles(pix,labels?.excluded);
 restoreBacking(pix,labels);
 const shape=contours(pix,384,384,3,.45);
 if(!shape){
  if(labels?.excluded||labels?.backing)ctx.putImageData(frame,0,0);
  g.drawImage(colors,0,0);if(blend)blend(g,pix);return
 }
 const rgb=ctx.createImageData(384,384);
 for(let y=0;y<384;y++)for(let x=0;x<384;x++){
  const i=4*(384*y+x);
  let src=i;
  if(!pix[i+3]){
   for(let b=Math.max(0,y-1);b<=Math.min(383,y+1);b++){
    for(let a=Math.max(0,x-1);a<=Math.min(383,x+1);a++){
     const j=4*(384*b+a);
     if(pix[j+3]>pix[src+3])src=j
    }
   }
   if(src===i)continue
  }
  rgb.data[i]=pix[src];rgb.data[i+1]=pix[src+1];rgb.data[i+2]=pix[src+2];rgb.data[i+3]=255
 }
 ctx.putImageData(rgb,0,0);
 g.save();g.clip(shape,'evenodd');g.drawImage(colors,0,0);g.restore()
 if(blend)blend(g,pix)
}

// Only the artist's original ink belongs on the outline layer.
function drawOutline(g,line,path){
 if(line.panels){drawStoryInk(g,line);return}
 if(line.parts){drawCharacterInk(g,line);return}
 if(!path){g.drawImage(line,0,0);return}
 g.fillStyle='#080808';
 g.fill(path,'evenodd')
}
