'use strict';
function storyLine(shape,index,gaze,friend){
 const parsed={};
 for(const [k,d] of Object.entries(shape))parsed[k]=new Path2D(d);
 return {index,gaze,friend,outline:parsed.outline,panels:parsed,curves:new Map(),exposed:new Set()}
}

// The coloured crescents are fixed facial marks, never extra paint cells.
const irisPalette={
 '쫑아':['#89448d','#d284d2'], '보송':['#804387','#d18bc9'],
 '모루':['#207f79','#68d6bd'], '후야':['#b66a25','#ffcb59'],
 '호찌':['#b86a22','#ffd27a'], '콩실':['#b13863','#fa8ba0'],
 '또아':['#267b79','#67d1bf'], '코비':['#1d7879','#69cfbb'],
 '두두':['#365994','#7aa9ec'], '휘리':['#317966','#62ca9d'],
 '꼬빛':['#276693','#83c7ee'], '도담':['#b36c29','#ffcf77']
};

// All measurements use the same 672px coordinates as the protected eye mask.
// A positive offset means the character is watching an object to its right.
// One default for the native studio, gallery, thumbnails and offline book.
// Only the review UI can temporarily switch to monochrome.
let tintedGaze=true;
function drawGaze(g,model){
 const eyes=model.gaze;
 if(!eyes?.length)return;
 g.save();
 const panel=model.panels.eyes;
 g.fillStyle='#322439';g.fill(panel,'evenodd');
 g.clip(panel,'evenodd');
 for(const [i,[x,y,rw,rh,theta,offset]] of eyes.entries()){
  g.save();
  g.translate(x+.5,y+.5);g.rotate(theta*Math.PI/180);
  const small=rw<14;
  const rx=rw-1.75,ry=rh-1.75;
  g.scale(rx,ry);
  function oval(x,y,w,h,color,angle=0){
   g.beginPath();g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fillStyle=color;g.fill()
  }
  oval(0,0,1,1,'#fff');g.clip();
  const dx=offset*.21,k=small ? .91 : .79,dh=.969;
  // Keep the turtle and snail independent of the main character.
  const guest=i>=2;
  oval(dx,.066,k,dh,'#35273b');
  if(tintedGaze){
   const companion=model.index===8?irisPalette['휘리']:['#a16c42','#f5c889'];
   const [mid,base]=guest ? companion : irisPalette[model.friend]||['#ac6d4a','#f5c388'];
   const tone=g.createLinearGradient(0,-.92,0,.9);
   tone.addColorStop(0,'#462b31');tone.addColorStop(.42,'#56323c');
   tone.addColorStop(.77,mid);tone.addColorStop(1,base);
   oval(dx,.074,k-.041,dh-.04,tone);
   const pupil=g.createLinearGradient(0,-.84,0,.37);
   pupil.addColorStop(0,'#7e554d');pupil.addColorStop(.55,'#4d3030');pupil.addColorStop(1,'#38252c');
   oval(dx,-.185,k*.88,dh*.68,pupil)
  }else{
   // On a blank sheet use the same ink and untouched paper as the contours.
   oval(dx,.074,k-.068,dh-.055,'#fff');
   oval(dx,-.14,k*.94,dh*.76,'#322439')
  }
  // The upper lash meets the pupil, leaving only one soft crescent of white.
  g.fillStyle=tintedGaze?'#3a2630':'#322439';
  g.beginPath();g.moveTo(-1.12,.05);g.bezierCurveTo(-.93,-1.13,.84,-1.10,1.10,.03);
  g.lineTo(1.08,-1.19);g.lineTo(-1.16,-1.19);g.fill();
  const light=(guest ? offset : eyes[0][5])<0 ? -1 : 1;
  oval(dx+.235*light,-.358,.303,.274,'#fff',-.28*light);
  if(!small)oval(dx+.46*light,.155,.125,.113,'#fff');
  g.restore()
 }
 g.restore()
}
function drawStoryInk(ctx,model){
 const p=model.panels,col='#322439';
 ctx.save();ctx.scale(1152/672,1152/672);
 ctx.lineJoin=ctx.lineCap='round';ctx.strokeStyle=col;
 ctx.save();ctx.clip(p.outline,'evenodd');
 ctx.lineWidth=3.65;ctx.stroke(p.detail);ctx.restore();
 ctx.lineWidth=5.2;ctx.stroke(p.outline);
 ctx.lineWidth=3.5;ctx.fillStyle='white';ctx.fill(p.nose,'evenodd');ctx.stroke(p.nose);
 ctx.fillStyle=col;ctx.fill(p.dark,'evenodd');ctx.lineWidth=1.7;ctx.stroke(p.dark);ctx.fill(p.mouth,'evenodd');ctx.globalAlpha=.93;ctx.fill(p.cheeks,'evenodd');ctx.globalAlpha=1;
 ctx.fillStyle='#fff';ctx.fill(p.light,'evenodd');
 drawGaze(ctx,model);
 // Small interior pen marks express form but never make extra mandatory cells.
 const accent=p.accent||(penDetail[model.index]&&new Path2D(penDetail[model.index]));
 if(accent){ctx.clip(p.outline,'evenodd');ctx.lineWidth=3.5;ctx.stroke(accent)}
 ctx.restore()
}


