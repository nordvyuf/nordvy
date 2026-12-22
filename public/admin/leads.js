// Leads: sök och filter, tabell på datorn och rader med ring-knapp i mobilen, leadsidan med
// "Vad vi säger", snabbknappar och "Ring tillbaka", ny lead och förslag från leadsagenten.
import { callGuide, webStatus } from './samtal.js';
import { api, h, $, set, fill, shell, icon, fmtDate, fmtTime, isLate, isDue, today, addDays, toast, statusTag, STATUS_TEXT, KALLA_TEXT, KANAL_TEXT, splitNote, webLink, telHref } from './admin.js';

const state = { flik: 'leads', team: [], jag: '', kanal: 'ring', timer: null, orter: [] };
const BOLAGSFORM = ['okänd', 'AB', 'HB', 'EF', 'UF'];
const SORT = [['prio', 'Prioritet'], ['namn', 'Namn A–Ö'], ['nasta', 'Nästa datum']];
const FILTER_KEYS = ['agare', 'status', 'ort', 'kalla'];

const sparrText = (d) => `Sa nej tack ${String(d).slice(0, 10)}. Kontakta inte.`;

// ---------- Listan ----------

function filterParams() {
  const f = new FormData($('#filters'));
  const p = new URLSearchParams();
  if (state.flik === 'forslag') {
    p.set('flik', 'forslag');
    return p;
  }
  const q = $('#f-q').value.trim();
  if (q) p.set('q', q);
  for (const k of [...FILTER_KEYS, 'sort']) {
    const v = String(f.get(k) || '').trim();
    if (v && !(k === 'sort' && v === 'prio')) p.set(k, v);
  }
  if (f.get('avslutade')) p.set('avslutade', '1');
  return p;
}

function activeFilters() {
  const f = new FormData($('#filters'));
  return FILTER_KEYS.filter((k) => f.get(k)).length + (f.get('avslutade') ? 1 : 0);
}

function nextCell(l) {
  if (!l.nasta_datum) return '';
  return h('span', { class: isLate(l.nasta_datum) ? 'late' : '' }, fmtDate(l.nasta_datum));
}

const callBtn = (l, cls = 'btn callq round') => {
  const tel = telHref(l.telefon);
  if (!tel || l.sparr_datum) return null;
  return h('a', { class: cls, href: tel, 'aria-label': `Ring ${l.foretag}`, onclick: (e) => e.stopPropagation() }, icon('ring'));
};

function tableView(leads) {
  const rows = leads.map((l) =>
    h(
      'tr',
      { class: 'click', onclick: () => (location.hash = `#${l.id}`) },
      h('td', {}, h('a', { href: `#${l.id}` }, l.foretag), webStatus(l) ? h('div',{class:'web-result'},webStatus(l)) : null, l.sparr_datum ? h('div', { class: 'blocked-text', style: 'font-size:.85rem' }, 'Spärrad') : l.bransch ? h('div', { class: 'muted', style: 'font-size:.85rem' }, l.bransch) : null),
      h('td', {}, l.ort || ''),
      h('td', {}, l.poang != null ? h('span', { class: `score${l.poang >= 8 ? ' hi' : ''}`, title: l.poang >= 8 ? 'Ring den här veckan' : 'Poäng 0–10: Skåne, telefon, bokning, ingen egen sida' }, l.poang) : ''),
      h('td', {}, statusTag(l.status)),
      h('td', { class: l.agare ? '' : 'muted' }, l.agare || 'Ingen'),
      h('td', {}, nextCell(l)),
      h('td', { style: 'width:1%' }, callBtn(l, 'btn callq small')),
    ),
  );
  return h('table', {}, h('thead', {}, h('tr', {}, ['Företag', 'Ort', 'Poäng', 'Status', 'Ägare', 'Nästa', ''].map((t) => h('th', {}, t)))), h('tbody', {}, rows));
}

function rowView(l) {
  return h(
    'li',
    { class: 'item' },
    h(
      'a',
      { class: 'main', href: `#${l.id}` },
      h('div', { class: 'title' }, l.foretag),
      webStatus(l) ? h('span',{class:'web-result'},webStatus(l)) : null,
      h(
        'div',
        { class: 'meta' },
        statusTag(l.status),
        l.ort ? h('span', {}, l.ort) : null,
        l.poang != null ? h('span', {}, `Poäng ${l.poang}`) : null,
        l.nasta_datum ? h('span', { class: isLate(l.nasta_datum) ? 'late' : '' }, `Nästa ${fmtDate(l.nasta_datum)}`) : null,
        l.agare ? h('span', {}, l.agare) : null,
      ),
      l.sparr_datum ? h('div', { class: 'blocked-text', style: 'font-size:.88rem' }, sparrText(l.sparr_datum)) : null,
    ),
    h('div', { class: 'end' }, callBtn(l)),
  );
}

