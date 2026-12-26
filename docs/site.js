'use strict';
const $ = query => document.querySelector(query);
const all = query => Array.from(document.querySelectorAll(query));
const en = document.documentElement.lang === 'en';
const t = (ko, english) => en ? english : ko;
const press = (button, state) => button.setAttribute('aria-pressed', String(state));
const locale = $('#language');
const mast = $('.mast');
const filmLink = $('.heroActions a[href="watch/"]');
if (location.protocol === 'file:') {
  filmLink.href = 'watch/index.html';
  locale.href = en ? '../index.html' : 'en/index.html';
}
function nav(open) {
  mast.classList.toggle('open', open);
  $('.menu').setAttribute('aria-expanded', String(open));
}
$('.menu').onclick = () => nav(!mast.classList.contains('open'));
document.addEventListener('click', e => {
  if (!e.target.closest('.menu')) nav(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && mast.classList.contains('open')) {
    nav(false);
    $('.menu').focus();
  }
});
function syncLink() {
  locale.hash = location.hash;
}
window.addEventListener('hashchange', syncLink);
syncLink();

const reveal = $('#reveal');
const lit = $('#lit');
const flat = $('#flat');
const galleryPath = new URL('.', lit.src);
const hero = $('.compare');
function split() {
  const x = Number(reveal.value);
  hero.style.setProperty('--line', x + '%');
  hero.style.setProperty('--crop', (x - 2.5) / .95 + '%');
  reveal.setAttribute('aria-valuetext', t('완성 그림 ', 'Finished picture ') + (100-x) + '%');
}
let finishAnimation;
function stopReveal() {
  cancelAnimationFrame(finishAnimation);
  hero.classList.remove('finished');
}
reveal.oninput = () => { stopReveal(); split(); };
function finishColor() {
  stopReveal();
  const from = Number(reveal.value);
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
  const start = performance.now();
  function step(tick) {
    const u = duration ? Math.max(0, Math.min(1, (tick - start) / duration)) : 1;
    reveal.value = Math.round(from + (8 - from) * (1 - (1 - u)**3));
    split();
    if (u < 1) finishAnimation = requestAnimationFrame(step);
  }
  hero.classList.add('finished');
  step(start);
}
split();
let selected = 0;
const bootColors = all('.paint, .bootInk');
$('.paintAlong').hidden = false;
for (const color of bootColors) {
  color.onclick = async () => {
    const id = ++selected;
    const img = new Image();
    const plain = new Image();
    plain.src = new URL('../parents/flat-' + color.dataset.hue + '.webp', galleryPath);
    img.src = new URL('boots-' + color.dataset.hue + '.webp', galleryPath);
    try { await Promise.all([img.decode(), plain.decode()]); }
    catch {
      if (!img.naturalWidth || !plain.naturalWidth) {
        $('#announce').textContent = t('그림을 불러오지 못했어요. 다시 눌러 주세요.', 'Please try that color again.');
        return;
      }
    }
    if (id !== selected) return;
    $('#rainBoots').src = img.src;
    flat.src = plain.src;
    lit.src = img.src;
    if (color.classList.contains('paint')) finishColor();
    const label = color.getAttribute('aria-label');
    lit.alt = t('호찌의 장화 색은 ' + label, 'Hojji’s boots in ' + label.toLowerCase());
    $('#rainBoots').alt = lit.alt;
    const hue = ['노란', '보라색', '청록색', '분홍색', '빨간'][all('.paint').findIndex(b=>b.dataset.hue===color.dataset.hue)];
    $('#announce').textContent = t('“' + hue + ' 장화를 신고 어디로 놀러 갈까?”',
      '“Where would you go in ' + label.toLowerCase() + ' boots?”');
    bootColors.forEach(b => press(b, b.dataset.hue === color.dataset.hue));
  };
}

// Preserve the film link in older shares and releases.
function openLegacyFilm() {
  if (location.hash === '#film') location.replace(filmLink.href);
}
window.addEventListener('hashchange', openLegacyFilm);
openLegacyFilm();

