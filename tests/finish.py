"""Saved ink and the lit album must agree, even at an intentional pinhole."""
from harness import start,sync_playwright

with sync_playwright() as w:
    for scenario in ['solid','missing','erased','no-history']:
        b,p,errors=start(w)
        js=p.evaluate
        js("""async kind=>{
         const v=getItem(258),ids=regionMap(v,await readMap(v)),sheet=canvas(384),g=sheet.getContext('2d');
         const frame=g.createImageData(384,384);
         for(let i=0;i<ids.length;i++)if(ids[i])frame.data.set([116,98,219,255],4*i);
         const [x,y]=v.centers[0];window.hole=y*384+x;
         if(kind!=='solid')frame.data[4*hole+3]=0;
         g.putImageData(frame,0,0);
         current.pics[v.i]={...emptyPic(),traced:true,ink:snapshot(sheet)};
         if(kind!=='no-history')current.pics[v.i].eraser=kind==='erased'?[hole,hole+1]:[];
         if(!save())throw Error('draft');
         await openPicture(258,true);
         window.startMs=performance.now()
        }""",scenario)
        if scenario!='solid':
            p.wait_for_timeout(2150)
            assert js('painting&&!painting.p.done&&!document.querySelector(".sculpture")')
        p.wait_for_selector('.sculpture.ready',timeout=2600)
        result=js("""async()=>{
         const elapsed=Math.round(performance.now()-startMs),c=$('.sculpture');
         const ink=await srcImage(urlFor(painting.p.finished)),g=canvas(384).getContext('2d');
         g.drawImage(ink,0,0);
         const x=hole%384,y=hole/384|0;
         const white=c.getContext('2d').getImageData(x*3+1,y*3+1,1,1).data.slice(0,3).every(ch=>ch===255);
         return {saved:g.getImageData(x,y,1,1).data[3],white,elapsed,done:painting.p.done,digest:c.toDataURL()}
        }""")
        digest=result.pop('digest')
        protected=scenario in ('erased','no-history')
        assert result['saved']==(0 if protected else 255) and result['white']==protected and result['done'],result
        assert (result['elapsed']<2300 if scenario=='solid' else result['elapsed']>=2950),result
        p.wait_for_function('()=>screen==="library"')
        js("()=>{chooseTab(2);viewer(0)}")
        p.wait_for_selector('.present canvas[data-rendered=volume]')
        assert js("$('.present .mount canvas').toDataURL()")==digest
        if protected:
            js("""()=>{const pic=current.pics[258];keepPrevious(258,pic);current.pics[258]=emptyPic();save()}""")
            p.reload()
            js("()=>{current=data.list[0];chooseTab(2);viewer(0)}")
            p.wait_for_selector('.present canvas[data-rendered=volume]')
            assert js("$('.present .mount canvas').toDataURL()")==digest
        assert not errors,errors[:3]
        print('PASS',scenario,result,flush=True)
        b.close()