function forslagRow(lead) {
  return h(
    'li',
    { class: 'item' },
    h(
      'div',
      { class: 'main' },
      h('div', { class: 'title' }, h('a', { href: `#${lead.id}` }, lead.foretag)),
      h('div', { class: 'meta' }, lead.ort ? h('span', {}, lead.ort) : null, lead.bransch ? h('span', {}, lead.bransch) : null, lead.telefon ? h('span', {}, lead.telefon) : null),
      lead.anteckning ? h('p', { class: 'muted', style: 'margin-top:.25rem' }, lead.anteckning) : null,
      h(
        'div',
        { class: 'row-btns', style: 'margin-top:.5rem' },
        h('button', { type: 'button', class: 'primary small', onclick: () => decide(lead, 'ej_kontaktad') }, 'Godkänn'),
        h('a', { class: 'btn small', href: `#${lead.id}` }, 'Ändra'),
        h('button', { type: 'button', class: 'quiet small', onclick: () => decide(lead, 'inte_aktuell') }, 'Ta bort'),
      ),
    ),
  );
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
  const forslag = state.flik === 'forslag';
  $('#searchbar').hidden = forslag;
  $('#filters').hidden = forslag || $('#filter-btn').getAttribute('aria-expanded') !== 'true';
  $('#ltable').hidden = forslag;
  $('#lcards').hidden = forslag;
  $('#forslag').hidden = !forslag;
  const n = activeFilters();
  $('#filter-btn').replaceChildren(icon('filter'), n ? `Filter (${n})` : 'Filter');
  $('#clear').hidden = forslag || !n;
  try {
    const data = await api(`leads?${filterParams()}`);
    $('#tab-forslag').textContent = data.antal_forslag ? `Förslag (${data.antal_forslag})` : 'Förslag';
    if (JSON.stringify(data.orter) !== JSON.stringify(state.orter)) {
      state.orter = data.orter;
      const ort = $('#f-ort').value;
      fill($('#f-ort'), [['', 'Alla'], ...data.orter.map((o) => [o, o])], ort);
    }
    $('#count').textContent = data.leads.length === 1 ? '1 lead' : `${data.leads.length} leads`;
    if (forslag) {
      set($('#forslag'), data.leads.length ? data.leads.map(forslagRow) : h('li', { class: 'empty' }, 'Inga förslag att godkänna.'));
      return;
    }
    const empty = 'Inga leads med de här filtren.';
    set($('#ltable'), data.leads.length ? tableView(data.leads) : h('p', { class: 'empty', style: 'padding:1rem' }, empty));
    set($('#lcards'), data.leads.length ? data.leads.map(rowView) : h('li', { class: 'empty' }, empty));
  } catch (e) {
    set($('#lcards'), h('li', { class: 'note-bad' }, e.message));
    set($('#ltable'), h('p', { class: 'note-bad' }, e.message));
  }
}

// ---------- En lead ----------

function kv(label, value) {
  if (value === null || value === undefined || value === '') return null;
  return h('div', {}, h('dt', {}, label), h('dd', {}, value));
}

async function act(lead, handling, extra = {}) {
  try {
    const data = await api(`leads/${lead.id}/events`, { method: 'POST', body: { handling, kanal: state.kanal, ...extra } });
    toast(handling === 'ringde' ? `Sparat. Ring igen ${fmtDate(data.lead.nasta_datum)}.` : 'Sparat');
    renderDetail(data);
  } catch (e) {
    toast(e.message, true);
  }
}

