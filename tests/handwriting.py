from harness import start, sync_playwright
with sync_playwright() as pp:
 br,t,err=start(pp)
 js=t.evaluate
 js("""()=>{
  window.runCounts={words:0,strokes:0,incomplete:[],early:0};data.music=data.sound=false;save=()=>true;current=data.list[0];linkStamp++;
  window.feed=async function(v){
    currentArt=v;let p=emptyPic();
    await trace(v,p);let {pad,inks}=tracing;
    pad.setPointerCapture=()=>{};
    const r=pad.getBoundingClientRect();
    for(let k=0;k<inks.length;k++){
     let pts=inks[k].path;
     if(p.stroke!==k){runCounts.incomplete.push([v.title,k,p.level]);break}
     function at(j,type){
      let [u,w]=pts[j],x=r.x+u*r.width/1440,y=r.y+w*r.height/900;
      pad.dispatchEvent(new PointerEvent(type,{pointerType:'pen',pointerId:6,isPrimary:true,clientX:x,clientY:y}));
      if(p.stroke>k&&j<.7*(pts.length-1))runCounts.early++
     }
     at(0,'pointerdown');for(let j=1;j<pts.length;j++)at(j,'pointermove');at(pts.length-1,'pointerup');
     if(k===p.stroke) {runCounts.incomplete.push([v.title,k,p.level]);break}
     runCounts.strokes++
    }
    ++sceneId;tracing=null;runCounts.words++
   }
 }""")
 expected=js("()=>{window.wordsToTrace=items.filter((v,i)=>!v.mode&&items.findIndex(o=>!o.mode&&o.title===v.title)===i);return [wordsToTrace.length,wordsToTrace.reduce((s,v)=>s+v.strokes,0)]}")
 for i in range(0,expected[0],8):
  js('''async i=>{for(const v of wordsToTrace.slice(i,i+8))await feed(v);}''',i)
 result=js("runCounts");print(result,err)
 br.close()
 if err or result['incomplete'] or result['early'] or expected[0]<16 or expected[1]<158 or [result['words'],result['strokes']]!=expected:
  raise SystemExit('획 경로 검사 실패')