const penDetail={
 4:'M418 213Q435 202 449 213 M319 208C330 218 350 209 357 190 M343 218C357 234 405 204 396 169',
 5:'M488 342L492 403M522 338L526 399M554 335L558 394 M161 479h37m-37 12h37',
 13:'M210 382q9-9 23-6 M218 399l17-13 M355 367l11-4',
 19:'M521 502C478 466 501 425 524 425C560 425 553 477 529 475C506 474 511 447 528 454 M226 406q10-5 22-5 M237 415l14-8 M394 341l7-4 M446 225q28 20 63 31 M447 210q42 2 98 24 M443 199l44-11'
};

// A sparse correspondence between subpixels of the fitted ink and the
// original save lattice. Keep only the active sheet in memory.
function storyProjection(v,labels){
 if(!v?.strokeMap)return null;
 if(labels.projection)return labels.projection;
 const bytes=atob(v.strokeMap),dst=[],src=[],active=new Set();
 let offset=0,cursor=0;
 function varint(){
  let n=0;
  for(let shift=0;shift<=21&&offset<bytes.length;shift+=7){
   const byte=bytes.charCodeAt(offset++);
   n|=(byte&127)<<shift;
   if(!(byte&128))return n
  }
  throw Error('Malformed stroke projection')
 }
 while(offset<bytes.length){
  const flags=varint(),span=flags&2?varint()+2:1;
  const code=flags&1?varint():0,d=(code>>>1)^-(code&1);
  const dy=Math.round(d/32),dx=d-32*dy;
  cursor+=flags>>>2;
  if(cursor+span>768*768)throw Error('Stroke projection outside sheet');
  for(let end=cursor+span;cursor<end;cursor++){
   const pos=((cursor/1536|0)+dy)*384+((cursor%768)>>1)+dx;
   if(!labels[pos])throw Error('Missing stroke sample');
   dst.push(cursor);src.push(pos);
   active.add(labels[pos]);active.add(labels[(cursor/1536|0)*384+((cursor%768)>>1)])
  }
 }
 const points=Uint32Array.from(dst),donors=Uint32Array.from(src);
 function lookup(x,y){
  const at=Math.floor(y*2)*768+Math.floor(x*2);
  let a=0,b=points.length-1;
  while(a<=b){
   const mid=(a+b)>>1;
   if(points[mid]===at)return donors[mid];
   if(points[mid]<at)a=mid+1;else b=mid-1
  }
  return -1
 }
 return labels.projection={points,donors,active,lookup}
}

// Apply only displaced border texels over the high-resolution brush.
// The rest of the drawing, its undo stack and progress remain untouched.
function projectedWash(v,labels,base){
 const projection=storyProjection(v,labels);
 if(!projection)return base;
 const {points,donors,active}=projection;
 let tile,ctx,patch,ink,painted=false;
 function draw(g,pix){
  if(base)base(g,pix);
  if(!tile){
   tile=canvas(768);ctx=tile.getContext('2d');patch=ctx.createImageData(768,768);
   ink=new Uint32Array(patch.data.buffer)
  }
  const src=new Uint32Array(pix.buffer,pix.byteOffset,pix.length/4);
  let changed=false;
  for(let i=0;i<points.length;i++){
   const to=points[i],from=donors[i],a=4*from,alpha=pix[a+3];
   let rgb=src[from];
   if(alpha<255){
    // Composite partial pressure and erasures onto the same white paper.
    const white=255-alpha;
    rgb=((255<<24)|((white+Math.round(pix[a+2]*alpha/255))<<16)|
        ((white+Math.round(pix[a+1]*alpha/255))<<8)|(white+Math.round(pix[a]*alpha/255)))>>>0
   }
   if(ink[to]!==rgb){ink[to]=rgb;changed=true}
  }
  if(changed||!painted){ctx.putImageData(patch,0,0);painted=true}
  g.save();g.imageSmoothingEnabled=false;g.drawImage(tile,0,0,384,384);g.restore()
 }
 draw.uses=id=>active.has(id)||!!base?.uses(id);
 return draw
}

function clipStory(g,line,size,x,y,w){
 // Called with an identity transform, inside a saved graphics state.
 g.scale(size/w,size/w);g.translate(-x,-y);
 g.scale(384/672,384/672);g.clip(line.outline,'evenodd');
 g.resetTransform()
}
