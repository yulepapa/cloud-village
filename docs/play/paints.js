'use strict';
// Keep reference pigments exact, with the most distinct missing basics on page one.
const brights=['#f9576c','#ff9527','#ffdd37','#92ce43','#2bb5a9','#32a8f3','#7762db','#f089c3','#ab6744','#334365'];
const soft=['#901b2d','#ffe0b6','#98f0d2','#adccff','#cda2e9','#614268','#ffbcdf','#e2effa','#eeeeec','#181627'];
const extraInk=['#ff3837','#ff7315','#f4c436','#0da55d','#00849a','#1548d9','#9326c7','#e32c86','#805031','#fff6da','#ffb589','#b2de64','#8fcaeb','#f3a3c1','#d7a3fe','#e3d1ad'];
function artistColors(v){
 const list=Array.from(new Set(v.colors.map(c=>c.toLowerCase())));
 const remaining=brights.filter(c=>!list.includes(c));
 const distance=(a,b)=>{
  const rgb=s=>[1,3,5].map(j=>parseInt(s.slice(j,j+2),16));
  const [r,g,b1]=rgb(a),[x,y,z]=rgb(b);
  return (r-x)**2+1.4*(g-y)**2+(b1-z)**2
 };
 while(list.length<10&&remaining.length){
  const different=remaining.map(a=>Math.min(...list.map(b=>distance(a,b))));
  list.push(...remaining.splice(different.indexOf(Math.max(...different)),1));
 }
 const unique=[...new Set([...list,...remaining,...soft])];
 const target=Math.max(30,Math.ceil(unique.length/10)*10);
 // First page follows the example. Keep every old swatch and the eraser.
 const missing=(v.studio?.extra||[]).filter(c=>!list.includes(c));
 const available=[...new Set([...list,...missing,...remaining,...soft,...extraInk])];
 const all=available.slice(0,Math.max(target,Math.ceil((list.length+missing.length)/10)*10));
 const colors=[...new Set([...(v.studio?.main||[]).filter(c=>all.includes(c)),...all])];
 colors.splice(10,0,null); // keep the eraser independent of the visible page
 return colors
}
function waterDrop(){
 audioOn();
 if(!data.sound||!data.effects||!ctxAudio||document.hidden||sessionPause)return;
 const osc=ctxAudio.createOscillator(),gain=ctxAudio.createGain(),t=ctxAudio.currentTime;
 osc.frequency.setValueAtTime(510,t);osc.frequency.exponentialRampToValueAtTime(980,t+.056);
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.042,t+.009);
 gain.gain.exponentialRampToValueAtTime(.0001,t+.14);
 osc.connect(gain);gain.connect(ctxAudio.destination);osc.start(t);osc.stop(t+.15)
}
function pigmentName(c){
 let [r,g,b]=[1,3,5].map(j=>parseInt(c.slice(j,j+2),16)/255);
 const m=Math.max(r,g,b),d=m-Math.min(r,g,b);
 if(m<.21)return '검정';
 if(d<.075)return m>.94?'하양':'회색';
 const angle=((m===r?(g-b)/d:m===g?(b-r)/d+2:(r-g)/d+4)*60+360)%360;
 if(angle<42&&angle>9&&m<.74)return '갈색';
 if((angle>320||angle<8)&&m>.84&&g>.48)return '분홍';
 const hue=angle<12||angle>=346?'빨강':angle<43?'주황':angle<70?'노랑':angle<96?'연두':angle<161?'초록':angle<187?'청록':angle<252?'파랑':angle<314?'보라':'분홍';
 return (m<.56?'진한 ':d<.38?'연한 ':'')+hue
}
const rubber='<svg class="rubber" viewBox="0 0 48 40" aria-hidden="true"><g transform="rotate(-35 23 20)"><rect x="3" y="8" width="42" height="26" rx="6" fill="#b25468"/><rect x="3" y="5" width="42" height="24" rx="6" fill="#ff94ab"/><path fill="#b3d6f4" d="M20 5h16q9 0 9 7v15q0 7-8 7H20z"/><path fill="#5274b6" d="M20 26h25v2q0 6-7 6H20z"/><path fill="white" d="M16 5h8v24h-8zM8 8h6v3H7z"/><path fill="#d1bcd3" d="M16 29h8v5h-8z"/><path stroke="white" stroke-width="2.4" stroke-linecap="round" d="M28 11h10m-10 5h6"/></g></svg>';
function paintTray(){
 const sizes=['가는 붓','중간 붓','굵은 붓'].map((name,i)=>btn('size-'+i,name,'<i style="height:'+ [.42,.85,1.36][i]+'rem"></i>','lineChoice')).join('');
 return '<div class="rightPalette paper"><div class="stage pigments" role="group" aria-label="물감"></div><div class="colorPages">'+btn('paints-0','이전 색',roundIcon('left'),'flip')+'<span class="pageDots" role="status"></span>'+btn('paints-1','다음 색',roundIcon('right'),'flip')+'</div><div class="sizes">'+sizes+'</div>'+btn('ink-10','지우개',rubber+'지우개','wiper','aria-description="길게 누르면 새로 칠하기를 열어요" title="길게 눌러 새로 칠하기"')+'</div>'
}
// Normal taps still follow the palette's click path. A hold or a drag must
// consume its own release, even when the popup is cancelled before pen-up.
function bindEraser(ready){
 const button=$('.wiper');
 let press=null,skipClick=false;
 function stop(cancelled=true){
  if(!press)return;
  clearTimeout(press.timer);press=null;
  button.classList.remove('holding');
  window.removeEventListener('blur',stop);
  skipClick=!!cancelled
 }
 function moved(e){
  return Math.hypot(e.clientX-press.x,e.clientY-press.y)>12
 }
 button.oncontextmenu=e=>e.preventDefault();
 button.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary||!ready(e.pointerId)){skipClick=true;return}
  skipClick=false;
  button.setPointerCapture(e.pointerId);
  const id=e.pointerId;
  press={id,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
   stop();
   if(ready(id))confirmClear()
  },700)};
  button.classList.add('holding');
  window.addEventListener('blur',stop)
 };
 button.onpointermove=e=>{if(press?.id===e.pointerId&&moved(e))stop()};
 button.onpointerup=e=>{if(press?.id===e.pointerId)stop(moved(e))};
 button.onpointercancel=button.onlostpointercapture=e=>{if(press?.id===e.pointerId)stop()};
 button.onclick=e=>{if(skipClick&&e.detail){e.stopPropagation();e.preventDefault()}};
 button.onkeydown=e=>{
  if((e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))&&ready()){
   e.preventDefault();confirmClear()
  }
 };
 return stop
}
function updateTools(s){
 const erasing=s.choice===10;
 const base=s.colors[s.lastInk];
 $('.rightPalette').style.setProperty('--pigment',base);
 $$('.rightPalette .swatch').forEach(el=>{
  const active=el.dataset.do==='ink-'+s.choice;
  el.setAttribute('aria-pressed',String(active));
  if(active&&!el.firstChild)el.innerHTML=icon('check');
  if(!active&&el.firstChild)el.replaceChildren()
 });
 $('.wiper').setAttribute('aria-pressed',String(erasing));
 $$('.lineChoice').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current.brush)))
}
function setInk(i){
 const s=painting;
 if(!s||!Number.isInteger(i)||i<0||i>=s.colors.length)return;
 s.clearMatch();
 if(i===10&&s.choice===10)i=s.lastInk;
 s.choice=i;
 if(i!==10){s.lastInk=i;waterDrop()}else ding([360],.022);
 updateTools(s);s.idle?.()
}
// The sample may be zoomed, clipped or composited. Sample a tiny neighbourhood
// in source coordinates, avoiding dark lines and neighbouring colour cells.
function sampleColour(img,x,y,labels){
 const u=Math.floor(384*x),v=Math.floor(384*y);
 if(u<0||v<0||u>=384||v>=384)return;
 const id=labels[v*384+u]&127;
 if(!id)return;
 const g=canvas(9).getContext('2d');
 g.fillStyle='white';g.fillRect(0,0,9,9);
 g.drawImage(img,(u-4)*img.naturalWidth/384,(v-4)*img.naturalHeight/384,
  9*img.naturalWidth/384,9*img.naturalHeight/384,0,0,9,9);
 const pixels=g.getImageData(0,0,9,9).data,channels=[[],[],[]];
 for(let i=0;i<81;i++){
  const a=u+i%9-4,b=v+Math.floor(i/9)-4;
  if(a<0||b<0||a>=384||b>=384||labels[b*384+a]!==id)continue;
  for(let k=0;k<3;k++)channels[k].push(pixels[4*i+k])
 }
 if(channels[0].length)return channels.map(c=>c.sort((a,b)=>a-b)[c.length>>1])
}
// Perceptual distance in OKLab keeps pale and shaded colours distinguishable.
function pigmentLab(rgb){
 const [r,g,b]=rgb.map(v=>v<=10?v/3294.6:((v/255+.055)/1.055)**2.4);
 const l=Math.cbrt(.412221*r+.536333*g+.051446*b),m=Math.cbrt(.211903*r+.6807*g+.107397*b),
  s=Math.cbrt(.088302*r+.281719*g+.629979*b);
 return [.210454*l+.793618*m-.004072*s,1.977998*l-2.428592*m+.450594*s,.025904*l+.782772*m-.808676*s]
}
function closestPigment(colors,rgb){
 const target=pigmentLab(rgb);
 let best=Infinity,index=-1;
 colors.forEach((c,i)=>{
  if(!c)return;
  const lab=pigmentLab([1,3,5].map(k=>parseInt(c.slice(k,k+2),16)));
  const distance=lab.reduce((sum,a,k)=>sum+(a-target[k])**2,0);
  if(distance<best){best=distance;index=i}
 });
 return index
}
function detailColour(s,img,id,p){
 let c=s.v.studio?.preview?.[id-1];
 if(!c&&img.complete&&img.naturalWidth){
  const [x,y]=s.v.centers[id-1];
  const q=s.labels[y*384+x]===id?y*384+x:p;
  const rgb=sampleColour(img,(q%384+.5)/384,((q/384|0)+.5)/384,s.labels);
  if(rgb)c=s.colors[closestPigment(s.colors,rgb)]
 }
 return c&&[1,3,5].map(k=>parseInt(c.slice(k,k+2),16))
}
function setupTray(s){
 const total=(s.colors.length-1)/10;
 let found,timer;
 s.clearMatch=()=>{clearTimeout(timer);found?.classList.remove('found');found=null};
 s.findInk=(img,x,y)=>{
  s.clearMatch();
  const owner=s.labels[Math.floor(y*384)*384+Math.floor(x*384)]&127;
  const rgb=s.v.relief&&owner?colorTriplet(s.v.studio.preview[owner-1]):sampleColour(img,x,y,s.labels);
  if(!rgb)return;
  const index=closestPigment(s.colors,rgb);
  if(index<0||!deck.goTo(Math.floor((index>10?index-1:index)/10)))return;
  found=$('.pigments .present [data-do="ink-'+index+'"]');
  found.classList.add('found');
  timer=setTimeout(s.clearMatch,2800)
 };
 $('.pageDots').innerHTML='<i></i>'.repeat(total);
 pager($('.pigments'),total,0,(leaf,page)=>{
  let html='';
  for(let k=0;k<10;k++){
   const n=page*10+k,i=n+(page?1:0),c=s.colors[i];
   html+=btn('ink-'+i,pigmentName(c)+' 물감 '+(n+1),i===s.choice?icon('check'):'','swatch','style="--c:'+c+'" aria-pressed="'+(i===s.choice)+'"')
  }
  leaf.innerHTML=html
 },page=>{
  s.clearMatch();
  s.colorPage=page;
  $('.pageDots').setAttribute('aria-label','물감 '+(page+1)+' / '+total);
  $$('.pageDots i').forEach((dot,i)=>dot.classList.toggle('on',i===page));
  $$('.colorPages .flip').forEach((b,i)=>b.disabled=i===0?page===0:page===total-1);
  s.idle?.()
 });
 s.brush=i=>{if(![0,1,2].includes(i))return;current.brush=i;updateTools(s);s.idle?.();save()};
 updateTools(s)
}
