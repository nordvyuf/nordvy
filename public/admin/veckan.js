// Veckan: den här och förra veckan mot veckomålet, totalt och per person, och konverteringen sedan start.
import { api, h, $, set, shell, toast } from './admin.js';

const MATT = [
  ['svar', 'Svar'],
  ['intervjuer', 'Intervjuer'],
  ['utkast', 'Utkast'],
  ['kunder', 'Nya kunder'],
];
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '–');
const dag = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(new Date(`${d}T12:00:00Z`));

function bar(value, goal, label) {
  const p = goal ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  return h(
    'div',
    { class: 'bar', role: 'img', 'aria-label': label },
    h('span', { class: value >= goal ? 'full' : '', style: `width:${p}%` }),
  );
}

function weekBlock(title, w, goal, team) {
  const t = w.totalt;
  const per = new Map(w.per_person.map((p) => [p.vem, p]));
  const people = [...new Set([...team, ...w.per_person.map((p) => p.vem).filter(Boolean)])];
  const personGoal = Math.max(1, Math.round(goal / Math.max(1, team.length)));
  return h(
    'section',
    { class: 'card' },
    h('div', { class: 'head', style: 'margin-bottom:.5rem' }, h('h2', { style: 'margin:0' }, title), h('span', { class: 'muted' }, `${dag(w.fran)} – ${dag(w.till)}`)),
    h('div', { class: 'big' }, h('strong', {}, t.kontakter), h('span', { class: 'muted' }, ` av ${goal} kontakter`)),
    bar(t.kontakter, goal, `${t.kontakter} av ${goal} kontakter`),
    h('dl', { class: 'stats' }, MATT.map(([k, label]) => h('div', {}, h('dt', {}, label), h('dd', {}, t[k])))),
    h('h3', { style: 'margin:1rem 0 .5rem' }, 'Per person'),
    h(
      'ul',
      { class: 'list people' },
      people.map((name) => {
        const p = per.get(name) || { kontakter: 0, svar: 0, intervjuer: 0, utkast: 0, kunder: 0 };
        return h(
          'li',
          {},
          h('div', { class: 'person-head' }, h('strong', {}, name || 'Okänd'), h('span', { class: 'muted' }, `${p.kontakter} av ${personGoal} kontakter`)),
          bar(p.kontakter, personGoal, `${name}: ${p.kontakter} av ${personGoal} kontakter`),
          h('div', { class: 'row-meta' }, MATT.map(([k, label]) => h('span', {}, `${label}: ${p[k]}`))),
        );
      }),
    ),
  );
}

function render(d) {
  const s = d.sedan_start;
  const goalForm = h(
    'form',
    { class: 'seg', style: 'align-items:end' },
    h('div', {}, h('label', { for: 'goal' }, 'Veckomål (kontakter)'), h('input', { id: 'goal', name: 'veckomal', type: 'number', min: 1, max: 1000, value: d.veckomal, inputmode: 'numeric', style: 'width:7rem' })),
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
      { class: 'card' },
      h('h2', {}, 'Sedan start'),
      h(
        'ol',
        { class: 'funnel' },
        h('li', {}, h('strong', {}, s.kontakter), ' kontaktade'),
        h('li', {}, h('strong', {}, s.svar), ` svarade (${pct(s.svar, s.kontakter)})`),
        h('li', {}, h('strong', {}, s.kunder), ` blev kunder (${pct(s.kunder, s.svar)} av svaren, ${pct(s.kunder, s.kontakter)} av alla)`),
      ),
      h('p', { class: 'muted', style: 'margin-top:.6rem;font-size:.9rem' }, 'Kontakt = ringt eller kontaktat, en gång per företag. Svar räknar även "nej tack".'),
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
