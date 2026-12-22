// Startsidan: meny, animationer, demon i toppen, demominiatyrerna och kontaktformuläret.

import { setupTryIt } from './prova.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const forced = new URLSearchParams(location.search).has('utan-rorelse');
let reduced = forced || preference.matches;

/* ------------------------------------------------------------ sidhuvud */

const head = $('#head');
const nav = $('#nav');
const burger = $('.burger');
const closeNav = () => {
  nav.classList.remove('open');
  burger.setAttribute('aria-expanded', 'false');
};
burger.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  burger.setAttribute('aria-expanded', String(open));
  if (open) $('a', nav).focus();
});
nav.addEventListener('click', (e) => e.target.closest('a') && closeNav());
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    closeNav();
    burger.focus();
  }
});

nav.addEventListener('keydown', e => {
  if (e.key === 'Tab' && !e.shiftKey && e.target === nav.querySelector('li:last-child a')) closeNav();
});

const navLinks = $$('.nav a');
const spy = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) navLinks.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#${entry.target.id}`));
    }
  },
  { rootMargin: '-45% 0px -50% 0px' },
);
$$('main section[id]').forEach((s) => spy.observe(s));

/* --------------------------------------------------------- animationer */

function element(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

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

setupTryIt({ finishBuild, motion, paintColor });

const tl = $('#tl');
const steps = $$('.tl li');
const premium = $('.plan.hl');
const bar = $('#mbar');
const contact = $('#kontakt');
const hero = $('.hero');
const clamp = x => Math.max(0, Math.min(1, x));
const nativeScroll = CSS.supports('animation-timeline: scroll()');
let pending = false;

function frame() {
  pending = false;
  const mid = innerHeight / 2;
  const line = tl.getBoundingClientRect();
  const card = premium.getBoundingClientRect();
  const active = steps.reduce((last, item, i) => item.getBoundingClientRect().top + 20 <= mid ? i : last, -1);
  const show = scrollY > hero.offsetHeight * .7 && contact.getBoundingClientRect().top > mid;
  head.classList.toggle('solid', scrollY > 8);
  bar.classList.toggle('show', show);
  bar.inert = !show;
  if (reduced) return;
  if (!nativeScroll) head.style.setProperty('--read', scrollY / (root.scrollHeight - innerHeight));
  tl.style.setProperty('--p', clamp((mid - line.top - 12) / (line.height - 24)));
  steps.forEach((item, i) => item.classList.toggle('lit', i === active));
  premium.classList.toggle('centered', Math.abs(card.top + card.height / 2 - mid) < mid * .5);
}
function schedule() {
  if (!pending) requestAnimationFrame(frame);
  pending = true;
}
addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', schedule);
const facts = $$('.facts b').map(b => ({ node: b.firstChild, text: b.firstChild.data }));
function count(start) {
  if (reduced) return;
  const p = clamp((performance.now() - start) / 400);
  for (const {node, text} of facts) {
    node.data = p === 1 ? text : Math.round(Number(text.replace(/\s/g, '')) * (1 - (1-p)**3)).toLocaleString('sv-SE');
  }
  if (p < 1) requestAnimationFrame(() => count(start));
}

const once = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    once.unobserve(target);
    if (reduced) continue;
    if (target.matches('.facts')) count(performance.now());
    else target.classList.add('arrive');
  }
});
function prepareWords() {
  const copy = $('#varfor .lead');
  const words = copy.textContent.split(' ');
  copy.replaceChildren();
  words.forEach((word, i) => {
    const span = element('span', word);
    span.style.setProperty('--from', (10 + i * 48 / words.length) + '%');
    copy.append(span, ' ');
  });
}
const wordsObserver = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return;
  wordsObserver.disconnect();
  prepareWords();
}, { rootMargin: '600px' });
wordsObserver.observe($('#varfor'));

function setup() {
  reduced = forced || preference.matches;
  root.classList.toggle('still', reduced);
  root.classList.toggle('moving', !reduced);
  replay.hidden = reduced;
  $('.wave-toggle').hidden = reduced;
  if (reduced) {
    finishBuild();
    facts.forEach(({node, text}) => node.data = text);
    steps.forEach(item => item.classList.remove('lit'));
    premium.classList.remove('centered');
  }
  schedule();
}
setup();
preference.addEventListener('change', setup);
$$('.facts, .plan, .demo-item, .signature').forEach(el => once.observe(el));

if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  for (const el of $$('.glow, .hero-cta .btn, .demo-item')) {
    el.addEventListener('pointermove', e => {
      if (reduced) return;
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (el.matches('.glow, .demo-item')) {
        el.style.setProperty('--mx', x + 'px');
        el.style.setProperty('--my', y + 'px');
      } else {
        el.style.transform = 'translate(' + ((x-r.width/2)*.04) + 'px,' + ((y-r.height/2)*.09) + 'px)';
      }
    });
    el.addEventListener('pointerleave', () => el.style.removeProperty('transform'));
  }
}


