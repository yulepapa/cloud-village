"""Render two static language editions. All paths also work below a project subdirectory."""
from pathlib import Path
from html import escape
import json

ROOT=Path(__file__).resolve().parents[1]
DOC=ROOT/'docs'
REPO='https://github.com/yulepapa/cloud-village'
URL='https://yulepapa.github.io/cloud-village/'
book=json.loads((DOC/'play/catalog.js').read_text().split('const illustrations=')[1].strip().rstrip(';'))
titles=json.loads((DOC/'assets/titles.json').read_text())
extras=json.loads((ROOT/'source/additions.json').read_text())
titles.extend(row.get('titleEn',row['title']) for row in extras)
if len(book)!=len(titles):raise ValueError('Rebuild the story catalog before the site')
total=len(book)
words=len({row['title'] for row in book if not row['mode']})
paper_mb=(DOC/'assets/cloud-village.pdf').stat().st_size/1_000_000
paths={
'pencil':'<path d="m15 5 4 4M4 20l4.5-1L21 6.4a1.5 1.5 0 0 0 0-2.2L19.6 2.8a1.6 1.6 0 0 0-2.3 0L5 15.5 4 20Z"/>',
'globe':'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M3 12h18"/>',
'play':'<path fill="currentColor" stroke="none" d="M6.8 4.6A1 1 0 0 1 8.3 3.7l12.2 7.4q1.2.9 0 1.8L8.3 20.3a1 1 0 0 1-1.5-.9Z"/>',
'arrow':'<path d="M4 12h16m-7-7 7 7-7 7"/>',
'out':'<path d="M6 18 18 6M6 6h12v12"/>',
'save':'<path d="M12 2v14m-5-5 5 5 5-5M4 16v4h16v-4"/>',
'gift':'<path d="M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C10 1 5 2 5 5s3 4 7 4c2-8 7-7 7-4s-3 4-7 4Z"/>',
'compare':'<path d="m8 7-5 5 5 5m8-10 5 5-5 5"/>',
'check':'<path d="m4 12 5 5L20 6"/>',
'plus':'<path d="M6 9l6 6 6-6"/>',
}
def icon(n):
    return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+paths[n]+'</svg>'
