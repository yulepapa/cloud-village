"""Re-register the books without relying on the first 32 expression rows."""
from pathlib import Path
import sys, shutil, json, math, tempfile
from harness import sync_playwright,start
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from project import WEB, playable
from story_catalog import catalog, unpack
from story_eyes import outlines, register
from expressions import gaze

def exercise(temp):
    web=temp/'docs/play'
    for p in playable()+list((WEB/'stories').glob('*.json'))+[WEB/'routes.json',root/'source/plan.json',root/'source/line_studies.json',root/'source/finishes.json']:
        if p.parent.name=='stories' and int(p.stem.split('-')[0])>32:
            continue
        dest=temp/p.relative_to(root)
        dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(p,dest)
    plan=sum(json.loads((root/'source/plan.json').read_text()),[])
    entries=[]
    def add(n, *, without_layer=False):
        no=33+len(entries)
        src=WEB/'stories'/f'{n:02}';new=web/'stories'/f'{no:02}'
        for ext in ('.png','-thumb.webp'):
            shutil.copyfile(str(src)+ext,str(new)+ext)
        data=json.loads(src.with_suffix('.json').read_text())
        if without_layer:
            data['shape'].pop('eyes')
        new.with_suffix('.json').write_text(json.dumps(data))
        actor,category,title=plan[n-1][:3]
        row=dict(number=no,mode=int(n>16),actor=actor,category=category,title=title)
        if n==1:row['openEyes']=0
        if without_layer and n==4:row['openEyes']=1
        entries.append(row)
    # Shuffle the two books. 33 is the mouse and snail, 34 is the wink.
    order=[19,4]+[i for i in range(1,33) if i not in (4,19)]
    for n in order:add(n)
    add(2,without_layer=True)
    add(4,without_layer=True)
    # Keep this regression fixture isolated from any later vocabulary.
    guide=web/'routes.json'
    routes=json.loads(guide.read_text())
    guide.write_text(json.dumps({t:routes[t] for _,_,t,*_ in plan[:16]},ensure_ascii=False))
    manifest=temp/'source/additions.json'
    manifest.write_text(json.dumps(entries,ensure_ascii=False))
    items=catalog(root=temp)
    assert [v['i'] for v in items]==list(range(258,324))
    for v in items[32:]:
        raw=json.loads((web/'stories'/f"{v['story']:02}.json").read_text())['shape']
        assert v['strokeMap'] and v['shape']['outline']!=raw['outline']
        assert 'C' in v['shape']['outline']
        assert v['shape']['inkStyle']=='warm' and v['shape']['art']
        assert any(fill=='#ff7883' for fill,_,_ in v['shape']['art']),v['story']
    for i,n in enumerate(order):
        v=items[32+i]
        assert len(v['gaze'])==len(gaze(n))
        for x,y,*_ in gaze(n):
            assert min(math.hypot(x-a,y-b) for a,b,*_ in v['gaze'])<1.2
        large=unpack(v['large'])
        assert all(large[(3*y+1)*1152+1:(3*y+2)*1152:3]==row
                   for y,row in enumerate(rows(unpack(v['packed']))))
    assert [len(v['gaze']) for v in items[64:]]==[2,1]
    print('PASS 32 reindexed masks, 64 matching centers, closed expression, unmasked pair & wink',flush=True)
    def must_reject(n,settings):
        p=web/'stories'/f'{n:02}.json'
        d=json.loads(p.read_text())
        try:register(d,p.with_suffix('.png'),settings,unpack(d['packed']),unpack(d['large']))
        except ValueError:return
        raise AssertionError((n,settings))
    must_reject(1,{})
    must_reject(4,{'openEyes':2})
    must_reject(33,{'openEyes':0})
    must_reject(66,{})
    print('PASS closed/missing/ambiguous eyes are not silently guessed',flush=True)
    with sync_playwright() as w:
        b,p,err=start(w,clean=True,web=web)
        p.set_default_timeout(13000)
        js=p.evaluate
        p.goto(p.url.split('?')[0]+'?story=33')
        def ready():p.wait_for_selector('.reviewRoot[data-ready=true]')
        def go(s):
            p.locator('[data-review='+s+']').click()
            ready()
        ready()
        assert js('study.index===32&&items.length===66&&tintedGaze')
        js('data.sound=data.music=false;save()')
        js('window.scanPixels=('+Path(__file__).with_name('pixel_audit.js').read_text()+');true')
        for i in range(32,66):
            result=js("""async i=>{
              const v=items[i],expected=v.gaze.length;
              const labels=unpackGeometry(v.large,1152**2),map=new Uint8Array(await readMap(v));
              const visible=regionMap(v,map);
              storyProjection(v,visible);
              for(const [k,[x,y]] of v.centers.entries()){
                if(areaAt(v,visible,x+.5,y+.5)!==k+1)throw Error('covered target '+i+'/'+k)
              }
              if(v.gaze.some(([x,y])=>map[Math.floor(y*384/672)*384+Math.floor(x*384/672)]))throw Error('tap target on eye');
              const flat=async()=>{const f=await studyFrames(v,'other',1152);
                return f.map(c=>c.getContext('2d').getImageData(0,0,1152,1152).data)};
              const a=await flat();tintedGaze=false;const b=await flat();tintedGaze=true;
              const found=new Set();
              for(let k=0;k<4;k++)for(let j=0;j<a[k].length;j+=4){
                if(a[k][j]===b[k][j]&&a[k][j+1]===b[k][j+1]&&a[k][j+2]===b[k][j+2])continue;
                if(k>1||labels[j/4]) throw Error('paint or 3D changed '+i);
                const p=j/4, x=(p%1152+.5)*672/1152,y=((p/1152|0)+.5)*672/1152;
                const eye=v.gaze.findIndex(([cx,cy,rx,ry])=>Math.hypot(x-cx,y-cy)<Math.max(rx,ry)+2);
                if(eye<0)throw Error('outside mask');
                found.add(eye)
              }
              return [expected,found.size]
            }""",i)
            assert result[0]==result[1],(i,result)
            if i in (32,33,34,64,65):
                audit=js('i=>scanPixels(items[i].i)',i)
                assert not audit['errors'],audit['errors'][:2]
        go('other');go('simple');go('prev')
        assert js('study.index===65')
        go('next')
        assert js('study.index===0')
        go('detail');go('item32')
        p.locator('[data-review=paint]').click()
        p.wait_for_selector('#painting');p.wait_for_timeout(500)
        assert js('painting.v.i===290&&painting.amount===0&&tintedGaze')
        assert not err,err[:2]
        b.close()
        print('PASS 34 new entries, 67 colored eyes, other colors, gallery wrap, studio, 3D and tap protection')

def rows(buf):
    for start in range(0,len(buf),384):yield buf[start:start+384]

with tempfile.TemporaryDirectory() as folder:exercise(Path(folder))
