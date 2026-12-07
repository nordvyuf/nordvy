// Idag: morgonsammanfattningen, förslag att godkänna, dina uppgifter, uppföljningar, osända utkast,
// systemstatus och mejlkvoten.
import { api, h, $, set, shell, fmtDate, fmtTime, isLate, toast, statusChip, STATUS_TEXT } from './admin.js';

let team = [];

function fill(select, list, selected = '') {
  select.replaceChildren(...list.map(([v, label]) => {
    const o = h('option', { value: v }, label);
    if (v === selected) o.selected = true;
    return o;
  }));
}

const longDate = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${d}T12:00:00Z`));
const clock = (iso) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
const age = (hours) => (hours < 24 ? `${hours} timmar` : `${Math.floor(hours / 24)} ${Math.floor(hours / 24) === 1 ? 'dag' : 'dagar'}`);

// En liten dialog för "Ändra" på ett förslag. fields: [{ name, label, type, value, options }]
function editDialog(title, fields, onSave) {
  const form = h('form', { class: 'grid' }, h('h2', {}, title));
  for (const f of fields) {
    const id = `d-${f.name}`;
    let input;
    if (f.options) {
      input = h('select', { id, name: f.name });
      fill(input, f.options, f.value ?? '');
    } else input = h('input', { id, name: f.name, type: f.type || 'text', value: f.value ?? '', maxlength: f.max || null });
    form.append(h('div', {}, h('label', { for: id }, f.label), input));
  }
  const dialog = h('dialog', {}, form);
  const cancel = h('button', { type: 'button', onclick: () => dialog.close() }, 'Avbryt');
  form.append(h('div', { class: 'dialog-buttons' }, cancel, h('button', { type: 'submit', class: 'primary' }, 'Godkänn')));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (await onSave(Object.fromEntries(new FormData(form)))) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

async function decide(path, body, message) {
  try {
    await api(path, { method: 'POST', body });
    toast(message);
    load();
    return true;
  } catch (e) {
    toast(e.message, true);
    return false;
  }
}

function approvals(att) {
  const items = [];
  for (const u of att.uppgifter) {
    const edit = () =>
      editDialog('Ändra uppgiften', [
        { name: 'titel', label: 'Uppgift', value: u.titel, max: 200 },
        { name: 'ansvarig', label: 'Vem', value: u.ansvarig || '', options: [['', 'Ingen'], ...team.map((n) => [n, n])] },
        { name: 'klart_senast', label: 'Senast', type: 'date', value: u.klart_senast || '' },
      ], (v) => decide(`forslag/uppgifter/${u.id}`, { beslut: 'godkann', ...v }, 'Uppgiften är tillagd'));
    items.push(
      h(
        'li',
        { class: 'card' },
        h('div', { class: 'row-title' }, u.titel),
        h('div', { class: 'row-meta' }, h('span', {}, 'Ny uppgift'), u.bradskande ? h('span', { class: 'chip bad' }, 'Brådskande') : null, u.kund_namn ? h('span', {}, u.kund_namn) : null, u.ansvarig ? h('span', {}, u.ansvarig) : null),
        h(
          'div',
          { class: 'seg', style: 'margin-top:.6rem' },
          h('button', { type: 'button', class: 'primary small', onclick: () => decide(`forslag/uppgifter/${u.id}`, { beslut: 'godkann' }, 'Uppgiften är tillagd') }, 'Godkänn'),
          h('button', { type: 'button', class: 'small', onclick: edit }, 'Ändra'),
          h('button', { type: 'button', class: 'small danger', onclick: () => decide(`forslag/uppgifter/${u.id}`, { beslut: 'ta_bort' }, 'Borttagen') }, 'Ta bort'),
        ),
      ),
    );
  }
  for (const f of att.leads) {
    const statuses = Object.entries(STATUS_TEXT).filter(([k]) => k !== 'förslag');
    const edit = () => editDialog(`Ändra status för ${f.foretag || 'leaden'}`, [{ name: 'ny_status', label: 'Ny status', value: f.ny_status, options: statuses }], (v) => decide(`forslag/leads/${f.id}`, { beslut: 'godkann', ny_status: v.ny_status }, 'Leaden är uppdaterad'));
    items.push(
      h(
        'li',
        { class: 'card' },
        h('div', { class: 'row-title' }, f.lead_id ? h('a', { href: `/admin/leads#${f.lead_id}` }, f.foretag) : f.foretag || 'Okänd lead'),
        h('div', { class: 'row-meta' }, f.nu_status ? statusChip(f.nu_status) : null, h('span', {}, '→'), statusChip(f.ny_status)),
        f.varfor ? h('p', { class: 'muted', style: 'margin-top:.3rem' }, f.varfor) : null,
        h(
          'div',
          { class: 'seg', style: 'margin-top:.6rem' },
          h('button', { type: 'button', class: 'primary small', disabled: !f.lead_id, onclick: () => decide(`forslag/leads/${f.id}`, { beslut: 'godkann' }, 'Leaden är uppdaterad') }, 'Godkänn'),
          h('button', { type: 'button', class: 'small', disabled: !f.lead_id, onclick: edit }, 'Ändra'),
          h('button', { type: 'button', class: 'small danger', onclick: () => decide(`forslag/leads/${f.id}`, { beslut: 'ta_bort' }, 'Borttaget') }, 'Ta bort'),
        ),
      ),
    );
  }
  return items;
}

