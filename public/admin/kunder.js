// Kunder: ett kort per kund med status, ansvarig, nästa steg, betalt och länk till sidan.
import { api, h, $, set, shell, fmtDate, isLate, toast, webLink } from './admin.js';

const PAKET = ['UF', 'Bas', 'Premium'];
const STATUS = { utkast: 'Utkast', väntar_på_kund: 'Väntar på kunden', live: 'Live', pausad: 'Pausad' };
const BETALT = { nej: 'Inte betalt', delvis: 'Delvis betalt', ja: 'Betalt' };
let team = [];
let editing = null;

function fill(select, list, selected = '') {
  select.replaceChildren(...list.map(([v, label]) => {
    const o = h('option', { value: v }, label);
    if (v === selected) o.selected = true;
    return o;
  }));
}

const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;

function card(k) {
  const tone = { live: 'ok', väntar_på_kund: 'warn', pausad: 'bad' }[k.status] || '';
  const pay = { ja: 'ok', delvis: 'warn', nej: 'bad' }[k.betalt];
  return h(
    'li',
    { class: 'card' },
    h('div', { class: 'head', style: 'margin-bottom:.4rem' }, h('h2', { style: 'margin:0' }, k.namn), h('button', { type: 'button', class: 'small', onclick: () => open(k) }, 'Ändra')),
    h('div', { class: 'row-meta', style: 'margin-bottom:.6rem' }, h('span', { class: 'chip' }, k.paket), h('span', { class: `chip ${tone}` }, STATUS[k.status]), h('span', { class: `chip ${pay}` }, `${BETALT[k.betalt]}${k.belopp ? ` · ${kr(k.belopp)}` : ''}`)),
    h(
      'dl',
      { class: 'kv' },
      h('div', {}, h('dt', {}, 'Ansvarig'), h('dd', {}, k.ansvarig || 'Ingen')),
      k.nasta_steg || k.nasta_datum
        ? h('div', {}, h('dt', {}, 'Nästa steg'), h('dd', {}, k.nasta_steg || '', k.nasta_datum ? h('span', { class: isLate(k.nasta_datum) ? 'late' : 'muted' }, `${k.nasta_steg ? ' · ' : ''}${fmtDate(k.nasta_datum)}`) : ''))
        : null,
      k.adress_sida ? h('div', {}, h('dt', {}, 'Sidan'), h('dd', {}, webLink(k.adress_sida))) : null,
      k.anteckning ? h('div', {}, h('dt', {}, 'Anteckning'), h('dd', { style: 'white-space:pre-line' }, k.anteckning)) : null,
    ),
  );
}

async function load() {
  try {
    const { kunder } = await api('kunder');
    set($('#list'), kunder.length ? kunder.map(card) : h('li', { class: 'empty' }, 'Inga kunder än. Tryck på Ny kund.'));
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
  fill($('#k-ansvarig'), [['', 'Ingen'], ...team.map((n) => [n, n])], k ? k.ansvarig || '' : '');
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
      toast('Sparat');
      load();
    } catch (e) {
      $('#error').textContent = e.message;
      $('#error').hidden = false;
    }
  });
  load();
}

start();