async function patch(lead, body, message) {
  try {
    const data = await api(`leads/${lead.id}`, { method: 'PATCH', body });
    toast(message);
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
  const owners = [['', 'Ingen'], ...state.team.map((n) => [n, n])];
  if (lead.agare && !state.team.includes(lead.agare)) owners.push([lead.agare, lead.agare]);
  const form = h(
    'form',
    { class: 'grid', style: 'margin-top:.5rem' },
    f('foretag', 'Företag', { required: true, maxlength: 120 }),
    h('div', { class: 'grid-2' }, f('ort', 'Ort', { maxlength: 80 }), f('bransch', 'Bransch', { maxlength: 80 })),
    f('telefon', 'Telefon', { type: 'tel', maxlength: 40 }),
    f('epost', 'E-post', { type: 'email', maxlength: 254 }),
    f('webb_social', 'Webb eller sociala medier', { maxlength: 300 }),
    h('div', { class: 'grid-2' }, sel('bolagsform', 'Bolagsform', BOLAGSFORM.map((b) => [b, b === 'okänd' ? 'Okänd' : b])), sel('kalla', 'Källa', Object.entries(KALLA_TEXT))),
    h('div', { class: 'grid-2' }, sel('agare', 'Ägare', owners), sel('status', 'Status', Object.entries(STATUS_TEXT))),
    h('div', { class: 'grid-2' }, f('affarsvarde', 'Affärsvärde i kr', {type:'number',min:0,max:10000000}), f('chans', 'Sannolikhet i %', {type:'number',min:0,max:100})),
    f('avslutsdatum', 'Förväntat avslut', {type:'date'}),
    h('div', { class: 'grid-2' }, f('nasta_datum', 'Nästa datum', { type: 'date' }), f('poang', 'Poäng', { type: 'number', inputmode: 'numeric' })),
    f('nasta_steg', 'Nästa steg', { maxlength: 300 }),
    f('tipsad_av', 'Tipsad av', { maxlength: 80 }),
    h('div', {}, h('label', { for: 'e-anteckning' }, 'Anteckning'), h('textarea', { id: 'e-anteckning', name: 'anteckning', maxlength: 2000, rows: 6 }, lead.anteckning ?? '')),
    h('button', { type: 'submit', class: 'primary' }, 'Spara ändringar'),
  );
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const body = Object.fromEntries(new FormData(form));
    body.kanal = state.kanal;
    patch(lead, body, 'Ändringarna är sparade');
  });
  return form;
}

function eventText(e) {
  const kanal = e.kanal ? ` (${(KANAL_TEXT[e.kanal] || e.kanal).toLowerCase()})` : '';
  if (e.typ === 'status') return `${STATUS_TEXT[e.till] || e.till}${kanal}`;
  if (e.typ === 'kontakt') return `${e.kanal === 'ring' ? 'Ringde' : `Kontaktförsök${kanal}`}: ${(e.text || '').toLowerCase()}`;
  return e.text || '';
}

function callbackSection(lead) {
  const t = today();
  const choices = [
    ['I morgon', addDays(t, 1)],
    ['Om 3 dagar', addDays(t, 3)],
    ['Om en vecka', addDays(t, 7)],
  ];
  const custom = h('input', { type: 'date', 'aria-label': 'Välj datum', value: lead.nasta_datum || '' });
  return h(
    'section',
    {},
    h('div', { class: 'sec-head' }, h('h2', {}, 'Ring tillbaka'), lead.nasta_datum ? h('span', { class: isLate(lead.nasta_datum) ? 'late' : 'count' }, fmtDate(lead.nasta_datum)) : null),
    h('div', { class: 'seg' }, choices.map(([label, d]) => h('button', { type: 'button', 'aria-pressed': String(lead.nasta_datum === d), onclick: () => patch(lead, { nasta_datum: d }, `Ring tillbaka ${fmtDate(d)}`) }, label))),
    h(
      'div',
      { class: 'searchbar', style: 'margin-top:.5rem' },
      custom,
      h('button', { type: 'button', onclick: () => custom.value && patch(lead, { nasta_datum: custom.value }, `Ring tillbaka ${fmtDate(custom.value)}`) }, 'Spara'),
      lead.nasta_datum ? h('button', { type: 'button', class: 'quiet', onclick: () => patch(lead, { nasta_datum: null }, 'Datumet är borttaget') }, 'Ta bort') : null,
    ),
  );
}

