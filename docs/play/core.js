"use strict";
const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)];
const root=$('#root'),key='cloudvillage.story32.95',bridge=window.Village;
const icons={
 add:'<path d="M12 4v16M4 12h16"/>',
 right:'<path d="m9 4 8 8-8 8"/>',
 pencil:'<path d="m3 21 5-1.1L21 7c1.9-1.9-2.1-5.9-4-4L4.1 16Z" fill="currentColor"/><path d="m14.2 6 3.9 3.9M5.4 15.8l2.8 2.8" stroke="#fff5db" stroke-width="1.4"/>',
 sound:'<path fill="currentColor" d="M3 9v6h4l5 4V5L7 9Z"/><path d="M16 8.5q3 3.5 0 7M19 5.4q6 6.6 0 13.2"/>',
 muted:'<path fill="currentColor" d="M3 9v6h4l5 4V5L7 9Z"/><path d="m16 9 6 6m0-6-6 6"/>',
 moon:'<path d="M19 17A9 9 0 0 1 8 4a9.5 9.5 0 1 0 11 13Z" fill="currentColor"/><path d="M17.2 3v6M14.2 6h6" stroke="#ef9e16"/><circle cx="21" cy="12" r=".65" fill="#f6b92f" stroke="#ef9e16"/>',
 check:'<path d="m4 12 5 5L20 6" stroke-width="4"/>',
 dice:'<g transform="rotate(12 12 12)"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1m4 4h.1m4 4h.1m0-8h.1M8 16h.1" stroke-width="3.2"/></g>',
 star:'<path d="M11 3q1-2 2 0l2.3 4.8 5.4.8q2.2.4.6 2l-4 3.8 1 5.6q.3 2.2-1.6 1.1L12 18.5 7.1 21q-1.8 1-1.4-1.2l.9-5.4-4-3.9q-1.6-1.6.7-1.9l5.3-.8Z" fill="currentColor"/>',
 color:'<path d="M12 2a10 10 0 0 0 0 20h1.5c2.6 0 2.5-3 1.3-4.3-1.5-1.6.2-3.6 2.3-3.6h1.3c3.1 0 4.3-2.8 3-5.7A10.6 10.6 0 0 0 12 2Z"/><path d="M7 9h.1M12 6.7h.1M17 9h.1m-11.2 5h.1" stroke-width="3.25"/>',
 eraser:'<path d="m3 13 9-10q1-1 2 0l7 6q1.5 1 .1 2.5L13 21H9l-6-5q-1.5-1.5 0-3Z"/><path d="m7 9.5 10 8M12 21h9"/>',
 play:'<path fill="currentColor" d="M6 3v18l14-9Z"/>',
 replay:'<path d="M5 9a8 8 0 1 1 0 7M4 3v7h7"/>'
};
const icon=(k)=>'<svg aria-hidden="true" class="'+k+'" viewBox="0 0 24 24" stroke-width="'+(k==='right'?3.5:2.25)+'" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="currentColor">'+icons[k]+'</svg>';
const hues=[
 ['민트','#00685e','#a4ebd8','#4ac1b1','#d7f9e9','#049a88'],
 ['보라','#603792','#e6c6ff','#ae8de3','#f3e2ff','#865dba'],
 ['하늘','#165892','#a7e2ff','#5caaed','#d8f2ff','#3186ce'],
 ['분홍','#ab3f68','#ffd1e5','#fc8eb7','#ffe6ee','#d05883'],
 ['노랑','#975014','#ffe99a','#efad43','#fff2cb','#c17821'],
 ['연두','#366421','#dbf7a3','#92c652','#edffcf','#579332']
];
const faces=FRIENDS.map(f=>f.name+' · '+f.animal),nicknames=['보리','구름','햇살','송이','초롱','노을','새봄','여름','뭉치','초코','포도','도담','반짝','우주','달이','솜이','모모','콩이','나비','하늘','이슬','다람','쫑쫑','토리','단풍','새싹','도토리','산들','포근','물결','단비','몽글'];
const blank=(id,name,face,hue,mode=0)=>({id,name,face,hue,mode,pics:{},older:[],cover:null,help:true,sky:0,brush:1});
let albumPage=0,page=0,screen='',current=null,draft=null,selection=0,canSave=true,items=illustrations,currentArt=null,editorFrom='',fadeTimer,ctxAudio,spoken=false,sceneId=0,locked=false;
const getItem=n=>items.find(v=>v.i===+n);
function tints(h){
 const [name,deep,light,pop,pale,mid]=hues[h];
 return '--light:'+light+';--pop:'+pop+';--pale:'+pale+';--deep:'+deep+';--mid:'+mid;
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const norm=s=>s.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim();
const graphemes=s=>typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('ko',{granularity:'grapheme'}).segment(s),v=>v.segment):Array.from(s);
const lengthOf=s=>graphemes(s).length;
const id=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
function toast(s,ms=1850){const box=$('#toast');box.textContent=s;box.classList.add('on');clearTimeout(fadeTimer);fadeTimer=setTimeout(()=>box.classList.remove('on'),ms)}
function bust(k){return '<span class="bust" aria-hidden="true" style="background-image:url(cast/'+FRIENDS[k].id+'.webp)"></span>'}
function photo(face){return '<div class="photo">'+[[12,19,6],[81,65,8],[21,76,4],[70,15,5],[42,45,5]].map(([x,y,w],i)=>'<i class="spark" style="left:'+x+'%;top:'+y+'%;width:'+w+'%;animation-delay:-'+i*.41+'s"></i>').join('')+'<span class="portrait">'+bust(face)+'</span></div>'}
function btn(act,label,body,cls='ctrl',extra=''){return '<button type="button" aria-label="'+esc(label)+'" class="'+cls+'" data-do="'+act+'" '+extra+'>'+body+'</button>'}
Object.assign(icons,{
 brush:'<path d="M9 14C11 9 18 1 21 3s-6 11-9 12M12 16c0 5-5 6-10 5 4-1 1-6 6-7q2 0 4 2Z"/>',
 tune:'<path d="M9 17V6l11-3v12M9 9l11-3M9 17a3.5 2.7 0 1 1-7 0a3.5 2.7 0 1 1 7 0M20 15a3.5 2.7 0 1 1-7 0a3.5 2.7 0 1 1 7 0"/>',
 talk:'<path d="M6 17H5Q2 17 2 13V8Q2 4 7 4H17Q22 4 22 9V12Q22 17 17 17H11L6 21ZM8 10v1M12 8v5M16 10v1"/>',
 bin:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
 folder:'<path d="M2 6q0-2 2-2h6l3 3h7q2 0 2 2v9q0 2-2 2H4q-2 0-2-2ZM2 10h20"/>',
 person:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2C4 12 20 12 20 19v2"/>',
 padlock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
 bulb:'<path d="M9 17c0-2-4-3.5-4-8a7 7 0 1 1 14 0c0 4.5-4 6-4 8ZM10 21h4M12 13v-2l2-2"/>'
});
// The button always illustrates the next scene. Old day/night preferences
// still supply the initial scene until the child chooses a new one.
const scenery={
 day:{next:'night',glyph:'sun',label:'햇살 마을'},
 night:{next:'christmas',glyph:'moon',label:'별빛 마을'},
 christmas:{next:'day',glyph:'tree',label:'눈 내리는 크리스마스 마을'}
};
function activeSky(){
 const selected=current?.theme??data.theme;
 if(selected)return selected;
 if(current&&screen==='paint'){
  if(current.paintSky)return current.paintSky==='blossom'?'day':current.paintSky;
  if(currentArt?.mode)return current.sky===0?'night':'day'
 }
 if(current&&['library','viewer'].includes(screen)){
  const m=selection===2?current.mode:selection;
  return (current.nights?.[m]??(m===1||data.dark))?'night':'day'
 }
 return data.dark?'night':'day'
}
function nextScene(){return scenery[scenery[activeSky()].next]}
function themeBtn(){
 const next=nextScene();
 return btn('theme',next.label+'로 바꾸기',roundIcon(next.glyph),'ctrl')
}
function setTheme(){document.body.dataset.sky=activeSky()}
function switchTheme(button){
 const owner=current||data,previous=owner.theme;
 owner.theme=scenery[activeSky()].next;
 if(!save()){owner.theme=previous;return}
 setTheme();
 const next=nextScene();
 button.setAttribute('aria-label',next.label+'로 바꾸기');
 button.innerHTML=roundIcon(next.glyph);
 ding([587])
}
function toolbar(back=true){
 const first=back?btn('back','뒤로',roundIcon('back')):btn('parent','보호자 설정',roundIcon('gear'),'ctrl family');
 const tools=screen==='paint'
  ?btn('undo','한 번 되돌리기',roundIcon('undo'),'ctrl','disabled')+
   btn('swapHand','왼손 모드',roundIcon('swap'),'ctrl handSwitch')
  :'';
 return '<div class="toolbar">'+first+'<div class="tools">'+tools+themeBtn()+'</div></div>'
}
let releaseBoard=null;
const sceneNames=['','intro','profiles','editor','books','library','viewer','trace','paint'];
function reportScreen(){
 releaseBoard?.();releaseBoard=null;
 try{bridge?.markScreen?.(sceneNames.indexOf(screen))}catch{}
}
function view(cls,inner,enter=true,style=''){
 reportScreen();
 setTheme();deck?.dispose();deck=null;++sceneId;locked=false;root.inert=false;silence();$('#party').innerHTML='';document.body.classList.remove('keyboard');
 root.innerHTML='<main class="screen '+cls+(enter?' enter':'')+'" style="'+style+'">'+inner+'</main>';
}
function sizeName(name){return Math.min(.134,.62/Math.max(2,lengthOf(name)))}
function profiles(enter=true){
 screen='profiles';chapter=-1;linkStamp++;current=null;draft=null;currentArt=null;albumPage=0;
 if(!data.list.length){
  const welcome='<span class="heading">첫 친구를 만들어 봐요</span>'+bust(2)+'<span class="hint">화면을 톡 눌러요</span>';
  view('profiles',toolbar(false)+btn('new','첫 친구 만들기',welcome,'firstFriend'),enter);
  simpleTap($('.firstFriend'),()=>chooseAction('new'));
  return
 }
 const total=Math.max(1,Math.ceil(data.list.length/4));page=Math.min(Math.max(0,page),total-1);
 view('profiles',toolbar(false)+'<h1 class="heading">누가 그릴까요?</h1><div class="shelf stage"></div><div class="pages"></div>',enter);
 pager($('.shelf'),total,page,(leaf,pos)=>{
 const group=data.list.slice(pos*4,pos*4+4);
 const cards=group.map((p,i)=>{
  const n=i+pos*4;
  return '<div class="profile" style="'+tints(p.hue)+';animation-delay:'+i*.047+'s">'+btn('open-'+n,p.name+' 그림책 열기',photo(p.face)+'<span class="nameplate"><b style="--t:'+sizeName(p.name)+'">'+esc(p.name)+'</b><span class="go">'+roundIcon('forward')+'</span></span>','door')+btn('edit-'+n,p.name+' 꾸미기',roundIcon('pencil'),'ctrl edit')+'</div>';
 }).join('');
 leaf.innerHTML='<div class="shelfGroup n'+group.length+'">'+cards+'</div>';
 paintCovers(group,leaf)
 },pos=>{
 page=pos;
 $('.pages').innerHTML=(total>1?btn('prev','앞 친구들',roundIcon('left'),'ctrl',pos===0?'disabled':''):'')+btn('new','새 친구 만들기','<strong>'+icon('add')+'</strong>새 친구 만들기','ticket add')+(total>1?btn('next','다음 친구들',roundIcon('right'),'ctrl',pos===total-1?'disabled':''):'')
 })
}
function pickName(exclude){
 const available=nicknames.filter(n=>n!==exclude&&!data.list.some(p=>p.name===n));
 if(available.length)return available[Math.floor(Math.random()*available.length)];
 for(let j=1;;j++){let n='친구'+j;if(n!==exclude&&!data.list.some(p=>p.name===n))return n}
}
function editor(pos=-1){
 editorFrom=screen;screen='editor';
 let p=data.list[pos];let face=faces.findIndex((x,i)=>!data.list.some(p=>p.face===i));if(face<0)face=data.list.length%faces.length;
 draft=p?{...p}:blank(id(),data.list.some(p=>p.name===FRIENDS[face].name)?pickName():FRIENDS[face].name,face,face%6);
 const form='<div id="createEditor" class="paper"><div class="previewCol"><div id="live">'+photo(draft.face)+'</div><h2><label for="name">내 별명</label></h2><div class="entry"><input id="name" value="'+esc(draft.name)+'" placeholder="좋아하는 별명을 적어요" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="36" enterkeyhint="done">'+btn('dice','별명 뽑기',icon('dice'),'dice')+'</div>'+btn('save','완료',icon('check')+'완료','ticket green save')+'</div><div class="pickerCol"><h2>캐릭터</h2><div class="faces" role="group" aria-label="캐릭터 고르기"></div><h2>내 색깔</h2><div class="tints" role="group" aria-label="배경색 고르기"></div></div></div>';
 view('editor',toolbar()+'<h1 class="heading">'+(p?'내 친구 꾸미기':'새 친구 만들기')+'</h1>'+form,true,tints(draft.hue));paintEditor();
 const field=$('#name');field.addEventListener('focus',()=>{field.select();document.body.classList.add('keyboard')});
 $('.editor').addEventListener('pointerdown',e=>{
  if(document.activeElement===field&&!e.target.closest('button,input,label'))field.blur()
 });
 field.addEventListener('blur',()=>{document.body.classList.remove('keyboard')});
 field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();field.blur();applyDraft()}});
}
function paintEditor(){
 $('.editor').style.cssText=tints(draft.hue);$('#live').innerHTML=photo(draft.face);
 $('.faces').innerHTML=faces.map((s,i)=>btn('face-'+i,s,bust(i)+(draft.face===i?'<span class="pickMark">'+icon('check')+'</span>':''),'face','aria-pressed="'+(draft.face===i)+'"')).join('');
 $('.tints').innerHTML=hues.map((c,i)=>btn('tint-'+i,c[0],draft.hue===i?icon('check'):'','colorChoice','style="'+tints(i)+'" aria-pressed="'+(draft.hue===i)+'"')).join('');
}
function applyDraft(){
 if(!draft)return;let n=norm($('#name').value);
 if(!n){toast('친구의 별명을 지어 주세요.');$('#name').focus();return}
 if(n!==data.list.find(p=>p.id===draft.id)?.name&&(/@/.test(n.normalize('NFKC'))||n.normalize('NFKC').replace(/\D/g,'').length>=7)){
  toast('연락처 대신 좋아하는 별명을 적어요.');$('#name').focus();return
 }
 if(lengthOf(n)>8){toast('별명은 여덟 글자까지 쓸 수 있어요.');$('#name').focus();return}
 if(data.list.some(p=>p.name.toLocaleLowerCase()===n.toLocaleLowerCase()&&p.id!==draft.id)){toast('이미 있는 별명이에요. 다른 별명을 골라요.');$('#name').focus();return}
 const original=data.list.slice(),was=current;draft.name=n;let i=data.list.findIndex(p=>p.id===draft.id);
 if(i<0){i=data.list.length;data.list.push(draft)}else data.list[i]=draft;
 current=data.list[i];page=Math.floor(i/4);if(!save()){data.list=original;current=was;return}ding([523,659,784,1046]);draft=null;
 if(editorFrom==='profiles'&&!original.length){selection=current.mode;books()}
 else if(editorFrom==='library')library();else profiles();
}
icons.gear='<path d="M9 2h6l.6 2.9 2 1.2 2.7-.8 2.6 4.6-2.2 1.9v1.8l2 1.9-2.8 4.1-2.6-.8-1.9.9L15 22H9l-.5-2.7-1.8-1-2.9.8-2.6-4.4 2.1-1.8v-2l-2-1.7L4 5l2.5.9L8.4 5Z"/><circle cx="12" cy="12" r="3.5"/>';
icons.book='<path d="M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1ZM12 6v14"/>';
icons.file='<path d="M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5"/>';
icons.heart='<path d="M12 21C5 16 2 12 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 4-4 8-10 13Z" fill="currentColor"/>';
icons.ink='<path d="M6 19 15 5c2-4 7-3 6 0L10 18Z"/><path d="M9 16c-6-2-4 5-7 5 6 1 8-1 7-5Z" fill="currentColor"/>';
icons.drop='<path d="M12 2S4 11 4 15a8 8 0 1 0 16 0c0-4-8-13-8-13Z" fill="currentColor"/>';
icons.help='<path d="m12 2 2.8 6.8L22 12l-7.2 2.6L12 22 9 15l-7-3 7-3Z" fill="#ffcc52"/>';
let data={paperVersion:120,schema:95,trash:[],list:[],empty:true,theme:'christmas',sound:true,music:false,effects:true,voice:true,dark:false,imported:[]};
let chapter=-1,painting=null,tracing=null,readonly=false,busy=false,legacy=[],sessionPause=false;
const validHash=h=>typeof h==='string'&&/^[0-9a-f]{64}$/.test(h);
const pageRef=x=>x&&getItem(x.n)&&Number.isInteger(x.n)&&validHash(x.hash)&&typeof x.old==='boolean'&&(!x.old||getItem(x.n).changed);
const validTheme=t=>t===undefined||Object.keys(scenery).includes(t);
function checked(raw){
 const d=JSON.parse(raw),ok=b=>{if(!b)throw Error('invalid book')};
 ok(d.schema===95&&Array.isArray(d.list)&&d.list.length<=16&&Array.isArray(d.imported)&&d.imported.every(m=>m===0||m===1));
 ['music','voice','effects','dark','sound'].forEach(k=>ok(typeof d[k]==='boolean'));
 ok(validTheme(d.theme));
 ok(d.song===undefined||[0,1,2].includes(d.song));
 if(d.trash===undefined)d.trash=[];
 ok(Array.isArray(d.trash)&&(d.list.length+d.trash.length>0||d.empty===true));
 let seen=new Set(),names=new Set();
 for(const p of [...d.list,...d.trash]){
  ok(typeof p.id==='string'&&/^[a-z0-9-]{1,55}$/i.test(p.id)&&!seen.has(p.id)&&typeof p.name==='string'&&p.name===norm(p.name)&&lengthOf(p.name)>0&&lengthOf(p.name)<=8&&(!d.list.includes(p)||!names.has(p.name.toLowerCase())));
  seen.add(p.id);names.add(p.name.toLowerCase());
  ok(Number.isInteger(p.face)&&!!faces[p.face]&&Number.isInteger(p.hue)&&!!hues[p.hue]&&[0,1].includes(p.mode)&&typeof p.help==='boolean'&&[0,1,2].includes(p.brush)&&[0,1,2].includes(p.sky));
  ok(p.pics&&typeof p.pics==='object'&&!Array.isArray(p.pics)&&Array.isArray(p.older)&&p.older.length<=3000&&p.older.every(pageRef)&&(!p.cover||pageRef(p.cover)));
  ok(!p.nights||Array.isArray(p.nights)&&p.nights.length===2&&p.nights.every(x=>typeof x==='boolean'||x===null));
  ok(p.chosen===undefined||typeof p.chosen==="boolean");
  ok(validTheme(p.theme));
  ok(p.paintSky===undefined||['blossom','night','christmas'].includes(p.paintSky));
  ok(p.leftHanded===undefined||typeof p.leftHanded==='boolean');
  ok(!p.pages||Array.isArray(p.pages)&&p.pages.length===2&&p.pages.every(a=>a===0||a===1));
  ok(!p.last||Number.isInteger(p.last)&&!!getItem(p.last));
  if(!d.paperVersion){
   for(const t of p.older)if(!t.old)t.prior=true;
   if(p.cover&&!p.cover.old)p.cover.prior=true
  }
  for(let [n,x] of Object.entries(p.pics)){
   let v=getItem(n);ok(v&&n===String(v.i)&&typeof x==='object'&&x&&Number.isInteger(x.stroke)&&x.stroke>=0&&x.stroke<=(v.strokes||0)&&Number.isFinite(x.level)&&x.level>=0&&x.level<=1&&typeof x.traced==='boolean'&&typeof x.done==='boolean'&&(!x.ink||validHash(x.ink))&&(!x.finished||validHash(x.finished)));
   if(!d.paperVersion&&(x.ink||x.finished))x.prior=true;
   ok(!v.strokes||x.traced||x.stroke<v.strokes)
  }
 }
 d.paperVersion=120;return d
}
// A checkpoint is the last durable revision. The explicit "작업 전으로" slot is
// separate, so normal strokes cannot displace a parent's undo point.
const checkpointKey=key+'-checkpoint',previousKey=key+'-previous',sweepKey=key+'-sweep';
function webCleanup(){
 const keep=new Set();
 for(const k of [key,previousKey,checkpointKey]){
  const raw=localStorage.getItem(k);
  if(!raw)continue;
  checked(raw);
  for(const v of raw.matchAll(/"([a-f0-9]{64})"/g))keep.add('story32-drawing.'+v[1])
 }
 // Do not clear this origin, unrelated keys, other profiles or shared art.
 for(const k of Object.keys(localStorage)){
  if(/^story32-drawing\.[a-f0-9]{64}$/.test(k)&&!keep.has(k))localStorage.removeItem(k)
 }
 localStorage.removeItem(sweepKey)
}
let cleanupPending=false;
function writeWeb(raw,guard,purge){
 const before=localStorage.getItem(key);
 if(purge||cleanupPending){
  // One record contains both the new book and the pending cleanup flag.
  // If writing fails, neither the book nor the undo slots are changed.
  localStorage.setItem(key,JSON.stringify({...JSON.parse(raw),cleanupDue:true}));
  try{
   localStorage.removeItem(previousKey);localStorage.removeItem(checkpointKey);
   webCleanup();delete data.cleanupDue;localStorage.setItem(key,JSON.stringify(data));cleanupPending=false
  }catch{cleanupPending=true;data.cleanupDue=true}
  return
 }
 if(before===raw&&!guard)return;
 const slot=guard?previousKey:checkpointKey;
 const displaced=before?localStorage.getItem(slot):null;
 if(before){
  let good=true;
  try{checked(before)}catch{good=false}
  if(good)localStorage.setItem(slot,before)
 }
 localStorage.setItem(key,raw);
 // Only release an old checkpoint after the new book is durable. Do not
 // sweep another open page's uncommitted PNG, or a drawing used by a cover.
 if(displaced)try{
  const saved=[key,previousKey,checkpointKey].map(k=>localStorage.getItem(k)||'');
  for(const text of saved)if(text)checked(text);
  for(const [,hash] of displaced.matchAll(/"([a-f0-9]{64})"/g)){
   if(!saved.some(text=>text.includes(hash)))localStorage.removeItem('story32-drawing.'+hash)
  }
 }catch{}
}
function save(guard=false,purge=false){
 if(readonly||importingBook)return false;
 try{
  const raw=JSON.stringify(data);
  if(bridge){
   if(!(purge?bridge.removePermanently(raw):bridge.commit(raw,guard)))throw Error('write');
   if(purge)cleanupPending=!!bridge.cleanupPending?.()
  }else writeWeb(raw,guard,purge);
  canSave=true;return true
 }catch{canSave=false;toast('저장 공간을 확인해 주세요. 이 화면에서 다시 저장할 수 있어요.',4300);return false}
}
function loadData(){
 try{
  const raw=bridge?bridge.load(false):localStorage.getItem(key);
  if(raw)data=checked(raw);
  if(!bridge&&raw&&(data.cleanupDue||localStorage.getItem(sweepKey))){
   try{
    localStorage.removeItem(previousKey);localStorage.removeItem(checkpointKey);webCleanup();
    delete data.cleanupDue;localStorage.setItem(key,JSON.stringify(data));cleanupPending=false
   }
   catch{cleanupPending=true}
  }
 }catch{readonly=true}
}
let legacyChecked=false;
function loadLegacy(){
 if(!bridge||legacyChecked)return;
 legacyChecked=true;
 try{
  const list=JSON.parse(bridge.legacy()||'[]');
  legacy=list.filter(x=>getItem(x?.n))
 }catch{legacy=null}
}
function srcImage(src){const im=new Image();im.src=src;return im.decode().then(()=>im)}
function canvas(w,h=w){const el=document.createElement('canvas');el.width=w;el.height=h;return el}
const urlFor=h=>bridge?'draw/'+h+'.png':localStorage.getItem('story32-drawing.'+h);
function snapshot(can){
 try{
  const encoded=can.toDataURL('image/png');
  if(bridge){let hash=bridge.persist(encoded.split(',')[1]);if(!validHash(hash))throw Error();return hash}
  let bytes=new Uint8Array(32);crypto.getRandomValues(bytes);let key=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');localStorage.setItem('story32-drawing.'+key,encoded);return key
 }catch{canSave=false;toast('그림을 저장하지 못했어요. 저장 공간을 확인해 주세요.',4000);return ''}
}
const samples=new Map();
let playVoice=null,bgm=null,speechReq=0;
function sample(url){
 if(samples.has(url))return samples.get(url);
 let q=fetch(window.localMedia?.[url]||url).then(r=>r.arrayBuffer()).then(raw=>ctxAudio.decodeAudioData(raw)).catch(e=>{samples.delete(url);throw e});
 samples.set(url,q);
 if(samples.size>12)for(let k of samples.keys()){if(k.startsWith('voice/')){samples.delete(k);break}}
 return q
}
function track(buf,volume,loop=false){
 let src=ctxAudio.createBufferSource(),amp=ctxAudio.createGain();src.buffer=buf;src.loop=loop;src.connect(amp);amp.connect(ctxAudio.destination);amp.gain.value=volume;src.start();return src
}
function audioOn(){
 if(!data.sound||document.hidden||sessionPause)return;
 if(!bridge&&navigator.userActivation?.hasBeenActive===false)return;
 // Stream the long soundtrack locally. Decoding the entire song for one
 // AudioBuffer spikes memory while WebView is also decoding the cover.
 if(data.music){
  if(!bgm){
   bgm=new Audio();bgm.loop=true;bgm.volume=.15
  }
  const song=['sun','picnic','star'][data.song]||'star';
  if(bgm.dataset.song!==song){const url='audio/'+song+'.mp3';bgm.src=window.localMedia?.[url]||url;bgm.dataset.song=song}
  if(bgm.paused)bgm.play().catch(()=>{})
 }
 if(screen==='intro'&&!ctxAudio&&!navigator.userActivation?.hasBeenActive)return;
 try{ctxAudio??=new AudioContext();if(ctxAudio.state==='suspended')ctxAudio.resume().catch(()=>{})}catch{}
}
function stopMusic(){bgm?.pause()}
function ding(notes=[660,880],v=.038){
 audioOn();if(!data.sound||!data.effects||!ctxAudio||document.hidden||sessionPause)return;
 notes.forEach((f,i)=>{const osc=ctxAudio.createOscillator(),g=ctxAudio.createGain(),t=ctxAudio.currentTime+i*.085;osc.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.31);osc.connect(g);g.connect(ctxAudio.destination);osc.start(t);osc.stop(t+.34)})
}
function silence(){ if(window.speechSynthesis?.speaking)window.speechSynthesis.cancel();bridge?.stopWord?.(); $('.listen')?.classList.remove('speaking');speechReq++;if(playVoice){playVoice.stop();playVoice=null}}
function say(v,explicit=false){
 silence();audioOn();if(!data.sound||!data.voice||!v?.audio||!ctxAudio||document.hidden||sessionPause)return;
 if(v.audio.startsWith('local:')){
  if(bridge?.speakWord){bridge.speakWord(v.title,explicit);return}
  const lang=window.speechSynthesis?.getVoices().find(s=>s.localService&&s.lang.startsWith('ko'));
  if(lang){const u=new SpeechSynthesisUtterance(v.title);u.lang=lang.lang;u.voice=lang;u.rate=.8;window.speechSynthesis.speak(u)}
  else if(explicit)toast('기기에 한국어 읽기 음성을 설치하면 들을 수 있어요.');
  return
 }
 const req=speechReq;sample(v.audio).then(buf=>{if(req===speechReq&&data.sound&&data.voice&&!sessionPause){let voice=playVoice=track(buf,.89);$('.listen')?.classList.add('speaking');voice.onended=()=>{if(voice===playVoice){playVoice=null;$('.listen')?.classList.remove('speaking')}}}}).catch(()=>toast('소리를 다시 눌러 주세요.'))
}
function speaker(){
 if(!currentArt?.audio)return '';
 const allowed=data.sound&&data.voice;
 return btn('listen',allowed?'낱말 듣기':'낱말 듣기 꺼짐',icon(allowed?'talk':'padlock')+'듣기','ticket listen'+(allowed?' green':''),'aria-disabled="'+!allowed+'"')
}
window.trimBook=()=>{samples.clear();painting?.trim?.()};
window.pauseBook=()=>{sessionPause=true;stopMusic();silence();if(ctxAudio)ctxAudio.suspend().catch(()=>{});if(painting){painting.pause?.();persistInk(painting);}else if(tracing||screen==='library')save();trimBook()};
window.wakeBook=()=>{
 sessionPause=false;audioOn();
 if(painting?.dirty&&!painting.drawing()&&!painting.saveToken)persistInk(painting);
 painting?.idle?.()
};
window.addEventListener('pagehide',()=>{if(!sessionPause)pauseBook()});
window.addEventListener('pageshow',e=>{if(e.persisted)wakeBook()});
document.addEventListener('visibilitychange',()=>document.hidden?pauseBook():wakeBook());
document.addEventListener('pointerdown',audioOn,{passive:true});
function showIntro(){
 deck?.dispose();deck=null;
 current=null;screen='intro';++sceneId;locked=false;reportScreen();
 const on=data.sound&&data.effects;
 const label='효과음'+(!data.sound?' 전체 음소거 중':on?' 끄기':' 켜기');
 const audio=btn('effects',label,roundIcon(on?'effects':'effectsOff'),'mute effects','aria-pressed="'+on+'"');
 const cover='<div id="cover"><div class="front"></div><section class="winterTitle"><img alt="" src="media/flower.svg"><h1>구름마을</h1><p>열두 친구의 색칠놀이</p><b>시작하기 &nbsp; ›</b></section>'+btn('start','구름마을 색칠놀이 시작하기','','start')+'<div class="introAudio">'+audio+'</div></div>';
 root.innerHTML=cover;audioOn()
}
function startBook(){
 if(readonly){warningScreen();return}
 if(locked)return;locked=true;
 ding([523,784,1047]);let layer=$('#cover');layer.classList.add('openBook');layer.remove();document.body.appendChild(layer);profiles();locked=true;
 setTimeout(()=>{
  layer.remove();locked=false;
  loadLegacy();
  if(legacy?.some(x=>!data.imported.includes(getItem(x.n).mode)))toast('보호자 설정에서 예전 작품을 가져올 수 있어요.',3700)
 },360)
}
