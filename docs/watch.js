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
const audioButton = $('#audioButton');
const enableSound = $('#enableSound');
function reflectSound() {
  const silent = movie.muted || movie.volume === 0;
  audioButton.classList.toggle('off', silent);
  audioButton.setAttribute('aria-label', silent ? t('소리 켜기','Unmute') : t('소리 끄기','Mute'));
  if (!silent) enableSound.hidden = true;
}
function toggleSound() {
  if (movie.volume === 0) {
    movie.volume = 1;
    movie.muted = false;
  } else movie.muted = !movie.muted;
  reflectSound();
  revealControls();
}
audioButton.onclick = toggleSound;
enableSound.onclick = () => {
  enableSound.hidden = true;
  if (movie.muted || movie.volume === 0) toggleSound();
  if (movie.paused) playFilm();
};
movie.addEventListener('volumechange', reflectSound);
reflectSound();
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
async function playFilm(initial = false) {
  if (movie.ended || movie.currentTime >= movie.duration - .05) movie.currentTime = 0;
  start.hidden = true;
  try {
    await movie.play();
  } catch (error) {
    // A direct visit may lack a user gesture. Keep playback available
    // without sound, with one tap to restore the existing audio track.
    if (initial === true && error.name === 'NotAllowedError' && !movie.muted) {
      movie.muted = true;
      try {
        await movie.play();
        enableSound.hidden = false;
        setTimeout(() => { enableSound.hidden = true; }, 2600);
      } catch {
        movie.muted = false;
      }
    }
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
start.onclick = () => playFilm();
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
  if (e.key.toLowerCase() === 'm') {
    e.preventDefault();
    if (!e.repeat) toggleSound();
  } else if (e.key.toLowerCase() === 'k' || (e.code === 'Space' && !e.target.closest('button'))) {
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
  location.replace(location.protocol === 'file:' ? '../index.html' : '../');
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
else if (movie.paused && !movie.ended) playFilm(true);
