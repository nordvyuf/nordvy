// Kunder: en rad per kund med status, paket, betalt, ansvarig, nästa steg och länk till sidan.
import { api, h, $, set, fill, shell, fmtDate, isLate, toast, statusTag, webLink } from './admin.js';

const PAKET = ['UF', 'Bas', 'Premium'];
const STATUS = { utkast: 'Utkast', väntar_på_kund: 'Väntar på kunden', live: 'Live', pausad: 'Pausad' };
const BETALT = { nej: 'Inte betalt', delvis: 'Delvis betalt', ja: 'Betalt' };
let team = [];
let editing = null;

const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;

function row(k) {
  return h(
    'li',
    { class: 'item', style: 'align-items:flex-start' },
    h(
      'div',
      { class: 'main' },
      h('div', { class: 'title' }, k.namn),
      h(
        'div',
        { class: 'meta' },
        statusTag(k.status, STATUS[k.status]),
        h('span', {}, k.paket === 'UF' ? 'UF-paketet' : k.paket),
        statusTag(k.betalt, `${BETALT[k.betalt]}${k.belopp ? `, ${kr(k.belopp)}` : ''}`),
        h('span', {}, k.ansvarig || 'Ingen ansvarig'),
      ),
      k.nasta_steg || k.nasta_datum
        ? h('p', { style: 'margin-top:.35rem' }, k.nasta_steg || '', k.nasta_datum ? h('span', { class: isLate(k.nasta_datum) ? 'late' : 'muted' }, `${k.nasta_steg ? ', ' : ''}${fmtDate(k.nasta_datum)}`) : null)
        : null,
      k.adress_sida ? h('div', { style: 'margin-top:.25rem;font-size:.92rem' }, webLink(k.adress_sida)) : null,
      k.anteckning ? h('details', { style: 'margin-top:.15rem' }, h('summary', { class: 'muted', style: 'min-height:36px;font-weight:500' }, 'Anteckning'), h('p', { class: 'pre muted' }, k.anteckning)) : null,
    ),
    h('div', { class: 'end' }, h('button', { type: 'button', class: 'small', onclick: () => open(k) }, 'Ändra')),
  );
}

async function load() {
  try {
    const { kunder } = await api('kunder');
    $('#count').textContent = kunder.length === 1 ? '1 kund' : `${kunder.length} kunder`;
    set($('#list'), kunder.length ? kunder.map(row) : h('li', { class: 'empty' }, 'Inga kunder än. Lägg till den första med Ny kund.'));
  } catch (e) {
    set($('#list'), h('li', { class: 'note-bad' }, e.message));
  }
}

function open(k = null) {
  editing = k;
  const f = $('#form');
  f.reset();
  $('#dtitle').textContent = k ? `Ändra ${k.namn}` : 'Ny kund';
  fill($('#k-paket'), PAKET.map((p) => [p, p]), k?.paket || 'UF');
  fill($('#k-status'), Object.entries(STATUS), k?.status || 'utkast');
  fill($('#k-betalt'), Object.entries(BETALT), k?.betalt || 'nej');
  const people = [['', 'Ingen'], ...team.map((n) => [n, n])];
  if (k?.ansvarig && !team.includes(k.ansvarig)) people.push([k.ansvarig, k.ansvarig]);
  fill($('#k-ansvarig'), people, k ? k.ansvarig || '' : '');
  for (const name of ['namn', 'adress_sida', 'nasta_steg', 'nasta_datum', 'belopp', 'anteckning']) f.elements[name].value = k?.[name] ?? '';
  $('#error').hidden = true;
  $('#dialog').showModal();
}

async function start() {
  try {
    team = (await shell('/admin/kunder')).team;
  } catch {
    return;
  }
  $('#new').addEventListener('click', () => open());
  $('#cancel').addEventListener('click', () => $('#dialog').close());
  $('#form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const body = Object.fromEntries(new FormData(ev.target));
    try {
      await api(editing ? `kunder/${editing.id}` : 'kunder', { method: editing ? 'PATCH' : 'POST', body });
      $('#dialog').close();
      toast(editing ? 'Kunden är sparad' : 'Kunden är tillagd');
      load();
    } catch (e) {
      $('#error').textContent = e.message;
      $('#error').hidden = false;
    }
  });
  load();
}

start();
