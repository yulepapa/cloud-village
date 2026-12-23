"""Full pass with a real browser's click path and one empty local file profile."""
from harness import sync_playwright,start
from pathlib import Path
import json,sys
root=Path(__file__).resolve().parents[1]
dest=root/'build/qa'
dest.mkdir(exist_ok=True,parents=True)
with sync_playwright() as w:
    b,p,err=start(w,clean=True,base=(root/'output/CloudVillage-v2-Story32.html').as_uri())
    p.set_default_timeout(12000)
    js=p.evaluate
    def ready():p.wait_for_selector('.reviewRoot[data-ready=true]')
    def go(item):
        p.locator('[data-review='+item+']').click()
        ready()
    ready()
    js("data.sound=data.music=false;save()")
    js("""window.same=(x,y)=>{const a=x.getContext('2d').getImageData(0,0,1152,1152).data,b=y.getContext('2d').getImageData(0,0,1152,1152).data;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true};true""")
    shots=[]
    modes=js('items.map(v=>v.mode)')
    assert len(modes)>=32
    for n,book in enumerate(modes,1):
        if js('items[study.index].mode')!=book:go('detail' if book else 'simple')
        go('item'+str(n-1))
        mode='example' if n%2==0 else 'other'
        go(mode)
        assert js('study.index')==n-1
        assert js('()=>{window.planned=$$(".drawing canvas")[2].sourceFrame;return !!planned}')
        p.locator('[data-review=paint]').click()
        p.wait_for_selector('#painting');p.wait_for_timeout(350)
        pts=js("""m=>{const v=painting.v,r=$('#painting').getBoundingClientRect(),colors=m==='example'?v.studio.preview:alternatePaint(v);
          return v.centers.map(([x,y],i)=>[r.x+(x+.5)*r.width/384,r.y+(y+.5)*r.height/384,painting.colors.indexOf(colors[i])])}""",mode)
        for i,(x,y,k) in enumerate(pts):
            assert k>=0 and k!=10
            js('i=>setInk(i)',k)
            p.mouse.click(x,y)
        p.wait_for_selector('.sculpture.ready')
        assert js('painting.p.done&&painting.covered===painting.total&&same(planned,$(".sculpture"))'),n
        ready()
        assert js("study.mode==='mine'&&same(planned,$$('.drawing canvas')[2].sourceFrame)"),n
        shots.append({'sheet':n,'fills':len(pts),'palette':mode,'completionEqualsPreview':True,'reloadEqualsCompletion':True})
        print('PASS',n,len(pts),mode,flush=True)
    p.reload();ready()
    assert js("album(current).length===items.length")
    for n in range(1,len(modes)+1):
        assert js("""async n=>{const v=items[n-1],pic=current.pics[v.i],mode=n%2?'other':'example';
         if(!pic.done||!pic.finished)return false;
         let normal=await studyFrames(v,mode,1152),saved=await studyFrames(v,'mine',1152,pic.finished);
         return [1,2].every(i=>{let a=normal[i].getContext('2d').getImageData(0,0,1152,1152).data,b=saved[i].getContext('2d').getImageData(0,0,1152,1152).data;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true})}""",n),n
    assert not err,err
    (dest/'play_all.json').write_text(json.dumps(shots,indent=2)+'\n')
    print('PASS all',len(modes),'stored, reopened, and verified',sum(t['fills'] for t in shots))
    b.close()
