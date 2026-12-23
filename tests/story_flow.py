"""Play the review edition using real browser clicks. Never touch a live profile."""
from harness import start,sync_playwright
from pathlib import Path
import sys,hashlib
root=Path(__file__).resolve().parents[1]
def test(b,p,err):
    js=p.evaluate
    p.set_default_timeout(14500)
    p.on('console',lambda m:print('error:',m.text[:128]) if m.type=='error' else None)
    def ready():p.wait_for_selector('.reviewRoot[data-ready=true]')
    def do(cmd):p.locator('[data-review="'+cmd+'"]').click()
    def act(cmd):
        do(cmd)
        ready()
    def digest(field):
        return hashlib.sha256(js(field+".toDataURL()").encode()).hexdigest()
    if '?classic' in p.url:p.goto(p.url.split('?')[0])
    ready()
    assert js("study.index") ==3
    assert js("Array.from(document.images).every(x=>x.naturalWidth>0)")
    if js('items.length')==32:assert js("document.querySelector('.reviewRoot').scrollHeight<=innerHeight+2")
    do('big0');p.wait_for_selector('dialog[open] canvas');do('close')
    assert not js("document.querySelector('dialog').open")
    act('simple');act('prev');assert js('study.index===items.length-1')
    act('next');assert js('study.index')==0
    act('item3')
    for n,mode in [(4,'example'),(19,'other')]:
        if n>16:act('detail')
        act('item'+str(n-1))
        act(mode)
        predicted=digest("document.querySelectorAll('.drawing canvas')[2].sourceFrame")
        original=digest("document.querySelectorAll('.drawing canvas')[3].sourceFrame")
        assert (predicted==original)==(mode=='example')
        assert js('study.index')==n-1
        def open_ink():
            do('paint');p.wait_for_selector('#painting');p.wait_for_timeout(510)
        open_ink()
        points=js("""mode=>{const s=painting,v=s.v,r=$('#painting').getBoundingClientRect(),p=mode==='example'?v.studio.preview:alternatePaint(v);
         return v.centers.map(([x,y],i)=>[r.x+(x+.5)*r.width/384,r.y+(y+.5)*r.height/384,s.colors.indexOf(p[i])])}""",mode)
        for i,(x,y,k) in enumerate(points):
            assert k>=0 and k!=10,(i,k)
            if k<10 and n==4:p.locator('.rightPalette [data-do=ink-'+str(k)+']').first.click()
            else:js('i=>setInk(i)',k)
            assert js("painting.choice")==k
            p.mouse.click(x,y)
            if i==0 and n==4:
                old=js("painting.amount")
                assert old>0,old
                p.locator('[data-do=back]').click()
                ready()
                p.reload();ready()
                assert js("document.querySelector('[data-review=paint]').innerText")=='이어서 칠하기'
                open_ink()
                assert js("painting.amount")==old
        if not js('!!painting?.p?.done'):
            print('state',js('()=>[screen,painting?.covered,painting?.total,painting?.misses&&Array.from(painting.misses).slice(0,60)]'))
        p.wait_for_selector('.sculpture.ready',timeout=6500)
        actual=digest("document.querySelector('.sculpture.ready')")
        assert predicted==actual,(n,predicted[:10],actual[:10])
        if n==4:p.screenshot(path=str(root/'build/qa/real-win.png'))
        ready()
        assert js('study.mode')=='mine'
        assert actual==digest("document.querySelectorAll('.drawing canvas')[2].sourceFrame")
        p.reload();ready()
        if n==19:act("detail");act("item18")
        act('mine')
        assert actual==digest("document.querySelectorAll('.drawing canvas')[2].sourceFrame")
        print('PASS',n,len(points),'clicks, completion, mine, reload:',actual[:12],flush=True)
    do('collection');p.wait_for_selector('.archive')
    p.wait_for_timeout(430)
    assert js('album(current).length')==2
    p.locator('[data-do=back]').click();ready()
    act('simple');do('trace')
    p.wait_for_function("()=>!!tracing&&screen==='trace'")
    p.wait_for_timeout(350);p.locator('[data-do=back]').click();ready()
    p.set_viewport_size({'width':390,'height':844})
    act('item3')
    assert js("document.querySelector('.reviewRoot').scrollWidth<=innerWidth+1")
    assert not err,err
    print('PASS gallery, save, resume, archive, writing entry, small viewport')
with sync_playwright() as w:
    base=None if len(sys.argv)<2 else Path(sys.argv[1]).resolve().as_uri()
    browser,page,errors=start(w,clean=True,base=base)
    try:test(browser,page,errors)
    except Exception:
        print('captured errors',errors[:4])
        page.screenshot(path=str(root/'build/qa/failure.png'))
        raise
    finally:browser.close()