// Keep the paper in the same place as the word changes.
const samples = all('[data-sample]');
const words = all('[data-word]');
const tracingPreview = $('#tracingPreview');
const traceStatus = $('#traceStatus');
let previewToken = 0;
function wordAction(word, playing) {
  word.classList.toggle('playing', playing);
  word.setAttribute('aria-label', word.textContent + (playing ? t(' 일시 정지', ' pause preview') : t(' 따라 쓰기 재생', ' play tracing preview')));
}
function stopWriting() {
  previewToken++;
  tracingPreview.pause();
  words.forEach(word => wordAction(word, false));
}
for (const word of words) {
  word.onclick = async () => {
    const same = tracingPreview.dataset.activeWord === word.dataset.word;
    if (same && !tracingPreview.paused) {
      stopWriting();
      return;
    }
    stopWriting();
    const token = previewToken;
    for (const other of words) press(other, other === word);
    for (const image of samples) {
      image.hidden = image.dataset.sample !== word.dataset.word;
      if (!image.hidden) image.loading = 'eager';
    }
    if (!same || tracingPreview.error) {
      tracingPreview.hidden = true;
      tracingPreview.dataset.activeWord = word.dataset.word;
      tracingPreview.src = new URL('../parents/trace-' + word.dataset.word + '.mp4?v=care1', galleryPath);
    }
    if (tracingPreview.ended) tracingPreview.currentTime = 0;
    traceStatus.textContent = '';
    try {
      tracingPreview.muted = true;
      await tracingPreview.play();
      if (token !== previewToken) return;
      tracingPreview.hidden = false;
      wordAction(word, true);
      traceStatus.textContent = word.textContent + t(' 따라 쓰는 중', ' tracing');
    } catch {
      if (token !== previewToken) return;
      tracingPreview.hidden = true;
      traceStatus.textContent = t('미리보기를 재생할 수 없어 쓰기 화면을 보여 드려요', 'Showing a still because the preview could not play');
    }
  };
}
tracingPreview.addEventListener('ended', () => {
  if (!tracingPreview.ended) return;
  stopWriting();
  traceStatus.textContent = t('따라 쓰기를 마치고 색칠판이 열렸어요', 'The word is complete and its coloring page opens');
});
tracingPreview.addEventListener('error', () => {
  if (!tracingPreview.error) return;
  stopWriting();
  tracingPreview.hidden = true;
  traceStatus.textContent = t('미리보기를 재생할 수 없어 쓰기 화면을 보여 드려요', 'Showing the still tracing preview');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopWriting();
});

