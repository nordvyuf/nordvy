// Exempelsidan: filtret, den rörliga förhandsvisningen och rutan där man provar en demosida.
import { reduced } from './sida.js';
import { play, stop } from './reel.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const cards = $$('.demo-item');

// Filtret. Korten glider till sin nya plats där webbläsaren kan det.
const filter = $('.filter');
const status = $('#antal');
cards.forEach((card, i) => { card.style.viewTransitionName = 'demo-' + i; });
function show(kind) {
  cards.forEach((card) => { card.hidden = Boolean(kind) && !card.dataset.kan.split(' ').includes(kind); });
  $$('button', filter).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === kind)));
  status.textContent = cards.filter((card) => !card.hidden).length + ' sidor visas';
}
filter.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  if (document.startViewTransition && !reduced) document.startViewTransition(() => show(button.dataset.f));
  else show(button.dataset.f);
});
filter.hidden = false;

// Med mus spelas filmen när man pekar på kortet. På mobilen spelas det kort som är mitt i bild.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  for (const card of cards) {
    const video = $('video', card);
    card.addEventListener('pointerenter', () => play(video));
    card.addEventListener('pointerleave', () => stop(video));
    card.addEventListener('focusin', () => play(video));
    card.addEventListener('focusout', () => stop(video));
  }
} else {
  const middle = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) (isIntersecting ? play : stop)($('video', target));
  }, { rootMargin: '-42% 0px -42% 0px' });
  cards.forEach((card) => middle.observe(card));
}

// Rutan där man provar sidan. De vanliga länkarna fungerar också utan skript.
const viewer = $('#viewer');
const screenArea = $('.screen', viewer);
const device = $('.device', viewer);
if (viewer.showModal) {
  for (const card of $$('.demo-item')) {
    const shot = $('.shot', card);
    const name = $('h2', card).textContent;
    const button = document.createElement('button');
    button.textContent = 'Prova ' + name;
    button.type = 'button';
    button.className = 'btn btn-p try';
    button.setAttribute('aria-haspopup', 'dialog');
    $('.demo-text .link', card).replaceWith(button);
    function open() {
      $('#viewer-title').textContent = name;
      $('a', viewer).href = shot.href;
      device.setAttribute('aria-pressed', 'false');
      const frame = document.createElement('iframe');
      frame.title = 'Prova ' + name;
      frame.src = shot.href + (reduced ? '?utan-rorelse' : '');
      screenArea.replaceChildren(frame);
      stop($('video', card));
      viewer.showModal();
    }
    button.addEventListener('click', open);
    shot.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open();
    });
  }
  device.addEventListener('click', () => {
    device.setAttribute('aria-pressed', String(device.getAttribute('aria-pressed') !== 'true'));
  });
  $('.close', viewer).addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => screenArea.replaceChildren());
  viewer.addEventListener('click', e => {
    if (e.target === viewer) viewer.close();
  });
}
