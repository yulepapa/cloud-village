"""Inspect the distributed book, not just the drawing program."""
from pathlib import Path
import json
from pypdf import PdfReader

root=Path(__file__).resolve().parents[1]
web=root/'docs/play'
sheets=json.loads((web/'catalog.js').read_text().split('const illustrations=')[1].strip().rstrip(';'))
pdf=PdfReader(root/'docs/assets/cloud-village.pdf')
assert len(pdf.pages)==len(sheets) and not pdf.attachments
curves=0
for number,(page,v) in enumerate(zip(pdf.pages,sheets),1):
    box=page.mediabox
    assert abs(float(box.width)-595.276)<.01 and abs(float(box.height)-841.89)<.01
    assert v['title'] in page.extract_text(),number
    objects=page['/Resources']['/XObject']
    assert len(objects)==1
    thumb=next(iter(objects.values())).get_object()
    assert thumb['/Width']==thumb['/Height']==672 and thumb['/Subtype']=='/Image'
    ops=page.get_contents().operations
    bitmap=[k for k,(_,op) in enumerate(ops) if op==b'Do']
    assert len(bitmap)==1
    key=bitmap[0]
    assert [int(x) for x in ops[key-1][0][:4]]==[116,0,0,116]
    # The art is drawn entirely with paths between the thumbnail and footer.
    first=next(k for k,(a,op) in enumerate(ops) if k>key and op==b'cm' and float(a[3])<0)
    depth=1
    count=0
    for values,op in ops[first:]:
        if op==b'q':depth+=1
        if op==b'Q':depth-=1
        if not depth:break
        if op in (b'rg',b'RG'):assert tuple(values) in [(0,0,0),(1,1,1)]
        assert op not in (b'Do',b'INLINE IMAGE')
        if op==b'c':count+=1
    assert count>45 and depth==0,(number,count)
    curves+=count
print('PASS',len(sheets),'A4 pages, monochrome vector artwork,',curves,'cubics, one small reference per page')
