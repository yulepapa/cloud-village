"""Gesture isolation, pen/zoom response, local storage and audio."""
from harness import start,sync_playwright

with sync_playwright() as w:
    b,p,errors=start(w)
    js=p.evaluate
    js("""async()=>{
      current.pics[258]={...emptyPic(),traced:true};await openPicture(258);
      window.pinch=(node)=>{
        const r=node.getBoundingClientRect();node.setPointerCapture=()=>{};
        for(const [kind,id,x] of [['down',1,.4],['down',2,.6],['move',1,.23],['move',2,.77],['up',1,.23],['up',2,.77]]){
          node.dispatchEvent(new PointerEvent('pointer'+kind,{pointerType:'touch',pointerId:id,
           clientX:r.x+x*r.width,clientY:r.y+.45*r.height}))
        }
      }
    }""")
    p.wait_for_timeout(540)
    box=p.locator('.refInline').bounding_box()
    x,y,k=js("""()=>{const v=painting.v;let t=v.studio.preview.indexOf('#f64453');
               return [...v.centers[t].slice(0,2),painting.colors.indexOf('#f64453')]}""")
    p.mouse.move(box['x']+box['width']*(x+.5)/384,box['y']+box['height']*(y+.5)/384)
    p.mouse.down();p.wait_for_timeout(630);p.mouse.up()
    assert js("$('.found')?.dataset.do")=='ink-'+str(k)
    assert js("painting.choice===0&&painting.amount===0")
    js("pinch($('.refInline'))")
    assert js("$('.refInline img').getBoundingClientRect().width>2*$('.refInline').clientWidth&&painting.scale===1")
    js("pinch($('#painting'))")
    assert js("painting.scale>2&&painting.amount===0")
    sizes=js("""()=>{
      const s=painting,ctx=canvas(384).getContext('2d',{willReadFrequently:true});
      const sheet=brushSheet(s.labels,ctx,false,s.v);
      const idx=s.v.centers.reduce((a,c,i)=>c[2]>s.v.centers[a][2]?i:a,0);
      const [x,y]=s.v.centers[idx];
      function width(pressure,zoom,pen=true){
       const d={u:x,v:y,tipX:x,tipY:y,lastx:x,lasty:y,area:idx+1,c:'#ffab40',pressure,pen,diameter:24,zoom};
       ctx.clearRect(0,0,384,384);
       sheet.begin(d,s.frame);sheet.stroke(d,x+3,y,pressure,true);sheet.end();
       return d.maxRadius*2
      }
      return [width(.1,1),width(.5,1),width(.9,1),width(.5,3),width(.1,1,false),width(.9,1,false)]
    }""")
    assert 0<sizes[0]<sizes[1]<sizes[2] and sizes[3]*3<sizes[1] and sizes[4]==sizes[5]==sizes[1],sizes
    js("()=>{leave();data.sound=true;sounds()}")
    for i,song in enumerate(['sun','picnic','star']):
        p.locator('[data-do=melody]').click()
        p.locator('[data-do=song-'+str(i)+']').click()
        p.wait_for_function("song=>bgm?.dataset.song===song&&bgm.readyState>=2&&!bgm.paused",arg=song)
        assert js('checked(localStorage.getItem(key)).song')==i
    assert js("""async()=>{for(let k of ['finish','pop'])if((await sample('audio/'+k+'.mp3')).duration<.05)return false;return true}""")
    assert js("""()=>{
      stopMusic();const draft=current.pics[258],raw=canvas(384);
      const keyCount=()=>Object.keys(localStorage).filter(k=>k.startsWith('story32-drawing.')).length;
      const other=localStorage.getItem('village95');
      for(let i=1;i<=25;i++){
       raw.getContext('2d').fillRect(i,10,1,1);draft.ink=snapshot(raw);
       if(!draft.ink||!save())return false
      }
      const saved=checked(localStorage.getItem(checkpointKey)).list[0].pics[258].ink;
      return keyCount()===2&&!!urlFor(saved)&&!!urlFor(draft.ink)&&other===localStorage.getItem('village95')
    }""")
    assert not errors,errors[:3]
    print('PASS pen, touch, zoom, long press, 3 songs, 2 effects, 25 saves',sizes)
    b.close()