/* ------------------------------------------------------ demominiatyrer */

// En stillbild syns direkt. På större skärmar byts den mot den levande sidan när galleriet närmar sig.
// Mobilen behåller stillbilden: en hel sida i miniatyr drar batteri och data utan att synas bättre.
const loadShots = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    loadShots.unobserve(target);
    const template = $('template', target);
    const iframe = template.content.querySelector('iframe');
    if (forced) iframe.src = iframe.getAttribute('src') + '?utan-rorelse';
    // Vänta in en målad bildruta så att inget tomt fönster blinkar till.
    iframe.addEventListener('load', () => {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        target.classList.add('loaded');
      }));
    }, { once: true });
    template.replaceWith(iframe);
  }
}, { rootMargin: '700px 0px' });
if (matchMedia('(min-width: 701px)').matches) $$('.shot-frame').forEach(frame => loadShots.observe(frame));

// Demosidorna visas i förminskade fönster. De ritas i 1280 px bredd och skalas ner.
const fit = new ResizeObserver((entries) => {
  for (const entry of entries) entry.target.style.setProperty('--s', (entry.contentRect.width / 1280).toFixed(4));
});
$$('.shot-frame').forEach((el) => fit.observe(el));

/* ---------------------------------------------------- kontaktformulär */

$$('[data-pkg]').forEach((a) =>
  a.addEventListener('click', () => {
    $('#f-package').value = a.dataset.pkg;
    updateEstimate();
  }),
);

const form = $('#contact-form');
const status = $('#contact-status');

function mailFallback(text) {
  const body = encodeURIComponent(
    `Namn: ${form.name.value}\nFöretag: ${form.company.value}\nTelefon: ${form.phone.value}\nPaket: ${form.package.value}\n\n${form.message.value}`,
  );
  const a = document.createElement('a');
  a.href = `mailto:Nordvyuf@gmail.com?subject=${encodeURIComponent('Förfrågan via nordvy')}&body=${body}`;
  a.textContent = 'Öppna ett färdigt mejl';
  status.replaceChildren(`${text} `, a, '.');
  status.classList.add('bad');
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  status.replaceChildren();
  status.classList.remove('bad');
  const checks = [
    ['name', 'Skriv ditt namn.', (v) => v.length > 0],
    ['email', 'Skriv en giltig e-postadress.', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)],
    ['message', 'Skriv några rader om vad du behöver.', (v) => v.length > 0],
  ];
  let firstBad = null;
  for (const [id, message, ok] of checks) {
    const input = $(`#f-${id}`);
    const bad = !ok(input.value.trim());
    input.setAttribute('aria-invalid', String(bad));
    $(`#e-${id}`).textContent = bad ? message : '';
    if (bad && !firstBad) firstBad = input;
  }
  if (firstBad) return firstBad.focus();

  const button = $('button[type=submit]', form);
  button.disabled = true;
  status.textContent = 'Skickar…';
  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const result = await response.json().catch(() => ({}));
    if (response.ok && result.ok) {
      status.textContent = 'Tack! Vi har tagit emot ditt meddelande och hör av oss.';
      form.reset();
    } else {
      mailFallback('Det gick inte att skicka just nu, så inget har skickats.');
    }
  } catch {
    mailFallback('Det gick inte att skicka just nu, så inget har skickats.');
  } finally {
    button.disabled = false;
  }
});

// Motion Mini använder Web Animations. Övriga funktioner fungerar även om modulen saknas.
let animate;
function loadMotion() {
  if (!reduced && !animate) import('./motion-mini.js').then(module => {
    animate = module.animate;
  }).catch(() => {});
}
addEventListener('pointerdown', loadMotion, { once: true, passive: true });
addEventListener('keydown', loadMotion, { once: true });
addEventListener('pointerover', loadMotion, { once: true, passive: true });
preference.addEventListener('change', loadMotion);
function reveal(node) {
  if (!reduced && animate) {
    animate(node, { opacity: [0.65, 1], transform: ['translateY(7px)', 'translateY(0px)'] },
      { duration: .32, ease: [.22, 1, .36, 1] });
  }
}