async function done(u) {
  try {
    await api(`uppgifter/${u.id}`, { method: 'PATCH', body: { status: 'klar' } });
    toast('Bra jobbat!');
    load();
  } catch (e) {
    toast(e.message, true);
  }
}

function render(d) {
  const att = d.att_godkanna;
  const antalForslag = att.uppgifter.length + att.leads.length;
  const sys = d.system;
  const sysClass = sys.ok === true ? 'note-ok' : sys.ok === false ? 'note-bad' : 'note-warn';
  const kvot = d.mejlkvot;

  set(
    $('#main'),
    h('div', { class: 'head' }, h('h1', {}, 'Idag'), h('span', { class: 'muted' }, longDate(d.datum))),

    d.morgon
      ? h('section', { class: 'card' }, h('h2', {}, 'Morgonkollen'), h('p', { class: 'muted', style: 'margin:-.4rem 0 .5rem' }, `${fmtTime(d.morgon.skapad)}`), h('p', { style: 'white-space:pre-line' }, d.morgon.sammanfattning || 'Ingen sammanfattning.'))
      : h('section', {}, h('p', { class: 'note-warn' }, 'Morgonagenten har inte kört i dag')),

    antalForslag ? h('section', {}, h('h2', {}, `Att godkänna (${antalForslag})`), h('ul', { class: 'list' }, approvals(att))) : null,

    h(
      'section',
      {},
      h('h2', {}, 'Dina uppgifter i dag'),
      d.mina_uppgifter.length
        ? h(
            'ul',
            { class: 'list' },
            d.mina_uppgifter.map((u) =>
              h(
                'li',
                { class: 'card task' },
                h('div', {}, h('div', { class: 'row-title' }, u.titel), h('div', { class: 'row-meta' }, h('span', { class: isLate(u.klart_senast) ? 'late' : '' }, `Senast ${fmtDate(u.klart_senast)}`), u.bradskande ? h('span', { class: 'chip bad' }, 'Brådskande') : null)),
                h('div', { class: 'seg' }, h('button', { type: 'button', class: 'primary', onclick: () => done(u) }, 'Klar')),
              ),
            ),
          )
        : h('p', { class: 'empty' }, 'Inget som måste göras i dag.'),
    ),

    h(
      'section',
      {},
      h('h2', {}, `Följ upp i dag${d.folj_upp.length ? ` (${d.folj_upp.length})` : ''}`),
      d.folj_upp.length
        ? h(
            'ul',
            { class: 'list' },
            d.folj_upp.map((l) =>
              h(
                'li',
                {},
                h(
                  'a',
                  { class: 'row', href: `/admin/leads#${l.id}` },
                  h('div', { class: 'row-title' }, l.foretag),
                  h('div', { class: 'row-meta' }, l.ort ? h('span', {}, l.ort) : null, statusChip(l.status), h('span', { class: l.agare === d.jag ? '' : 'muted' }, l.agare || 'Ingen ägare'), h('span', { class: isLate(l.nasta_datum) ? 'late' : '' }, fmtDate(l.nasta_datum))),
                  l.nasta_steg ? h('div', { class: 'muted' }, l.nasta_steg) : null,
                ),
              ),
            ),
          )
        : h('p', { class: 'empty' }, 'Ingen att följa upp i dag.'),
    ),

    d.osanda_utkast.length
      ? h(
          'section',
          {},
          h('h2', {}, 'Osända utkast'),
          h(
            'ul',
            { class: 'list' },
            d.osanda_utkast.map((u) =>
              h('li', { class: `card${u.alder_timmar > 24 ? ' blocked' : ''}` }, h('div', { class: 'row-title' }, u.amne || '(utan ämne)'), h('div', { class: 'row-meta' }, u.till_doman ? h('span', {}, `Till ${u.till_doman}`) : null, h('span', { class: u.alder_timmar > 24 ? 'late' : '' }, `Har legat i ${age(u.alder_timmar)}`))),
            ),
          ),
        )
      : null,

    h(
      'section',
      { class: 'grid' },
      h(
        'div',
        { class: sysClass },
        sys.text,
        sys.fel?.length
          ? h('ul', { style: 'margin:.4rem 0 0;padding-left:1.1rem;font-weight:400' }, sys.fel.map((f) => h('li', {}, `${f.mal}: ${f.detalj || (f.http ? `svarade ${f.http}` : 'svarar inte')} (${fmtTime(f.tid)})`)))
          : null,
      ),
      kvot
        ? h(
            'div',
            { class: kvot.kvar < 5 ? 'note-warn' : 'card' },
            kvot.kvar <= kvot.grans ? `${kvot.kvar} av ${kvot.grans} mejl kvar i dag` : `Google säger ${kvot.kvar} mejl kvar i dag. Vår egen gräns är ${kvot.grans}.`,
            h('div', { class: 'muted', style: 'font-weight:400;font-size:.9rem' }, 'Enligt morgonagenten kl. 07. Kvoten gäller hela Nordvys Gmail-konto, så formulären och självintervjun delar på den.'),
          )
        : h('div', { class: 'card muted' }, 'Mejlkvoten är okänd tills morgonagenten har kört.'),
    ),
  );
}

async function load() {
  try {
    render(await api('idag'));
  } catch (e) {
    set($('#main'), h('p', { class: 'note-bad' }, e.message));
  }
}

async function start() {
  try {
    team = (await shell('/admin/')).team;
  } catch {
    return;
  }
  load();
}

start();
