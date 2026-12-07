// Leads: lista med filter och sök, detaljvy med snabbknappar, ny lead och förslag från leadsagenten.
import { api, h, $, set, shell, fmtDate, fmtTime, isLate, toast, statusChip, STATUS_TEXT, KALLA_TEXT, KANAL_TEXT, webLink, telHref } from './admin.js';

const state = { flik: 'leads', team: [], jag: '', kanal: 'ring', timer: null };
const BOLAGSFORM = ['okänd', 'AB', 'HB', 'EF', 'UF'];

function fill(select, list, selected = '') {
  select.replaceChildren(...list.map(([value, label]) => {
    const o = h('option', { value }, label);
    if (value === selected) o.selected = true;
    return o;
  }));
}

const sparrText = (d) => `Sa nej tack ${String(d).slice(0, 10)} – kontakta inte`;

function filterParams() {
  const f = new FormData($('#filters'));
  const p = new URLSearchParams();
  if (state.flik === 'forslag') p.set('flik', 'forslag');
  for (const k of ['q', 'agare', 'status', 'ort', 'kalla']) {
    const v = String(f.get(k) || '').trim();
    if (v) p.set(k, v);
  }
  if (f.get('avslutade')) p.set('avslutade', '1');
  return p;
}

function leadRow(lead) {
  const meta = [
    lead.ort ? h('span', {}, lead.ort) : null,
    statusChip(lead.status),
    h('span', {}, lead.agare || 'Ingen ägare'),
    lead.nasta_datum ? h('span', { class: isLate(lead.nasta_datum) ? 'late' : '' }, `Nästa: ${fmtDate(lead.nasta_datum)}`) : null,
  ];
  const inner = [h('div', { class: 'row-title' }, lead.foretag), h('div', { class: 'row-meta' }, meta)];
  if (lead.sparr_datum) inner.push(h('div', { class: 'late' }, sparrText(lead.sparr_datum)));
  if (state.flik === 'forslag') {
    return h(
      'li',
      { class: 'card' },
      inner,
      lead.anteckning ? h('p', { class: 'muted' }, lead.anteckning) : null,
      h(
        'div',
        { class: 'seg', style: 'margin-top:.6rem' },
        h('button', { type: 'button', class: 'primary small', onclick: () => decide(lead, 'ej_kontaktad') }, 'Godkänn'),
        h('a', { class: 'btn small', href: `#${lead.id}` }, 'Ändra'),
        h('button', { type: 'button', class: 'small danger', onclick: () => decide(lead, 'inte_aktuell') }, 'Ta bort'),
      ),
    );
  }
  return h('li', {}, h('a', { class: `row${lead.sparr_datum ? ' blocked' : ''}`, href: `#${lead.id}` }, inner));
}

async function decide(lead, status) {
  try {
    await api(`leads/${lead.id}`, { method: 'PATCH', body: { status } });
    toast(status === 'ej_kontaktad' ? `${lead.foretag} är godkänd` : `${lead.foretag} är borttagen`);
    load();
  } catch (e) {
    toast(e.message, true);
  }
}

async function load() {
  const list = $('#list');
  try {
    const data = await api(`leads?${filterParams()}`);
    $('#tab-forslag').textContent = data.antal_forslag ? `Förslag (${data.antal_forslag})` : 'Förslag';
    const ort = $('#f-ort').value;
    fill($('#f-ort'), [['', 'Alla'], ...data.orter.map((o) => [o, o])], ort);
    $('#count').textContent = data.leads.length === 1 ? '1 lead' : `${data.leads.length} leads`;
    list.replaceChildren(...data.leads.map(leadRow));
    if (!data.leads.length) list.append(h('li', { class: 'empty' }, state.flik === 'forslag' ? 'Inga förslag att godkänna.' : 'Inga leads med de här filtren.'));
  } catch (e) {
    list.replaceChildren(h('li', { class: 'note-bad' }, e.message));
  }
}

