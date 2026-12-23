"""Subpixel curve energy, endpoints, and a two-colour border replay."""
import json,sys
from pathlib import Path
from collections import Counter
import numpy as np
from scipy.ndimage import maximum_filter1d
from scipy.spatial import cKDTree
from harness import start,sync_playwright
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from story_pen import sample,parts,blur,length

web=root/'docs/play'
qa=root/'build/qa/lines'
qa.mkdir(parents=True,exist_ok=True)
def rows(file):
    return json.loads(file.read_text().split('const illustrations=')[1].strip().rstrip(';'))
def ripple(s):
    # Distance to a local smooth reference at one-unit arc intervals.
    # Omit sharp corners plus a 6-unit margin in both directions.
    values=[]
    for d in parts(s['outline']):
        p=sample(d);a=p-np.roll(p,5,axis=0);b=np.roll(p,-5,axis=0)-p
        theta=np.arccos(((a*b).sum(1)/(length(a)*length(b)+1e-9)).clip(-1,1))
        keep=maximum_filter1d(theta,13,mode='wrap')<.62
        values.extend(length(p-2*blur(p,4,True)+blur(p,4*2**.5,True))[keep])
    return np.asarray(values)
def gaps(s):
    out=cKDTree(np.concatenate([sample(d,.3) for d in parts(s['outline'])]))
    strokes=[sample(d,.45) for d in parts(s['detail']) if not d.endswith('Z')]
    tips=Counter(tuple(p) for line in strokes for p in line[[0,-1]])
    return [p.tolist() for i,line in enumerate(strokes) for p in line[[0,-1]]
            if tips[tuple(p)]==1 and out.query(p)[0]>1.25
            and all(length(other-p).min()>1.1 for j,other in enumerate(strokes) if j!=i)]
data=rows(web/'catalog.js')
baseline=qa/'prev/catalog.js'
if baseline.exists():
    old=rows(baseline)
    for x,y in zip(old,data):
        assert {k for k in set(x)|set(y) if x.get(k)!=y.get(k)}=={'shape','strokeMap'}
        assert x['shape']['eyes']==y['shape']['eyes']
checks=[]
for v in data[:32]:
    n=v['story']
    raw=json.loads((web/f'stories/{n:02}.json').read_text())
    for field in ('packed','large','count','centers'):assert raw[field]==v[field]
    a=ripple(raw['shape']);b=ripple(v['shape'])
    ends=gaps(v['shape'])
    checks.append(dict(n=n,before=float(a.mean()),after=float(b.mean()),n0=len(a),n1=len(b),loose=ends))
    assert not ends,(n,ends)
    assert b.mean()<a.mean(),(n,a.mean(),b.mean())
def avg(key,k):return sum(m[key]*m[k] for m in checks)/sum(m[k] for m in checks)
ratio=avg('after','n1')/avg('before','n0')
print('PASS',len(checks),'outlines; short-scale mean residual',avg('before','n0'),avg('after','n1'),'relative reduction',1-ratio,flush=True)
with sync_playwright() as w:
    b,p,errors=start(w)
    counts=p.evaluate("""async ()=>{
      let displaced=0, hit=0, tests=0, layers=0;
      for(const v of items){
        const a=regionMap(v,await readMap(v)), proj=storyProjection(v,a);
        if(!proj)continue;
        const {points,donors}=proj;
        const source=canvas(384),ig=source.getContext('2d',{willReadFrequently:true});
        const sheet=brushSheet(a,ig,false,v);
        const tile=canvas(768),g=tile.getContext('2d',{willReadFrequently:true});g.scale(2,2);
        const test=(paint,frame)=>{
          g.save();g.clearRect(0,0,384,384);paint(g,frame);g.restore();
          const data=g.getImageData(0,0,768,768).data;
          for(let k=0;k<points.length;k++){
            const i=points[k]*4, j=donors[k]*4;
            if(data[i+3]!==255)throw Error('Patch hole '+v.i);
            for(let c=0;c<3;c++)if(data[i+c]!==Math.round(frame[j+c]*frame[j+3]/255)+255-frame[j+3])
              throw Error('Wrong border colour '+v.i+' @'+points[k]);
            tests++
          }
        };
        const paint=projectedWash(v,a,null);
        for(let j=1;j<=v.count;j+=2)sheet.fill(j,'#ec4750');
        test(paint,ig.getImageData(0,0,384,384).data);
        for(let j=2;j<=v.count;j+=2)sheet.fill(j,'#237588');
        const full=ig.getImageData(0,0,384,384).data;
        test(paint,full);
        for(let k=0;k<points.length;k++){
           const pos=points[k],x=(pos%768+.5)/2,y=((pos/768|0)+.5)/2;
           if(proj.lookup(x,y)!==donors[k])throw Error('Projection mismatch '+pos);
           if(a[(y|0)*384+(x|0)]!==a[donors[k]]){
             displaced++;
             const fixed=a.inEye?.(x,y)||a.inMark?.(x,y);
             const expected=fixed?0:(a[donors[k]]&127);
             if(areaAt(v,a,x,y,true,false)!==expected)throw Error('Hit mismatch '+v.i);
             if(fixed&&areaAt(v,a,x,y,false,true))throw Error('Assisted touch on fixed mark '+v.i);
             if(!fixed)hit++
           }
        }
        const saved=await srcImage(source.toDataURL());
        ig.clearRect(0,0,384,384);ig.drawImage(saved,0,0);
        test(projectedWash(v,a,null),ig.getImageData(0,0,384,384).data);
        ig.clearRect(0,0,384,384);test(paint,ig.getImageData(0,0,384,384).data);
        sheet.paper.width=tile.width=1;layers++
      }
      return {layers,displaced,hit,tests}
    }""")
    b.close()
    assert not errors,errors
    assert counts['layers']==len(data) and counts['hit'] and counts['tests']
print('PASS half, two colours, reloaded, cleared',counts)
(qa/'results.json').write_text(json.dumps(dict(outerResidualReduction=1-ratio,geometry=checks,display=counts),indent=2)+'\n')
