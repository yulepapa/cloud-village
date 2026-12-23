'use strict';
const one = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const en = document.documentElement.lang === 'en';
const compare = one('.compare');
const input = one('#reveal');
function reveal() {
  compare.style.setProperty('--reveal', input.value + '%');
  input.setAttribute('aria-valuetext', en ? 'Paint ' + input.value + '%' : '색칠 ' + input.value + '%');
}
input.addEventListener('input', reveal);
reveal();
let request = 0;
for (const paint of all('[data-color]')) {
  paint.addEventListener('click', async () => {
    const now = ++request;
    const next = ['paint', 'light'].map(stage => {
      const img = new Image();
      img.src = new URL('strawberry-' + paint.dataset.color + '-' + stage + '.webp', one('#lit').src).href;
      return img;
    });
    try {
      await Promise.all(next.map(img => img.decode()));
    } catch {
      if (!next.every(img => img.naturalWidth)) return;
    }
    if (now !== request) return;
    one('#flat').src = next[0].src;
    one('#lit').src = next[1].src;
    for (const item of all('[data-color]')) item.setAttribute('aria-pressed', String(item === paint));
    one('#lit').alt = en ? 'Kongsil with a strawberry in ' + paint.getAttribute('aria-label') :
      '콩실이가 안고 있는 딸기, 선택한 물감은 ' + paint.getAttribute('aria-label');
  });
}

const player = one('.player video');
const cover = one('.playcover');
function play(time) {
  if (Number.isFinite(time)) {
    const seek = () => { player.currentTime = time; };
    if (player.readyState) seek();
    else player.addEventListener('loadedmetadata', seek, {once: true});
  }
  cover.hidden = true;
  player.controls = true;
  player.play().catch(() => { player.controls = true; });
}
player.addEventListener('play', () => { cover.hidden = true; });
cover.addEventListener('click', () => play());
one('[data-watch]').addEventListener('click', () => play(0));
const chapters = all('[data-seek]');
for (const chapter of chapters) {
  chapter.addEventListener('click', () => play(Number(chapter.dataset.seek)));
}
player.addEventListener('timeupdate', () => {
  const current = chapters.filter(el => +el.dataset.seek <= player.currentTime).pop();
  for (const item of chapters) item.setAttribute('aria-current', String(item === current));
});
player.addEventListener('ended', () => { cover.hidden = false; player.controls = false; });
const cards = all('.picture');
const more = one('.expand');
let mode = 'all';
let expanded = false;
function list() {
  const matching = cards.filter(el => mode === 'all' || el.dataset.book === mode);
  for (const item of cards) {
    const index = matching.indexOf(item);
    item.hidden = index < 0 || (!expanded && index >= 8);
  }
  for (const button of all('[data-filter]')) button.setAttribute('aria-pressed', String(button.dataset.filter === mode));
  more.setAttribute('aria-expanded', String(expanded));
  more.querySelector('span').textContent = expanded ? (en ? 'Show fewer' : '접어 보기') :
    en ? 'See all ' + matching.length + ' pictures' : '그림 ' + matching.length + '장 모두 보기';
}
for (const button of all('[data-filter]')) {
  button.addEventListener('click', () => { mode = button.dataset.filter; expanded = false; list(); });
}
more.addEventListener('click', () => {
  expanded = !expanded;
  list();
  if (!expanded) one('#pictures').scrollIntoView();
  else if (more.matches(':focus-visible')) cards.filter(c => !c.hidden)[8].focus();
});
list();
const lang = one('#language');
function syncLanguageLink() {
  const url = new URL(lang.href);
  url.hash = location.hash;
  lang.href = url.href;
}
window.addEventListener('hashchange', syncLanguageLink);
syncLanguageLink();
player.controls = false;
document.body.classList.add('ready');
