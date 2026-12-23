"""Print the same paths used by the app as true vector line art on A4."""
from pathlib import Path
from io import BytesIO
from PIL import Image
from reportlab.lib.utils import ImageReader
import json
from fontTools.pens.basePen import BasePen
from fontTools.svgLib.path import parse_path
from reportlab.lib.colors import HexColor, black, white
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

root=Path(__file__).resolve().parents[1]
web=root/'docs/play'
assets=root/'docs/assets'


class Pen(BasePen):
    """BasePen elevates quadratic Béziers to PDF cubic curves exactly."""
    def __init__(self, page, d):
        super().__init__(None)
        self.path=page.beginPath()
        parse_path(d,self)

    def _moveTo(self, p):
        self.path.moveTo(*p)

    def _lineTo(self, p):
        self.path.lineTo(*p)

    def _curveToOne(self, a,b,c):
        self.path.curveTo(*a,*b,*c)

    def _closePath(self):
        self.path.close()


def illustration(page,v,x,y,width):
    shape=v['shape']
    page.saveState()
    page.translate(x,y+width)
    page.scale(width/672,-width/672)
    page.setStrokeColor(black)
    page.setLineJoin(1)
    page.setLineCap(1)

    def path(name):
        return Pen(page,shape.get(name,name)).path

    def draw(d,pen=2,fill=None):
        if not d or not shape.get(d,d):return
        if fill is not None:page.setFillColor(fill)
        page.setLineWidth(pen or 1)
        page.drawPath(path(d),fill=int(fill is not None),stroke=int(bool(pen)),fillMode=1)

    def clip(name):
        page.clipPath(path(name),fill=0,stroke=0,fillMode=0)

    page.saveState()
    clip('outline')
    draw('detail',2.7)
    if shape.get('accent'):draw('accent',2.25)
    if shape.get('tongue'):
        draw('cheeks',1.65,white)
        draw('dark',.7,black)
        draw('mouth',2.25,black)
        page.saveState()
        clip('mouth')
        draw('tongue',1.5,white)
        page.restoreState()
        draw('mouth',2.25)
        draw('light',1.6,white)
        draw('nose',1.9,white)
        draw('brooch',2.4,white)
        draw('broochCenter',1.85,white)
    # Use black only for expressive marks. The rest stays open to crayons.
    for i,(color,w,d) in enumerate(shape.get('art',[])):
        if color in ('#482831','#842537','#70312b'):
            draw(d,w or .45,black)
        elif color=='#68daf0' and not w:
            draw(d,.7,white)
        elif color or i in shape.get('cut',[]):
            draw(d,max(w,1.75),white)
        else:
            draw(d,max(w,1.7))
    page.restoreState()
    draw('outline',3.85)
    if v['gaze']:
        draw('eyes',2.6,white)
        page.saveState()
        clip('eyes')
        for i,(cx,cy,rx,ry,theta,offset) in enumerate(v['gaze']):
            page.saveState()
            page.translate(cx+.5,cy+.5)
            page.rotate(theta)
            page.scale(rx,ry)
            dx=offset*.21
            light=-1 if (v['gaze'][0][5] if i<2 else offset)<0 else 1
            page.setFillColor(black)
            page.ellipse(dx-.76,-.90,dx+.76,.96,stroke=0,fill=1)
            page.setFillColor(white)
            page.circle(dx+.22*light,-.348,.294,stroke=0,fill=1)
            if rx>14:page.circle(dx+.43*light,.145,.128,stroke=0,fill=1)
            page.restoreState()
        page.restoreState()
        draw('eyes',2.6)
    page.restoreState()


def entries():
    return json.loads((web/'catalog.js').read_text().split('const illustrations=')[1].strip().rstrip(';'))


def book(target):
    sheets=entries()
    english=json.loads((assets/'titles.json').read_text())
    extra=json.loads((root/'source/additions.json').read_text())
    english.extend(v.get('titleEn',v['title']) for v in extra)
    if len(english)!=len(sheets):raise ValueError('Check the English titles and rebuild the story catalog')
    pdfmetrics.registerFont(TTFont('Jua',str(web/'media/Jua-Regular.ttf')))
    w,h=A4
    page=canvas.Canvas(str(target),pagesize=A4,pageCompression=1,invariant=1)
    page.setAuthor('Cloud Village')
    page.setTitle('구름마을 색칠 그림책 / Cloud Village Coloring Book')
    def caption(x,y,t,size,col='#263250',align='left'):
        page.setFillColor(HexColor(col));page.setFont('Jua',size)
        (page.drawString if align=='left' else page.drawRightString)(x,y,t)
    for i,(v,eng) in enumerate(zip(sheets,english),1):
        start='쓱쓱 그림책   /   First colors' if not v["mode"] else '꼼꼼 그림책   /   Little details'
        caption(39,h-49,'구름마을   /   Cloud Village',14)
        caption(w-39,h-49,f'{i:02}    /    {len(sheets)}',13,align='right')
        page.setStrokeColor(HexColor('#c3c9d4'));page.setLineWidth(.75);page.line(39,h-62,w-39,h-62)
        caption(39,h-88,start,12,'#57687a')
        size=min(32,350/pdfmetrics.stringWidth(v['title'],'Jua',1))
        caption(38,h-128,v['title'],size)
        caption(39,h-151,eng,min(16,352/pdfmetrics.stringWidth(eng,'Jua',1)),'#586078')
        # Preserve the reference at 417 dpi. Only this tiny colour key is a JPEG.
        reference=BytesIO()
        with Image.open(web/v['im']) as original:
            original.convert('RGB').save(reference,'JPEG',quality=91,subsampling=0,optimize=True)
        reference.seek(0)
        page.drawImage(ImageReader(reference),w-157,h-182,116,116)
        illustration(page,v,28,115,w-56)
        page.setStrokeColor(HexColor('#aab3c0'))
        caption(40,77,'내가 쓴 색   /   My colors',13)
        for j in range(5):page.circle(190+33*j,81,12,stroke=1,fill=0)
        caption(383,77,'이름  /  Name',12)
        page.line(460,75,w-40,75)
        caption(40,36,'yulepapa.github.io/cloud-village/',10,'#606d84')
        caption(w-40,36,'가정용   /   For personal and family use',10,'#606d84','right')
        page.showPage()
    page.save()
    print('Vector book',len(sheets),'pages',target.stat().st_size,'bytes')

if __name__=='__main__':
    book(assets/'cloud-village.pdf')
