// Ekonomi: fakturor, uppladdning av kontoutdraget, Att granska och bokföringsexporten.
// All text sätts med textContent via h(), aldrig innerHTML.
import { api, h, $, set, shell, fmtTime, toast, statusTag } from './admin.js';

const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;
const STATUS = { obetald: 'Obetald', betald: 'Betald', krediterad: 'Krediterad' };

async function laddaUpp(fil) {
  // Bankens export kan vara UTF-8 eller Windows-1252 (äldre Excel-format). Prova UTF-8 först.
  const bytes = await fil.arrayBuffer();
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  try {
    const r = await api('betalningar/uppladdning', { method: 'POST', body: { text } });
    toast(`${r.kopplade} betalda, ${r.granska} att granska, ${r.dubbletter} redan inlästa${r.ogiltiga ? `, ${r.ogiltiga} rader gick inte att läsa` : ''}.`);
    load();
  } catch (e) {
    toast(e.message, true);
  }
}

function granskaRad(b, obetalda) {
  const select = h(
    'select',
    { 'aria-label': 'Faktura' },
    h('option', { value: '' }, 'Välj faktura'),
    obetalda.map((f) => {
      const o = h('option', { value: String(f.id) }, `${f.nr}, ${f.kund}, ${kr(f.belopp)}`);
      if (b.forslag?.id === f.id) o.selected = true;
      return o;
    }),
  );
  const koppla = async () => {
    if (!select.value) return toast('Välj fakturan först.', true);
    try {
      await api(`betalningar/${b.id}/koppla`, { method: 'POST', body: { faktura_id: Number(select.value) } });
      toast('Fakturan är betald. Kvittot mejlas vid nästa körning.');
      load();
    } catch (e) {
      toast(e.message, true);
    }
  };
  const ignorera = async () => {
    try {
      await api(`betalningar/${b.id}/ignorera`, { method: 'POST', body: {} });
      load();
    } catch (e) {
      toast(e.message, true);
    }
  };
  return h(
    'li',
    { class: 'item' },
    h('div', { class: 'main' }, h('div', { class: 'title' }, `${kr(b.belopp_ore / 100)}, ${b.datum}`), h('div', { class: 'meta' }, h('span', {}, b.text || '(ingen text)')), h('div', { style: 'margin-top:.4rem' }, select)),
    h('div', { class: 'end', style: 'display:flex;flex-direction:column;gap:.4rem' }, h('button', { type: 'button', class: 'small', onclick: koppla }, 'Koppla'), h('button', { type: 'button', class: 'small', onclick: ignorera }, 'Ignorera')),
  );
}

function fakturaRad(f) {
  const kredit = f.typ === 'kredit';
  const kreditera = async () => {
    const text = `Kreditera ${f.nr} (${f.kund_namn}, ${kr(f.belopp)})?\n\nEn kreditfaktura med nästa nummer skapas och mejlas till kunden. Fakturan går inte att använda igen.${f.status === 'betald' ? '\n\nFakturan är betald: pengarna betalas tillbaka för hand.' : ''}`;
    if (!confirm(text)) return;
    try {
      await api(`fakturor/${f.id}/kreditera`, { method: 'POST', body: {} });
      toast('Kreditfakturan är skapad.');
      load();
    } catch (e) {
      toast(e.message, true);
    }
  };
  return h(
    'li',
    { class: 'item' },
    h(
      'div',
      { class: 'main' },
      h('div', { class: 'title' }, `${f.nr}, ${f.kund_namn}`),
      h(
        'div',
        { class: 'meta' },
        kredit ? statusTag('kredit', `Kreditfaktura för ${f.krediterar_nr}`) : statusTag(f.status, STATUS[f.status]),
        f.test ? h('span', {}, 'Testfaktura') : null,
        h('span', {}, kr(f.belopp)),
        h('span', {}, `Fakturadatum ${f.datum}`),
        !kredit && f.status === 'obetald' ? h('span', { class: f.forfallo < new Date().toISOString().slice(0, 10) ? 'urgent' : '' }, `Förfaller ${f.forfallo}`) : null,
        f.betald_datum ? h('span', {}, `Betald ${f.betald_datum}`) : null,
      ),
      h('div', { class: 'meta' }, h('span', {}, f.rader.map((r) => r.text).join(', '))),
    ),
    h(
      'div',
      { class: 'end', style: 'display:flex;flex-direction:column;gap:.4rem' },
      h('a', { class: 'btn small', href: `/api/admin/fakturor/${f.id}/pdf`, target: '_blank', rel: 'noopener' }, 'PDF'),
      !kredit && f.status !== 'krediterad' ? h('button', { type: 'button', class: 'small', onclick: kreditera }, 'Kreditera') : null,
    ),
  );
}

async function load() {
  try {
    const [{ fakturor }, { granska, obetalda }] = await Promise.all([api(`fakturor${$('#filter').value ? `?status=${$('#filter').value}` : ''}`), api('betalningar')]);
    $('#count').textContent = `${obetalda.length} obetalda, ${granska.length} betalningar att granska`;
    $('#granska-sektion').hidden = !granska.length;
    set($('#granska'), granska.map((b) => granskaRad(b, obetalda)));
    set($('#list'), fakturor.length ? fakturor.map(fakturaRad) : h('li', { class: 'empty' }, $('#filter').value ? 'Inga obetalda fakturor.' : 'Inga fakturor än.'));
  } catch (e) {
    set($('#list'), h('li', { class: 'note-bad' }, e.message));
  }
}

async function oppnaNy() {
  try {
    const { kunder } = await api('kunder');
    set($('#f-kund'), [h('option', { value: '' }, 'Välj kund'), ...kunder.filter((k) => k.steg !== 'avslutad').map((k) => h('option', { value: String(k.id) }, k.namn))]);
    $('#form').reset();
    $('#dialog').showModal();
  } catch (e) {
    toast(e.message, true);
  }
}

async function skapa(ev) {
  ev.preventDefault();
  const fd = new FormData($('#form'));
  try {
    const { faktura } = await api('fakturor', { method: 'POST', body: { kund_id: Number(fd.get('kund_id')), text: fd.get('text'), belopp: Number(fd.get('belopp')) } });
    $('#dialog').close();
    toast(`Faktura ${faktura.nr} är skapad.`);
    load();
  } catch (e) {
    toast(e.message, true);
  }
}

async function start() {
  try {
    await shell('/admin/ekonomi');
  } catch {
    return;
  }
  const nu = new Date();
  $('#manad').value = `${nu.getFullYear()}-${String(nu.getMonth() + 1).padStart(2, '0')}`;
  $('#export').addEventListener('click', () => {
    if (!/^\d{4}-\d{2}$/.test($('#manad').value)) return toast('Välj en månad.', true);
    location.href = `/api/admin/ekonomi/export?manad=${$('#manad').value}`;
  });
  $('#fil').addEventListener('change', (ev) => {
    const fil = ev.currentTarget.files?.[0];
    ev.currentTarget.value = '';
    if (fil) laddaUpp(fil);
  });
  $('#filter').addEventListener('change', load);
  $('#ny').addEventListener('click', oppnaNy);
  $('#avbryt').addEventListener('click', () => $('#dialog').close());
  $('#form').addEventListener('submit', skapa);
  load();
}

start();
