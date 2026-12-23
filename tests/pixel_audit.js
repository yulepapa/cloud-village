// Use a dark test colour. On a completed sheet neither black outlines
// nor that colour can increase green beyond 40. Allow for RGB rounding.
async n=>{
 const v=getItem(n),labels=regionMap(v,await(await fetch(v.map)).arrayBuffer());
 const line=boardLine(v,await loadLine(v),labels);
 const ig=canvas(384).getContext('2d',{willReadFrequently:true});
 const sheet=brushSheet(labels,ig,false,v),width=sheet.paper.width;
 const active=new Uint8Array(v.count+1),rows=Array.from(active,()=>[]);
 const col='#dc2858',errors=[];
 if(width!==1536)throw Error('unexpected brush density');
 for(let i=0;i<labels.length;){
  const start=i,id=labels[i];
  do{i++}while(i%384&&labels[i]===id);
  if(!id||id>=128)continue;
  rows[id].push([start%384,(i-1)%384,start/384|0]);
  active[id]=1
 }
 const ids=Array.from(active.keys()).filter(id=>active[id]);
 if(ids.length!==labels.targets)throw Error('unvisited region '+n);
 const display=canvas(width).getContext('2d',{willReadFrequently:true});
 function inspect(stage,layer){
  const fine=layer.paper.getContext('2d').getImageData(0,0,width,width).data;
  display.fillStyle='#fff';display.fillRect(0,0,width,width);
  display.drawImage(layer.paper,0,0);
  display.save();display.scale(width/1152,width/1152);
  drawSeams(display,layer.lines);drawOutline(display,line,paperOutline(line));
  display.restore();
  const screen=display.getImageData(0,0,width,width).data;
  let translucent=0,bright=0,first;
  for(let y=0;y<width;y++)for(let x=0;x<width;x++){
   const id=labels[(y>>2)*384+(x>>2)];
   if(!id||id>=128)continue;
   const j=4*(y*width+x);
   if(fine[j+3]!==255)translucent++;
   if(screen[j+1]>50)bright++;
   if(!first&&(fine[j+3]!==255||screen[j+1]>50))first={id,x,y}
  }
  if(first)errors.push({stage,translucent,bright,first})
 }
 function check(frame,stage){
  const stats=countZones(v,labels,frame.data);
  if(stats.total!==stats.covered||stats.filled!==stats.targets)throw Error('unfinished '+n);
  const before=frame.data.slice();
  const shown=sheet.settle(frame,stats,active,null,false);
  sheet.sync(frame,stats,null,shown);
  inspect(stage,sheet);
  ig.putImageData(frame,0,0);
  const restored=brushSheet(labels,ig,true,v);
  restored.sync(frame,stats);
  inspect(stage+' reopened',restored);
  if(before.some((value,i)=>value!==frame.data[i]))throw Error('save modified '+n);
  restored.paper.width=1;
  return stats.total*16
 }
 for(const id of ids)sheet.fill(id,col);
 const solid=ig.getImageData(0,0,384,384);
 const samples=check(solid,'tap');
 const clear=()=>{
  ig.clearRect(0,0,384,384);
  sheet.paper.getContext('2d').clearRect(0,0,384,384)
 };
 clear();
 // Sweep each piece row by row. Batch the final compositing for speed.
 // Actual pointerup, erasers and partial pieces are covered by fine_gaps.py.
 for(const id of ids){
  const [left,,row]=rows[id][0],x=left+.5,y=row+.5;
  const d={area:id,u:x,v:y,tipX:x,tipY:y,lastx:x,lasty:y,zoom:1.65,
           diameter:10,pen:true,pressure:.48,c:col};
  sheet.begin(d);
  for(const [l,r,y] of rows[id]){
   const [a,b]=y%2?[l,r]:[r,l];
   sheet.stroke(d,a+.47,y+.48,.48,true);
   sheet.stroke(d,b+.51,y+.52,.48,true)
  }
  sheet.end()
 }
 const pen=ig.getImageData(0,0,384,384);
 mendEdges(labels,pen.data,countZones(v,labels,pen.data),active,null);
 check(pen,'pen');
 // A legal save can contain no pigment under the contour and just
 // enough opacity in the mandatory pixels to pass the meter.
 clear();
 for(let i=0;i<labels.length;i++)if(labels[i]){
  solid.data[4*i+3]=labels[i]<128?paintCompleteAlpha:0
 }
 check(solid,'minimum coverage');
 display.canvas.width=sheet.paper.width=1;
 return {n,areas:ids.length,samples,errors}
}