// ---------- Detaljvy ----------

function kv(label, value) {
  if (value === null || value === undefined || value === '') return null;
  return h('div', {}, h('dt', {}, label), h('dd', {}, value));
}

async function act(lead, handling, extra = {}) {
  try {
    const data = await api(`leads/${lead.id}/events`, { method: 'POST', body: { handling, kanal: state.kanal, ...extra } });
    toast(handling === 'ringde' ? `Nästa försök ${fmtDate(data.lead.nasta_datum)}` : 'Sparat');
    renderDetail(data);
  } catch (e) {
    toast(e.message, true);
  }
}

function editForm(lead) {
  const f = (name, label, attrs = {}) => h('div', {}, h('label', { for: `e-${name}` }, label), h('input', { id: `e-${name}`, name, value: lead[name] ?? '', ...attrs }));
  const sel = (name, label, list) => {
    const s = h('select', { id: `e-${name}`, name });
    fill(s, list, lead[name] ?? '');
    return h('div', {}, h('label', { for: `e-${name}` }, label), s);
  };
  const form = h(
    'form',
    { class: 'grid' },
    f('foretag', 'Företag', { required: true, maxlength: 120 }),
    h('div', { class: 'grid-2' }, f('ort', 'Ort', { maxlength: 80 }), f('bransch', 'Bransch', { maxlength: 80 })),
    f('telefon', 'Telefon', { type: 'tel', maxlength: 40 }),
    f('epost', 'E-post', { type: 'email', maxlength: 254 }),
    f('webb_social', 'Webb eller sociala medier', { maxlength: 300 }),
    h('div', { class: 'grid-2' }, sel('bolagsform', 'Bolagsform', BOLAGSFORM.map((b) => [b, b === 'okänd' ? 'Okänd' : b])), sel('kalla', 'Källa', Object.entries(KALLA_TEXT))),
    h('div', { class: 'grid-2' }, sel('agare', 'Ägare', [['', 'Ingen'], ...state.team.map((n) => [n, n])]), sel('status', 'Status', Object.entries(STATUS_TEXT))),
    h('div', { class: 'grid-2' }, f('nasta_datum', 'Nästa datum', { type: 'date' }), f('poang', 'Poäng', { type: 'number', inputmode: 'numeric' })),
    f('nasta_steg', 'Nästa steg', { maxlength: 300 }),
    f('tipsad_av', 'Tipsad av', { maxlength: 80 }),
    h('div', {}, h('label', { for: 'e-anteckning' }, 'Anteckning'), h('textarea', { id: 'e-anteckning', name: 'anteckning', maxlength: 2000 }, lead.anteckning ?? '')),
    h('button', { type: 'submit', class: 'primary' }, 'Spara ändringar'),
  );
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    body.kanal = state.kanal;
    try {
      const data = await api(`leads/${lead.id}`, { method: 'PATCH', body });
      toast('Sparat');
      renderDetail(data);
    } catch (e) {
      toast(e.message, true);
    }
  });
  return form;
}

function eventText(e) {
  const kanal = e.kanal ? ` (${KANAL_TEXT[e.kanal] || e.kanal})` : '';
  if (e.typ === 'status') return `${STATUS_TEXT[e.fran] || e.fran || '–'} → ${STATUS_TEXT[e.till] || e.till}${kanal}`;
  if (e.typ === 'kontakt') return `${e.kanal === 'ring' ? 'Ringde' : 'Kontaktförsök'}${e.kanal === 'ring' ? '' : kanal}: ${e.text || ''}`;
  return e.text || '';
}