function renderDetail({ lead, handelser }) {
  const view = $('#detailview');
  const ef = lead.bolagsform === 'EF';
  const tel = telHref(lead.telefon);
  const blocked = Boolean(lead.sparr_datum);
  const { say, rest } = splitNote(lead.anteckning);

  const kanalBtns = Object.entries(KANAL_TEXT).map(([k, label]) =>
    h('button', { type: 'button', 'aria-pressed': String(state.kanal === k), onclick: (ev) => {
      state.kanal = k;
      for (const b of ev.currentTarget.parentElement.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
    } }, label),
  );
  const btn = (label, handling, { cls = '', disabled = false } = {}) => h('button', { type: 'button', class: cls, disabled, onclick: () => act(lead, handling) }, label);

  const note = h('textarea', { id: 'note', maxlength: 1000, placeholder: 'Till exempel: vill ha prislista, ring efter 15' });
  const noteForm = h('form', { class: 'grid' }, h('label', { for: 'note' }, 'Ny anteckning'), note, h('button', { type: 'submit' }, 'Spara anteckning'));
  noteForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (note.value.trim()) act(lead, 'anteckning', { text: note.value });
  });

  const a = h(
    'div',
    { class: 'lead-a' },
    h('a', { class: 'btn quiet small back', href: '#' }, 'Alla leads'),
    h(
      'div',
      { class: 'lead-head' },
      h('h1', {}, lead.foretag),
      h(
        'div',
        { class: 'meta' },
        statusTag(lead.status),
        lead.ort ? h('span', {}, lead.ort) : null,
        lead.bransch ? h('span', {}, lead.bransch) : null,
        lead.poang != null ? h('span', {}, `Poäng ${lead.poang}`) : null,
        h('span', {}, lead.agare ? `Ägare ${lead.agare}` : 'Ingen ägare'),
        lead.nasta_datum ? h('span', { class: isLate(lead.nasta_datum) ? 'late' : '' }, `Nästa ${fmtDate(lead.nasta_datum)}`) : null,
      ),
    ),
    blocked ? h('p', { class: 'note-bad', style: 'margin-top:1rem' }, sparrText(lead.sparr_datum)) : null,
    h(
      'div',
      { class: 'contact' },
      tel && !blocked ? h('a', { class: 'btn call big', href: tel }, icon('ring'), `Ring ${lead.telefon}`) : lead.telefon ? h('p', {}, lead.telefon) : null,
      lead.epost
        ? ef
          ? h('div', {}, h('div', { class: 'mail' }, lead.epost), h('p', { class: 'mail-no' }, 'Enskild firma: ring eller besök, mejla inte.'))
          : h('a', { class: 'mail', href: `mailto:${lead.epost}` }, lead.epost)
        : null,
    ),
    blocked ? null : callGuide(lead,state.jag) || (say ? h('blockquote', { class: 'say' }, h('span', { class: 'say-label' }, 'Vad vi säger'), say) : null),
  );

  const side = h(
    'aside',
    { class: 'lead-side' },
    h(
      'section',
      {},
      h('h2', {}, 'Vad hände?'),
      h('div', { class: 'seg', style: 'margin-top:.5rem', role: 'group', 'aria-label': 'Kanal' }, kanalBtns),
      h(
        'div',
        { class: 'actions' },
        btn('Ringde, inget svar', 'ringde', { cls: 'wide', disabled: blocked }),
        btn('Kontaktad', 'kontaktad', { disabled: blocked || lead.status === 'kontaktad' }),
        btn('Svarade', 'svarat', { disabled: lead.status === 'svarat' }),
        btn('Gjorde intervjun', 'intervju', { cls: 'wide', disabled: lead.status === 'intervju' }),
      ),
      h(
        'div',
        { class: 'less' },
        h('span', { class: 'muted', style: 'font-size:.88rem;align-self:center;margin-right:auto' }, 'Avsluta leaden'),
        btn('Nej tack', 'nej_tack', { cls: 'small danger', disabled: lead.status === 'nej_tack' }),
        btn('Inte aktuell', 'inte_aktuell', { cls: 'small', disabled: lead.status === 'inte_aktuell' }),
      ),
    ),
    blocked || ['kund', 'inte_aktuell'].includes(lead.status) ? null : h('section', {}, h('a', { class: 'btn small', href: `/admin/kunder?lead=${lead.id}` }, 'Lägg in som kund')),
    blocked ? null : callbackSection(lead),
  );

  const b = h(
    'div',
    { class: 'lead-b' },
    h(
      'section',
      {},
      h('h2', { style: 'margin-bottom:.5rem' }, 'Uppgifter'),
      h(
        'dl',
        { class: 'kv panel' },
        kv('Bolagsform', lead.bolagsform === 'okänd' ? 'Okänd' : lead.bolagsform),
        kv('Nästa steg', lead.nasta_steg),
        kv('Webb', webLink(lead.webb_social)),
        kv('Källa', KALLA_TEXT[lead.kalla] || lead.kalla),
        kv('Tipsad av', lead.tipsad_av),
        kv('Anteckning', rest ? h('span', { class: 'pre' }, rest) : null),
      ),
    ),
    h('section', {}, noteForm),
    h('section', {}, h('details', {}, h('summary', {}, 'Ändra uppgifter'), editForm(lead))),
    h(
      'section',
      {},
      h('h2', { style: 'margin-bottom:.25rem' }, 'Historik'),
      handelser.length
        ? h('ol', { class: 'history' }, handelser.map((e) => h('li', {}, h('time', { datetime: e.tid }, fmtTime(e.tid)), h('div', {}, eventText(e), e.vem ? h('span', { class: 'vem' }, e.vem) : null))))
        : h('p', { class: 'empty' }, 'Inget har hänt än.'),
    ),
  );

  set(view, h('div', { class: 'lead-layout' }, a, side, b));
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
  set($('#detailview'), h('p', { class: 'muted' }, 'Hämtar …'));
  try {
    renderDetail(await api(`leads/${id}`));
    window.scrollTo(0, 0);
  } catch (e) {
    set($('#detailview'), h('a', { class: 'btn quiet small back', href: '#' }, 'Alla leads'), h('p', { class: 'note-bad' }, e.message));
  }
}

