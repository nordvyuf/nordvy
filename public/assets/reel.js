// Bildspel: vanlig rullning i sidled med snäpp, så att det går att svepa, skrolla och tabba.
// Skriptet lägger till djupet (--d), knapparna, färgen bakom och filmen i den bild som är framme.
import { reduced } from './sida.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const saveData = navigator.connection?.saveData;

// Filmen hämtas först när den ska spelas. Stillbilden ligger kvar under.
export function play(video) {
  if (!video || reduced || saveData) return;
  if (!video.src) {
    video.src = video.dataset.src;
    video.addEventListener('playing', () => video.classList.add('on'));
  }
  video.play().catch(() => {});
}
export function stop(video) {
  if (!video?.src) return;
  video.pause();
}

export function setupReel(root) {
  const track = $('.reel-track', root);
  const slides = $$('.slide', track);
  const dots = $('.reel-dots', root);
  const toggle = $('.reel-play', root);
  const auto = root.hasAttribute('data-auto') && !reduced;
  let current = -1;
  let playing = auto;
  let stepping = auto; // bläddrar själv, tills besökaren tar över
  let visible = false;
  let direction = 1;
  let timer;
  let queued = false;

  const left = (i) => slides[i].offsetLeft + slides[i].offsetWidth / 2 - track.clientWidth / 2;
  const goTo = (i, behavior = reduced ? 'instant' : 'smooth') => track.scrollTo({ left: left(i), behavior });

  const buttons = slides.map((slide, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', $('h3, b', slide).textContent);
    b.addEventListener('click', () => { halt(); goTo(i); });
    dots.append(b);
    return b;
  });

  function sync() {
    const live = visible && !document.hidden;
    slides.forEach((slide, i) => {
      const video = $('video', slide);
      if (i === current && live && playing) play(video);
      else stop(video);
    });
    clearTimeout(timer);
    if (live && playing && stepping) {
      timer = setTimeout(() => {
        if (current + direction < 0 || current + direction >= slides.length) direction = -direction;
        goTo(current + direction);
      }, 6200);
    }
  }
  function frame() {
    queued = false;
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    const ds = slides.map((slide, i) => {
      const d = (slide.offsetLeft + slide.offsetWidth / 2 - mid) / slide.offsetWidth;
      if (Math.abs(d) < Math.abs((slides[best].offsetLeft + slides[best].offsetWidth / 2 - mid) / slides[best].offsetWidth)) best = i;
      return Math.max(-2, Math.min(2, d));
    });
    ds.forEach((d, i) => {
      slides[i].style.setProperty('--d', d.toFixed(3));
      slides[i].style.setProperty('--a', Math.min(1, Math.abs(d)).toFixed(3));
    });
    if (best !== current) {
      current = best;
      slides.forEach((slide, i) => {
        slide.classList.toggle('front', i === current);
        buttons[i].setAttribute('aria-current', String(i === current));
        // Bara den främsta bilden går att nå med tabb. De andra når man med knapparna.
        $$('a', slide).forEach((a) => { a.tabIndex = i === current ? 0 : -1; });
      });
      root.closest('section').style.setProperty('--glow', slides[current].style.getPropertyValue('--c'));
      sync();
    }
  }
  const schedule = () => {
    if (!queued) requestAnimationFrame(frame);
    queued = true;
  };

  function label() {
    if (!toggle) return;
    toggle.setAttribute('aria-label', playing ? 'Pausa bildspelet' : 'Spela bildspelet');
    toggle.classList.toggle('paused', !playing);
  }
  function halt() {
    // Den som bläddrar själv ska inte bli avbruten, men filmen i bilden får fortsätta.
    clearTimeout(timer);
    stepping = false;
  }
  $('.reel-prev', root).addEventListener('click', () => { halt(); goTo((current - 1 + slides.length) % slides.length); });
  $('.reel-next', root).addEventListener('click', () => { halt(); goTo((current + 1) % slides.length); });
  if (auto) toggle.addEventListener('click', () => {
    playing = !playing;
    stepping = playing;
    label();
    sync();
  });
  else toggle.remove();
  for (const type of ['pointerdown', 'wheel', 'focusin']) track.addEventListener(type, halt, { passive: true });
  // En bild i kanten bläddrar dit i stället för att öppna sidan.
  slides.forEach((slide, i) => $('a', slide).addEventListener('click', (e) => {
    if (i === current) return;
    e.preventDefault();
    goTo(i);
  }));

  track.addEventListener('scroll', schedule, { passive: true });
  new ResizeObserver(() => { goTo(Math.max(0, current), 'instant'); schedule(); }).observe(track);
  const watch = () => new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: 0.3 }).observe(root);
  // Filmen väntar tills sidan har laddat klart, så att texten och bilden kommer först.
  if (document.readyState === 'complete') watch();
  else addEventListener('load', () => setTimeout(watch, 400), { once: true });
  document.addEventListener('visibilitychange', () => sync());

  root.classList.add('ready');
  $('.reel-ctrl', root).hidden = false;
  label();
  goTo(Number(root.dataset.start || 0), 'instant');
  frame();
}
