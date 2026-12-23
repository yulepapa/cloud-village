"""Exercise real controls, strokes, repeat visits and saved canvas readback."""
import os
from pathlib import Path
import tempfile
import zipfile
from harness import sync_playwright,start

def trial(w,base=None):
    browser,p,errors=start(w,clean=True,base=base)
    js=p.evaluate
    assert js('tintedGaze===true')
    def hit(key):
        p.locator('[data-do="'+key+'"]:visible').first.click()
    def state(name):
        p.wait_for_function("name=>screen===name&&!locked",arg=name)
        p.wait_for_timeout(400)
    def point(i):
        x,y,r=js("i=>painting.v.centers[i]",i)
        box=p.locator('#painting').bounding_box()
        return box['x']+(x+.5)*box['width']/384,box['y']+(y+.5)*box['height']/384
    def pen(k):
        box=p.locator('#inkpad').bounding_box()
        path=js("k=>tracing.inks[k].path",k)
        for j,(x,y) in enumerate(path):
            if j%6 and j<len(path)-1:continue
            p.mouse.move(box['x']+x*box['width']/1440,box['y']+y*box['height']/900)
            if not j:p.mouse.down()
        p.mouse.up()
    hit('start');state('profiles')
    hit('new');state('editor')
    assert p.locator('.face').count()==12
    hit('face-2');hit('save');state('books')
    assert js("current.face===2&&current.name==='호찌'")
    hit('mode-0');state('library')
    hit('category-0');p.wait_for_timeout(450);hit('pic-258');state('trace')
    hit('demo')
    assert p.locator('[data-do=demo]').get_attribute('aria-pressed')=='true'
    pen(0)
    assert js('current.pics[258].stroke===1')
    hit('back');state('library')
    hit('pic-258');state('trace')
    assert js('current.pics[258].stroke===1')
    for k in range(1,js("tracing.inks.length")):pen(k)
    state('paint')
    assert js('current.pics[258].traced&&painting.v.relief')
    assert js("document.querySelector('.leftRef img').naturalWidth===672")
    hit('swapHand');p.wait_for_timeout(550)
    assert js("current.leftHanded && $('.rightPalette').getBoundingClientRect().x < $('.art').getBoundingClientRect().x")
    p.mouse.click(*point(0));p.wait_for_timeout(430)
    assert js('painting.covered>0')
    hit('undo');p.wait_for_timeout(440)
    assert js('painting.covered===0')
    hit('swapHand');p.wait_for_timeout(520)
    for i in range(js('painting.v.count')):
        assert js("""i=>{
          const s=painting,c=s.v.studio.preview[i],k=s.colors.indexOf(c==='#ffad3e'?'#7762db':c);
          if(k<0)return false;
          setInk(k);return true
        }""",i)
        p.mouse.click(*point(i))
    p.wait_for_selector('.sculpture.ready',timeout=2700)
    assert js('painting.covered===painting.total&&painting.p.done')
    assert js("getComputedStyle($('.namebar')).visibility==='hidden'")
    digest=js("$('.sculpture').toDataURL()")
    hashkey=js('current.pics[258].finished')
    assert js('urlFor(current.pics[258].finished)')!=digest
    state('library')
    assert p.locator('[data-do=pic-258] .medal').count()==1
    hit('pic-258')
    assert p.locator('#dialog .modal').count()==1
    hit('dismiss')
    hit('mode-2');p.wait_for_timeout(450);hit('see-0');state('viewer')
    p.wait_for_selector('.present canvas[data-rendered=volume]')
    assert js("$('.present .mount canvas').toDataURL()")==digest
    p.reload()
    hit('start');state('profiles');hit('open-0');state('library')
    assert js('current.pics[258].finished')==hashkey
    hit('mode-2');p.wait_for_timeout(440);hit('see-0');state('viewer')
    p.wait_for_selector('.present canvas[data-rendered=volume]')
    assert js("$('.present .mount canvas').toDataURL()")==digest
    hit('back');state('library')
    hit('mode-1');p.wait_for_timeout(440);hit('category-0')
    p.wait_for_timeout(440);hit('pic-274');state('paint')
    assert js("painting.v.mode===1&&$('.leftRef img').naturalWidth>=672")
    p.mouse.click(*point(0));p.wait_for_timeout(400)
    hit('back');state('library')
    hit('pic-274');state('paint')
    assert js('painting.covered>0&&!painting.p.done')
    assert not errors,errors[:5]
    print('PASS','offline' if base else 'web','profile, stroke resume, controls, archive, reload, detailed draft',flush=True)
    browser.close()

if __name__=='__main__':
    with sync_playwright() as w:
        trial(w)
        archive=Path(__file__).resolve().parents[1]/'build'/'CloudVillage-2.0.0-offline.zip'
        if archive.exists():
            with tempfile.TemporaryDirectory() as tmp:
                with zipfile.ZipFile(archive) as f:f.extractall(tmp)
                trial(w,(Path(tmp)/'index.html').as_uri()+'?classic')
