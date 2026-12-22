// Prissidan: vilket paket som passar, ett paket i taget på mobilen och räknaren.
// Alla priser läses från HTML, så att de bara står på ett ställe.
import { reduced } from './sida.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const make = (tag, text = '', cls = '') => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const kr = (n) => n.toLocaleString('sv-SE') + ' kr';
const number = (s) => Number(s.replace(/[^0-9]/g, ''));

const cards = $$('.plan');
const plans = cards.map((card) => {
  const price = $('.price > b', card).cloneNode(true);
  $$('small, s', price).forEach((node) => node.remove());
  const month = $('.price span b', card);
  return { card, name: $('[data-pkg]', card).dataset.pkg, once: number(price.textContent), month: month ? number(month.textContent) : 0 };
});
let chosen = plans[2];

/* ---------------------------------------------------- välj paket */
const picker = make('div', '', 'package-picker');
picker.setAttribute('role', 'group');
picker.setAttribute('aria-label', 'Visa paket');
const choices = $('.choices');
const calc = $('.calc-pkg');
for (const plan of plans) {
  for (const place of [picker, calc]) {
    const b = make('button', plan.name);
    b.type = 'button';
    b.append(make('span', kr(plan.once)));
    b.addEventListener('click', () => choose(plan));
    place.append(b);
  }
}
$('.plans').before(picker);
$$('button', choices).forEach((b, i) => b.addEventListener('click', () => {
  choose(plans[i], true);
}));
$$('[data-pkg]').forEach((a, i) => a.addEventListener('click', () => choose(plans[i])));

function choose(plan, mark = false) {
  chosen = plan;
  plans.forEach((p, i) => {
    const on = p === plan;
    p.card.classList.toggle('current', on);
    p.card.classList.toggle('picked', on && (mark || p.card.classList.contains('picked')));
    for (const place of [picker, calc]) place.children[i].setAttribute('aria-pressed', String(on));
    $$('button', choices)[i].setAttribute('aria-pressed', String(on && mark));
  });
  update();
}

/* ---------------------------------------------------- räknaren */
const receipt = $('.receipt');
const sum = $('output', receipt);
const extras = [];
for (const row of $$('.calc tbody tr')) {
  const [label, price] = row.cells;
  if (!/^[\d\s]+kr/.test(price.textContent)) continue;
  const box = make('input');
  box.type = 'checkbox';
  const field = make('label');
  field.append(box, label.textContent);
  label.replaceChildren(field);
  extras.push({ box, name: field.textContent, price: number(price.firstChild.data) });
  box.addEventListener('change', update);
}
let shown = 0;
let run = 0;
function count(to) {
  const from = shown;
  shown = to;
  const id = ++run;
  if (reduced || !from) return void (sum.textContent = kr(to));
  const start = performance.now();
  requestAnimationFrame(function step(now) {
    if (id !== run) return;
    const p = Math.min(1, (now - start) / 380);
    sum.textContent = kr(Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
    if (p < 1) requestAnimationFrame(step);
  });
}
function update() {
  const picked = extras.filter((x) => x.box.checked);
  const line = (name, price) => {
    const li = make('li');
    li.append(make('span', name), make('span', price));
    return li;
  };
  $('.r-lines', receipt).replaceChildren(line(chosen.name, kr(chosen.once)), ...picked.map((x) => line(x.name, kr(x.price))));
  count(chosen.once + picked.reduce((n, x) => n + x.price, 0));
  $('.r-sum span', receipt).textContent = chosen.month ? 'sedan ' + chosen.month + ' kr i månaden' : 'ingen månadsavgift till 30 juni';
  const query = new URLSearchParams({ paket: chosen.name });
  if (picked.length) query.set('tillagg', picked.map((x) => x.name).join(', '));
  $('.btn', receipt).href = '/kontakt?' + query;
}

$('.pick').hidden = false;
choices.hidden = false;
calc.hidden = false;
receipt.hidden = false;
const wanted = new URLSearchParams(location.search).get('paket');
const start = plans.find((p) => p.name === wanted);
choose(start || plans[2], Boolean(start));
