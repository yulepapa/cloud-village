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
 for(let i=0;i<mask.length;i++){
  if(!mask[i])continue;
  for(let j of [i+1,i+384]){
   const a=Math.min(mask[i],mask[j]),b=Math.max(mask[i],mask[j]),t=tests.get(a*128+b);
   if(t&&!t[3].length)t[3].push(mask[i]===a?[i,j]:[j,i])
  }
 }
 for(const t of tests.values())if(!t[3].length)throw Error('no contact '+n);
 const crossings=await checkBorders(n,[...tests.values()]);
 if(crossings!==2*tests.size)throw Error('crossings '+n);
 return {areas:v.count,pixels:area,protectedCount,changed,crossings}
}
