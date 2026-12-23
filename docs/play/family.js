'use strict';
let modalAction=null,modalClose=null,parentIndex=0,backupCandidate=null,fileActive=false;
function closeDialog(){
 if(busy)return;
 $('#dialog').replaceChildren();root.inert=false;
 modalClose=null;modalAction=null;painting?.idle?.()
}
simpleTap($('#dialog'),()=>{
 if(!busy&&!fileActive&&$('#dialog .modal.outside'))modalClose?.()
},true);
function popup(title,inner,callback,back=closeDialog,outside=false){
 const d=$('#dialog'),close=back===closeDialog;root.inert=true;painting?.cancelHint?.();
 d.innerHTML='<section class="modal paper" role="dialog" aria-modal="true" aria-label="'+esc(title)+'">'+btn('dismiss',close?'닫기':'뒤로',roundIcon(close?'close':'back'),'ctrl dismiss')+'<h2>'+esc(title)+'</h2><div class="content">'+inner+'</div></section>';
 if(outside)d.firstElementChild.classList.add('outside');
 modalAction=callback;modalClose=back;
}
$('#dialog').addEventListener('click',e=>{
 if(busy||fileActive||pendingAuth)return;
 let button=e.target.closest('button[data-do]');if(!button||button.disabled)return;
 let [cmd,n]=button.dataset.do.split('-');
 if(cmd==='dismiss'||cmd==='cancel'){modalClose?.();return}
 modalAction?.(cmd,+n,button)
});
function actionBtns(label,cls='green'){
 return '<div class="bar">'+btn('cancel','취소','취소','ticket')+btn('yes',label,esc(label),'ticket '+cls)+'</div>'
}
function parentGate(next){
 if(bridge?.secureGate?.())return askDevice(next);
 let a=12+Math.floor(Math.random()*26),b=13+Math.floor(Math.random()*19);
 let choices=[a+b,a+b-4,a+b+3,a+b+7].sort(()=>Math.random()-.5);
 popup('보호자 확인','<p>계산한 답을 골라 주세요.</p><strong class="sum">'+a+' + '+b+' = ?</strong><div class="bar">'+choices.map(k=>btn('answer-'+k,k,''+k,'ticket')).join('')+'</div>',(cmd,k)=>{
  if(cmd!=='answer')return;
  if(k===a+b)next();else{closeDialog();toast('보호자와 함께 열어 주세요.')}
 },closeDialog,true)
}
function askDownload(){
 const c=$('.present .mount canvas');if(!c)return;
 parentGate(()=>popup('그림 한 장 저장','<p>이름이 들어가지 않은 그림을 PNG 파일로 저장합니다.</p>'+actionBtns('저장 위치 고르기'),cmd=>{
  if(cmd!=='yes'||!c.isConnected)return;
  closeDialog();
  if(!c.dataset.rendered)return toast('그림이 다 보이면 한 번 더 눌러 주세요.');
  if(bridge)bridge.image(c.toDataURL().split(',')[1]);
  else{let a=document.createElement('a');a.download='CloudVillage.png';a.href=c.toDataURL();a.click()}
 }))
}
function personSelect(label,index){
 return '<label class="who">'+esc(label)+' <select id="who">'+data.list.map((p,i)=>'<option value="'+i+'" '+(i===index?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label>'
}
function option(name,text,on){
 return btn(name,text,esc(text)+'<span>'+(on?'켬':'끔')+'</span>','ticket setting','aria-pressed="'+on+'"')
}
const legacyRows=m=>(legacy||[]).filter(x=>getItem(x.n)?.mode===m);
function row(cmd,ic,name,detail){
 return btn(cmd,name,icon(ic)+'<span>'+esc(name)+'<small>'+esc(detail)+'</small></span>'+icon('right'),'settingRow')
}
function showDiagnostics(){
 let info;
 try{info=JSON.parse(bridge.diagnostics())}catch{}
 const names=['','시작','친구 선택','친구 꾸미기','그림책 선택','그림 고르기','작품 보기','따라 쓰기','색칠'];
 const reasons=['원인 미상','앱 자체 종료','종료 신호','메모리 부족','앱 오류','네이티브 오류','응답 없음','초기화 오류','권한 변경','리소스 과다 사용','사용자 요청','사용자 중지','연결된 프로세스 종료','기타','시스템 정지','앱 상태 변경','앱 업데이트'];
 const line=(record,reason)=>{
  const date=new Date(record.time).toLocaleString('ko-KR');
  const memory=record.pss?' · 최근 메모리 '+Math.round(record.pss/1024)+' MB':'';
  return '<p>'+esc(date)+' · '+(names[record.scene]||'화면 미상')+'<br>'+esc(reason+memory)+'</p>'
 };
 let body=!info?'<p>종료 기록을 읽지 못했어요.</p>':!info.exits?'<p>앱 종료 기록은 Android 11부터 볼 수 있어요.</p>':
  info.exits.map(r=>line(r,(reasons[r.reason]||'기타')+' ('+r.reason+'/'+r.status+')')).join('')||'<p>등록된 앱 종료 기록이 없어요.</p>';
 if(info?.time)body+=line(info,info.crash?'WebView 오류':'시스템이 WebView 종료');
 popup('최근 종료 기록',body+'<p class="note">이 기기에서만 확인할 수 있어요. 직접 닫은 기록도 포함돼요.</p>',null,parentMenu)
}
let pendingAuth=null,importingBook=false;
function askDevice(next,toggle=false){
 if(pendingAuth)return;
 if(!bridge?.lockAvailable?.())return toast('기기 설정에서 화면 잠금을 먼저 설정해 주세요.');
 pendingAuth=next;
 try{bridge.authorize(toggle)}catch{pendingAuth=null;toast('기기 잠금을 확인할 수 없어요.')}
}
window.parentResult=ok=>{
 const next=pendingAuth;pendingAuth=null;
 if(ok&&next)next();else if(next)toast('기기 잠금 확인을 취소했어요.')
};
function safetyMenu(){
 const gate=bridge?.authorize?row('device','padlock','기기 잠금으로 보호자 확인',
   bridge.secureGate()?'사용 중 · 눌러서 계산 문제로 변경':'계산 문제 대신 기기 잠금 사용'):'';
 popup('개인정보와 안전',
  '<p class="localNote">기본 색칠과 저장은 인터넷 없이 가능해요.<br>광고와 회원가입이 없어요.</p>'+
  row('privacy','person','개인정보 처리방침','무엇을 어디에 보관하나요?')+
  row('manageData','folder','저장 데이터 관리','프로필, 휴지통과 외부 파일')+
  row('rights','book','오픈소스 및 저작권','글꼴, 음성, 그림과 이용 안내')+gate,cmd=>{
   if(cmd==='device')askDevice(safetyMenu,true);
   if(cmd==='privacy')popup('개인정보 처리방침',
    '<p>별명 · 캐릭터 · 작품 · 진도 · 설정은 이 기기에 저장해요. 실명은 필요 없어요.</p>'+
    '<p>구름마을은 작품이나 별명을 외부 서버에 보내지 않아요. 종료 시각과 화면 종류 등 오류 기록도 기기에서만 확인해요.</p>'+
    (!bridge&&location.protocol==='https:'?'<p>웹 페이지를 열면 GitHub Pages가 보안을 위해 접속 IP 주소를 기록해요. 브라우저 데이터를 지우면 작품도 사라질 수 있어요.</p>':'')+
    '<p>직접 내보내면 선택한 저장 위치에 파일이 남아요. 클라우드를 고르면 해당 서비스에 저장될 수 있어요.</p>'+
    '<p class="note">프로필은 영구 삭제할 때까지 보관해요. 공유 기기에서는 다른 사용자가 작품을 볼 수 있어요.</p>',null,safetyMenu);
   if(cmd==='manageData')popup('저장 데이터 관리',
    '<p>휴지통은 직접 비울 때까지 보관해요. 영구 삭제하면 해당 친구의 기록과 다른 친구가 쓰지 않는 그림, 작업 전 기록이 지워져요.</p>'+
    '<p>이미 내보낸 PNG와 백업은 파일 앱에서 별도로 삭제해 주세요.</p>'+
    row('people','person','아이별 관리','프로필과 휴지통 확인')+row('files','folder','백업과 복원','비밀번호로 백업 보호'),action=>{
     if(action==='people')people();
     if(action==='files')parentGate(files)
    },safetyMenu);
   if(cmd==='rights')popup('오픈소스 및 저작권',
    '<p>한글 글꼴 · 주아체<br>© 2018 The Jua Project Authors · SIL OFL 1.1</p>'+
    '<p>낱말 음성 · 기기에 설치된 한국어 음성을 써요.</p>'+
    '<p class="note">그림과 음원의 재배포 권한은 별도로 확인해 주세요.</p>'+
    row('ofl','book','글꼴 라이선스','SIL Open Font License 1.1 전문'),async a=>{
     if(a!=='ofl')return;
     const dialog=$('.modal');
     try{
      const response=await fetch('media/OFL.txt');if(!response.ok)throw Error();
      const license=await response.text();
      if($('.modal')===dialog)popup('글꼴 라이선스','<pre class="licenseText">'+esc(license)+'</pre>',null,safetyMenu)
     }catch{toast('라이선스를 열지 못했어요.')}
    },safetyMenu)
  },parentMenu)
}
function parentMenu(){
 const diagnostics=bridge?.diagnostics?row('diagnostics','gear','최근 종료 기록','앱이 닫힌 시간과 이유를 확인해요'):'';
 popup('보호자 설정',row('people','person','아이별 관리','프로필과 그림책을 관리해요')+row('sounds','tune','소리','음악과 낱말 읽기를 조절해요')+row('files','folder','백업과 복원','모든 그림책을 보관해요')+diagnostics+row('privacy','padlock','개인정보와 안전','저장 데이터와 보호자 확인'),cmd=>{
  if(cmd==='privacy')safetyMenu();
  if(cmd==='diagnostics')showDiagnostics();
  if(cmd==='people')people();
  if(cmd==='sounds')sounds();
  if(cmd==='files')parentGate(files)
 },closeDialog,true)
}
function sounds(){
 const options=[['sound','전체 소리'],['music','배경음악'],['voice','낱말 읽기'],['effects','효과음']];
 popup('소리','<div class="soundList">'+options.map(([k,title])=>option(k,title,data[k])).join('')+row('melody','tune','음악 고르기',['햇살 우체국','물감 방울 소풍','별빛 이불'][data.song]||'별빛 이불')+'</div><p class="note">'+(data.sound?'모든 아이에게 적용됩니다.':'전체 소리가 꺼져 있어요. 세부 설정은 그대로 남아요.')+'</p>',cmd=>{
  if(cmd==='melody'){chooseSong();return}
  if(!options.some(x=>x[0]===cmd))return;
  data[cmd]=!data[cmd];if(!save()){data[cmd]=!data[cmd];return}
  if(!data.sound||!data.music)stopMusic();if(!data.sound||!data.voice)silence();
  audioOn();if(cmd==='effects'&&data.effects)ding([523,784]);if(cmd==='voice'&&data.voice)say(getItem(261));
  sounds()
 },parentMenu)
}
function people(){
 parentIndex=Math.max(0,Math.min(parentIndex,data.list.length-1));
 let p=data.list[parentIndex];
 let main=p?personSelect('아이 선택',parentIndex)+'<div class="personBox">'+bust(p.face)+'<b>'+esc(p.name)+'</b><span>내 작품 '+album(p).length+'장 · 별 '+refs(p)+'개</span></div><div class="bar">'+option('help','터치 보정',p.help)+btn('default','기본 표지','기본 표지로','ticket',p.cover?'':'disabled')+'</div>'+row('manage','gear','기록 관리','기록 초기화 · 프로필 삭제'):'<p>새 친구를 만들거나 휴지통에서 복원해 주세요.</p>';
 popup('아이별 관리',main+(data.trash.length?row('trash','bin','휴지통',data.trash.length+'명 · 복원 또는 영구 삭제'):''),cmd=>{
  if(cmd==='trash')return trashMenu();
  if(cmd==='manage')return parentGate(()=>manage(p));
  const old={...p};
  if(cmd==='default')p.cover=null;if(cmd==='help')p.help=!p.help;
  if(!save())Object.assign(p,old);
  if(cmd==='default')profiles(false);
  people()
 },parentMenu);
 if(p)$('#who').onchange=e=>{parentIndex=Number(e.target.value);people()}
}
function manage(p){
 popup(escTitle(p.name)+' 기록 관리',row('reset','replay','기록 초기화','이름과 캐릭터를 남기고 그림을 비워요')+row('remove','bin','프로필 삭제','그림책 전체를 휴지통으로 보내요'),cmd=>{
  if(cmd==='reset')resetQuestion(parentIndex);
  if(cmd==='remove')confirmRemove(p)
 },people)
}
function escTitle(n){return lengthOf(n)>6?graphemes(n).slice(0,6).join('')+'…':n}
function profileMove(op,index){
 const next=JSON.parse(JSON.stringify(data));
 if(op==='remove'){
  next.trash.unshift(next.list.splice(index,1)[0]);
 }else if(op==='restore'){
  if(next.list.length>=16){toast('친구 자리를 먼저 비워 주세요.');return}
  const item=next.trash.splice(index,1)[0],taken=name=>next.list.some(p=>p.name.toLowerCase()===name.toLowerCase());
  if(taken(item.name)){
   const base=graphemes(item.name).slice(0,5).join('');
   let k=2;while(taken(base+k))k++;item.name=base+k
  }
  next.list.push(item)
 }else{
  next.trash.splice(index,1);next.empty=!next.list.length
 }
 if(!guarded(next,false,op==='purge'))return;
 if(op==='restore'){page=Math.floor((data.list.length-1)/4);profiles(false);toast(data.list[data.list.length-1].name+' 그림책을 복원했어요.')}
 else if(op==='remove')toast('휴지통에서 다시 꺼낼 수 있어요.');
 else toast(cleanupPending?'기록은 삭제했어요. 남은 파일은 다시 열 때 정리할게요.':'프로필을 삭제했어요.')
}
function confirmRemove(p){
 const active=Object.values(p.pics).filter(x=>(x.ink||x.stroke||x.level||x.traced)&&(!x.finished||x.ink!==x.finished)).length;
 popup('프로필 삭제','<div class="personBox">'+bust(p.face)+'<b>'+esc(p.name)+'</b><span>내 작품 '+album(p).length+'장 · 그리는 중 '+active+'장</span></div><p>이 그림책을 휴지통에 보낼까요?</p><p class="note">다른 아이의 그림은 그대로 남아요.</p>'+actionBtns('휴지통으로','danger'),cmd=>{
  if(cmd==='yes'&&data.list[parentIndex]===p)profileMove('remove',parentIndex)
 },people)
}
function trashMenu(){
 popup('휴지통','<p class="note">직접 지우기 전까지 이 기기에 보관해요.</p>'+data.trash.map((p,i)=>'<div class="trashRow">'+bust(p.face)+'<b>'+esc(p.name)+'</b><small>작품 '+album(p).length+'장</small>'+btn('revive-'+i,'복원','복원','ticket green')+btn('purge-'+i,'영구 삭제','영구 삭제','ticket danger')+'</div>').join(''),(cmd,i)=>{
  const p=data.trash[i];if(!p)return;
  if(cmd==='revive'){
   if(data.list.some(a=>a.name.toLowerCase()===p.name.toLowerCase()))popup('같은 이름이 있어요','<p>복원하는 친구의 이름 뒤에 숫자를 붙일까요?</p>'+actionBtns('복원하기'),k=>{if(k==='yes')profileMove('restore',i)},trashMenu);
   else profileMove('restore',i)
  }
  if(cmd==='purge')parentGate(()=>popup('영구 삭제','<p>'+esc(p.name)+'의 작품과 기록을 영구 삭제할까요?</p><p class="note">앱의 작업 전 기록도 비웁니다. 저장해 둔 외부 백업은 유지돼요.</p>'+actionBtns('영구 삭제','danger'),k=>{if(k==='yes')profileMove('purge',i)},trashMenu))
 },people)
}
function files(){
 loadLegacy();
 const history=bridge?bridge.load(true):localStorage.getItem(key+'-previous');
 const pending=data.list.length?[0,1].filter(m=>!data.imported.includes(m)&&legacyRows(m).length):[];
 const msg=legacy===null?'<p>이전 기록을 읽지 못했어요. 원본은 남아 있어요.</p>':pending.map(m=>row('migrate-'+m,'book',bookNames[m]+' 가져오기','예전 기록 '+legacyRows(m).length+'개')).join('');
 popup('백업과 복원',row('backfile','folder','전체 백업','별명·작품·휴지통을 비밀번호로 보호')+row('restore','book','파일 복원','새 백업 또는 예전 ZIP 불러오기')+(history?row('recover','replay','작업 전으로','모든 아이의 그림책이 함께 바뀝니다'):'')+msg,(cmd,i)=>{
  if(cmd==='backfile'||cmd==='restore'){
   if(!bridge)return toast('설치된 앱에서 사용할 수 있어요.');
   if(fileActive||!save())return;
   fileActive=true;if(cmd==='backfile')bridge.backup();else bridge.restore()
  }
  if(cmd==='recover')offerRestore(history);
  if(cmd==='migrate')arrangeLegacy(i)
 },parentMenu)
}
function guarded(next,guard=true,purge=false){
 let before=data,wasReadOnly=readonly;
 try{
  data=checked(JSON.stringify(next));readonly=false;
  if(!save(guard&&!wasReadOnly,purge)){data=before;readonly=wasReadOnly;return false}
  setTheme();page=0;closeDialog();profiles();return true
 }catch(e){data=before;readonly=wasReadOnly;toast('기록을 확인할 수 없어 현재 상태를 유지했어요.');return false}
}
function resetQuestion(index){
 let p=data.list[index];
 popup('이 아이의 기록만 비울까요?', '<p><b>'+esc(p.name)+'</b>의 그림책에 내 작품 '+album(p).length+'장과 별 '+refs(p)+'개가 있어요.</p><p>그리는 중인 기록도 함께 초기화됩니다. 다른 아이의 그림은 남아요.</p>'+actionBtns('다음','danger'),cmd=>{
  if(cmd!=='yes')return;
  popup('마지막 확인','<p>'+esc(p.name)+'의 이름과 캐릭터는 그대로 남습니다.</p><p>보호자 설정에서 직전 작업을 한 번 되돌릴 수 있어요.</p>'+actionBtns('기록 초기화','danger'),k=>{
   if(k!=='yes')return;
   let next=JSON.parse(JSON.stringify(data));
   next.list[index]={...blank(p.id,p.name,p.face,p.hue,p.mode),help:p.help,sky:p.sky,paintSky:p.paintSky,theme:p.theme,brush:p.brush,leftHanded:p.leftHanded};
   if(guarded(next))toast('이 아이의 그림책을 비웠어요.')
  },parentMenu)
 },parentMenu)
}
function abandonRestore(){
 backupCandidate=null;bridge?.abandon?.();
 if(readonly)warningScreen();else closeDialog()
}
function offerRestore(raw,staged=false,legacyFile=false){
 try{
  const d=checked(raw);
  const total=d.list.reduce((s,p)=>s+album(p).length,0);
  const note=legacyFile?'<p class="note">예전 ZIP은 암호화되지 않았어요. 복원 후 새 백업을 만들어 주세요.</p>':'';
  popup('기록을 복원할까요?','<p>친구 '+d.list.length+'명　·　내 작품 '+total+'장</p><p>'+d.list.map(p=>esc(p.name)).join(' · ')+'</p><p>휴지통 '+d.trash.length+'명을 포함해 그림책 전체를 바꿉니다.'+(readonly?'':' 직전 상태는 ‘작업 전으로’에 남아요.')+'</p>'+note+actionBtns('복원하기'),cmd=>{
   if(cmd!=='yes')return;
   if(staged){
    backupCandidate=d;fileActive=importingBook=true;
    try{if(!bridge.importBook(JSON.stringify(d),!readonly))throw Error()}
    catch{window.fileResult('error')}
   }else if(guarded(d)){stopMusic();silence();audioOn();toast('기록을 복원했어요.')}
  },abandonRestore)
 }catch{abandonRestore();toast('구름마을 백업을 확인해 주세요. 기존 기록은 그대로예요.')}
}
window.fileResult=kind=>{
 const applying=importingBook;fileActive=importingBook=false;
 if(kind==='restore'||kind==='legacy')return offerRestore(bridge.restored(),true,kind==='legacy');
 if(kind==='imported'&&applying&&backupCandidate){
  data=backupCandidate;backupCandidate=null;readonly=false;canSave=true;
  stopMusic();silence();setTheme();page=0;current=null;closeDialog();profiles();audioOn();toast('기록을 복원했어요.');return
 }
 if(applying)abandonRestore();
 if(kind==='saved')toast('파일을 저장했어요.');
 if(kind==='locked')toast('비밀번호가 다르거나 백업이 손상됐어요. 기존 기록은 그대로예요.',4200);
 if(kind==='verify')toast('저장된 파일을 확인하지 못했어요. 다른 위치에 다시 백업해 주세요.',4200);
 if(kind==='error')toast('파일을 처리하지 못했어요. 기존 그림은 그대로예요.',3300)
};
function arrangeLegacy(mode,page=0,dest=0){
 let a=legacyRows(mode),shown=a.slice(page*6,page*6+6),n=bookNames[mode];
 let row='<div class="proof">'+shown.map(x=>'<div class="sample"><canvas width="156" height="156"></canvas><span>'+esc(getItem(x.n).changed?'예전 그림':getItem(x.n).title)+'</span></div>').join('')+'</div>';
 let nav=a.length>6?'<div class="bar">'+btn('earlier','앞',roundIcon('left'),'ctrl',page?'':'disabled')+'<p>'+(page+1)+' / '+Math.ceil(a.length/6)+'</p>'+btn('later','다음',roundIcon('right'),'ctrl',page*6+6<a.length?'':'disabled')+'</div>':'';
 popup(n+' · 예전 기록 '+a.length+'개',row+nav+personSelect('가져올 그림책',dest)+'<p class="note">확인한 묶음을 복사합니다. 원본은 유지하고 겹치는 작품은 별도로 보관합니다.</p>'+actionBtns('복사하기'),async cmd=>{
  let index=+$('#who').value;
  if(cmd==='earlier'||cmd==='later'){arrangeLegacy(mode,page+(cmd==='later'?1:-1),index);return}
  if(cmd!=='yes')return;
  busy=true;
  try{
   let d=JSON.parse(JSON.stringify(data)),target=d.list[index],count=0;
   $('.modal .content').innerHTML='<p id="copying"></p>';
   for(const x of a){
    $('#copying').textContent=(++count)+' / '+a.length+'　작품을 복사하고 있어요.';
    let v=getItem(x.n),obj=target.pics[x.n]??=emptyPic();obj.done=obj.done||x.done;
    if(!x.image)continue;
    let img=await srcImage('legacy/'+x.n+'.png');if(img.width!==384||img.height!==384)throw Error();
    let copy=canvas(384);copy.getContext('2d').drawImage(img,0,0);
    let hash=snapshot(copy);if(!hash)throw Error();
    if(v.changed||v.redrawn||obj.ink||obj.finished){
     if(!target.older.some(t=>t.hash===hash&&t.n===x.n))target.older.push({n:x.n,hash,old:v.changed,prior:!v.changed});
    }else{
     obj.ink=hash;obj.prior=true;obj.traced=true;obj.stroke=v.strokes||0;if(x.done)obj.finished=hash;
     else target.last=x.n
    }
   }
   d.imported.push(mode);busy=false;
   if(guarded(d))toast(target.name+'의 그림책에 복사했어요.');else parentMenu()
  }catch{busy=false;parentMenu();toast('복사를 마치지 못했어요. 원본과 기존 그림책은 그대로예요.')}
 },parentMenu);
 $$('.proof canvas').forEach((c,i)=>{
  let x=shown[i],v=getItem(x.n);
  if(x.image)miniature(c,v.i,null,v.changed,'legacy/'+x.n+'.png',true);
  else c.parentElement.innerHTML='<strong>★</strong><span>'+esc(v.title)+' · 별</span>'
 })
}
function warningScreen(){
 popup('기존 그림책을 열지 못했어요','<p>현재 파일은 덮어쓰지 않았어요. 보호자와 함께 저장 공간과 백업을 확인해 주세요.</p>'+btn('repair','복구하기','복구하기','ticket'),cmd=>{
  if(cmd==='repair')parentGate(()=>popup('그림책 복구','<p>백업을 확인한 후 선택한 기록으로 복원합니다.</p><div class="bar">'+btn('recent','마지막 정상 기록','마지막 정상 기록','ticket')+btn('recover','이전 기록','이전 기록','ticket')+btn('restore','백업 열기','백업 열기','ticket')+'</div>',k=>{
   if(k==='recent')offerRestore(bridge?bridge.checkpoint?.():localStorage.getItem(checkpointKey));
   if(k==='recover')offerRestore(bridge?bridge.load(true):localStorage.getItem(previousKey));
   if(k==='restore'&&bridge){fileActive=true;bridge.restore()}
  }))
 })
}

function chooseSong(){
 const songs=['햇살 우체국','물감 방울 소풍','별빛 이불'];
 popup('배경음악',songs.map((title,i)=>row('song-'+i,'tune',title,(data.song??2)===i?'선택했어요':'')).join(''),(cmd,i)=>{
  if(cmd!=='song'||!Number.isInteger(i)||!songs[i])return;
  const previous={song:data.song,music:data.music};
  data.song=i;data.music=true;
  if(!save()){Object.assign(data,previous);return}
  audioOn();sounds()
 },sounds,true)
}
