"""Check the final ink compositor with one saturated pigment across the entire sheet.
Fixed expression marks and the brooch retain their own colours.
Use both the transformed silhouette and the transformed face.
"""
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
qa=root/'build/qa/lines';qa.mkdir(exist_ok=True,parents=True)
from harness import start,sync_playwright
with sync_playwright() as w:
 b,p,e=start(w)
 test=p.evaluate("""async()=>{
  const out=[];
  for(const v of items){
    const a=regionMap(v,await readMap(v)),line=boardLine(v,await loadLine(v),a);
    const ink=canvas(384),ig=ink.getContext('2d',{willReadFrequently:true}),sheet=brushSheet(a,ig,false,v);
    for(let id=1;id<=v.count;id++)sheet.fill(id,'#c02257');
    const c=canvas(1152);compose(c,ink,line,true,v,a);
    const data=c.getContext('2d').getImageData(0,0,1152,1152).data;
    const region=canvas(1152),g=region.getContext('2d',{willReadFrequently:true});
    g.scale(1152/672,1152/672);g.fillStyle='black';g.fill(line.outline,'evenodd');
    g.globalCompositeOperation='destination-out';
    for(const part of ['eyes','nose','light','dark','cheeks','mouth','brooch']){
      if(part==='brooch'&&!line.panels.brooch)continue;
      const path=line.panels[part];g.fill(path,'evenodd');g.lineWidth=2;g.stroke(path)
    }
    for(const [fill,width,path] of line.art){
      if(fill){g.fill(path);g.lineWidth=2;g.stroke(path)}
    }
    const m=g.getImageData(0,0,1152,1152).data;
    let white=0,light=0,first=[],sample=0;
    for(let i=0;i<1152*1152;i++){
       if(m[i*4+3]!==255)continue;sample++;
       if(data[i*4+1]>80)light++;
       if(data[i*4+1]>200){
        if(first.length<2)first.push([Math.round((i%1152)*672/1152),Math.round((i/1152|0)*672/1152)]);
        white++
       }
    }
    out.push({n:v.story,white,light,first,sample});
    c.width=region.width=ink.width=sheet.paper.width=1
  }
  return out
 }""")
 b.close()
 print('sample',sum(x['sample'] for x in test),'white',sum(x['white'] for x in test),'light',sum(x['light'] for x in test))
 print([x for x in test if x['white']][:16])
 (qa/'pigment.json').write_text(json.dumps(test,indent=2))
 assert not e,e
 assert test and not any(row['light'] for row in test), [row for row in test if row['light']]
