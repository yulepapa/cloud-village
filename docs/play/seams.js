'use strict';
// Trace each internal boundary once, in 384px paper coordinates. Include
// paint under the original ink so a cut can end cleanly behind that ink.
function splitEdges(v,labels,visit){
 const base=v.count-v.splits.length;
 const parent=id=>id<=base?id:v.splits[id-base-1];
 const graph=new Map();
 function link(p,q,pair){
  if(!graph.has(p))graph.set(p,new Map());
  graph.get(p).set(q,pair)
 }
 function border(a,b,p,q){
  if(!b||a===b||parent(a)!==parent(b))return;
  const pair=Math.min(a,b)*128+Math.max(a,b);
  link(p,q,pair);link(q,p,pair)
 }
 for(let i=0;i<labels.length;i++){
  const a=labels[i]&127;
  if(!a)continue;
  const p=i+Math.floor(i/384);
  if(i%384!==383)border(a,labels[i+1]&127,p+1,p+386);
  if(i<384*383)border(a,labels[i+384]&127,p+385,p+386)
 }
 const ends=new Set();
 for(const [p,links] of graph){
  if(links.size!==2||new Set(links.values()).size!==1)ends.add(p)
 }
 function trace(start){
  const points=[];
  let p=start,pair;
  do{
   points.push([p%385,Math.floor(p/385)]);
   const q=graph.get(p).keys().next().value;
   pair=graph.get(p).get(q);
   graph.get(p).delete(q);graph.get(q).delete(p);p=q
  }while(p!==start&&!ends.has(p));
  points.push([p%385,Math.floor(p/385)]);
  visit(points,pair>>7,pair&127)
 }
 for(const p of ends)while(graph.get(p).size)trace(p);
 for(const [p,links] of graph)while(links.size)trace(p)
}

// The area between the old staircase and the new quadratic spline is the
// only area whose pigment changes. Anchor open ends and wrap closed loops.
function seamCurve(points,fix){
 const n=points.length-1,first=points[0],last=points[n],path=new Path2D();
 if(fix){
  path.moveTo(...last);
  for(const cmd of fix)path.bezierCurveTo(...cmd);
  return path
 }
 const loop=first[0]===last[0]&&first[1]===last[1];
 const span=Math.min(14,Math.floor(n/(loop?6:2)));
 const smooth=[];
 // Mirror around endpoints. Shrinking the filter at the last few steps
 // would reintroduce the grid precisely where a curve enters the line.
 function sample(i){
  if(loop)return points[(i+n)%n];
  if(i>=0&&i<=n)return points[i];
  const p=i<0?first:last,q=points[i<0?-i:2*n-i];
  return [2*p[0]-q[0],2*p[1]-q[1]]
 }
 const weights=Array.from({length:span},(_,j)=>Math.exp(-4*((j+1)/span)**2));
 for(let i=0;i<=n;i++){
  const [x,y]=points[i];
  let dx=0,dy=0,total=1;
  for(let j=1;j<=span;j++){
   const l=sample(i-j),r=sample(i+j),w=weights[j-1];
   dx+=w*(l[0]+r[0]-2*x);dy+=w*(l[1]+r[1]-2*y);total+=2*w
  }
  const scale=total*(1+(Math.hypot(dx,dy)/(1.65*total))**6)**(1/6);
  smooth.push([x+dx/scale,y+dy/scale])
 }
 if(!loop)path.moveTo(...last);
 else path.moveTo((smooth[0][0]+smooth[n-1][0])/2,(smooth[0][1]+smooth[n-1][1])/2);
 for(let i=n-1;i>=(loop?0:1);i--){
  const [x,y]=smooth[i],next=smooth[(i+n-1)%n];
  path.quadraticCurveTo(x,y,(x+next[0])/2,(y+next[1])/2)
 }
 if(loop)path.closePath();else path.lineTo(...first);
 return path
}

// Both open contours close on the same chord. Even-odd fill cancels that
// chord, leaving only the difference between the staircase and the curve.
function ribbon(points,curve,commands){
 // Join fitted motifs directly so the shared chord cannot leave
 // subpixel colour traces in the low-resolution album render.
 const band=commands?new Path2D():new Path2D(curve);
 band.moveTo(...points[0]);
 for(let i=1;i<points.length;i++)band.lineTo(...points[i]);
 if(commands)for(const cmd of commands)band.bezierCurveTo(...cmd);
 band.closePath();
 return band
}

// Context uses the 1152px artist layer. Only an active board has misses.
// The narrow original-stroke repairs are also shown in finished artwork.
function drawSeams(g,lines,misses){
 if(!lines.length)return;
 const guides=new Path2D(),tips=new Path2D();
 for(const {a,b,curve,fixed} of lines){
  if(fixed)tips.addPath(curve);
  else if(misses&&(misses[a]||misses[b]))guides.addPath(curve)
 }
 g.save();g.scale(3,3);g.lineCap=g.lineJoin='round';
 g.strokeStyle='rgba(49,48,63,.54)';g.lineWidth=.76;g.stroke(guides);
 g.strokeStyle='#080808';g.lineWidth=.78;g.stroke(tips);
 g.restore()
}

