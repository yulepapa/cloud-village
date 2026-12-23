"""No colour should be borrowed from the face by an assisted tap in a pupil."""
from harness import start,sync_playwright
with sync_playwright() as w:
    b,p,err=start(w)
    result=p.evaluate("""async()=>{
      let eyes=0,points=0,underlyingEdgeSamples=0,centers=0,assisted=0,pen=0;
      const c=canvas(1).getContext('2d');
      for(const v of items){
        const map=regionMap(v,await readMap(v)),path=new Path2D(v.shape.eyes);
        storyProjection(v,map);
        for(const [idx,[x,y]] of v.centers.entries()){
          if(areaAt(v,map,x+.5,y+.5)!==idx+1)throw Error('Paint center lost: '+v.i+'/'+idx)
        }
        for(const [x,y,a,b] of v.gaze){
          eyes++;
          if(areaAt(v,map,x/1.75,y/1.75))centers++;
          const radius=Math.ceil(Math.max(a,b)/1.75+2);
          for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
            const u=Math.floor(x/1.75)+i+.5,vv=Math.floor(y/1.75)+j+.5;
            if(!c.isPointInPath(path,u*1.75,vv*1.75,'evenodd'))continue;
            points++;
            if(map[Math.floor(vv)*384+Math.floor(u)])underlyingEdgeSamples++;
            if(areaAt(v,map,u,vv,false,true))assisted++;
            if(areaAt(v,map,u,vv,true,true))pen++;
          }
        }
      }
      return {eyes,points,underlyingEdgeSamples,centers,assisted,pen}
    }""")
    b.close()
    print(result)
    assert result['eyes']>0 and result['points']>0 and not err
    assert not any(result[n] for n in ('centers','assisted','pen'))
