// Omdömen: kön av omdömen om Nordvy. Godkänn visar omdömet på nordvyuf.se, Neka döljer det
// (det går att ångra). All text sätts med textContent via h(), aldrig innerHTML.
import { api, h, $, set, shell, fmtTime, toast, statusTag, webLink } from './admin.js';

const STATUS = { vantar: ['warn', 'Väntar'], godkand: ['ok', 'Godkänt, syns på sidan'], nekad: ['nej', 'Nekat'] };
const KALLA = { formular: 'Formuläret på nordvyuf.se', google: 'Google' };
const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

async function decide(o, status) {
  try {
    await api(`omdomen/${o.id}`, { method: 'PATCH', body: { status } });
    toast(status === 'godkand' ? 'Godkänt. Syns på sidan inom fem minuter.' : status === 'nekad' ? 'Nekat. Visas inte.' : 'Tillbaka i kön.');
    load();
  } catch (e) {
    toast(e.message, true);
  }
}

function row(o) {
  const [cls, label] = STATUS[o.status] || ['warn', o.status];
  const buttons =
    o.status === 'vantar'
      ? [
          h('button', { type: 'button', class: 'small primary', onclick: () => decide(o, 'godkand'), 'aria-label': `Godkänn omdömet från ${o.namn}` }, 'Godkänn'),
          h('button', { type: 'button', class: 'small', onclick: () => decide(o, 'nekad'), 'aria-label': `Neka omdömet från ${o.namn}` }, 'Neka'),
        ]
      : [h('button', { type: 'button', class: 'small', onclick: () => decide(o, o.status === 'godkand' ? 'nekad' : 'godkand') }, o.status === 'godkand' ? 'Dölj' : 'Godkänn ändå')];
  return h(
    'li',
    { class: 'item', style: 'align-items:flex-start' },
    h(
      'div',
      { class: 'main' },
      h('div', { class: 'title' }, `${o.namn} `, h('span', { 'aria-hidden': 'true', style: 'color:#f2c14e;letter-spacing:.1em' }, stars(o.betyg)), h('span', { class: 'sr' }, ` ${o.betyg} av 5`)),
      h('div', { class: 'meta' }, statusTag(cls, label), h('span', {}, KALLA[o.kalla] || o.kalla), h('span', {}, o.datum)),
      h('p', { class: 'pre', style: 'margin-top:.4rem' }, o.text),
      o.kalla_url ? h('div', { style: 'margin-top:.25rem;font-size:.92rem' }, webLink(o.kalla_url)) : null,
      o.beslutad ? h('p', { class: 'muted', style: 'font-size:.85rem;margin-top:.25rem' }, `${label} (${o.beslut_av || 'okänd'}, ${fmtTime(o.beslutad)})`) : null,
    ),
    h('div', { class: 'end', style: 'display:flex;gap:.4rem;flex-wrap:wrap' }, buttons),
  );
}

async function load() {
  try {
    const { omdomen } = await api('omdomen');
    const vantar = omdomen.filter((o) => o.status === 'vantar').length;
    $('#count').textContent = vantar === 1 ? '1 väntar på svar' : `${vantar} väntar på svar`;
    set($('#list'), omdomen.length ? omdomen.map(row) : h('li', { class: 'empty' }, 'Inga omdömen i kön. De som redan syns på sidan ligger i public/kund/nordvy/omdomen.json.'));
  } catch (e) {
    set($('#list'), h('li', { class: 'note-bad' }, e.message));
  }
}

async function start() {
  try {
    await shell('/admin/omdomen');
  } catch {
    return;
  }
  load();
}

start();