// One playground, three shareable stops. The original anchors still work.
const stops = all('.modes a');
function showActivity(hash) {
  const active = stops.find(a => a.hash === hash);
  if (!active) return;
  for (const link of stops) {
    $(link.hash).hidden = link !== active;
    if (link === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  if (hash !== '#words') stopWriting();
  $('#play').dataset.scene = hash.slice(1);
}
$('.modes').hidden = false;
showActivity(stops.some(a=>a.hash === location.hash) ? location.hash : '#words');
for (const link of stops) link.onclick = event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  showActivity(link.hash);
  history.replaceState(history.state, '', link.hash);
  syncLink();
};
window.addEventListener('hashchange', () => showActivity(location.hash));

// A growing help index is separate from the three release highlights.
const tipIndex = $('#manual');
const query = $('#tipQuery');
const topics = all('.topic');
const tipStatus = $('#tipStatus');
query.parentElement.hidden = false;
function filterTips() {
  const term = query.value.trim().toLowerCase().normalize().replace(/\s+/g,'');
  let hits = 0;
  for (const section of topics) {
    let count = 0;
    for (const tip of section.querySelectorAll('[data-tip]')) {
      tip.hidden = !tip.textContent.toLowerCase().normalize().replace(/\s+/g,'').includes(term);
      tip.open = false;
      if (!tip.hidden) count++;
    }
    section.hidden = !count;
    section.open = !!term && !!count;
    hits += count;
  }
  tipStatus.hidden = !term;
  tipStatus.textContent = hits ? t(hits+'건을 찾았어요', 'Results · '+hits)
    : t('다른 낱말로 찾아보세요.', 'No matches. Try a different word.');
}
query.addEventListener('input',filterTips);
function revealTip() {
  if (location.hash === '#manual') {
    tipIndex.open = true;
    return;
  }
  if (!/^#tip-[a-z][a-z0-9-]*$/.test(location.hash)) return;
  const tip = $(location.hash);
  if (!tip) return;
  query.value = '';
  filterTips();
  tipIndex.open = tip.closest('.topic').open = tip.open = true;
  tip.querySelector('summary').focus({preventScroll:true});
  tip.scrollIntoView({block:'center',behavior:'instant'});
}
window.addEventListener('hashchange',revealTip);
window.addEventListener('pageshow',revealTip);
for (const link of all('.highlight')) link.onclick = () => {
  if (location.hash === link.hash) revealTip();
};

// Printed pages have a PDF and two views. In-app additions have a preview.
const extra = $('.editionMore');
const grid = $('#pictures .tiles');
const books = all('[data-book-filter]');
const tiles = [];
const pages = [];
const compact = matchMedia('(max-width: 740px)');
for (const book of books) {
  const group = all('.picture').filter(card => card.dataset.book === book.dataset.bookFilter);
  tiles.push(...group);
}
function paginate() {
  const count = compact.matches ? 4 : 8;
  const first = pages[page]?.cards[0] || tiles[0];
  pages.length = 0;
  for (const book of books) {
    const group = tiles.filter(card => card.dataset.book === book.dataset.bookFilter);
    for (let i=0; i<group.length; i+=count)
      pages.push({book, start:tiles.indexOf(group[i]), cards:group.slice(i,i+count)});
  }
  showPage(pages.findIndex(p=>p.cards.includes(first)));
}
grid.replaceChildren(...tiles);
extra.remove();
$('#pictures .kicker').textContent += t(' · 그림 '+tiles.length+'장',' · '+tiles.length+' PICTURES');
let page = 0;
function showPage(index) {
  page = (index+pages.length)%pages.length;
  const {book,start,cards} = pages[page];
  books.forEach(b=>press(b,b===book));
  tiles.forEach(card => {card.hidden = !cards.includes(card);});
  $('#bookLabel').textContent = book === books[0] ? t('큰 칸부터 차근차근','Start with big shapes') :
    t('작은 부분까지 꼼꼼히','Explore the little details');
  $('#pager').textContent = (start+1)+'–'+(start+cards.length)+' / '+tiles.length;
  $('#count').textContent = (page+1)+' / '+pages.length;
}
books.forEach(book => {
  book.onclick = () => showPage(pages.findIndex(p=>p.book===book));
});
all('[data-step]').forEach(button => {
  button.onclick = () => {
    showPage(page+Number(button.dataset.step));
    if ($('.filters').getBoundingClientRect().top<0) $('.filters').scrollIntoView({block:'start'});
  };
});
const detail = $('#detail');
const art = $('#large');
const stages = all('[data-art]');
let lid = 0;
let mode = 'lit';
function paintPicture() {
  const item = tiles[lid];
  const n = item.dataset.n;
  const title = item.querySelector('span').textContent;
  const isSimple = item.dataset.book === 'a';
  $('#code').textContent = books[isSimple ? 0 : 1].textContent + ' · ' + item.querySelector('small').textContent;
  $('#detailTitle').textContent = title;
  const printed = !item.classList.contains('extra');
  $('.switch').hidden = $('#sheetSave').hidden = $('#sheetSave+small').hidden = !printed;
  $('#question').textContent = item.dataset.question || t('이 그림을 칠한다면 어떤 색부터 써 볼까?', 'Which color would you try first?');
  $('#which').textContent = (lid+1)+' / '+tiles.length;
  const sheet = $('#sheetSave');
  if(printed) sheet.href = new URL('../sheets/'+n+'.pdf', galleryPath);
  else sheet.removeAttribute('href');
  sheet.download = 'Cloud-Village-'+n+'.pdf';
  art.alt = !printed ? title : title+' · '+stages.find(b=>b.dataset.art===mode).textContent;
  art.src = !printed ? item.href : new URL(n+'-'+mode+'.webp', galleryPath);
  stages.forEach(b=>press(b,mode===b.dataset.art));
}
tiles.forEach((button,i) => {
  button.addEventListener('click',e=>{
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !detail.showModal) return;
    e.preventDefault();
    stopWriting();
    lid = i;
    mode='lit';
    paintPicture();
    detail.showModal();
    detail.scrollTop = 0;
  });
});
stages.forEach(button => {
  button.onclick=()=>{mode=button.dataset.art;paintPicture();};
});
function step(by) {
  lid = (lid+by+tiles.length)%tiles.length;
  paintPicture();
}
$('#prevArt').onclick = () => step(-1);
$('#nextArt').onclick = () => step(1);
detail.addEventListener('keydown',e=>{
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    step(e.key === 'ArrowLeft' ? -1 : 1);
  }
});
detail.addEventListener('click',e=>{
  if (e.target !== detail) return;
  const r = detail.getBoundingClientRect();
  if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) detail.close();
});
detail.addEventListener('close',()=>{
  if (!pages[page].cards.includes(tiles[lid])) {
    showPage(pages.findIndex(p=>p.cards.includes(tiles[lid])));
    tiles[lid].focus({preventScroll:true});
  }
});
function swipe(el, action) {
  let point;
  el.addEventListener('touchstart',e=>{
    point = e.touches.length===1 ? e.touches[0] : null;
  },{passive:true});
  el.addEventListener('touchend',e=>{
    if (!point || e.touches.length) return;
    const dx = e.changedTouches[0].clientX-point.clientX;
    const dy = e.changedTouches[0].clientY-point.clientY;
    point = null;
    if (Math.abs(dx)>55 && Math.abs(dx)>2*Math.abs(dy)) action(dx>0?-1:1);
  },{passive:true});
}
swipe($('.zoomArt'), step);
swipe(grid, n=>showPage(page+n));
paginate();
compact.addEventListener('change', paginate);
document.documentElement.classList.add('enhanced');