def page(en):
    L=lambda ko,eng:eng if en else ko
    base=L('','../')
    locale=L('ko','en')
    now=URL+L('','en/')
    brand=L('구름마을','Cloud Village')
    doc=lambda s: REPO+'/blob/main/'+s+L('','.en')+'.md'
    title=L('구름마을 | 한글을 따라 쓰고 색칠하는 그림책','Cloud Village | Trace Hangul and color a story')
    summary=L(f'5~9세를 위한 무료 한글 색칠놀이. 12띠 친구들의 그림 {total}장을 손끝으로 칠하거나 종이에 인쇄해 보세요.',f'A free coloring book for ages 5 to 9. Trace Korean words, color {total} scenes with the twelve zodiac animals or print them on paper.')
    logo=f'<a class="brand" href="#top"><img src="{base}play/media/flower.svg" alt="" width="42" height="42">{brand}</a>'
    def chapter(t,a,b):
        return f'<button type="button" data-seek="{t}"><span>0:{t:02}</span>{L(a,b)}{icon("play")}</button>'
    def question(ko,en,ka,ea):
        return f'<details><summary>{L(ko,en)}{icon("plus")}</summary><p>{L(ka,ea)}</p></details>'
    def card(n):
        v=book[n-1]
        txt=escape(L(v['title'],titles[n-1]))
        mode=L('쓱쓱','First colors') if not v['mode'] else L('꼼꼼','Little details')
        return f'<a class="picture" data-book="{v["mode"]}" href="{base}play/?story={n}"><img src="{base}play/stories/{n:02}-thumb.webp" width="224" height="224" loading="lazy" alt=""><div><small>{mode}</small><b>{txt}</b></div>{icon("arrow")}</a>'
    front=[4,5,19,31,15,23,22,6]
    cards='\n'.join(card(n) for n in front+[k for k in range(1,total+1) if k not in front])
    tones=['7762db','f64453','32a8f3','ff9527','2bb5a9']
    labels=L(['보라','빨강','파랑','주황','청록'],['Violet','Red','Blue','Orange','Teal'])
    paints=''.join(f'<button type="button" data-color="{t}" aria-pressed="{str(i==0).lower()}" aria-label="{labels[i]}">{icon("check")}</button>' for i,t in enumerate(tones))
    text=f"""<!doctype html>
<html lang="{locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; script-src 'self'; media-src 'self'; object-src 'none'; form-action 'none'; base-uri 'none'">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#081d50">
<title>{title}</title>
<meta name="description" content="{summary}">
<meta property="og:title" content="{title}">
<meta property="og:type" content="website">
<meta property="og:description" content="{summary}">
<meta property="og:url" content="{now}">
<meta property="og:image" content="{URL}assets/share-{locale}.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{L('색연필 선물 상자를 여는 쫑아와 모루, 호찌','Three animal friends opening a box of colored pencils')}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{now}">
<link rel="alternate" hreflang="en" href="{URL}en/">
<link rel="alternate" hreflang="ko" href="{URL}">
<link rel="alternate" hreflang="x-default" href="{URL}">
<link rel="icon" href="{base}play/media/flower.svg">
<link rel="preload" href="{base}play/media/Jua-Regular.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="{base}site.css">
<script defer src="{base}site.js"></script>
</head>
<body id="top">
<a class="skip" href="#try">{L('본문으로','Skip to main content')}</a>
<header class="winter">
  <div class="sky"></div>
  <div class="wrap bar">{logo}
    <nav aria-label="{L('소개 메뉴','Sections')}">
      <a href="#film">{L('소개 영상','Watch')}</a>
      <a href="#pictures">{L('그림 고르기','Pictures')}</a>
      <a href="#paper">{L('종이 그림책','Print')}</a>
      <a href="{L(REPO,doc('README'))}">GitHub {icon('out')}</a>
    </nav>
    <a id="language" lang="{L('en','ko')}" hreflang="{L('en','ko')}" href="{L('en/','../')}">{icon('globe')}{L('English','한국어')}</a>
  </div>
  <div class="wrap lead">
    <div class="eyebrow">{icon('gift')}{L('구름마을의 크리스마스 선물','A Christmas gift from Cloud Village')}</div>
    <h1>{L('딸기가 꼭<br><em>빨개야</em> 할까요?','Do strawberries<br>have to be <em>red?</em>')}</h1>
    <p>{L(f'한글을 따라 쓰고, 좋아하는 색으로 칠해 보세요.<br>열두 띠 친구가 그림 {total}장 속에서 기다려요.',f'Trace a Korean word as you color.<br>{total} pictures with 12 zodiac friends.')}</p>
    <div class="actions">
      <a class="button gold" href="{base}play/?story=4">{icon('pencil')}{L('색칠 시작하기','Start coloring')}</a>
      <a class="watch" href="#film" data-watch>{icon('play')}{L('44초 소개 영상','44s demo')}</a>
    </div>
    <div class="free">{L('5~9세 추천　·　무료　·　가입 없이, 광고 없이','Ages 5–9　·　Free　·　No sign-up or ads')}</div>
  </div>
  <svg class="snow" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1440 68"><path d="M0 10C265 96 581 4 871 30C1102 54 1285 52 1440 8V68H0Z"/></svg>
</header>
<main>
<section class="wrap try" id="try">
  <div class="copy">
    <span class="kicker">{L('먼저 한 번 칠해 볼까요?','TRY A COLOR')}</span>
    <h2>{L('오늘의 딸기는<br>무슨 색이에요?','What color is<br>your strawberry?')}</h2>
    <p>{L('물감을 고르고 그림 위 손잡이를 움직여 보세요. 내 손으로 칠한 색에 빛과 그림자가 더해져요.','Choose a paint, then slide the handle across the picture. Watch your color pick up light and shadow.')}</p>
    <div class="swatches" role="group" aria-label="{L('딸기 색','Berry color')}">{paints}</div>
    <a class="line" href="{base}play/?story=4">{L('콩실이와 직접 칠하기','Color with Kongsil')}{icon('arrow')}</a>
  </div>
  <div class="sample">
    <div class="compare">
      <img id="lit" src="{base}assets/strawberry-7762db-light.webp" width="900" height="900" alt="{L('콩실이가 안고 있는 딸기. 오른쪽은 완성된 그림입니다.','Kongsil hugs a strawberry. The right side shows the shaded finish.')}">
      <img id="flat" src="{base}assets/strawberry-7762db-paint.webp" width="900" height="900" alt="">
      <div class="handle" aria-hidden="true"><span>{icon('compare')}</span></div>
      <input id="reveal" type="range" min="0" max="100" value="46" aria-label="{L('색칠과 완성 비교','Compare paint and finish')}">
    </div>
    <div class="ends"><span>{L('색칠','Paint')}</span><span>{L('완성','Finish')}</span></div>
  </div>
</section>
<section class="movie" id="film">
 <div class="wrap filmgrid">
   <div class="player">
     <video aria-label="{L('쫑아와 귀를 쓰고 모루와 호찌를 색칠하는 모습','Trace and color with Jjonga, Moru and Hojji')}" controls preload="none" playsinline poster="{base}assets/demo.jpg" width="1440" height="900" src="{base}assets/cloud-village-{locale}.mp4"></video>
     <button class="playcover" aria-label="{L('소개 영상 재생','Play demo')}">{icon('play')}</button>
   </div>
   <div class="filmtext">
    <span class="kicker">{L('실제 플레이 영상　/　44초','IN THE APP　/　44 SEC')}</span>
    <h2>{L('한 글자씩,<br>한 칸씩.','Letter by letter.<br>Color by color.')}</h2>
    <div class="chapters">
     {chapter(5,'쫑아와 ‘귀’ 따라 쓰기','Trace 귀 with Jjonga')}
     {chapter(17,'가방은 남겨 두고 옷만 쓱쓱','Brush over the outfit')}
     {chapter(22,'파란 옷에 빛과 그림자 입히기','See the blue outfit take shape')}
     {chapter(31,'모루와 물감을 왼쪽으로 옮기기','Switch hands with Moru')}
     {chapter(35,'호찌의 망토 색 바꿔 보기','Try a new cape for Hojji')}
     {chapter(40,'내 작품에서 다시 만나기','Find Jjonga in My Art')}
    </div>
    <div class="filmtools"><a download href="{base}assets/cloud-village-{locale}.mp4">{icon('save')}{L('영상 받기','Save video')}</a><a href="{base}assets/cloud-village-{L('en','ko')}.mp4">{L('English version','한국어 영상')}</a></div>
   </div>
 </div>
</section>
<section class="wrap books" id="pictures">
  <div class="heading">
   <div><span class="kicker">{L(f'두 권의 그림책　/　{total}장',f'TWO BOOKS　/　{total} PICTURES')}</span>
    <h2>{L('누구랑 색칠할까요?','Pick a friend')}</h2>
    <p>{L('큰 칸부터 시작하려면 쓱쓱, 작은 무늬까지 칠하려면 꼼꼼을 골라 보세요.','Start with big shapes in First colors or take your time with Little details.')}</p>
   </div>
   <div class="filter" role="group" aria-label="{L('그림책 고르기','Choose a book')}">
    <button data-filter="all" aria-pressed="true">{L('전체','All')}</button><button data-filter="0" aria-pressed="false">{L('쓱쓱','First colors')}</button><button data-filter="1" aria-pressed="false">{L('꼼꼼','Little details')}</button>
   </div>
  </div>
  <div class="gallery">{cards}</div>
  <button class="expand" aria-expanded="false"><span>{L(f'그림 {total}장 모두 보기',f'See all {total} pictures')}</span>{icon('plus')}</button>
</section>
<section id="paper">
 <div class="wrap print">
   <div class="sheets" aria-hidden="true"><img loading="lazy" src="{base}assets/paper-19.png" alt=""><img loading="lazy" src="{base}assets/paper-4.png" alt=""></div>
   <div class="copy">
    <span class="kicker">{L('집에서 뽑는 색칠책','PRINT AT HOME')}</span>
    <h2>{L('이번엔 색연필로<br>칠해 볼까요?','Time for<br>real pencils?')}</h2>
    <p>{L('좋아하는 그림 한 장을 골라 A4에 인쇄해 보세요. 오른쪽 위에 작은 컬러 예시가 있어요. 그림 아래 동그라미에는 오늘 쓴 색을 남겨 보세요.','Print a favorite scene on A4. Look at the small color guide in the corner, then fill the circles at the bottom with the colors you used.')}</p>
    <a class="button ink" href="{base}assets/cloud-village.pdf" download>{icon('save')}{L('그림책 받기','Get the coloring book')}</a>
    <span class="filesize">PDF　/　{total}{L('쪽',' pages')}　/　{paper_mb:.1f} MB</span>
   </div>
 </div>
</section>
<section class="wrap family" id="guide">
 <div><span class="kicker">{L('어른을 위한 안내','FOR GROWN-UPS')}</span><h2>{L('시작하기 전에','Good to know')}</h2>
 <a class="line" href="{base}play/?classic">{L('친구를 만들어 시작하기','Start with a profile')}{icon('arrow')}</a></div>
 <div class="faq">
 {question('글씨를 꼭 먼저 써야 하나요?','Can we skip tracing?',f'그림을 고르고 ‘직접 색칠하기’를 누르면 바로 칠할 수 있어요. 쓱쓱 그림책의 ‘한글부터’를 누르면 {words}개 낱말을 획 순서대로 따라 쓸 수 있어요.',f'Yes. The app controls are in Korean. Pick a picture, then choose 직접 색칠하기 to color. For one of the {words} first words, choose 한글부터 to trace the letters first. 내 작품 opens My Art.')}
 {question('어떻게 같이 놀면 좋을까요?','What can we try together?','“이 딸기는 무슨 맛일까?” 하고 물어보세요. 같은 도안을 한 장 더 뽑아 서로 다른 맛을 색으로 표현하고, 각자 고른 색을 이야기해 보세요.','Ask, “What does this strawberry taste like?” Print two copies. Each person picks a flavor and colors it in, then tries to guess the other person’s flavor.')}
 {question('어떤 기기에서 쓸 수 있나요?','Which devices work best?','태블릿을 가로로 놓거나 컴퓨터에서 여는 것을 권해요. 손가락이나 마우스로 칠할 수 있고 지원되는 펜은 필압을 반영해요. 한국어 읽기는 사용할 수 있는 음성에 따라 달라져요.','Try a tablet in landscape or a computer. A finger or mouse works, and supported pens can vary the stroke width with pressure. Korean read-aloud depends on the available voice.')}
 {question('그림은 어디에 저장되나요?','Where do the pictures go?',f'별명과 그림은 사용 중인 브라우저에 남아요. 기기를 옮기면 따라가지 않아요. 사이트 데이터를 지우기 전에 소중한 그림은 PNG로 저장해 주세요. 공유 기기에서는 다른 사람도 볼 수 있어요. <a href="{doc("SECURITY")}">저장과 개인정보 안내</a>',f'Pictures and nicknames stay in this browser. They do not sync across devices. Save favorite pictures as PNGs before clearing site data. Other people using the same device may see them. <a href="{doc("SECURITY")}">Storage and privacy</a>')}
 {question('인터넷 없이 쓸 수 있나요?','Can we play offline?',f'컴퓨터에서 <a href="{REPO}/releases/download/v2.0.1/cloud-village-offline.zip">오프라인용 ZIP</a>을 받아 압축을 풀고 index.html을 열어 보세요. 웹에서 그리던 그림과는 별도의 공간에 저장돼요.',f'Download the <a href="{REPO}/releases/download/v2.0.1/cloud-village-offline.zip">offline ZIP</a> on a computer. Extract it, then open index.html. This copy saves pictures separately from the website.')}
 </div>
</section>
</main>
<footer>
 <div class="wrap finish">
  <div>{logo}<p>{L('그림을 한 장 완성하는 동안 함께 나눈 이야기가<br>오래 남는 선물이 되기를 바랍니다.','We hope the conversations you have over a picture<br>last long after the pencils are put away.')}</p></div>
  <div class="source"><h2>{L('함께 만드는 구름마을','Build with us')}</h2>
  <p>{L('프로그램 코드는 MIT 라이선스로 공개합니다.<br>그림과 소리에는 별도 이용 조건이 있어요.','The program code is open under MIT.<br>Art and audio have separate terms.')}</p>
  <a href="{L(REPO,doc('README'))}">GitHub {icon('out')}</a>
  <a href="{doc('MEDIA')}">{L('그림과 소리 이용 안내','Media terms')}</a>
  <a href="{doc('SECURITY')}">{L('개인정보','Privacy')}</a></div>
 </div>
</footer>
</body></html>"""
    return text+'\n'

if __name__=='__main__':
    for english in (False,True):
        dest=DOC/('en/index.html' if english else 'index.html')
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_text(page(english))
