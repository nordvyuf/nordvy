// Uppgifter: mina, alla och klara. Snabbt att lägga till: titel, vem och datum.
import { api, h, $, set, fill, shell, icon, fmtDate, fmtTime, isLate, isDue, toast } from './admin.js';

let vy = 'mina';

async function change(u, status, message) {
  try {
    await api(`uppgifter/${u.id}`, { method: 'PATCH', body: { status } });
    toast(message);
    load();
  } catch (e) {
    toast(e.message, true);
  }
}

function row(u) {
  const done = u.status === 'klar';
  const meta = [
    vy !== 'mina' ? h('span', {}, u.ansvarig || 'Ingen') : null,
    done ? h('span', {}, `Klar ${fmtTime(u.klar_tid)}`) : u.klart_senast ? h('span', { class: isLate(u.klart_senast) ? 'late' : '' }, `Senast ${fmtDate(u.klart_senast)}`) : null,
    u.bradskande ? h('span', { class: 'urgent' }, 'Brådskande') : null,
    u.kund_namn ? h('span', {}, u.kund_namn) : null,
    u.lead_foretag ? h('a', { href: `/admin/leads#${u.lead_id}` }, u.lead_foretag) : null,
  ];
  return h(
    'li',
    { class: 'item' },
    done ? null : h('button', { type: 'button', class: 'done-btn', 'aria-label': `Klar: ${u.titel}`, onclick: () => change(u, 'klar', 'Klar') }, icon('klar')),
    h('div', { class: 'main' }, h('div', { class: 'title', style: done ? 'color:var(--dampad)' : '' }, u.titel), h('div', { class: 'meta' }, meta)),
    h(
      'div',
      { class: 'end' },
      done
        ? h('button', { type: 'button', class: 'small', onclick: () => change(u, 'öppen', 'Uppgiften är öppen igen') }, 'Ångra')
        : h('button', { type: 'button', class: 'quiet small', 'aria-label': `Stryk ${u.titel}`, onclick: () => change(u, 'struken', 'Struken') }, 'Stryk'),
    ),
  );
}

async function load() {
  try {
    const { uppgifter } = await api(`uppgifter?vy=${vy}`);
    // Det som är försenat eller ska göras i dag först, sedan resten.
    if (vy !== 'klara') uppgifter.sort((a, b) => (isDue(a.klart_senast) ? 0 : 1) - (isDue(b.klart_senast) ? 0 : 1) || b.bradskande - a.bradskande);
    const empty = { mina: 'Du har inga öppna uppgifter.', alla: 'Inga öppna uppgifter.', klara: 'Inget är klart än.' }[vy];
    set($('#list'), uppgifter.length ? uppgifter.map(row) : h('li', { class: 'empty' }, empty));
  } catch (e) {
    set($('#list'), h('li', { class: 'note-bad' }, e.message));
  }
}

async function start() {
  let t;
  try {
    t = await shell('/admin/uppgifter');
  } catch {
    return;
  }
  const people = [['', 'Ingen'], ...t.team.map((n) => [n, n])];
  fill($('#u-ansvarig'), people, t.jag);
  $('#add').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const body = Object.fromEntries(new FormData(ev.target));
    try {
      await api('uppgifter', { method: 'POST', body });
      ev.target.reset();
      fill($('#u-ansvarig'), people, t.jag);
      toast('Uppgiften är tillagd');
      load();
    } catch (e) {
      toast(e.message, true);
    }
  });
  for (const tab of document.querySelectorAll('[data-vy]')) {
    tab.addEventListener('click', () => {
      vy = tab.dataset.vy;
      for (const b of document.querySelectorAll('[data-vy]')) b.setAttribute('aria-selected', String(b === tab));
      load();
    });
  }
  load();
}

start();
