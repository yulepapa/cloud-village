'use strict';
const $ = query => document.querySelector(query);
const en = document.documentElement.lang === 'en';
const t = (ko, english) => en ? english : ko;
const theater = $('#theater');
const movie = $('#movie');
const start = $('.start');
const toggle = $('#togglePlayback');
const transport = $('.transport');
const position = $('#filmTime');
const elapsed = $('#elapsed');
const expand = $('#expandFilm');
const exitFilm = $('#exitFilm');
let hideTimer;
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
  if (!movie.paused && !movie.ended && !movie.error) {
    hideTimer = setTimeout(() => {
      if (movie.paused || theater.querySelector('.transport :active, #exitFilm:active')) return;
      theater.classList.add('quiet');
    }, 1350);
  }
}
function statusBar() {
  const running = !movie.paused && !movie.ended && !movie.error;
  toggle.setAttribute('aria-label', running ? t('일시 정지','Pause') : movie.ended ? t('다시 보기','Replay') : t('재생','Play'));
  toggle.classList.toggle('running', running);
  transport.hidden = !movie.readyState || !!movie.error;
  start.hidden = !movie.paused || !!movie.error || movie.currentTime > 0 && !movie.ended;
  showTime();
  if (running) {
    clearTimeout(hideTimer);
    theater.classList.add('quiet');
  } else revealControls();
}
async function playFilm() {
  if (movie.ended || movie.currentTime >= movie.duration - .05) movie.currentTime = 0;
  start.hidden = true;
  try {
    await movie.play();
  } catch {
    // Playback can require a second tap when opened from a shared link.
  } finally {
    statusBar();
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
movie.onclick = e => {
  if (e.pointerType === 'touch' && !movie.paused) revealControls();
  else toggleFilm();
};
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

function leaveFilm() {
  movie.pause();
  location.replace('../');
}
exitFilm.onclick = leaveFilm;
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !document.fullscreenElement) leaveFilm();
});
window.addEventListener('pagehide', () => movie.pause());
movie.focus({preventScroll:true});
// A cached film can start before the deferred script receives any media events.
statusBar();
if (movie.error) $('#filmError').hidden = false;
else if (movie.paused && !movie.ended) playFilm();