function renderDetail({ lead, handelser }) {
  const view = $('#detailview');
  const ef = lead.bolagsform === 'EF';
  const tel = telHref(lead.telefon);
  const blocked = Boolean(lead.sparr_datum);
  const closed = ['nej_tack', 'inte_aktuell'].includes(lead.status);

  const kanalBtns = Object.entries(KANAL_TEXT).map(([k, label]) =>
    h('button', { type: 'button', class: 'small', 'aria-pressed': String(state.kanal === k), onclick: (ev) => {
      state.kanal = k;
      for (const b of ev.currentTarget.parentElement.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
    } }, label),
  );
  const btn = (label, handling, cls = '', disabled = false) => h('button', { type: 'button', class: cls, disabled, onclick: () => act(lead, handling) }, label);

  const note = h('textarea', { id: 'note', maxlength: 1000, placeholder: 'Vad hände?' });
  const noteForm = h(
    'form',
    { class: 'grid' },
    h('label', { for: 'note' }, 'Ny anteckning'),
    note,
    h('button', { type: 'submit' }, 'Spara anteckning'),
  );
  noteForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (note.value.trim()) act(lead, 'anteckning', { text: note.value });
  });

  set(view,
    h('a', { class: 'btn small back', href: '#' }, '← Alla leads'),
    h('div', { class: 'head' }, h('h1', {}, lead.foretag), statusChip(lead.status)),
    blocked ? h('p', { class: 'note-bad', style: 'margin-bottom:.75rem' }, sparrText(lead.sparr_datum)) : null,
    h(
      'section',
      { class: 'grid' },
      tel ? h('a', { class: 'big-link', href: tel }, `Ring ${lead.telefon}`) : lead.telefon ? h('p', {}, lead.telefon) : null,
      lead.epost
        ? ef
          ? h('div', { class: 'card' }, h('div', {}, lead.epost), h('div', { class: 'note-warn', style: 'margin-top:.5rem' }, 'Ring eller besök – mejla inte'))
          : h('a', { class: 'big-link', href: `mailto:${lead.epost}` }, lead.epost)
        : null,
    ),
    h(
      'section',
      {},
      h('h2', {}, 'Vad hände?'),
      h('p', { class: 'muted', style: 'margin-bottom:.4rem' }, 'Kanal'),
      h('div', { class: 'seg', style: 'margin-bottom:.75rem' }, kanalBtns),
      h(
        'div',
        { class: 'actions' },
        btn('Ringde – inget svar', 'ringde', 'wide', blocked),
        btn('Kontaktad', 'kontaktad', '', blocked || lead.status === 'kontaktad'),
        btn('Svarade', 'svarat', '', lead.status === 'svarat'),
        btn('Gjorde intervjun', 'intervju', '', lead.status === 'intervju'),
        btn('Nej tack', 'nej_tack', 'danger', lead.status === 'nej_tack'),
        btn('Inte aktuell', 'inte_aktuell', 'danger', lead.status === 'inte_aktuell'),
      ),
      closed ? h('p', { class: 'muted', style: 'margin-top:.5rem' }, 'Leaden är avslutad.') : null,
    ),
    h(
      'section',
      { class: 'card' },
      h(
        'dl',
        { class: 'kv' },
        kv('Ort', lead.ort),
        kv('Bransch', lead.bransch),
        kv('Bolagsform', lead.bolagsform === 'okänd' ? 'Okänd' : lead.bolagsform),
        kv('Ägare', lead.agare || 'Ingen'),
        kv('Nästa datum', lead.nasta_datum ? h('span', { class: isLate(lead.nasta_datum) ? 'late' : '' }, fmtDate(lead.nasta_datum)) : null),
        kv('Nästa steg', lead.nasta_steg),
        kv('Webb', webLink(lead.webb_social)),
        kv('Källa', KALLA_TEXT[lead.kalla] || lead.kalla),
        kv('Tipsad av', lead.tipsad_av),
        kv('Poäng', lead.poang),
        kv('Anteckning', lead.anteckning ? h('span', { style: 'white-space:pre-line' }, lead.anteckning) : null),
      ),
    ),
    h('section', {}, noteForm),
    h('section', {}, h('details', {}, h('summary', {}, 'Ändra uppgifter'), editForm(lead))),
    h(
      'section',
      {},
      h('h2', {}, 'Historik'),
      handelser.length
        ? h('ol', { class: 'history' }, handelser.map((e) => h('li', {}, h('time', { datetime: e.tid }, `${fmtTime(e.tid)} · ${e.vem || ''}`), eventText(e))))
        : h('p', { class: 'empty' }, 'Inget har hänt än.'),
    ),
  );
}

