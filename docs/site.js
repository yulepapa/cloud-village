'use strict';
const $ = query => document.querySelector(query);
const all = query => Array.from(document.querySelectorAll(query));
const en = document.documentElement.lang === 'en';
const t = (ko, english) => en ? english : ko;
const press = (button, state) => button.setAttribute('aria-pressed', String(state));
const locale = $('#language');
const mast = $('.mast');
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
const galleryPath = new URL('.', lit.src);
const hero = $('.compare');
function split() {
  const x = Number(reveal.value);
  hero.style.setProperty('--line', x + '%');
  hero.style.setProperty('--crop', (x - 2.5) / .95 + '%');
  reveal.setAttribute('aria-valuetext', t('완성 그림 ', 'Finished picture ') + (100-x) + '%');
}
reveal.oninput = split;
split();
let selected = 0;
for (const color of all('.paint')) {
  color.onclick = async () => {
    const id = ++selected;
    const img = new Image();
    img.src = new URL('boots-' + color.dataset.hue + '.webp', galleryPath);
    try { await img.decode(); }
    catch {
      if (!img.naturalWidth) {
        $('#announce').textContent = t('그림을 불러오지 못했어요. 다시 눌러 주세요.', 'Please try that color again.');
        return;
      }
    }
    if (id !== selected) return;
    if (Number(reveal.value)>38) {
      reveal.value = 17;
      split();
    }
    lit.src = img.src;
    const label = color.getAttribute('aria-label');
    lit.alt = t('호찌의 장화 색은 ' + label, 'Hojji’s boots in ' + label.toLowerCase());
    $('#announce').textContent = lit.alt;
    all('.paint').forEach(b => press(b, b === color));
  };
}

const movie = $('#movie');
const start = $('.start');
const chapters = all('[data-seek]');
let seekTo = null;
function cue() {
  if (seekTo !== null && movie.readyState > 0) {
    movie.currentTime = seekTo;
    seekTo = null;
  }
}
function play(time) {
  start.hidden = true;
  movie.controls = true;
  seekTo = time;
  cue();
  movie.play().catch(() => {
    if (movie.paused && !movie.error) start.hidden = false;
  });
}
function highlight() {
  const time = movie.currentTime;
  chapters.forEach((b, i) => {
    const end = i + 1 < chapters.length ? Number(chapters[i+1].dataset.seek) : 45.6;
    if (time >= Number(b.dataset.seek) && time < end) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });
}
movie.addEventListener('loadedmetadata', cue);
movie.addEventListener('play', () => { start.hidden = true; });
movie.addEventListener('timeupdate', highlight);
movie.addEventListener('ended', () => { start.hidden = false; movie.controls = false; });
movie.addEventListener('error', () => { start.hidden = true; movie.controls = true; });
movie.controls = false;
start.onclick = () => play(0);
$('[data-watch]').onclick = () => play(0);
for (const b of chapters) {
  b.onclick = () => {
    play(Number(b.dataset.seek) + .32);
    const rect = movie.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight) movie.scrollIntoView({block:'center'});
  };
}

const tiles = all('.picture');
const books = all('[data-book-filter]');
const count = 8;
let page = 0;
function showPage(index) {
  const total = Math.ceil(tiles.length/count);
  page = (index+total)%total;
  const detailed = page>=2;
  books.forEach((b,i)=>press(b,i===Number(detailed)));
  tiles.forEach((card,i) => {card.hidden = Math.floor(i/count)!==page;});
  $('#bookLabel').textContent = detailed ? t('작은 부분까지 · 11~17칸','More detail · 11–17 shapes') :
    t('큰 칸부터 · 2~7칸','Start big · 2–7 shapes');
  $('#pager').textContent = (page*count+1)+'–'+((page+1)*count)+' / '+tiles.length;
  $('#count').textContent = (page+1)+' / '+total;
}
books.forEach((button,i) => {
  button.onclick = () => showPage(i*2);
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
  $('#question').textContent = item.dataset.question;
  $('#which').textContent = Number(n)+' / '+tiles.length;
  const sheet = $('#sheetSave');
  sheet.href = new URL('../sheets/'+n+'.pdf', galleryPath);
  sheet.download = 'Cloud-Village-'+n+'.pdf';
  art.alt = title+' · '+stages.find(b=>b.dataset.art===mode).textContent;
  art.src = new URL(n+'-'+mode+'.webp', galleryPath);
  stages.forEach(b=>press(b,mode===b.dataset.art));
}
tiles.forEach((button,i) => {
  button.addEventListener('click',e=>{
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !detail.showModal) return;
    e.preventDefault();
    movie.pause();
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
  if (Math.floor(lid/count) !== page) {
    showPage(Math.floor(lid/count));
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
swipe($('.tiles'), n=>showPage(page+n));
showPage(0);
document.documentElement.classList.add('enhanced');