// Keep one shared coverage mask for the two pigments. Independent canvas
// clips would leave a white hairline between two antialiased opaque fills.
// The original touch IDs, pen clipping, coverage and saved PNG stay exact.
function inkSeams(v,labels,k,lines){
 if(!v?.splits)return null;
 if(labels?.length!==384*384)throw Error('map');
 let maxRadius=2,curveIndex=0;
 const cells=new Map(),scratch=canvas(1);
 const mask=scratch.getContext('2d',{willReadFrequently:true});
 function cell(i){
  if(!cells.has(i))cells.set(i,{other:new Uint32Array(k*k),weight:new Uint8Array(k*k)});
  return cells.get(i)
 }
 function add(points,a,b){
  let left=384,top=384,right=0,bottom=0;
  for(const [x,y] of points){
   left=Math.min(x,left);top=Math.min(y,top);right=Math.max(x,right);bottom=Math.max(y,bottom);
   // Reset even straight joins on restore, before the scaled PNG's
   // interpolated colours can show through at an unpainted neighbour.
   for(let j=y-1;j<=y;j++)for(let i=x-1;i<=x;i++){
    if(i<0||i>=384||j<0||j>=384)continue;
    const index=j*384+i,id=labels[index]&127;
    if(id===a||id===b)cell(index)
   }
  }
  const key=v.i+':'+a+':'+b+':'+points[0].join(',');
  const fixed=!v.autoInk&&!!tipCurves[key],motif=v.autoInk?null:motifCurves[key];
  const fix=fixed?tipCurves[key]:motif;
  const curve=labels.curves?.get(curveIndex)||seamCurve(points,fix);
  curveIndex++;
  if(lines&&(k===4||fixed))lines.push({a,b,curve,fixed});
  if(fix){
   for(const cmd of fix)for(let i=0;i<6;i+=2){
    left=Math.min(left,Math.floor(cmd[i]));right=Math.max(right,Math.ceil(cmd[i]));
    top=Math.min(top,Math.floor(cmd[i+1]));bottom=Math.max(bottom,Math.ceil(cmd[i+1]))
   }
  }
  const radius=fix?18:2;
  maxRadius=Math.max(radius,maxRadius);
  if(right===left||bottom===top)return;
  const w=(right-left)*k,h=(bottom-top)*k;
  if(scratch.width<w)scratch.width=w;
  if(scratch.height<h)scratch.height=h;
  mask.setTransform(k,0,0,k,-left*k,-top*k);
  mask.clearRect(left,top,w/k,h/k);
  mask.fill(ribbon(points,curve,motif),'evenodd');
  const data=mask.getImageData(0,0,w,h).data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const weight=data[(y*w+x)*4+3];
   if(!weight)continue;
   const col=left+Math.floor(x/k),row=top+Math.floor(y/k);
   const index=row*384+col,id=labels[index]&127;
   if(id!==a&&id!==b)continue;
   const target=id===a?b:a,p=cell(index),sub=(y%k)*k+x%k;
   if(weight<=p.weight[sub])continue;
   // A bounded search never borrows a colour from an unrelated piece.
   let best=Infinity,source=-1;
   for(let j=Math.max(0,row-radius);j<=Math.min(383,row+radius);j++){
    for(let i=Math.max(0,col-radius);i<=Math.min(383,col+radius);i++){
     const q=j*384+i;
     if((labels[q]&127)!==target)continue;
     const d=(i+.5-left-(x+.5)/k)**2+(j+.5-top-(y+.5)/k)**2;
     if(d<best){best=d;source=q}
    }
   }
   if(source>=0){p.other[sub]=source;p.weight[sub]=weight}
  }
 }
 splitEdges(v,labels,add);
 scratch.width=scratch.height=1;
 // Store only narrow strips along a seam. No second full-size painting.
 const strips=[];
 for(const i of [...cells.keys()].sort((a,b)=>a-b)){
  const x=i%384,y=Math.floor(i/384);
  let row=strips[strips.length-1];
  if(!row||row.y!==y||row.x+row.cells.length!==x){
   row={x,y,cells:[]};strips.push(row)
  }
  row.cells.push(cells.get(i))
 }
 for(const row of strips)row.image=new ImageData(row.cells.length*k,k);
 // Tap the displayed side of the same curve, including after a pinch.
 // Only the active sheet needs a hit lookup, never the album or catalog.
 if(k===4)labels.hit=(i,dx,dy)=>{
  const p=cells.get(i),j=Math.floor(dy*k)*k+Math.floor(dx*k);
  return labels[p&&p.weight[j]>=128?p.other[j]:i]&127
 };
 function blend(g,pix,box){
  for(const {x,y,cells,image} of strips){
   if(box&&(y<box.top||y>box.bottom||x>box.right||x+cells.length<=box.left))continue;
   const out=image.data;
   for(let i=0;i<cells.length;i++){
    const {other,weight}=cells[i],a=4*(y*384+x+i);
    for(let j=0;j<k*k;j++){
     const t=((Math.floor(j/k)*image.width+i*k)+j%k)*4;
     const b=4*other[j],w=weight[j],ca=pix[a+3]*(255-w),cb=pix[b+3]*w;
     const alpha=ca+cb;
     out[t+3]=alpha/255;
     if(alpha){
      for(let c=0;c<3;c++)out[t+c]=(pix[a+c]*ca+pix[b+c]*cb)/alpha
     }
    }
   }
   // putImageData uses backing pixels even if the context is zoomed.
   g.putImageData(image,x*k,y*k)
  }
 }
 blend.radius=maxRadius;
 return blend
}
