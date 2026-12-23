'use strict';
const emptyPic=()=>({stroke:0,level:0,traced:false,ink:'',done:false,finished:''});
let pageSave=0,bookItems=[],maxPage=0,stacks=[],linkStamp=0;
function album(p){
 return [...Object.entries(p.pics).filter(([n,x])=>x.finished).map(([n,x])=>({n:+n,hash:x.finished,old:false,prior:!!x.prior,completed:true,fixedDetails:x.fixedDetails===true})),...p.older].sort((a,b)=>a.n-b.n)
}
function refs(p){return Object.values(p.pics).filter(x=>x.done).length}
// References with paint outside the map use the same compositor as the album.
// The original source, saved PNG and user's selected pigments are untouched.
function renderExample(img,v,labels,line){
 const ink=canvas(384),ctx=ink.getContext('2d'),frame=ctx.createImageData(384,384);
 const colors=[0,...v.studio.preview.map(c=>c?parseInt(c.slice(1),16):0)];
 for(let i=0;i<labels.length;i++){
  const id=labels[i]&127;if(!id)continue;
  const rgb=colors[id],j=4*i;
  frame.data[j]=rgb>>16;frame.data[j+1]=(rgb>>8)&255;
  frame.data[j+2]=rgb&255;frame.data[j+3]=255
 }
 ctx.putImageData(frame,0,0);
 const example=canvas(768);
 compose(example,ink,line,true,v,labels);
 img.src=example.toDataURL();example.width=ink.width=1
}
function compose(c,ink,line,currentEdition,v,labels){
 // Keep simultaneous thumbnails off the WebView's shared accelerated
 // surfaces. Transparent margins must belong to this one saved drawing.
 const g=c.getContext('2d',{willReadFrequently:true});
 g.clearRect(0,0,c.width,c.height);
 g.imageSmoothingQuality='high';
 const full=currentEdition&&c.width===1152,lines=[];
 if(ink&&currentEdition&&(full||v.strokeMap||v.splits||v.gradients||v.holes||hasInkBacking(v))){
  const k=full?3:2,layer=full?c:canvas(384*k),ctx=layer.getContext('2d',{willReadFrequently:true});
  if(!full)ctx.clearRect(0,0,layer.width,layer.height);
  ctx.save();
  if(v.strokeMap)clipStory(ctx,line,layer.width,0,0,384);
  ctx.scale(k,k);ctx.imageSmoothingQuality='high';
  const blend=inkSeams(v,labels,k,lines),wash=projectedWash(v,labels,gradientWash(v,labels));
  drawStoredInk(ctx,ink,(g,pix)=>{
   if(labels){
    const {misses}=countZones(v,labels,pix);
    const shown=displayInk(labels,pix,misses);
    backFinished(g,labels,shown,misses);
    blend?.(g,shown)
   }
   wash?.(g,pix)
  },v.retainBackgroundInk?null:labels);
  ctx.restore();
  if(!full){g.drawImage(layer,0,0,c.width,c.height);layer.width=1}
 }else if(ink)g.drawImage(ink,0,0,c.width,c.height);
 g.save();g.globalCompositeOperation='destination-over';
 g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.restore();
 if(lines.length){
  g.save();g.scale(c.width/1152,c.height/1152);drawSeams(g,lines);g.restore()
 }
 if(currentEdition){
  g.save();g.scale(c.width/1152,c.height/1152);
  drawOutline(g,line,paperOutline(line));g.restore()
 }else{
  g.drawImage(line,0,0,c.width,c.height)
 }
}
// Saved PNGs contain the child's pigments. A 2.0.0 finish also used those
// pigments under the facial accents. Preserve this when viewing it again.
function finishEdition(profile,n,h,work){
 if(!h)return 0;
 const pic=profile?.pics[n];
 const saved=work?.completed===true?work:pic?.finished===h?pic:
  profile?.older.find(t=>t.n===n&&t.hash===h&&t.completed===true);
 return saved?(saved.fixedDetails===true?2:1):0
}
async function miniature(el,n,h,old=false,legacyFile='',prior=false,meter=null,edition=finishEdition(current,n,h)){
 const v=getItem(n);if(!v)return;
 try{
  const latest=!old&&!prior&&!legacyFile;
  const load=latest&&h&&(v.relief||meter||el.width===1152||v.splits||v.gradients||v.holes||hasInkBacking(v));
  const [line,ink,map]=await Promise.all([
   latest?loadLine(v):srcImage(old?'old/'+n+'.png':'prior/'+n+'.webp'),
   legacyFile||h?srcImage(legacyFile||urlFor(h)):null,
   load?readMap(v):null
  ]);
  if(el.isConnected){
   const labels=map&&regionMap(v,map,edition!==1);
   // Derive the card meter from the saved drawing, including pre-upgrade files.
   if(meter&&labels&&ink){
    const g=canvas(384).getContext('2d');
    g.drawImage(ink,0,0,384,384);
    const {amount,total}=countZones(v,labels,g.getImageData(0,0,384,384).data);
    meter.style.width=Math.min(99,100*amount/(255*total))+'%'
   }
   const earned=latest&&v.relief&&!!h&&edition>0;
   if(earned&&labels&&ink&&await finishedView(el,ink,v,labels,true)){
    el.dataset.rendered='volume';return
   }
   compose(el,ink,latest?boardLine(v,line,labels):line,latest,v,labels);el.dataset.rendered='ink'
  }
 }catch{if(el.isConnected)toast('그림을 불러오지 못했어요. 기록은 그대로 두었어요.')}
}
function paintCovers(group,leaf){
 leaf.querySelectorAll('.door .photo').forEach((el,i)=>{
  let p=group[i],c=p.cover;if(!c)return;
  el.classList.add('hasCover');el.insertAdjacentHTML('afterbegin','<canvas width="320" height="320"></canvas>');
  miniature(el.querySelector('canvas'),c.n,c.hash,c.old,'',c.prior,null,finishEdition(p,c.n,c.hash,c))
 })
}
function pool(m,ch){
 return items.filter(v=>v.mode===m&&v.category===cats[m][ch].name)
}
function rememberPage(){
 if(selection<2){current.pages??=[0,0];current.pages[selection]=chapter<0?albumPage:Math.floor(chapter/8);save()}
}
const bookNames=['쓱쓱 그림책','꼼꼼 그림책','내 작품'];
function bookIcon(i){
 const spread='<path d="M16 8Q10 4 2 6v19q8-2 14 1 6-3 14-1V11M16 8v18"/>';
 const symbols=[
  spread+'<path d="M5.6 11h4q0 6-4.2 8m7-9v10m0-5h1.7"/><path d="m19 20 1-5 7-11q1.6-2.4 4 .6l-7.5 12.6Z" fill="currentColor" stroke="none"/>',
  spread+'<path d="M9 12c-3-4-6 1-3 3-3 2 0 7 3 3 3 4 6-1 3-3 3-2 0-7-3-3ZM20 15q0 4-2 5 7 1 6-5ZM21 12Q28 0 30 3q2 2-6 10Z" fill="currentColor" stroke-width="1.4"/>',
  '<path d="M18 6H5q-3 0-3 3v14q0 3 3 3h22q3 0 3-3v-8M3 22l8-9 7 8 4-4 7 7"/><path d="m25 2 2 4 4 .7-3 3 .7 4-3.7-2-4 2 .8-4-3-3 4-.7Z" fill="currentColor" stroke-width="1.3"/>'
 ];
 return '<svg class="bookMark" aria-hidden="true" viewBox="0 0 32 30" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">'+symbols[i]+'</svg>'
}
function hasDraft(v,p=current.pics[v.i]){
 if(!p||p.prior&&v.redrawn)return false;
 if(p.ink)return p.ink!==p.finished;
 return !v.mode&&!!(p.traced||p.stroke||p.level)
}
function continueLabel(v){return !v.mode&&!current.pics[v.i]?.traced?'이어서 쓰기':'이어서 칠하기'}
function books(){
 screen='books';
 const choices=[261,276].map((n,i)=>btn('mode-'+i,bookNames[i],
  '<div class="ribbon"></div><div class="coverArt"><img alt="" src="'+getItem(n).im+'"></div><strong>'+bookNames[i]+'</strong><span>'+(i?'작은 칸 · 바로 색칠해요':'큰 칸 · 한글 쓰고 색칠해요')+'</span>','volume vol'+i)).join('');
 view('chooseBooks',toolbar()+'<h1 class="heading">어떤 그림책을 펼칠까?</h1><div class="bookRow">'+choices+'</div>'+btn('mode-2','내 작품',bookIcon(2)+'내 작품','ticket collection'))
}
const topicName=(m,i)=>cats[m][i].name;
const thumb=v=>v.thumb||'pic/'+v.i+'/small.webp';
// Local to this picture list. Never save a browsing choice on the child's profile.
let browseAll=false;
function scopeSwitch(topic){
 const option=(cmd,label,on)=>btn(cmd,label,icon('check')+esc(label),'scopeChoice','aria-pressed="'+on+'"');
 return '<div class="bookScope" role="group" aria-label="그림 고르기">'+
  option('topicOnly',topic,!browseAll)+option('allPictures','전체',browseAll)+'</div>'
}
function library(enter=true){
 if(study.active&&study.chosen&&['paint','trace'].includes(screen)){
  study.chosen=false;
  if(painting?.celebrating)study.mode='mine';
  studyHome();return
 }
 screen='library';currentArt=null;painting=tracing=null;linkStamp++;
 const m=selection,top=chapter<0&&m!==2,own=m===2;
 const byPicture=new Map(),works=album(current);
 for(const t of works){
  if(!byPicture.has(t.n))byPicture.set(t.n,[]);
  byPicture.get(t.n).push(t)
 }
 stacks=own?works:[];
 const pages=[];
 function collect(ch,all){
  const end=Math.max(1,Math.ceil(all.length/8));
  for(let n=0;n<end;n++)pages.push({ch,n,all,end})
 }
 if(own||top){browseAll=false;collect(-1,own?stacks:cats[m])}
 else if(browseAll)cats[m].forEach((_,c)=>collect(c,pool(m,c)));
 else collect(chapter,pool(m,chapter));
 const start=Math.max(0,pages.findIndex(x=>x.ch===chapter&&x.n===albumPage));
 const tabs=bookNames.map((s,i)=>btn('mode-'+i,s,bookIcon(i)+s,'tab','aria-pressed="'+(i===m)+'"')).join('');
 const title='<div class="libhead">'+btn('me','내 친구 꾸미기',bust(current.face),'facechip')+'<h1 class="heading"></h1></div>';
 view('library '+(top?'topics ':own?'archive ':'sheets ')+(m===1?'senior':''),toolbar()+title+'<div class="tabs">'+tabs+'</div><div class="stage libraryStage"></div><div class="under"></div>',enter,tints(current.hue));
 function drawLeaf(leaf,pos){
  const {n,all}=pages[pos],group=all.slice(n*8,n*8+8);let content='';
  for(const [k,t] of group.entries()){
   const index=n*8+k;
   if(top){
    const list=pool(m,index),wins=list.filter(v=>current.pics[v.i]?.done).length,title=topicName(m,index);
    const sample=(t.samples?.map(getItem)||list.slice(0,3)).map(v=>'<img draggable="false" decoding="async" data-art="'+v.i+'" src="'+thumb(v)+'" alt="">').join('');
    content+=btn('category-'+index,title+' '+list.length+'장','<div class="collage">'+sample+'</div><b>'+title+'</b><small>'+list.length+'장</small>'+(wins?'<span class="score">'+icon('star')+wins+'</span>':''),'bookCard tone'+(index%6));
    continue
   }
   const v=own?getItem(t.n):t,pic=current.pics[v.i],done=pic?.done,title=own&&t.old?'예전 그림':v.title;
   const prior=byPicture.get(v.i)||[],partial=!own&&hasDraft(v,pic);
   const shown=own?t:pic?.ink?{hash:pic.ink,prior:pic.prior}:!partial&&prior[0],hash=shown?.hash;
   const art=hash?'<canvas data-num="'+v.i+'" data-h="'+hash+'" data-old="'+(shown.old?'1':'0')+'" data-prior="'+(shown.prior?'1':'0')+'" width="236" height="236"></canvas>':'<img decoding="async" data-art="'+v.i+'" src="'+thumb(v)+'" alt="">';
   const progress=partial&&v.strokes&&!pic.traced?100*(pic.stroke+pic.level)/v.strokes:0;
   const meter=partial?'<span class="tileMeter"><i style="width:'+progress+'%"></i></span>':'';
   const copies=!own&&prior.length>1;
   const count=copies?'<span class="copies'+(prior.length>99?' many':'')+'">'+(prior.length>99?'99+':prior.length)+'</span>':'';
   const badge=partial?'<i class="inProgress">'+icon('brush')+'</i>'+meter:
    own||done?'<i class="medal">'+icon('star')+'</i>':'';
   content+=btn(own?'see-'+index:'pic-'+v.i,title+(partial?' 이어 하기':done?' 완성':'')+(copies?' 작품 '+prior.length+'장':''),'<div class="sample">'+art+'</div><span class="label" style="font-size:'+Math.min(1.94,16.9/(lengthOf(title.replaceAll(' ',''))+.9))+'rem">'+esc(title)+'</span>'+badge+count,'paper artTile');
  }
  if(!group.length)content=btn('mode-'+current.mode,'그림 고르기',bust(current.face)+'완성한 그림이 여기에 모여요.<span class="ticket green">그림 고르기</span>','blank');
  leaf.innerHTML='<div class="drawings '+(group.length<=4?'few':'')+'">'+content+'</div>';
  leaf.querySelectorAll('img[data-art]').forEach(im=>showSample(im,+im.dataset.art));
  leaf.querySelectorAll('.sample canvas').forEach((el,i)=>{
   const {num,h,old,prior}=el.dataset;
   miniature(el,+num,h,old==='1','',prior==='1',el.closest('button').querySelector('.tileMeter i'),finishEdition(current,+num,h,own?group[i]:null))
  })
 }
 function update(pos,init){
  const {n,ch,all,end}=pages[pos];
  chapter=ch;albumPage=n;bookItems=all;maxPage=end-1;
  const hd=top||own?current.name+'의 그림책':topicName(m,ch);
  const h=$('.libhead h1');h.textContent=hd;h.style.fontSize=Math.min(3.65,44/lengthOf(hd))+'rem';
  const under=own?'내가 그린 그림 '+all.length+'장':'어떤 책을 펼칠까?';
  const recent=getItem(current.last),last=top&&(recent?.mode===m&&hasDraft(recent)?recent:items.find(v=>v.mode===m&&hasDraft(v)));
  const hash=last&&current.pics[last.i].ink;
  const tile=last&&(hash?'<canvas width="144" height="144"></canvas>':'<img alt="" src="'+thumb(last)+'">');
  const control=ch>=0?scopeSwitch(hd):last?btn('resume',continueLabel(last),tile+icon('brush')+continueLabel(last),'ticket green resume','data-n="'+last.i+'"'):'<span class="hint">'+under+'</span>';
  const center=control+(pages.length>1?'<span class="folio" aria-live="polite" aria-label="전체 '+pages.length+'쪽 중 '+(pos+1)+'쪽">'+(pos+1)+' / '+pages.length+'</span>':'');
  $('.under').innerHTML=pages.length>1?btn('older','앞쪽',roundIcon('left'),'ctrl',pos||!own?'':'disabled')+center+btn('more','다음 쪽',roundIcon('right'),'ctrl',pos<pages.length-1||!own?'':'disabled'):center;
  if(hash)miniature($('.resume canvas'),last.i,hash,false,'',current.pics[last.i].prior);
  else if(last)showSample($('.resume img'),last.i);
  if(!init&&m<2){const person=current;person.pages??=[0,0];person.pages[m]=ch<0?n:Math.floor(ch/8);clearTimeout(pageSave);pageSave=setTimeout(function persistPage(){if(deck?.sliding)pageSave=setTimeout(persistPage,220);else if(data.list.includes(person))save()},280)}
 }
 pager($('.libraryStage'),pages.length,start,drawLeaf,update,!top&&!own)
}
function turnPage(dir){deck?.turn(dir)}
function chooseTab(n){
 selection=n;chapter=-1;albumPage=n===2?0:current.pages?.[n]||0;
 if(n<2){current.mode=n;current.chosen=true}save();library(true)
}
function openGroup(i){browseAll=false;chapter=i;albumPage=0;rememberPage();library()}
function leave(){
 if(busy||locked)return;
 if($('#dialog').childElementCount){modalClose?.();return}
 if(screen==='study'){if($('#closer')?.open)$('#closer').close();return}
 if(study.active&&study.collection&&screen==='library'&&chapter<0){study.collection=false;studyHome();return}
 if(screen==='profiles'){showIntro();return}
 if(screen==='books'){profiles();return}
 if(screen==='intro'){if(bridge)bridge.quit();return}
 if(screen==='editor'){draft=null;if(editorFrom==='library')library();else profiles();return}
 if(screen==='library'){
  if(chapter>=0){albumPage=Math.floor(chapter/8);chapter=-1;library()}
  else profiles()
 }else if(screen==='paint'||screen==='trace'){
  if(painting?.drawing?.())painting.pause();
  if(painting&&!persistInk(painting))return;
  if(tracing&&!save())return;
  library()
 }else if(screen==='viewer'){
  const back=historyReturn;
  library(!back);
  if(back)selectPicture(back.n,back.start)
 }
}
function artError(){if(current)library();toast('그림을 열지 못했어요. 다시 눌러 주세요.')}
async function openPicture(n,resume=false){
 let v=getItem(n);if(!v||!current)return;
 let stamp=++linkStamp,owner=current,from=sceneId;currentArt=v;
 let p=current.pics[n]??=emptyPic();
 current.last=n;
 const group=cats[v.mode].findIndex(t=>t.name===v.category),leaf=Math.floor(pool(v.mode,group).indexOf(v)/8);
 if(selection!==v.mode||chapter!==group||albumPage!==leaf){
  selection=current.mode=v.mode;chapter=group;albumPage=leaf;rememberPage()
 }
 try{
  if(!v.mode&&!p.traced)await trace(v,p,stamp);
  else await paint(v,p,stamp,resume)
 }catch(e){if(stamp===linkStamp&&current===owner&&sceneId===from)artError(e);else if(stamp===linkStamp&&current===owner)artError(e)}
}
// The chooser only navigates. Cover/export actions stay in the existing viewer.
function selectPicture(n,start=0){
 const v=getItem(n),draft=hasDraft(v),works=album(current).filter(t=>t.n===n);
 if(!works.length){openPicture(n,draft);return}
 const cards=works.slice(start,start+3).map((t,k)=>btn('work-'+(start+k),'내 그림 '+(start+k+1),
  '<canvas width="320" height="320"></canvas>','historyCard')).join('');
 const browse=(dir,disabled)=>works.length<=3?'':btn(dir,dir==='left'?'앞 작품':'다음 작품',roundIcon(dir),'ctrl',disabled?'disabled':'');
 const resume=draft?btn('continue',continueLabel(v),icon('brush')+continueLabel(v),'ticket green'):'';
 const fresh=btn('fresh','새로 칠하기',icon('add')+'새로 칠하기','ticket'+(draft?'':' green'));
 popup('내가 그린 그림','<div class="historyChoices">'+browse('left',!start)+cards+browse('right',start+3>=works.length)+'</div><div class="bar">'+resume+fresh+'</div>',(cmd,k)=>{
  if(cmd==='left'||cmd==='right'){selectPicture(n,start+(cmd==='right'?3:-3));return}
  closeDialog();
  if(cmd==='work'){stacks=works;viewer(k,true)}
  if(cmd==='fresh')newPage(n);
  if(cmd==='continue')openPicture(n,true)
 },closeDialog,true);
 $$('.historyCard canvas').forEach((el,k)=>{
  const t=works[start+k];miniature(el,n,t.hash,t.old,'',t.prior,null,finishEdition(current,n,t.hash,t))
 })
}
let chosen=null,historyReturn=null;
function viewer(i,scoped=false){
 historyReturn=null;
 screen='viewer';
 view('viewer',toolbar()+'<h1 class="heading"></h1><div class="showcase stage"></div><div class="bar">'+btn('cover','표지로 쓰기',icon('heart')+'표지로 쓰기','ticket green')+btn('export','그림 저장',icon('file')+'그림 저장','ticket')+btn('again','새로 그리기',icon('add')+'새로 그리기','ticket')+'</div>',true,tints(current.hue));
 pager($('.showcase'),stacks.length,i,(leaf,k)=>{
  const t=stacks[k];leaf.innerHTML='<div class="paper mount"><canvas width="1152" height="1152"></canvas></div>';
  miniature(leaf.querySelector('canvas'),t.n,t.hash,t.old,'',t.prior,null,finishEdition(current,t.n,t.hash,t))
 },k=>{
  chosen=stacks[k];
  if(scoped)historyReturn={n:chosen.n,start:Math.floor(k/3)*3};
  else albumPage=Math.floor(k/8);
  $('.viewer .heading').textContent=chosen.old?'예전 그림':getItem(chosen.n).title
 })
}
function keepPrevious(n,p){
 const add=[];
 for(const hash of new Set([p?.finished,p?.ink])){
  if(hash&&!current.older.some(q=>q.hash===hash&&q.n===n))add.push({n,hash,old:false,prior:!!p.prior,completed:hash===p.finished,fixedDetails:p.fixedDetails===true})
 }
 if(current.older.length+add.length>3000){toast('그림책이 가득 찼어요. 보호자와 함께 확인해 주세요.');return false}
 current.older.unshift(...add);return true
}
function newPage(n,keepWord=false){
 const oldAlbum=current.older.slice();let p=current.pics[n],guard=p?.ink||p?.finished;
 if(!keepPrevious(n,p))return;
 let fresh=current.pics[n]=emptyPic();fresh.done=!!p?.done;
 if(keepWord&&p?.traced)fresh.traced=true;
 if(!save(!!guard)){current.older=oldAlbum;if(p)current.pics[n]=p;else delete current.pics[n];return;}
 openPicture(n)
}
function extraActions(cmd,kind,i,target){
 if(cmd==='start'){startBook();return true}
 if(cmd==='effects'){
  if(!data.sound){toast('보호자 설정에서 소리를 켤 수 있어요.');return true}
  data.effects=!data.effects;
  if(!save()){data.effects=!data.effects;return true}
  target.innerHTML=roundIcon(data.effects?'effects':'effectsOff');
  target.setAttribute('aria-pressed',String(data.effects));
  target.setAttribute('aria-label',data.effects?'효과음 끄기':'효과음 켜기');return true
 }
 if(cmd==='parent'){parentMenu();return true}
 if(kind==='category'){openGroup(i);return true}
 if(cmd==='topicOnly'||cmd==='allPictures'){
  const all=cmd==='allPictures';
  if(chapter>=0&&selection<2&&!deck?.sliding&&all!==browseAll){
   browseAll=all;library(false)
  }
  return true
 }
 if(cmd==='resume'){openPicture(+target.dataset.n,true);return true}
 if(cmd==='continueInk'&&painting&&!painting.dirty&&!painting.celebrating){openPicture(painting.v.i,true);return true}
 if(kind==='see'){viewer(i);return true}
 if(cmd==='cover'){const old=current.cover;current.cover={...chosen};if(save())toast('내 그림책 표지가 바뀌었어요!');else current.cover=old;return true}
 if(cmd==='again'){newPage(chosen.n);return true}
 if(cmd==='export'){askDownload();return true}
 return false
}
