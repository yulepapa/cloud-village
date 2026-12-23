"""Replay synthetic v2.0.0 finishes on a fresh local origin after replacing the app."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from harness import sync_playwright, start
from flow import WEB, copy_playable

def verify(previous, local):
    copy_playable(previous, local)
    with sync_playwright() as w:
        browser, page, errors = start(w, web=local)
        js = page.evaluate
        assert js('items.length===32 && !items[16].shape.art')
        seeds = []
        for n in range(32):
            # Paint each shape with a non-reference pigment. This makes a
            # changed facial mask visible even in a small group of pixels.
            seeds.append(js("""async n=>{
              const v=items[n],labels=regionMap(v,await readMap(v));
              const c=canvas(384),g=c.getContext('2d',{willReadFrequently:true});
              const brush=brushSheet(labels,g,false,v);
              for(let k=1;k<=v.count;k++){
                const color=v.colors.find(t=>t!==v.studio.preview[k-1]&&t!=='#ffffff');
                brush.fill(k,color)
              }
              const h=snapshot(c);
              if(!h)throw Error('Old drawing could not be saved');
              current.pics[v.i]={...emptyPic(),done:true,finished:h,ink:h,traced:true,stroke:v.strokes||0};
              if(n%2){if(!keepPrevious(v.i,current.pics[v.i]))throw Error('Archive');delete current.pics[v.i]}
              const frames=await studyFrames(v,'mine',1152,h);
              const bytes=frames[2].getContext('2d').getImageData(0,0,1152,1152).data;
              return [h,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))]
            }""",n))
        assert js('save()')
        copy_playable(WEB, local)
        page.route("**/*",lambda route:route.continue_())
        page.reload()
        assert js('!!items[16].shape.art && !!data.list.length && !readonly')
        assert js('()=>{current=data.list[0];return album(current).length===32}')
        for n, (h, expected) in enumerate(seeds):
            result = js("""async ([n,h])=>{
              const v=items[n],t=album(current).find(entry=>entry.n===v.i);
              if(t.hash!==h || finishEdition(current,v.i,h,t)!==1)throw Error('Saved reference');
              const actual=canvas(1152);document.body.appendChild(actual);
              await miniature(actual,v.i,h);
              if(actual.dataset.rendered!=='volume')throw Error('Gallery');
              const frames=await studyFrames(v,'mine',1152,h);
              actual.remove();
              return Promise.all([actual,frames[2]].map(async c=>{
                const bytes=c.getContext('2d').getImageData(0,0,1152,1152).data;
                return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))
              }))
            }""",[n,h])
            assert result == [expected, expected], (n+1, 'Gallery or comparison pixels changed')
        assert not errors, errors[:3]
        browser.close()
        print('PASS 32 saved works in both views, including 16 archived works')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('previous', type=Path, help='Trusted v2.0.0 docs/play directory')
    args = parser.parse_args()
    with TemporaryDirectory() as tmp:
        verify(args.previous, Path(tmp))
