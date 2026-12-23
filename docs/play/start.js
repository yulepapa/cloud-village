function chooseAction(cmd,target){
 if(locked||$('#dialog').childElementCount)return;
 if(deck?.sliding&&['cover','export','again'].includes(cmd))return;
 const [kind,n]=cmd.split('-'),i=Number(n);
 if(cmd==='theme'){switchTheme(target);return}
 if(kind==='open')ding([523,784]);else if(cmd!=='listen'&&cmd!=='save'&&kind!=='ink')ding([590],.021)
 if(extraActions(cmd,kind,i,target))return;
 if(cmd==='back'){leave();return}
 if(kind==='open'){
  current=data.list[i];selection=current.mode;chapter=-1;albumPage=current.pages?.[selection]||0;target.closest('.profile').classList.add('picked');locked=true;const stamp=sceneId;
  setTimeout(()=>{if(stamp===sceneId)current.chosen?library():books()},165);return
 }
 if(cmd==='new'){if(data.list.length>=16)return toast('친구는 열여섯 명까지 만들 수 있어요.');editor()}
 if(kind==='edit')editor(i);
 if(cmd==='me')editor(data.list.indexOf(current));
 if(cmd==='prev'||cmd==='next'){deck?.turn(cmd==='next'?1:-1)}
 if(cmd==='dice'){$('#name').value=pickName(norm($('#name').value));return}
 if(kind==='face'&&!data.list.some(p=>p.id===draft.id)&&!data.list.some(p=>p.name===FRIENDS[i].name)&&FRIENDS.some(f=>f.name===$('#name').value))$('#name').value=FRIENDS[i].name;
 if(kind==='face'||kind==='tint'){draft[kind==='face'?'face':'hue']=i;paintEditor();if(target.matches(':focus-visible'))$('[data-do="'+cmd+'"]').focus()}
 if(cmd==='save')applyDraft();
 if(kind==='mode')chooseTab(i);
 if(kind==='size'&&painting)painting.brush(i);
 if(cmd==='swapHand'&&painting)painting.swapHand();
 if(cmd==='older'||cmd==='more')turnPage(cmd==='older'?-1:1);
 if(cmd==='practice'&&painting){
  let {p,v}=painting;if(!persistInk(painting))return;painting=null;p.stroke=p.level=0;p.traced=false;save();trace(v,p).catch(artError);return
 }
 if(kind==='pic')selectPicture(i);
 if(cmd==='undo'&&painting)painting.undo();
 if(cmd==='listen'){if(!data.sound||!data.voice)return toast('보호자 설정에서 낱말 읽기를 켤 수 있어요.');say(currentArt,true)}
 if(kind==='ink'&&painting)setInk(i);
 if(kind==='paints'&&painting)deck?.turn(i===1?1:-1);
 if(cmd==='demo'&&tracing)tracing.demo();
}

function init(){
 const starField=$('#twinkles');
 for(let j=0;j<19;j++){
  let s=document.createElement('i');
  s.style.cssText='left:'+((j*37+8)%98)+'%;--starY:'+((j*17+3)%68)+'%;--starSize:'+(.6+(j%5)*.25)+'rem;--delay:-'+(j*.34)+'s;--snowDelay:-'+((j*7.91)%31)+'s';
  starField.append(s)
 }
 setTheme();showIntro();
}
root.addEventListener('click',e=>{let t=e.target.closest('button[data-do]');if(t&&!t.disabled)chooseAction(t.dataset.do,t)});
window.backInBook=()=>{if(locked||fileActive||pendingAuth)return;if(document.activeElement?.tagName==='INPUT')document.activeElement.blur();else leave()};
window.addEventListener('keydown',e=>{if(e.key==='Escape')backInBook()});
loadData();init();
if(!bridge&&!new URLSearchParams(location.search).has('classic'))startStudy();
