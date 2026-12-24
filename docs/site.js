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
for (const color of all('.paint')) {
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
    flat.src = plain.src;
    lit.src = img.src;
    finishColor();
    const label = color.getAttribute('aria-label');
    lit.alt = t('호찌의 장화 색은 ' + label, 'Hojji’s boots in ' + label.toLowerCase());
    const hue = ['노란', '보라색', '청록색', '분홍색', '빨간'][all('.paint').indexOf(color)];
    $('#announce').textContent = t('“' + hue + ' 장화를 신고 어디로 놀러 갈까?”',
      '“Where would you go in ' + label.toLowerCase() + ' boots?”');
    all('.paint').forEach(b => press(b, b === color));
  };
}

const theater = $('#theater');
const movie = $('#movie');
const start = $('.start');
const toggle = $('#togglePlayback');
const transport = $('.transport');
const position = $('#filmTime');
const elapsed = $('#elapsed');
const expand = $('#expandFilm');
const exitFilm = $('#exitFilm');
let hideTimer, opener;
const clock = s => Math.floor(s/60) + ':' + String(Math.floor(s)%60).padStart(2,'0');
function showTime() {
  const duration = Number.isFinite(movie.duration) ? movie.duration : Number(position.max);
  position.max = duration;
  position.value = movie.currentTime;
  elapsed.textContent = clock(movie.currentTime);
  $('#totalTime').textContent = clock(duration);
  position.setAttribute('aria-valuetext', clock(movie.currentTime) + ' / ' + clock(duration));
}
function revealControls() {
  clearTimeout(hideTimer);
  theater.classList.remove('quiet');
  if (theater.open && !movie.paused && !movie.ended) {
    hideTimer = setTimeout(() => {
      if (movie.paused || !theater.open || theater.querySelector('.transport :active, #exitFilm:active')) return;
      theater.classList.add('quiet');
    }, 1850);
  }
}
function statusBar() {
  const running = !movie.paused && !movie.ended;
  toggle.setAttribute('aria-label', running ? t('일시 정지','Pause') : movie.ended ? t('다시 보기','Replay') : t('재생','Play'));
  toggle.classList.toggle('running', running);
  transport.hidden = !theater.open || !movie.readyState || !!movie.error;
  start.hidden = !movie.paused || !!movie.error || (!movie.ended && !transport.hidden);
  showTime();
  revealControls();
}
async function playFilm() {
  if (movie.ended) movie.currentTime = 0;
  start.hidden = true;
  try {
    await movie.play();
    if (!theater.open) movie.pause();
  } catch {
    if (theater.open) statusBar();
  }
}
function toggleFilm() {
  if (movie.paused) playFilm();
  else movie.pause();
}
movie.controls = false;
for (const event of ['play','playing','pause','ended','loadedmetadata']) movie.addEventListener(event, statusBar);
movie.addEventListener('timeupdate', showTime);
movie.addEventListener('error', () => {
  $('#filmError').hidden = false;
  statusBar();
});
start.onclick = playFilm;
movie.onclick = toggleFilm;
toggle.onclick = toggleFilm;
position.oninput = () => {
  movie.currentTime = Number(position.value);
  showTime();
  revealControls();
};
for (const event of ['pointermove','pointerup','focusin','keydown']) theater.addEventListener(event, revealControls);
theater.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target === position) return;
  if (e.key.toLowerCase() === 'k' || (e.code === 'Space' && !e.target.closest('button'))) {
    e.preventDefault();
    if (!e.repeat) toggleFilm();
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    movie.currentTime = Math.max(0, Math.min(Number(position.max), movie.currentTime + (e.key === 'ArrowRight' ? 5 : -5)));
  }
});
const player = $('.player');
expand.hidden = !((document.fullscreenEnabled && player.requestFullscreen) || movie.webkitEnterFullscreen);
expand.onclick = async () => {
  try {
    if (document.fullscreenElement === player) await document.exitFullscreen();
    else if (document.fullscreenEnabled && player.requestFullscreen) await player.requestFullscreen();
    else movie.webkitEnterFullscreen();
  } catch {
    if (movie.webkitEnterFullscreen) movie.webkitEnterFullscreen();
    else expand.hidden = true;
  }
};
document.addEventListener('fullscreenchange', () => {
  const full = document.fullscreenElement === player;
  expand.setAttribute('aria-label', full ? t('전체 화면 종료','Exit full screen') : t('전체 화면','Full screen'));
  revealControls();
});
function openTour(from) {
  if (theater.open) return;
  stopWriting();
  opener = from;
  nav(false);
  theater.showModal();
  movie.focus({preventScroll:true});
  playFilm();
}
function closeTour() {
  if (document.fullscreenElement === player) document.exitFullscreen().catch(() => {});
  theater.close();
}
theater.addEventListener('close', () => {
  if (theater.open) return;
  movie.pause();
  clearTimeout(hideTimer);
  theater.classList.remove('quiet');
  if (movie.readyState) movie.currentTime = 0;
  transport.hidden = true;
  start.hidden = !!movie.error;
  if (location.hash === '#film') {
    history.replaceState(history.state, '', location.pathname + location.search);
    syncLink();
  }
  (opener?.getClientRects().length ? opener : $('#film')).focus({preventScroll:true});
});
for (const link of all('a[href="#film"]')) {
  link.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    openTour(link);
  });
}
theater.addEventListener('click', e => {
  if (e.target === theater) closeTour();
});
exitFilm.onclick = closeTour;
function readFilmLink() {
  if (location.hash === '#film') openTour($('#film'));
  else if (theater.open) closeTour();
}
window.addEventListener('hashchange', readFilmLink);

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
      tracingPreview.src = new URL('../parents/trace-' + word.dataset.word + '.mp4', galleryPath);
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

// Match the local APK against the published digest. File bytes stay on the device.
const picker = $('#apkFile');
const digest = $('#apkDigest').textContent.trim();
const result = $('#match');
const manual = t('이 기기에서는 자동 확인을 사용할 수 없어요. 아래 SHA-256 값을 비교해 주세요.', 'Automatic verification is unavailable. Compare the SHA-256 value below.');
const fail = t('v2.0.5 원본과 다른 파일이에요. 설치하지 마세요.', 'This file differs from the v2.0.5 original. Do not install it.');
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
    if (file.size !== 27215473) return fileState('different',fail);
    fileState('pending', t('파일을 확인하고 있어요.', 'Checking the file…'));
    try {
      const bytes = await file.arrayBuffer();
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      if (id !== pickID) return;
      const hex = Array.from(hash, x => x.toString(16).padStart(2,'0')).join('');
      if (hex !== digest) return fileState('different',fail);
      fileState('match', t('구름마을 v2.0.5 원본과 일치해요.', 'This matches the original Cloud Village v2.0.5 APK.'));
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

readFilmLink();
