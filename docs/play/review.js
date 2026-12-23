'use strict';
// This review edition never writes to the original book. Its four views replay
// the same registered hit map, brush compositor and completion shader.
const study={active:false,index:3,mode:'example',serial:0,chosen:false};
const stages=['색칠 전','색칠 후','입체 보정','3D 원본'];
// Each example changes an accent from the real palette and preserves the other materials.
const accents=[
 ['f64453',6],['8141ab',4],['ffbf27',4],['f64453',6,[4]],
 ['f64453',5],['3364ca',4],['f64453',6],['4f9941',6],
 ['ffbf27',7,[4]],['f64453',5],['f64453',6],['8141ab',4],
 ['f64453',4],['077e87',6],['ffbf27',5],['83cef8',7],
 ['56b7b3',6],['f45e4b',5],['fa6756',6],['e04c3f',5],
 ['6174c7',4],['269378',6],['ee5954',4],['fbc830',6],
 ['6bd0ac',6],['cd99dc',5],['e54338',4],['dba2de',4],
 ['c1d33c',5],['813767',4],['5fa940',4],['d17535',6]
];
function alternatePaint(v){
 const [key,index,regions]=accents[v.story-1]||[v.colors[0].slice(1),4];
 const rgb=colorTriplet('#'+key);
 const distance=c=>colorTriplet(c).reduce((sum,x,i)=>sum+(x-rgb[i])**2,0);
 const pigment=v.colors.reduce((best,c)=>distance(c)<distance(best)?c:best);
 return v.studio.preview.map((c,k)=>c===pigment&&(!regions||regions.includes(k+1))?brights[index]:c)
}
async function studyFrames(v,mode='example',size=768,hash=''){
 const protect=!hash||finishEdition(current,v.i,hash)!==1;
 const [labels,line,original,saved]=await Promise.all([readMap(v).then(x=>regionMap(v,x,protect)),loadLine(v),srcImage(v.im),hash?srcImage(urlFor(hash)):null]);
 const ink=canvas(384),ctx=ink.getContext('2d',{willReadFrequently:true});
 const paints=mode==='other'?alternatePaint(v):v.studio.preview;
 if(saved)ctx.drawImage(saved,0,0,384,384);
 else{
  const sheet=brushSheet(labels,ctx,false,v);
  for(let id=1;id<=v.count;id++)sheet.fill(id,paints[id-1]);
  sheet.paper.width=1
 }
 const pixels=ctx.getImageData(0,0,384,384).data,stats=countZones(v,labels,pixels);
 if(!saved&&stats.covered!==stats.total)throw Error('Missing pigment');
 const result=Array.from({length:4},()=>canvas(size));
 const board=boardLine(v,line,labels);
 compose(result[0],null,board,true,v,labels);
 compose(result[1],ink,board,true,v,labels);
 finishVolume(result[2],v,labels,pixels,original,stats.paper);
 const ref=result[3].getContext('2d',{willReadFrequently:true});
 ref.fillStyle='white';ref.fillRect(0,0,size,size);ref.imageSmoothingQuality='high';
 ref.drawImage(original,0,0,size,size);
 ink.width=1;
 return result
}
function studyHome(){
 study.active=true;screen='study';painting=tracing=null;linkStamp++;currentArt=null;
 if(!current)current=data.list.find(x=>x.id==='story32')||blank('story32','색칠 친구',0,0);
 const serial=++study.serial;
 const v=items[study.index];
 const completed=current.pics[v.i]?.finished;
 const unfinished=hasDraft(v);
 if(study.mode==='mine'&&!completed)study.mode='example';
 const act=(k,s,pressed=false,cls='')=>'<button class="'+cls+'" data-review="'+k+'" aria-pressed="'+pressed+'">'+s+'</button>';
 const left=act('prev',icon('right'),false,'arr prev');
 const right=act('next',icon('right'),false,'arr');
 const tabs=act('simple','쓱쓱 그림책',!v.mode)+act('detail','꼼꼼 그림책',!!v.mode);
 const swatch=act('example','예시 색',study.mode==='example')+act('other','다른 색',study.mode==='other')+(completed?act('mine','내 작품',study.mode==='mine'):'');
 const eyes=v.gaze.length?'<div class="eyeChoice">눈동자<nav aria-label="눈동자">'+act('monoEyes','흑백',!tintedGaze)+act('colorEyes','컬러',tintedGaze)+'</nav></div>':'';
 const panels=stages.map((s,i)=>'<button class="stageArt" data-review="big'+i+'" aria-label="'+s+' 확대"><b>'+s+'</b><span class="drawing"></span></button>').join('');
 const cards=items.filter(t=>t.mode===v.mode).map(t=>
  '<button class="pickArt" data-review="item'+(t.story-1)+'" aria-pressed="'+(t===v)+'"><img src="'+t.thumb+'" alt=""><span>'+esc(t.title)+'</span>'+(current.pics[t.i]?.finished?'<i>★</i>':'')+'</button>').join('');
 view('reviewRoot',
  '<div class="reviewPage"><header><div class="reviewLogo"><i></i>구름마을</div><nav>'+tabs+'</nav>'+act('collection','내 작품',false,'archiveBtn')+'</header>'+
  '<div class="studyMain"><div class="studyHeading"><div class="studyTitle">'+left+'<div><small>'+v.category+'　/　'+v.friend+'　/　'+v.count+'칸</small><h1>'+esc(v.title)+'</h1></div>'+right+'</div>'+
  '<div class="controlPane">'+(!v.mode&&!unfinished?act('trace','한글부터',false,'traceBtn'):'')+act('paint',unfinished?continueLabel(v):completed?'새로 칠하기':'직접 색칠하기',false,'tryBtn')+'</div></div>'+
  '<div class="comparePane">'+panels+'</div>'+
  '<div class="subRow"><nav>'+swatch+'</nav><span>그림을 누르면 크게 볼 수 있어요</span>'+eyes+'</div></div>'+
  '<div class="picker">'+cards+'</div></div><dialog id="closer"><button aria-label="크게 보기 닫기" data-review="close">×</button><strong></strong><div></div></dialog>',false);
 $('.arr.prev').setAttribute('aria-label','이전 그림');$('.arr:not(.prev)').setAttribute('aria-label','다음 그림');
 const wrap=$('.reviewRoot');
 wrap.addEventListener('click',e=>{
  const btn=e.target.closest('[data-review]');
  if(!btn){if(e.target.id==='closer')$('#closer').close();return}
  const key=btn.dataset.review;
  if(key==='close'){$('#closer').close();return}
  if(key.startsWith('big')){
   const i=+key.slice(3),art=$$('.stageArt canvas')[i]?.sourceFrame;if(!art)return;
   const big=canvas(art.width);big.getContext('2d').drawImage(art,0,0);
   $('#closer div').replaceChildren(big);$('#closer strong').textContent=v.title+'  ·  '+stages[i];$('#closer').showModal();return
  }
  if(key==='collection'||key==='trace'||key==='paint'){
   if(readonly||!canSave)return toast('이 브라우저의 저장 공간을 확인해 주세요.');
   if(!data.list.includes(current)){
    current.chosen=true;data.list.push(current);data.empty=false;
    if(!save()){data.list.pop();return}
   }
   if(key==='collection'){study.collection=true;selection=2;chapter=-1;albumPage=0;library(false);return}
   const word=key==='trace'||(unfinished&&!v.mode&&!current.pics[v.i]?.traced),prev=current.pics[v.i],prior=current.older.slice();
   if(completed&&!unfinished){
    if(!keepPrevious(v.i,prev))return;
    current.pics[v.i]=emptyPic()
   }
   const page=current.pics[v.i]??=emptyPic();
   if(word&&page.traced){page.stroke=page.level=0;page.traced=false}
   if(!word)page.traced=true;
   if(!save()){
    current.older=prior;if(prev)current.pics[v.i]=prev;else delete current.pics[v.i];return
   }
   study.chosen=true;
   openPicture(v.i,unfinished);
   return
  }
  if(key==='monoEyes'||key==='colorEyes')tintedGaze=key==='colorEyes';
  else if(['example','other','mine'].includes(key))study.mode=key;
  else{
   if(key==='prev'||key==='next')study.index=(study.index+(key==='prev'?items.length-1:1))%items.length;
   else if(key.startsWith('item'))study.index=Number(key.slice(4));
   else study.index=items.findIndex(t=>t.mode===(key==='simple'?0:1));
   if(study.mode==='mine')study.mode='example'
  }
  studyHome()
 });
 studyFrames(v,study.mode,1152,study.mode==='mine'?completed:'').then(frames=>{
  if(study.serial!==serial||screen!=='study'||!wrap.isConnected)return;
  frames.forEach((frame,i)=>{
   const slot=$$('.drawing')[i],small=canvas(Math.max(220,Math.min(1152,Math.round(slot.clientWidth*devicePixelRatio))));
   const g=small.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(frame,0,0,small.width,small.height);
   small.sourceFrame=frame;slot.append(small)
  });
  wrap.dataset.ready='true'
 }).catch(e=>{console.error(e);if(wrap.isConnected)toast('그림을 불러오지 못했어요.')})
}
function startStudy(){
 if(new URLSearchParams(location.search).get('eyes')==='mono')tintedGaze=false;
 const choice=Number(new URLSearchParams(location.search).get('story'));
 if(Number.isInteger(choice)&&choice>=1&&choice<=items.length)study.index=choice-1;
 studyHome()
}