// ---------- Ny lead ----------

function setupNew() {
  const dialog = $('#newdialog');
  const form = $('#newform');
  const owners = () => [['', 'Ingen'], ...state.team.map((n) => [n, n])];
  fill($('#n-bolagsform'), BOLAGSFORM.map((b) => [b, b === 'okänd' ? 'Okänd' : b]));
  fill($('#n-kalla'), Object.entries(KALLA_TEXT), 'annat');
  $('#new').addEventListener('click', () => {
    form.reset();
    fill($('#n-agare'), owners(), state.jag);
    fill($('#n-kalla'), Object.entries(KALLA_TEXT), 'annat');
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
      set(err, e.message, e.data?.dublett ? h('span', {}, ' ', h('a', { href: `#${e.data.dublett.id}`, onclick: () => dialog.close() }, 'Öppna den')) : null);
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
  const url = new URLSearchParams(location.search);
  fill($('#f-agare'), [['', 'Alla'], [state.jag, `Mina (${state.jag})`], ...state.team.filter((n) => n !== state.jag).map((n) => [n, n]), ['-', 'Utan ägare']], url.get('agare') || '');
  fill($('#f-status'), [['', 'Alla aktiva'], ...Object.entries(STATUS_TEXT).filter(([k]) => k !== 'förslag')], url.get('status') || '');
  fill($('#f-ort'), [['', 'Alla']]);
  fill($('#f-kalla'), [['', 'Alla'], ...Object.entries(KALLA_TEXT)], url.get('kalla') || '');
  fill($('#f-sort'), SORT, url.get('sort') || 'prio');
  if (url.get('q')) $('#f-q').value = url.get('q');

  $('#filters').addEventListener('change', load);
  $('#filters').addEventListener('submit', (e) => e.preventDefault());
  $('#f-q').addEventListener('input', () => {
    clearTimeout(state.timer);
    state.timer = setTimeout(load, 250);
  });
  $('#filter-btn').addEventListener('click', () => {
    const open = $('#filter-btn').getAttribute('aria-expanded') !== 'true';
    $('#filter-btn').setAttribute('aria-expanded', String(open));
    $('#filters').hidden = !open;
  });
  $('#clear').addEventListener('click', () => {
    for (const k of FILTER_KEYS) $(`#f-${k}`).value = '';
    $('#f-avslutade').checked = false;
    history.replaceState(null, '', location.pathname + location.hash);
    load();
  });
  for (const [id, flik] of [['#tab-leads', 'leads'], ['#tab-forslag', 'forslag']]) {
    $(id).addEventListener('click', () => {
      state.flik = flik;
      $('#tab-leads').setAttribute('aria-selected', String(flik === 'leads'));
      $('#tab-forslag').setAttribute('aria-selected', String(flik === 'forslag'));
      load();
    });
  }
  setupNew();
  window.addEventListener('hashchange', route);
  route();
}

start();
