// Check both the reference-colour identity and a completely different pigment.
async n=>{
 const v=getItem(n),mask=new Uint8Array(await readMap(v)),model=await srcImage(v.im);
 const size=1152,area=size*size,out=canvas(size),ctx=out.getContext('2d',{willReadFrequently:true});
 if(!v.large||Math.min(model.naturalWidth,model.naturalHeight)!==672)throw Error('small reference '+v.i);
 const ids=unpackGeometry(v.large,area),ref=canvas(size),g=ref.getContext('2d',{willReadFrequently:true});
 g.fillStyle='white';g.fillRect(0,0,size,size);g.imageSmoothingQuality='high';g.drawImage(model,0,0,size,size);
 const example=g.getImageData(0,0,size,size).data;
 const colors=[[],...v.studio.preview.map(colorTriplet)];
 const ink=new Uint8ClampedArray(mask.length*4);
 for(let i=0;i<mask.length;i++)if(mask[i])ink.set([...colors[mask[i]],255],4*i);
 const before=ink.slice();
 finishVolume(out,v,mask,ink,model);
 const same=ctx.getImageData(0,0,size,size).data;
 if(!same.every((x,k)=>x===example[k]))throw Error('identity '+n);
 if(!ink.every((x,k)=>x===before[k]))throw Error('ink mutation '+n);
 const altered=new Uint8ClampedArray(ink);
 for(let i=0;i<mask.length;i++)if(mask[i])altered.set([38,103,242,255],4*i);
 finishVolume(out,v,mask,altered,model);
 const result=ctx.getImageData(0,0,size,size).data;
 let changed=0,protectedCount=0,subject=0,blue=0;
 const tones=new Set(),seen=new Set();
 for(let i=0;i<area;i++){
  const a=4*i;
  const different=example[a]!==result[a]||example[a+1]!==result[a+1]||example[a+2]!==result[a+2];
  if(!ids[i]){if(different)throw Error('leak '+n+' at '+i);protectedCount++;continue}
  subject++;
  if(different){changed++;seen.add(ids[i]);tones.add(result[a+2])}
  if(result[a+2]>result[a])blue++;
 }
 if(seen.size!==v.count||changed<subject*.96||blue<subject*.96||tones.size<24)throw Error([n,seen.size,v.count,changed,subject,blue,tones.size].join('/'));
 const tests=new Map(v.studio.links.map(([a,b,c])=>[a*128+b,[a,b,c,[]]]));
 const visible=regionMap(v,mask);
 for(let i=0;i<mask.length;i++){
  if(!mask[i])continue;
  for(let j of [i+1,i+384]){
   const a=Math.min(mask[i],mask[j]),b=Math.max(mask[i],mask[j]),t=tests.get(a*128+b);
   if(t&&visible[i]<128&&visible[j]<128)t[3].push(mask[i]===a?[i,j]:[j,i])
  }
 }
 // Sample the beginning, middle and end of each visible shared boundary.
 // A fixed facial mark cannot be the start of a pen gesture.
 for(const t of tests.values()){
  const pts=t[3];
  if(pts.length<3)throw Error('blocked seam '+[n,t[0],t[1]]);
  t[3]=[pts[0],pts[pts.length>>1],pts.at(-1)]
 }
 const crossings=await checkBorders(n,[...tests.values()]);
 if(crossings!==6*tests.size)throw Error('crossings '+n);
 return {areas:v.count,pixels:area,protectedCount,changed,crossings}
}
