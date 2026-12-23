import json,base64,struct,collections,hashlib
from pathlib import Path
from PIL import Image
from expressions import gaze
from story_pen import prepare
from story_coverage import coverage
from story_details import decorate
WEB=Path(__file__).resolve().parents[1]/'docs/play'
ROOT=WEB.parent.parent
def unpack(v):
    raw=base64.b64decode(v)
    return b''.join(bytes((i,))*n for i,n in struct.iter_unpack('<BH',raw))
def catalog(check=False, *, root=ROOT):
    web=root/'docs/play'
    # 258..289 are published review IDs. Never insert into the original plan.
    extra=json.loads((root/'source/additions.json').read_text())
    if not isinstance(extra,list):
        raise ValueError('Expected an append-only list of stories')
    items=[]
    plan=sum(json.loads((root/'source/plan.json').read_text()),[])
    assert len(plan)==32
    base=[dict(number=i,actor=row[0],category=row[1],title=row[2],mode=int(i>16))
          for i,row in enumerate(plan,1)]
    reviews=json.loads((root/'source/line_studies.json').read_text())
    finishes=json.loads((root/'source/finishes.json').read_text())
    names=[c['name'] for c in json.loads((web/'cast.js').read_text().split('=',1)[1].strip().rstrip(';'))]
    routes=json.loads((web/'routes.json').read_text())
    assert sum(len(routes[r['title']]) for r in base[:16])==158
    if set(routes)!={r['title'] for r in base+extra if r['mode']==0}:
        raise ValueError('Check the writing guide for each easy title')
    for no,row in enumerate(extra,33):
        if (row['number']!=no or type(row['actor'])!=int or not 1<=row['actor']<=len(names)
            or row['mode'] not in (0,1) or not row['title'].strip()
            or row['category'] not in {b['category'] for b in base if b['mode']==row['mode']}):
            raise ValueError(f'Check story {no}, character, book and category')
    registered={f"{i:02}" for i in range(1,len(base+extra)+1)}
    for ext in ['.png','.json','-thumb.webp']:
        if {f.name[:-len(ext)] for f in (web/'stories').glob('*'+ext)}!=registered:
            raise ValueError('Story assets and additions.json disagree: '+ext)
    for word,strokes in routes.items():
        assert strokes and all(len(a)%2==0 and len(a)>4 and all(30<x<1410 and 30<y<870 for x,y in zip(a[::2],a[1::2])) for a in strokes),word
    for no,entry in enumerate(base+extra,1):
        actor,cat,title=entry['actor'],entry['category'],entry['title']
        key=f'stories/{no:02}'
        data=json.loads((web/(key+'.json')).read_text())
        simple=entry["mode"]==0
        assert (7<=data['count']<=14 if simple else 32<=data['count']<=64)
        small=unpack(data['packed']);big=unpack(data['large'])
        assert len(small)==384**2 and len(big)==1152**2
        if no<=len(base):
            eyes=gaze(no)
            if data['shape']['eyes'].count('M')!=len(eyes):
                raise ValueError(f'Story {no}: expression and mask disagree')
        else:
            from story_eyes import register
            eyes=register(data,web/(key+'.png'),entry,small,big)
            small,big=unpack(data['packed']),unpack(data['large'])
        assert len(data['colors'])==len(data['centers'])==data['count']
        assert set(small)==set(big)==set(range(data['count']+1))
        assert all(small[y*384+x]==i for i,(x,y,_) in enumerate(data['centers'],1))
        assert all(not small[i] for i in range(384**2) if i%384 in (0,383) or i//384 in (0,383))
        # Shared cubic geometry and display-only colour correction. The save
        # lattice, action IDs and original relief texels are not recomputed.
        data['shape']=prepare(data['shape'],reviews.get(str(no)))
        notes=finishes.get(str(no))
        if not data['shape'].get('tongue'):
            if no<=len(base) and not notes:
                raise ValueError(f'Story {no} is missing its reviewed facial details')
            decorate(data,web/(key+'.png'),entry,eyes,notes,small)
        data['strokeMap']=coverage(data['shape'],small,(notes or {}).get('insets',()))
        pigments=data.pop('colors')
        for path in (key+'.png',key+'-thumb.webp'):
            with Image.open(web/path) as f:
                assert f.size==((672,672) if path.endswith('png') else (224,224))
                f.verify()
        contacts=collections.Counter()
        for p,k in enumerate(small):
            if not k:continue
            for step in [1,384]:
                j=small[p+step]
                if j and j!=k and pigments[k-1]==pigments[j-1]:
                    contacts[min(k,j),max(k,j),pigments[k-1]]+=1
        links=sorted(j for j,c in contacts.items() if c>=3 and j[2]!='#ffffff')
        areas=collections.Counter(small)
        colors=list(dict.fromkeys(pigments[k-1] for k in sorted(range(1,len(pigments)+1),key=lambda k:-areas[k])))
        studio=dict(preview=pigments,main=colors[:10],white=[k for k,c in enumerate(pigments,1) if c=='#ffffff'],fine=[k for k,r in enumerate(data['centers'],1) if r[2]<6],links=links)
        if simple:data.update(strokes=len(routes[title]),audio='local:'+title,mask='guide/'+title)
        items.append(dict(i=257+no,id='zodiac-story-%02d'%no,story=no,gaze=eyes,friend=names[actor-1],mode=int(not simple),category=cat,broad=simple,changed=False,hot=True,title=title,colors=colors,studio=studio,im=key+'.png',thumb=key+'-thumb.webp',relief=True,**data))
    cats=[]
    for mode in (0,1):
        entries=[v for v in items if v['mode']==mode]
        groups=list(dict.fromkeys(v['category'] for v in entries));assert len(groups)==8 and len(set(v['friend'] for v in entries))==12
        cats.append([])
        for g in groups:
            ids=[v['i'] for v in entries if v['category']==g];assert len(ids)>=2
            cats[-1].append(dict(name=g,img=ids[0],samples=ids))
    js=lambda v:json.dumps(v,ensure_ascii=False,separators=(',',':'))
    text='// Generated from the reviewed story sprites.\nconst writingGuides='+js(routes)+';\nconst cats='+js(cats)+';\nconst illustrations=[\n'+',\n'.join(map(js,items))+'\n];\n'
    file=web/'catalog.js'
    if check:assert file.read_text()==text
    else:file.write_text(text)
    books=[[v for v in items if v['mode']==m] for m in (0,1)]
    print('Story',len(items),[(len(book),sum(v['count'] for v in book)) for book in books],
          sum(len(v['gaze']) for v in items),'eyes',sum(len(v['studio']['links']) for v in items),'paired edges')
    return items
if __name__=='__main__':catalog()