async function route() {
  const id = Number(location.hash.slice(1));
  const detail = Number.isInteger(id) && id > 0;
  $('#listview').hidden = detail;
  $('#detailview').hidden = !detail;
  if (!detail) {
    load();
    return;
  }
  $('#detailview').replaceChildren(h('p', { class: 'muted' }, 'Hämtar …'));
  try {
    renderDetail(await api(`leads/${id}`));
    window.scrollTo(0, 0);
  } catch (e) {
    $('#detailview').replaceChildren(h('a', { class: 'btn small back', href: '#' }, '← Alla leads'), h('p', { class: 'note-bad' }, e.message));
  }
}

// ---------- Ny lead ----------

function setupNew() {
  const dialog = $('#newdialog');
  const form = $('#newform');
  fill($('#n-bolagsform'), BOLAGSFORM.map((b) => [b, b === 'okänd' ? 'Okänd' : b]));
  fill($('#n-kalla'), Object.entries(KALLA_TEXT), 'annat');
  fill($('#n-agare'), [['', 'Ingen'], ...state.team.map((n) => [n, n])], state.jag);
  $('#new').addEventListener('click', () => {
    form.reset();
    fill($('#n-agare'), [['', 'Ingen'], ...state.team.map((n) => [n, n])], state.jag);
    $('#newerror').hidden = true;
    dialog.showModal();
  });
  $('#newcancel').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    try {
      const data = await api('leads', { method: 'POST', body });
      dialog.close();
      toast(data.lead.sparr_datum ? sparrText(data.lead.sparr_datum) : `${data.lead.foretag} är sparad`, Boolean(data.lead.sparr_datum));
      location.hash = `#${data.lead.id}`;
    } catch (e) {
      const err = $('#newerror');
      err.replaceChildren(e.message, e.data?.dublett ? h('span', {}, ' ', h('a', { href: `#${e.data.dublett.id}`, onclick: () => dialog.close() }, 'Öppna den')) : '');
      err.hidden = false;
    }
  });
}

// ---------- Start ----------

async function start() {
  let t;
  try {
    t = await shell('/admin/leads');
  } catch {
    return;
  }
  state.team = t.team;
  state.jag = t.jag;
  fill($('#f-agare'), [['', 'Alla'], [state.jag, 'Mina'], ...state.team.filter((n) => n !== state.jag).map((n) => [n, n]), ['-', 'Utan ägare']]);
  fill($('#f-status'), [['', 'Alla aktiva'], ...Object.entries(STATUS_TEXT).filter(([k]) => k !== 'förslag')]);
  fill($('#f-ort'), [['', 'Alla']]);
  fill($('#f-kalla'), [['', 'Alla'], ...Object.entries(KALLA_TEXT)]);
  $('#filters').addEventListener('change', load);
  $('#filters').addEventListener('submit', (e) => e.preventDefault());
  $('#f-q').addEventListener('input', () => {
    clearTimeout(state.timer);
    state.timer = setTimeout(load, 250);
  });
  for (const [id, flik] of [['#tab-leads', 'leads'], ['#tab-forslag', 'forslag']]) {
    $(id).addEventListener('click', () => {
      state.flik = flik;
      $('#tab-leads').setAttribute('aria-selected', String(flik === 'leads'));
      $('#tab-forslag').setAttribute('aria-selected', String(flik === 'forslag'));
      $('#filters').hidden = flik === 'forslag';
      load();
    });
  }
  setupNew();
  window.addEventListener('hashchange', route);
  route();
}

start();
