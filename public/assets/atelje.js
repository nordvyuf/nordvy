// Prova att ändra själv (/sa-funkar-det): ett påhittat bageri som byggs upp av svaren och sedan går att ändra.
import { reduced } from './sida.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// En enda scen, byggd av riktiga länkar, text och fotografi.
// När besökaren tar över får inga väntande animationer skriva över deras val.
const atelier = $('.atelier');
const bakery = $('.bakery');
const replay = $('#replay');
const animations = new Set();
const ease = 'cubic-bezier(.22,1,.36,1)';
let visible = false;
let paused = false;
let started = false;

function motion(node, frames, duration, delay = 0, easing = ease) {
  if (reduced || !node.animate) return;
  const animation = node.animate(frames, { duration, delay, easing, fill: 'backwards' });
  animations.add(animation);
  animation.onfinish = () => animations.delete(animation);
}

function playbackLabel() {
  const title = !atelier.classList.contains('building') ? 'Spela igen' : paused ? 'Fortsätt' : 'Pausa';
  replay.title = title;
  replay.setAttribute('aria-label', title);
  $('span', replay).textContent = title;
  replay.classList.toggle('paused', paused);
}

function finishBuild() {
  started = true;
  atelier.classList.add('ready');
  animations.forEach(animation => animation.cancel());
  animations.clear();
  atelier.classList.remove('building');
  paused = false;
  playbackLabel();
}

function syncPlayback() {
  for (const animation of animations) {
    if (paused || !visible || document.hidden) animation.pause();
    else if (animation.playState === 'paused') animation.play();
  }
  playbackLabel();
}

function construct() {
  finishBuild();
  if (reduced || !bakery.animate) return;
  atelier.classList.add('building');
  const rise = { opacity: [0, 1], transform: ['translateY(15px)', 'translateY(0)'] };
  // Svaren lämnar plats åt en skiss. Samma namn och handlingar blir synliga i sidan.
  const buildAt = 3990;
  const panel = $('.brief-scene');
  // Låt orden lämna svaren och landa på rätt plats i det faktiska sidhuvudet.
  const destinations = [$('.brand'), $('.shopbar a')];
  $$('.reply span').forEach((source, i) => {
    const target = destinations[i];
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const delta = 'translate(' + (from.left + from.width/2 - to.left - to.width/2) +
      'px,' + (from.top + from.height/2 - to.top - to.height/2) + 'px) scale(.8)';
    motion(target, [
      { opacity: 0, transform: delta },
      { opacity: 1, transform: delta, offset: .1 },
      { opacity: 1, transform: 'translate(0,0) scale(1)' }
    ], 520, buildAt - 280 + i*85, 'cubic-bezier(.55,0,.2,1)');
  });
  motion(panel, [
    { opacity: 1, transform: 'translateY(0)' },
    { opacity: 1, transform: 'translateY(0)', offset: .91 },
    { opacity: 0, transform: 'translateY(-16px)' }
  ], buildAt, 0, 'linear');
  $$('.exchange > *').forEach((bubble, i) => {
    motion(bubble, rise, 320, [0, 620, 1430, 2180][i]);
  });
  const build = (node, frames, duration, delay = 0, easing) =>
    motion(node, frames, duration, buildAt + delay, easing);
  build($('.shoptype'), rise, 340);

  build($('.photo'), { transform: ['translateX(100%)', 'translateX(0)'] }, 480, 390);
  build($('.photo img'), { transform: ['translateX(-100%)', 'translateX(0)'] }, 480, 390);
  build($('.slogan span'), rise, 370, 980);
  build($('.slogan em'), rise, 380, 1170);
  build($('.order'), { opacity: [0, 1, 1], transform: ['scale(.66)', 'scale(1.05)', 'scale(1)'] }, 370, 2160);
  build($('.guide'), [
    { opacity: 0, transform: 'scaleX(.04)' },
    { opacity: 1, transform: 'scaleX(1)', offset: .24 },
    { opacity: 1, transform: 'scaleX(1)', offset: .83 },
    { opacity: 0, transform: 'scaleX(1)' }
  ], 1100, 890, 'linear');
  const cursor = $('.pen');
  // Följ det riktiga textblocket, även när besökaren har bytt format.
  const box = bakery.getBoundingClientRect();
  const title = $('.slogan').getBoundingClientRect();
  const button = $('.order');
  const w = box.width, h = box.height;
  const left = (title.left - box.left) / w - .01;
  const top = (title.top - box.top) / h - .015;
  const bottom = (title.bottom - box.top) / h + .015;
  const right = left + (w < 581 ? .75 : atelier.classList.contains('split') ? .42 : .48);
  const x = left + (button.offsetWidth - 14) / w;
  const y = bottom + .07;
  Object.assign($('.guide').style, {
    left: left*100 + '%', top: top*100 + '%',
    width: (right-left)*100 + '%', height: (bottom-top)*100 + '%'
  });
  const points = [[.82,.33,0,0],[.73,.46,1,.12],[left,top,1,.30],[right,top,1,.45],
    [right,bottom,1,.57],[x,y,1,.72],[x,y,1,.80],[x+.09,y+.04,0,1]];
  const path = cursor.animate(points.map(([x,y,opacity,offset]) => ({
    transform: 'translate3d(' + x*w + 'px,' + y*h + 'px,0)', opacity, offset,
    easing: 'cubic-bezier(.55,0,.25,1)'
  })), { duration: 3020, delay: buildAt });
  animations.add(path);
  path.onfinish = finishBuild;
  syncPlayback();
}

replay.addEventListener('click', () => {
  if (!atelier.classList.contains('building')) construct();
  else {
    paused = !paused;
    syncPlayback();
  }
});
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting && entry.intersectionRatio >= .22;
  if (visible && !started) construct();
  else syncPlayback();
}, { threshold: .22 }).observe(atelier);
document.addEventListener('visibilitychange', syncPlayback);
bakery.addEventListener('focusin', finishBuild);
$('.board').addEventListener('click', () => {
  if (atelier.classList.contains('building')) finishBuild();
});
let sceneWidth = innerWidth;
window.addEventListener('resize', () => {
  if (innerWidth !== sceneWidth && atelier.classList.contains('building')) finishBuild();
  sceneWidth = innerWidth;
});
function paintColor(color) {
  bakery.dataset.color = color;
  $$('.swatches button').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.color === color)));
}
for (const swatch of $$('.swatches button')) {
  swatch.addEventListener('click', () => {
    finishBuild();
    paintColor(swatch.dataset.color);
    motion($('.order'), { transform: ['scale(.94)', 'scale(1.04)', 'scale(1)'] }, 300);
    motion($('.brand svg'), { transform: ['rotate(-20deg)','rotate(0)'] }, 330);
  });
}
for (const control of [$('#letter'), $('#split'), $('#phone')]) {
  control.addEventListener('click', () => {
    finishBuild();
    const enabled = atelier.classList.toggle(control.id);
    control.setAttribute('aria-pressed', String(enabled));
    if (control.id === 'phone') motion(bakery, { transform: ['scale(.96)','scale(1)'] }, 340);
    else motion($('.typeset'), { opacity: [.2,1], transform: ['translateX(-12px)','translateX(0)'] }, 320);
    if (control.id !== 'letter') motion($('.photo img'), { opacity: [.45,1], transform: ['scale(1.06)','scale(1)'] }, 350);
  });
}

replay.hidden = reduced;
if (reduced) finishBuild();