// Ett arbetsprov i taget. Länkarna fungerar även när skript saknas.
const gallery = $('.demos');
const samples = $$('.demo-item', gallery);
const switcher = element('div', '');
switcher.className = 'switcher';
switcher.setAttribute('role', 'group');
switcher.setAttribute('aria-label', 'Välj bransch att prova');
function selectDemo(index) {
  samples.forEach((card, i) => {
    card.hidden = i !== index;
    switcher.children[i].setAttribute('aria-pressed', String(i === index));
  });
  reveal(samples[index]);
}
samples.forEach((card, i) => {
  const button = element('button', card.dataset.category || $('h3', card).textContent);
  button.type = 'button';
  card.id = 'demo-' + i;
  button.setAttribute('aria-controls', card.id);
  button.addEventListener('click', () => selectDemo(i));
  button.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const next = (i + (event.key === 'ArrowRight' ? 1 : -1) + samples.length) % samples.length;
    switcher.children[next].focus();
    selectDemo(next);
  });
  switcher.append(button);
});
gallery.before(switcher);
gallery.classList.add('gallery');
selectDemo(0);

// Listorna är utfällda från början i HTML. Det går att öppna alla för jämförelse.
const compare = element('button', 'Jämför allt som ingår');
compare.type = 'button';
compare.className = 'compare';
const features = $$('.plan .feat').map(list => {
  const more = document.createElement('details');
  more.className = 'included';
  const summary = element('summary', 'Se vad som ingår');
  list.before(more);
  more.append(summary, list);
  more.addEventListener('toggle', () => {
    summary.textContent = more.open ? 'Dölj innehållet' : 'Se vad som ingår';
    updateCompare();
  });
  return more;
});
function updateCompare() {
  const all = features.every(item => item.open);
  compare.textContent = all ? 'Stäng jämförelsen' : 'Jämför allt som ingår';
  compare.setAttribute('aria-expanded', String(all));
  $('.plans').classList.toggle('comparing', all);
}
compare.addEventListener('click', () => {
  const open = !features.every(item => item.open);
  features.forEach(item => item.open = open);
  updateCompare();
});
$('.plans').before(compare);
updateCompare();


// Behåll hela jämförelsen synlig och markera bara det val besökaren gjorde.
const choices = $('.choices');
const plans = $$('.plan');
// I mobilvyn visar vi ett paket åt gången, med samma priser som i korten.
const packagePicker = element('div', '');
packagePicker.className = 'package-picker';
packagePicker.setAttribute('role', 'group');
packagePicker.setAttribute('aria-label', 'Visa paket och engångspris');
function showPlan(card) {
  plans.forEach((plan, i) => {
    plan.classList.toggle('current', plan === card);
    packagePicker.children[i].setAttribute('aria-pressed', String(plan === card));
  });
}
plans.forEach(plan => {
  const button = element('button', $('h3', plan).textContent);
  button.type = 'button';
  const price = $('.price > b', plan).cloneNode(true);
  $$('small,s', price).forEach(node => node.remove());
  button.append(element('span', price.textContent.trim() + ' kr'));
  button.addEventListener('click', () => {
    if (features.every(item => item.open)) {
      features.forEach(item => item.open = false);
      updateCompare();
    }
    showPlan(plan);
    $('#f-package').value = $('[data-pkg]', plan).dataset.pkg;
    updateEstimate();
    reveal(plan);
  });
  packagePicker.append(button);
});
compare.before(packagePicker);
showPlan(premium);
choices.hidden = false;
const result = element('p', '');
result.className = 'recommendation';
result.setAttribute('role', 'status');
choices.after(result);
$$('button', choices).forEach((button, index) => {
  button.addEventListener('click', () => {
    const chosen = plans[index];
    showPlan(chosen);
    $$('button', choices).forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    plans.forEach(p => p.classList.toggle('picked', p === chosen));
    const name = $('h3', chosen).textContent;
    $('#f-package').value = name;
    const link = element('a', 'Visa ' + name + ' ↓');
    chosen.id = 'val-' + index;
    chosen.tabIndex = -1;
    link.href = '#' + chosen.id;
    result.replaceChildren('Vi föreslår ', link);
    link.textContent = name + ' ↓';
    updateEstimate();
    reveal(chosen);
    if (innerWidth <= 900) {
      chosen.focus({ preventScroll: true });
      chosen.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' });
    }
  });
});

