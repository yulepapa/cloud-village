"""Build a bilingual, home-printable PDF from the same line renderer as the app."""
from pathlib import Path
import argparse
import base64
import json
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

root=Path(__file__).resolve().parents[1]
web=root/'docs/play'
assets=root/'docs/assets'

def render(pages,server):
    from playwright.sync_api import sync_playwright
    pages.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as w:
        browser=w.chromium.launch(chromium_sandbox=True)
        page=browser.new_page()
        page.goto(server.rstrip('/')+'/?story=4')
        page.wait_for_selector('.reviewRoot[data-ready=true]')
        for n in range(1,33):
            img=page.evaluate("""async n=>{
                const v=items[n-1],size=2048,c=canvas(size),ctx=c.getContext('2d');
                ctx.fillStyle='white';ctx.fillRect(0,0,size,size);
                const path=await loadLine(v);
                ctx.scale(size/1152,size/1152);
                drawStoryInk(ctx,path);
                return c.toDataURL()
            }""",n)
            (pages/f'{n:02}.png').write_bytes(base64.b64decode(img.split(',')[1]))
        browser.close()

def book(pages,target):
    entries=json.loads((web/'catalog.js').read_text().split('const illustrations=')[1].strip().rstrip(';'))
    english=json.loads((assets/'titles.json').read_text())
    assert len(english)==32
    pdfmetrics.registerFont(TTFont('Jua',str(web/'media/Jua-Regular.ttf')))
    w,h=A4
    page=canvas.Canvas(str(target),pagesize=A4,pageCompression=1,invariant=1)
    page.setAuthor('Cloud Village')
    page.setTitle('구름마을 색칠 그림책 / Cloud Village Coloring Book')
    def caption(x,y,t,size,col='#263250',align='left'):
        page.setFillColor(HexColor(col));page.setFont('Jua',size)
        (page.drawString if align=='left' else page.drawRightString)(x,y,t)
    for i,(v,eng) in enumerate(zip(entries,english),1):
        start='쓱쓱 그림책   /   First colors' if i<=16 else '꼼꼼 그림책   /   Little details'
        caption(39,h-49,'구름마을   /   Cloud Village',14)
        caption(w-39,h-49,f'{i:02}    /    32',13,align='right')
        page.setStrokeColor(HexColor('#c3c9d4'));page.setLineWidth(.75);page.line(39,h-62,w-39,h-62)
        caption(39,h-88,start,12,'#57687a')
        size=min(32,350/pdfmetrics.stringWidth(v['title'],'Jua',1))
        caption(38,h-128,v['title'],size)
        caption(39,h-151,eng,16,'#586078')
        page.drawImage(str(web/f'stories/{i:02}-thumb.webp'),w-157,h-182,116,116)
        page.drawImage(str(pages/f'{i:02}.png'),25,112,w-50,w-50)
        page.setStrokeColor(HexColor('#aab3c0'))
        caption(40,77,'내가 쓴 색   /   My colors',13)
        for j in range(5):page.circle(190+33*j,81,12,stroke=1,fill=0)
        caption(383,77,'이름  /  Name',12)
        page.line(460,75,w-40,75)
        caption(40,36,'yulepapa.github.io/cloud-village/',10,'#606d84')
        caption(w-40,36,'가정용   /   For personal and family use',10,'#606d84','right')
        page.showPage()
    page.save()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--server',default='http://127.0.0.1:8080')
    parser.add_argument('--pages',type=Path,default=root/'build/paper')
    parser.add_argument('--reuse',action='store_true')
    args=parser.parse_args()
    if not args.reuse:render(args.pages,args.server)
    book(args.pages,assets/'cloud-village.pdf')
