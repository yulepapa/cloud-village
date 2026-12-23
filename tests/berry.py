"""Replay the public strawberry example in a disposable browser. --export updates web assets."""
import argparse
import base64
import math
from pathlib import Path

from harness import start, sync_playwright

root = Path(__file__).resolve().parents[1]
assets = root / 'docs/assets'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--export', action='store_true')
export = parser.parse_args().export
dest = root / 'output/playwright/berry'
dest.mkdir(exist_ok=True, parents=True)


def decode(src):
    return base64.b64decode(src.split(',', 1)[1], validate=True)


with sync_playwright() as w:
    browser, page, errors = start(w, clean=True)
    page.set_viewport_size({'width': 1440, 'height': 880})
    page.goto(page.url.split('?')[0] + '?story=4')
    page.wait_for_selector('.reviewRoot[data-ready=true]')
    page.locator('[data-review="paint"]').click()
    page.wait_for_selector('#painting')
    page.wait_for_timeout(450)
    js = page.evaluate
    box = page.locator('#painting').bounding_box()
    centers = js('painting.v.centers')
    palette = js('painting.colors')
    example = js('painting.v.studio.preview')
    assert len(centers) == 8 and js('painting.v.story') == 4

    def point(x, y):
        return box['x'] + x * box['width'] / 672, box['y'] + y * box['height'] / 672

    def select(color):
        index = palette.index(color)
        page.locator(f'.pigments .present [data-do="ink-{index}"]').click()

    def tap(zone):
        x, y, _ = centers[zone - 1]
        page.mouse.click(*point((x + .5) * 1.75, (y + .5) * 1.75))
        page.wait_for_timeout(70)

    for zone in [1, 6, 8, 2, 3, 5, 7]:
        select(example[zone - 1])
        tap(zone)
    select('#7762db')
    page.locator('[data-do="size-2"]').click()
    js('window.beforeBrush = painting.frame.data.slice()')
    trace = [(133, 453)]
    for i in range(17):
        x, y = 51 + 6*i, 423 + 8*i
        ends = [(x - 48, y + 34), (x + 265, y - 188)]
        trace.extend(ends if i % 2 == 0 else ends[::-1])
    page.mouse.move(*point(*trace[0]))
    page.mouse.down()
    for start_xy, end_xy in zip(trace, trace[1:]):
        page.mouse.move(*point(*end_xy), steps=max(2, round(math.dist(start_xy, end_xy)/37)))
    page.mouse.up()
    page.wait_for_timeout(300)
    # Inspect raw paint and visible features separately. Fully painted regions
    # can still have a broken expression if the face is composited incorrectly.
    result = js("""()=>{
      const s=painting, c=document.querySelector('#painting'), g=c.getContext('2d');
      const rgba=s.frame.data, sample=(x,y)=>Array.from(g.getImageData(
        Math.floor(x*c.width/672),Math.floor(y*c.height/672),1,1).data);
      for(let i=0;i<rgba.length;i++){
        if(beforeBrush[i]!==rgba[i] && (s.labels[i>>2]&127)!==4)
          throw Error('Brush crossed into another region at '+(i>>2));
      }
      return {left:s.misses[4]/s.sizes[4], open:Array.from(s.misses).filter(Boolean).length,
        teeth:[sample(390,332),sample(404,329)], pink:[sample(388,302),sample(334,359),
          sample(473,316),sample(492,310),sample(401,361)],paw:sample(354,419),
        seed:sample(236,501), flower:sample(400,495), ink:c.toDataURL('image/webp',.96)}
    }""")
    preview = decode(result.pop('ink'))
    print(result, flush=True)
    assert .25 < result['left'] < .75 and result['open'] == 1
    assert all(min(p[:3]) > 238 for p in result['teeth'])
    assert all(r > 225 and 90 < g < 155 and b > g for r, g, b, _ in result['pink'])
    assert result['paw'][:3] == [255, 227, 196] and result['seed'][:3] == [255, 191, 39]
    assert result['flower'][:3] == [255, 175, 34]
    assert js("""()=>{const s=painting;
      return [[390,332],[404,329],[388,302],[334,359],[473,316],[492,310],[401,361],[400,495]]
       .every(([x,y])=>!areaAt(s.v,s.labels,x/1.75,y/1.75)
         && !areaAt(s.v,s.labels,x/1.75,y/1.75,true))}""")
    # An otherwise complete blue sheet must look identical whether a brush
    # went around a fixed decoration or a tap put pigment underneath it.
    assert js("""async()=>{
      const {v,labels}=painting, source=await srcImage(v.im), out=canvas(1152);
      const pixels=new Uint8ClampedArray(labels.length*4);
      const ctx=out.getContext('2d',{willReadFrequently:true});
      const render=()=>{
        finishVolume(out,v,labels,pixels,source);
        return ctx.getImageData(0,0,1152,1152).data
      };
      const blue=[29,64,192,255];
      for(let i=0;i<labels.length;i++){
        if(labels[i]&&labels[i]<128)pixels.set(blue,4*i)
      }
      const stats=countZones(v,labels,pixels);
      if(stats.covered!==stats.total||stats.filled!==8)return false;
      const brushed=render();
      for(let i=0;i<labels.length;i++)if(labels[i]>=128)pixels.set(blue,4*i);
      return render().every((px,i)=>px===brushed[i])
    }""")
    page.mouse.move(20, 20)
    page.screenshot(path=dest/'playing.png')
    tap(4)
    page.wait_for_selector('.sculpture.ready')
    assert js('painting.covered===painting.total && painting.p.done')
    page.wait_for_selector('.reviewRoot[data-ready=true]')
    page.reload()
    page.wait_for_selector('.reviewRoot[data-ready=true]')
    page.locator('[data-review="mine"]').click()
    page.wait_for_selector('.reviewRoot[data-ready=true]')
    assert js("study.mode==='mine'")
    assert not errors, errors
    if export:
        frames = js("""async()=>{
          const v=items[3], labels=regionMap(v,await readMap(v));
          const board=boardLine(v,await loadLine(v),labels), out={};
          for(const color of ['7762db','f64453','32a8f3','ff9527','2bb5a9']){
            const ink=canvas(384), ctx=ink.getContext('2d',{willReadFrequently:true});
            const brush=brushSheet(labels,ctx,false,v), flat=canvas(900);
            v.studio.preview.forEach((c,i)=>brush.fill(i+1,i===3?'#'+color:c));
            compose(flat,ink,board,true,v,labels);
            out[color]=flat.toDataURL('image/webp',.95);
            ink.width=flat.width=brush.paper.width=1
          }
          return out
        }""")
        for color, data in frames.items():
            (assets/f'strawberry-{color}-paint.webp').write_bytes(decode(data))
        (assets/'strawberry-brush.webp').write_bytes(preview)
    browser.close()
    print('PASS one real drag, eight regions, saved drawing reopened')