// Räkna på tillägg med ett fast styckpris direkt från prislistan.
const extras = $('.addons');
const total = element('output', '');
total.className = 'sum';
const prices = [];
for (const row of $$('tbody tr', extras)) {
  const [label, price] = row.cells;
  const amount = price.textContent.match(/^([\d ]+) kr/);
  if (!amount) continue;
  const check = document.createElement('input');
  check.type = 'checkbox';
  const field = element('label', '');
  field.append(check, label.textContent);
  label.replaceChildren(field);
  prices.push([check, Number(amount[1].replace(/ /g, ''))]);
}
extras.append(total);
const estimate = element('p', '');
estimate.className = 'estimate';
total.after(estimate);
const explanation = element('p', 'Tilläggen är en prisberäkning. Skriv vilka du önskar i kontaktformuläret.');
explanation.className = 'fine';
estimate.after(explanation);
$('#f-package').addEventListener('change', updateEstimate);
form.addEventListener('reset', () => requestAnimationFrame(updateEstimate));
function updateEstimate() {
  const plan = plans.find(card => $('[data-pkg]', card).dataset.pkg === $('#f-package').value);
  explanation.hidden = !prices.some(([box]) => box.checked);
  estimate.hidden = !plan;
  if (!plan) return;
  const amount = str => Number(str.replace(/[^0-9]/g, ''));
  const price = $('.price > b', plan);
  const base = amount([...price.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join(''));
  const month = $('.price span b', plan);
  const extra = selectedTotal();
  estimate.textContent = $('h3', plan).textContent + ' med valda tillägg kostar ' +
    (base + extra).toLocaleString('sv-SE') + ' kr i engångspris' +
    (month ? ' och ' + month.textContent + ' per månad.' : '. Ingen månadsavgift till 30 juni.');
}
function selectedTotal() {
  return prices.reduce((sum, [box, price]) => sum + (box.checked ? price : 0), 0);
}
function sumExtras() {
  const value = selectedTotal();
  updateEstimate();
  total.textContent = 'Valda tillägg, ett av varje: ' + value.toLocaleString('sv-SE') + ' kr';
}
extras.addEventListener('change', sumExtras);
sumExtras();

// Separat, klickbar visning. De ordinarie länkarna finns kvar utan JavaScript.
const viewer = $('#viewer');
const screenArea = $('.screen', viewer);
const device = $('.device', viewer);
if (viewer.showModal) {
  for (const card of $$('.demo-item')) {
    const shot = $('.shot', card);
    const name = $('h3', card).textContent;
    const button = element('button', 'Prova ' + name);
    button.type = 'button';
    button.className = 'btn btn-p try';
    button.setAttribute('aria-haspopup', 'dialog');
    $('.demo-text .link', card).before(button);
    function open() {
      $('#viewer-title').textContent = name;
      $('a', viewer).href = shot.href;
      device.setAttribute('aria-pressed', 'false');
      const frame = document.createElement('iframe');
      frame.title = 'Prova ' + name;
      frame.src = shot.href + (reduced ? '?utan-rorelse' : '');
      screenArea.replaceChildren(frame);
      viewer.showModal();
      reveal(viewer);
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
    reveal(screenArea);
  });
  $('.close', viewer).addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => screenArea.replaceChildren());
  viewer.addEventListener('click', e => {
    if (e.target === viewer) viewer.close();
  });
}

document.addEventListener('click', e => {
  const button = e.target.closest('button, .btn, .link, summary');
  if (button && animate && !reduced) {
    animate(button, { scale: [0.97, 1.012, 1] }, { duration: .28, ease: 'easeOut' });
  }
});

// En separat paus för bakgrunden så att studion fortfarande går att använda.
const waves = $('.waves');
const waveToggle = $('.wave-toggle');
waveToggle.addEventListener('click', () => {
  const paused = waves.classList.toggle('paused');
  waveToggle.title = paused ? 'Starta vågorna' : 'Pausa vågorna';
  waveToggle.setAttribute('aria-label', waveToggle.title);
  $('path', waveToggle).setAttribute('d', paused ? 'M6 3l14 9-14 9z' : 'M6 4h4v16H6zm8 0h4v16h-4z');
});
new IntersectionObserver(([entry]) => {
  waves.classList.toggle('offscreen', !entry.isIntersecting);
}).observe(hero);

// Behåll alla frågor i HTML även utan JavaScript.
const questions = $$('.faq details');
const moreQuestions = element('button', 'Visa fler frågor');
moreQuestions.type = 'button';
moreQuestions.className = 'compare';
moreQuestions.setAttribute('aria-expanded', 'false');
const rest = questions.filter(item => !item.hasAttribute('data-common'));
rest.forEach(item => {
  item.hidden = true;
  $('.faq').append(item);
});
moreQuestions.addEventListener('click', () => {
  const expand = moreQuestions.getAttribute('aria-expanded') === 'false';
  rest.forEach(item => item.hidden = !expand);
  moreQuestions.textContent = expand ? 'Visa färre frågor' : 'Visa fler frågor';
  moreQuestions.setAttribute('aria-expanded', String(expand));
  if (expand) {
    const first = $('summary', rest[0]);
    first.focus({ preventScroll: true });
    first.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  else moreQuestions.scrollIntoView({ block: 'center', behavior: 'instant' });
});
$('.faq').append(moreQuestions);
