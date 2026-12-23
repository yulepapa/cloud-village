async function checkBorders(n,tests){
 const v=getItem(n),labels=regionMap(v,await (await fetch(v.map)).arrayBuffer());
 const colours=artistColors(v),seen=new Set();
 const forbidden=new Set([0,...(v.studio?.white||[]),...(v.gradients||[]).flatMap(g=>g.ids)]);
 if(!tests.length)return 0;
 const buf=canvas(384),ig=buf.getContext('2d',{willReadFrequently:true});
 const frame=ig.getImageData(0,0,384,384),sheet=brushSheet(labels,ig,false,v);
 let count=0;
 for(const [a,b,c,paths] of tests){
  const fail=(msg,...info)=>{throw Error([msg,n,a,b,...info].join('/'))};
  if(seen.has(a*128+b)||forbidden.has(a)||forbidden.has(b)||!colours.includes(c))fail('metadata');
  seen.add(a*128+b);
  const similar=colours.find(x=>x&&x!==c&&[1,3,5].every(k=>
   Math.abs(parseInt(x.slice(k,k+2),16)-parseInt(c.slice(k,k+2),16))<=4));
  for(let j=0;j<paths.length;j++)for(const direction of [0,1]){
   const p=paths[j][direction],q=paths[j][1-direction],x=p%384+.5,y=(p/384|0)+.5;
   const u=q%384+.5,w=(q/384|0)+.5;
   const d={u:x,v:y,tipX:x,tipY:y,lastx:x,lasty:y,area:labels[p],c,pressure:.6,pen:true,diameter:10};
   ig.clearRect(0,0,384,384);
   sheet.begin(d,frame);sheet.stroke(d,u,w,.6,true);sheet.end();
   if(!ig.getImageData(x,y,1,1).data[3]||!ig.getImageData(u,w,1,1).data[3])fail('incomplete',p,q);
   count++;
   if(j)continue;
   const pix=ig.getImageData(0,0,384,384).data;
   for(let i=0;i<labels.length;i++)if(pix[i*4+3]&&(labels[i]&127)!==a&&(labels[i]&127)!==b)fail('spill');
   // For every linked pair, traverse the same edge slowly in both
   // directions on an already painted sheet. Then lift and try again.
   for(let pass=0;pass<2;pass++){
    const repeat={u:x,v:y,tipX:x,tipY:y,lastx:x,lasty:y,area:labels[p],c,pressure:.6,pen:true,diameter:10};
    sheet.begin(repeat,ig.getImageData(0,0,384,384));
    const steps=Math.ceil(Math.hypot(u-x,w-y)*6);
    for(let k=1;k<=steps;k++){
     const t=k/steps;
     sheet.stroke(repeat,x+(u-x)*t,y+(w-y)*t,.6,k===steps)
    }
    if(!repeat.visited?.has(labels[q]))fail('repeat crossing',p,q,pass);
    sheet.stroke(repeat,x,y,.6,true);
    sheet.end()
   }
   if(similar){
    ig.clearRect(0,0,384,384);
    sheet.fill(labels[q],similar);
    Object.assign(d,{tipX:x,tipY:y,lastx:x,lasty:y});
    sheet.begin(d,ig.getImageData(0,0,384,384));
    sheet.stroke(d,u,w,.6,true);sheet.end();
    if(d.visited.has(labels[q]))fail('similar pigment lost')
   }
  }
 }
 sheet.paper.width=1;
 return count
}
