'use strict';
// CVP1. Delta-coded pairs in fixed-point source units. Decode only the current
// drawing, never a book-wide vector catalogue at app startup.
function decodePen(bytes){
 const src=new Uint8Array(bytes);
 let i=4;
 function bad(){throw Error('Invalid pen outline')}
 if(src[0]!==67||src[1]!==86||src[2]!==80||src[3]!==1)bad();
 function read(){
  let value=0;
  for(let shift=0;shift<=21&&i<src.length;shift+=7){
   const b=src[i++];value|=(b&127)<<shift;
   if(!(b&128))return value
  }
  bad()
 }
 const bits=read();if(bits!==7&&bits!==15)bad();
 const unit=1<<bits;
 function step(){const z=read();return (z>>>1)^-(z&1)}
 function part(path){
  let x=step(),y=step();
  path.moveTo(x/unit,y/unit);
  for(let j=read();j>0;j--){
   const op=read(),a=(x+=step())/unit,b=(y+=step())/unit;
   if(op===1)path.lineTo(a,b);
   else if(op===2)path.quadraticCurveTo(a,b,(x+=step())/unit,(y+=step())/unit);
   else if(op===3)path.bezierCurveTo(a,b,(x+=step())/unit,(y+=step())/unit,(x+=step())/unit,(y+=step())/unit);
   else bad()
  }
  if(read())path.closePath()
 }
 const outline=new Path2D(),curves=new Map(),exposed=new Set();
 for(let j=read();j>0;j--)part(outline);
 for(let j=read();j>0;j--){
  const k=read(),path=new Path2D();part(path);curves.set(k,path)
 }
 let pixel=0;
 for(let j=read();j>0;j--){
  pixel+=read();if(pixel>=384*384)bad();exposed.add(pixel)
 }
 if(i!==src.length)bad();
 return {outline,curves,exposed}
}

async function loadLine(v){
 if(v.relief)return modelLine(v);
 if(!v.pen)return srcImage(v.line);
 const response=await fetch(v.pen);
 if(!response.ok)throw Error('Missing pen outline');
 return decodePen(await response.arrayBuffer())
}

function boardLine(v,source,labels){
 if(!source.outline)return reviewedLine(v,source,labels);
 if(labels){
  labels.curves=source.curves;
  if(source.exposed.size)labels.exposed=source.exposed
 }
 return source
}

// Supersample the cached ink after zooming, never the live brush layer.
// Four pixels of bleed keep antialiasing continuous across tile boundaries.
function smoothEdges(edge,size,render,work=canvas(1)){
 const step=Math.ceil(size/2),side=(step+8)*2;
 if(work.width!==side)work.width=work.height=side;
 const g=work.getContext('2d');
 edge.imageSmoothingQuality='low';
 for(let y=0;y<size;y+=step)for(let x=0;x<size;x+=step){
  const w=Math.min(step,size-x),h=Math.min(step,size-y);
  g.resetTransform();g.clearRect(0,0,work.width,work.height);
  g.setTransform(2,0,0,2,8-2*x,8-2*y);
  render(g);
  edge.drawImage(work,8,8,w*2,h*2,x,y,w,h)
 }
}