// Keep direct links to setup answers usable across languages and on reload.
const setupAnswers = new Map(all('#install details[id]').map(el => ['#'+el.id,el]));
function showSetupAnswer(hash) {
  const answer = setupAnswers.get(hash);
  if (!answer) return;
  answer.open = true;
  answer.querySelector('summary').focus({preventScroll:true});
  answer.scrollIntoView({block:'start'});
}
window.addEventListener('hashchange', () => showSetupAnswer(location.hash));
$('#install').addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (link && link.hash === location.hash && !event.ctrlKey && !event.metaKey && !event.shiftKey)
    showSetupAnswer(link.hash);
});
const linkedAnswer = setupAnswers.get(location.hash);
if (linkedAnswer) {
  linkedAnswer.open = true;
  // Browser scroll restoration can use the old position of a longer, expanded FAQ.
  window.addEventListener('pageshow', () => {
    document.fonts.ready.then(() => requestAnimationFrame(() => {
      if (linkedAnswer.open && linkedAnswer === setupAnswers.get(location.hash))
        linkedAnswer.scrollIntoView({block:'start',behavior:'instant'});
    }));
  }, {once:true});
}

// Match the local APK against the published digest. File bytes stay on the device.
const picker = $('#apkFile');
const digest = $('#apkDigest').textContent.trim();
const result = $('#match');
const manual = t('이 기기에서는 자동 확인을 사용할 수 없어요. 아래 SHA-256 값을 비교해 주세요.', 'Automatic verification is unavailable. Compare the SHA-256 value below.');
const fail = t('원본과 달라요. 이 파일은 설치하지 말고 위의 무료 APK 받기에서 새로 받아 주세요.', 'This file differs from the original. Leave it uninstalled and use Download APK above to get a fresh copy.');
const fileState = (key,msg) => {
  result.dataset.result = key;
  result.textContent = msg;
};
if (window.crypto?.subtle && window.File?.prototype.arrayBuffer) {
  $('.localCheck').hidden = false;
  let pickID = 0;
  picker.addEventListener('change', async () => {
    const id = ++pickID;
    const file = picker.files[0];
    if (!file) return fileState('none','');
    if (file.size !== 43831008) return fileState('different',fail);
    fileState('pending', t('파일을 확인하고 있어요.', 'Checking the file…'));
    try {
      const bytes = await file.arrayBuffer();
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      if (id !== pickID) return;
      const hex = Array.from(hash, x => x.toString(16).padStart(2,'0')).join('');
      if (hex !== digest) return fileState('different',fail);
      fileState('match', t('구름마을 v2.0.32 원본과 일치해요. 내 파일 → 다운로드에서 이 파일을 열어 주세요.', 'This matches the original Cloud Village v2.0.32 APK. Open it in My Files → Downloads.'));
    } catch {
      if (id === pickID) fileState('error',manual);
    }
  });
} else {
  $('.identity p').textContent = manual;
}

