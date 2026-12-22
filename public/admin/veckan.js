// Veckan: den här och förra veckan mot veckomålet, totalt och per person, och konverteringen sedan start.
import { api, h, $, set, shell, toast } from './admin.js';

const MATT = [
  ['svar', 'Svar'],
  ['intervjuer', 'Intervjuer'],
  ['utkast', 'Utkast'],
  ['kunder', 'Nya kunder'],
];
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : 'inga än');
const dag = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(`${d}T12:00:00Z`));

function bar(value, goal, label) {
  const p = goal ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  return h('div', { class: 'bar', role: 'img', 'aria-label': label }, h('span', { class: value >= goal ? 'full' : '', style: `width:${p}%` }));
}

function weekBlock(title, w, goal, team) {
  const t = w.totalt;
  const per = new Map(w.per_person.map((p) => [p.vem, p]));
  const others = w.per_person.map((p) => p.vem).filter((n) => n && !team.includes(n));
  const people = [...team, ...others];
  const personGoal = Math.max(1, Math.round(goal / Math.max(1, team.length)));
  return h(
    'section',
    {},
    h('div', { class: 'sec-head' }, h('h2', {}, title), h('span', { class: 'count' }, `${dag(w.fran)} till ${dag(w.till)}`)),
    h(
      'div',
      { class: 'panel pad' },
      h('div', { style: 'display:flex;align-items:baseline;gap:.5rem;margin-bottom:.5rem' }, h('span', { class: 'big-num' }, t.kontakter), h('span', { class: 'muted' }, `av ${goal} kontakter`)),
      bar(t.kontakter, goal, `${t.kontakter} av ${goal} kontakter`),
      h('dl', { class: 'stats' }, MATT.map(([k, label]) => h('div', {}, h('dt', {}, label), h('dd', {}, t[k])))),
    ),
    h(
      'ul',
      { class: 'rows people', style: 'margin-top:.6rem' },
      people.map((name) => {
        const p = per.get(name) || { kontakter: 0, svar: 0, intervjuer: 0, utkast: 0, kunder: 0 };
        return h(
          'li',
          {},
          h('div', { class: 'person-head' }, h('strong', {}, name), h('span', { class: 'muted' }, `${p.kontakter} av ${personGoal} kontakter`)),
          bar(p.kontakter, personGoal, `${name}: ${p.kontakter} av ${personGoal} kontakter`),
          h('div', { class: 'meta', style: 'margin-top:.35rem' }, MATT.map(([k, label]) => h('span', {}, `${label} ${p[k]}`))),
        );
      }),
    ),
  );
}

function render(d) {
  const s = d.sedan_start;
  const goalForm = h(
    'form',
    { class: 'searchbar', style: 'align-items:end' },
    h('div', {}, h('label', { for: 'goal' }, 'Veckomål'), h('input', { id: 'goal', name: 'veckomal', type: 'number', min: 1, max: 1000, value: d.veckomal, inputmode: 'numeric', style: 'width:6rem' })),
    h('button', { type: 'submit', class: 'small' }, 'Spara'),
  );
  goalForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await api('installningar', { method: 'PATCH', body: { veckomal: $('#goal').value } });
      toast('Veckomålet är sparat');
      load();
    } catch (e) {
      toast(e.message, true);
    }
  });
  set(
    $('#main'),
    h('div', { class: 'head' }, h('h1', {}, 'Veckan'), goalForm),
    weekBlock('Den här veckan', d.denna, d.veckomal, d.team),
    weekBlock('Förra veckan', d.forra, d.veckomal, d.team),
    h(
      'section',
      {},
      h('div', { class: 'sec-head' }, h('h2', {}, 'Sedan start')),
      h(
        'div',
        { class: 'panel pad' },
        h(
          'ul',
          { class: 'funnel' },
          h('li', {}, h('strong', {}, s.kontakter), ' kontaktade'),
          h('li', {}, h('strong', {}, s.svar), ` svarade, ${pct(s.svar, s.kontakter)} av de kontaktade`),
          h('li', {}, h('strong', {}, s.kunder), ` blev kunder, ${pct(s.kunder, s.svar)} av svaren`),
        ),
        h('p', { class: 'muted', style: 'margin-top:.7rem;font-size:.9rem' }, 'En kontakt är ett företag som ni ringt eller kontaktat, en gång per person och vecka. Det räknas även när de svarar direkt. Nej tack räknas som ett svar.'),
      ),
    ),
  );
}

async function load() {
  try {
    render(await api('veckan'));
  } catch (e) {
    set($('#main'), h('p', { class: 'note-bad' }, e.message));
  }
}

async function start() {
  try {
    await shell('/admin/veckan');
  } catch {
    return;
  }
  load();
}

start();