const copyGuide = $('#copyGuide');
const guide = $('#guideLink');
const feedback = $('#copied');
if (navigator.clipboard?.writeText) {
  copyGuide.hidden = false;
  let reset;
  copyGuide.onclick = async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(guide.href);
      feedback.textContent = t('링크를 복사했어요.', 'Link copied.');
      reset = setTimeout(() => { feedback.textContent = ''; }, 3500);
    } catch {
      guide.hidden = false;
      feedback.textContent = t('아래 주소를 직접 복사해 주세요.', 'Copy the address below.');
    }
  };
} else {
  guide.hidden = false;
}

// Manual, linkable steps. No timer while the parent checks the tablet.
function installWalkthrough() {
  const guide = $('#install-steps');
  const panels = all('.steps li');
  const controls = $('.stepControls');
  const strip = $('.stepNumbers');
  const [previous, next] = all('.stepControls > button');
  const status = guide.querySelector('[role="status"]');
  const slides = $('.steps');
  let index = 0;
  const numbers = panels.map((panel, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = i + 1;
    button.setAttribute('aria-label', panel.querySelector('h4').textContent);
    button.setAttribute('aria-controls', panel.id);
    button.onclick = () => select(i);
    strip.append(button);
    return button;
  });
  function select(i, updateURL = true) {
    if (i < 0 || i >= panels.length) return;
    index = i;
    panels.forEach((panel, j) => {
      panel.setAttribute('aria-hidden', String(j !== i));
      if (i === j) numbers[j].setAttribute('aria-current','step');
      else numbers[j].removeAttribute('aria-current');
    });
    previous.disabled = !i;
    next.disabled = i === panels.length - 1;
    if (!updateURL) return;
    history.replaceState(history.state,'','#'+panels[i].id);
    syncLink();
    status.textContent = panels[i].innerText;
  }
  function followLink() {
    const target = panels.findIndex(panel => '#' + panel.id === location.hash);
    if (target === -1) return;
    select(target,false);
    guide.scrollIntoView({block:'start',behavior:'instant'});
    status.textContent = panels[target].innerText;
  }
  controls.hidden = false;
  previous.onclick = () => select(index - 1);
  next.onclick = () => select(index + 1);
  controls.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const dest = {ArrowRight:index+1, ArrowLeft:index-1, Home:0, End:panels.length-1}[event.key];
    if (!Number.isInteger(dest)) return;
    event.preventDefault();
    select(dest);
    numbers[index].focus({preventScroll:true});
  });
  let start;
  slides.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  slides.addEventListener('touchcancel', () => {start = null;});
  slides.addEventListener('touchend', e => {
    if (!start || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(48, Math.abs(dy)*1.5)) select(index+(dx<0 ? 1 : -1));
  }, {passive:true});
  select(0,false);
  window.addEventListener('hashchange',followLink);
  window.addEventListener('load', () => document.fonts.ready.then(followLink),{once:true});
  followLink();
}
installWalkthrough();
