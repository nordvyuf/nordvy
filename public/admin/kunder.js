// Kunder: en rad per kund med steg, paket, betalt, ansvarig, nästa steg, länk till sidan och de automatiska mejlen.
import { api, h, $, set, fill, shell, fmtDate, fmtTime, isLate, toast, statusTag, webLink } from './admin.js';

const PAKET = ['UF', 'Bas', 'Premium'];
const STEG = {
  intervju: 'Intervju klar', utkast_skickat: 'Utkast skickat', väntar_material: 'Väntar på material', avtal_skickat: 'Avtal skickat',
  avtal_godkänt: 'Avtal godkänt', betald: 'Betald', bygg: 'Bygg', live: 'Live', aktiv: 'Aktiv', avslutad: 'Avslutad',
};
const MEJL_STATUS = { skickar: 'Skickas', skickad: 'Skickat', fel: 'Provas igen', gav_upp: 'Gick inte fram' };
const BETALT = { nej: 'Inte betalt', delvis: 'Delvis betalt', ja: 'Betalt' };
let team = [];
let editing = null;
let franLead = null;

const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;

// Standardpriser per paket (samma som public/assets/shared/brief.js). Visas när avtalet skickas.
const PRIS = { UF: [499, 0], Bas: [2999, 149], Premium: [5999, 299] };
const AVTAL_STATUS = { skickat: 'Väntar på kunden', godkänt: 'Godkänt', ersatt: 'Ersatt av ett nyare' };

async function skickaAvtal(k) {
  if (!k.epost) return toast('Fyll i kundens e-post först (Ändra).', true);
  const [stdBelopp, manad] = PRIS[k.paket] || PRIS.Bas;
  const belopp = k.belopp ?? stdBelopp;
  const text = `Skicka avtal till ${k.namn} (${k.epost})?\n\nPaket: ${k.paket}\nEngångspris: ${kr(belopp)}\nMånadsavgift: ${manad ? kr(manad) : 'ingen'}\n\nVill du ändra engångspriset: avbryt, ändra beloppet på kunden och skicka igen. Ett tidigare avtal som inte är godkänt ersätts.`;
  if (!confirm(text)) return;
  try {
    const { mejlas, mejl } = await api(`kunder/${k.id}/avtal`, { method: 'POST', body: {} });
    if (mejlas) toast('Avtalet är skapat. Mejlet går ut inom 30 minuter, mellan 08 och 20.');
    else visaAvtalsmejl(mejl);
    load();
  } catch (e) {
    toast(e.message, true);
  }
}

// De automatiska mejlen är av: visa texten, så att den kan skickas från Nordvys Gmail.
function visaAvtalsmejl(mejl) {
  const kopiera = async (text, klart) => {
    try { await navigator.clipboard.writeText(text); toast(klart); } catch { toast('Det gick inte att kopiera. Markera texten i stället.', true); }
  };
  const dialog = h('dialog', { 'aria-labelledby': 'm-titel' },
    h('h2', { id: 'm-titel' }, 'Avtalet är klart. Skicka det nu'),
    h('p', { class: 'muted', style: 'margin:.3rem 0 .9rem' }, 'Inget mejl går av sig självt till den här kunden. Kopiera texten och skicka den från Nordvys Gmail. Bocka av uppgiften när det är gjort.'),
    h('div', { class: 'grid' },
      h('div', {}, h('label', { for: 'm-till' }, 'Till'), h('input', { id: 'm-till', readonly: true, value: mejl.till })),
      h('div', {}, h('label', { for: 'm-amne' }, 'Ämne'), h('input', { id: 'm-amne', readonly: true, value: mejl.amne })),
      h('div', {}, h('label', { for: 'm-text' }, 'Mejlet'), h('textarea', { id: 'm-text', readonly: true, rows: 11 }, mejl.text))),
    h('div', { class: 'dialog-buttons' },
      h('button', { type: 'button', onclick: () => dialog.close() }, 'Stäng'),
      h('button', { type: 'button', onclick: () => kopiera(mejl.amne, 'Ämnet är kopierat') }, 'Kopiera ämnet'),
      h('button', { type: 'button', class: 'primary', onclick: () => kopiera(mejl.text, 'Mejlet är kopierat') }, 'Kopiera mejlet')));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

async function visaAvtal(id, ul) {
  try {
    const { avtal } = await api(`kunder/${id}/avtal`);
    set(
      ul,
      avtal.length
        ? avtal.map((a) =>
            h(
              'li',
              { class: 'item' },
              h(
                'div',
                { class: 'main' },
                h('div', { class: 'title' }, `${a.paket}, ${kr(a.belopp)}${a.manadsavgift ? ` + ${kr(a.manadsavgift)}/mån` : ''}`),
                h(
                  'div',
                  { class: 'meta' },
                  statusTag(`avtal-${a.status}`, AVTAL_STATUS[a.status]),
                  h('span', {}, `Skapat ${fmtTime(a.skapad)}`),
                  a.godkand_namn ? h('span', {}, `av ${a.godkand_namn}, ${fmtTime(a.godkand_tid)}`) : null,
                  h('a', { href: a.url, target: '_blank', rel: 'noopener noreferrer' }, 'Öppna'),
                ),
              ),
            ),
          )
        : h('li', { class: 'empty' }, 'Inget avtal än.'),
    );
  } catch (e) {
    set(ul, h('li', { class: 'note-bad' }, e.message));
  }
}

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
        statusTag(k.steg, STEG[k.steg]),
        h('span', {}, k.paket === 'UF' ? 'UF-paketet' : k.paket),
        h('span', { class: k.auto ? '' : 'muted' }, k.auto ? 'Auto-mejl på' : 'Auto-mejl pausade'),
        statusTag(k.betalt, `${BETALT[k.betalt]}${k.belopp ? `, ${kr(k.belopp)}` : ''}`),
        h('span', {}, k.ansvarig || 'Ingen ansvarig'),
        !k.epost && k.steg !== 'avslutad' ? h('span', { class: 'late' }, 'E-post saknas') : null,
      ),
      k.nasta_steg || k.nasta_datum
        ? h('p', { style: 'margin-top:.35rem' }, k.nasta_steg || '', k.nasta_datum ? h('span', { class: isLate(k.nasta_datum) ? 'late' : 'muted' }, `${k.nasta_steg ? ', ' : ''}${fmtDate(k.nasta_datum)}`) : null)
        : null,
      k.adress_sida ? h('div', { style: 'margin-top:.25rem;font-size:.92rem' }, webLink(k.adress_sida)) : null,
      k.anteckning ? h('details', { style: 'margin-top:.15rem' }, h('summary', { class: 'muted', style: 'min-height:36px;font-weight:500' }, 'Anteckning'), h('p', { class: 'pre muted' }, k.anteckning)) : null,
      h(
        'details',
        { style: 'margin-top:.15rem', ontoggle: (ev) => ev.currentTarget.open && visaAvtal(k.id, ev.currentTarget.querySelector('ul')) },
        h('summary', { class: 'muted', style: 'min-height:36px;font-weight:500' }, 'Avtal'),
        h('ul', { class: 'rows' }),
      ),
      h(
        'details',
        { style: 'margin-top:.15rem', ontoggle: (ev) => ev.currentTarget.open && visaMejl(k.id, ev.currentTarget.querySelector('ul')) },
        h('summary', { class: 'muted', style: 'min-height:36px;font-weight:500' }, 'Mejl'),
        h('ul', { class: 'rows' }),
      ),
    ),
    h(
      'div',
      { class: 'end', style: 'display:flex;flex-direction:column;gap:.4rem' },
      h('button', { type: 'button', class: 'small', onclick: () => open(k) }, 'Ändra'),
      ['intervju', 'utkast_skickat', 'väntar_material', 'avtal_skickat'].includes(k.steg) ? h('button', { type: 'button', class: 'small', onclick: () => {
        if (k.epost) return skickaAvtal(k);
        toast('Fyll i kundens e-post först, så att avtalet kan skickas.', true);
        open(k);
        $('#k-epost')?.focus();
      } }, k.steg === 'avtal_skickat' ? 'Nytt avtal' : 'Skicka avtal') : null,
    ),
  );
}

async function visaMejl(id, ul) {
  try {
    const { mejl } = await api(`kunder/${id}/mejl`);
    set(
      ul,
      mejl.length
        ? mejl.map((m) =>
            h(
              'li',
              { class: 'item' },
              h(
                'div',
                { class: 'main' },
                h('div', { class: 'title' }, m.amne || m.mall),
                h('div', { class: 'meta' }, statusTag(m.status, MEJL_STATUS[m.status]), m.testlage ? h('span', {}, 'Testläge') : null, h('span', {}, fmtTime(m.skickad || m.skapad)), m.fel_text ? h('span', { class: 'urgent' }, m.fel_text) : null),
              ),
            ),
          )
        : h('li', { class: 'empty' }, 'Inga mejl än.'),
    );
  } catch (e) {
    set(ul, h('li', { class: 'note-bad' }, e.message));
  }
}

// Huvudbrytaren och testläget för alla automatiska mejl.
async function visaAutomatik() {
  const box = $('#automatik');
  try {
    const a = await api('automatik');
    const knapp = (falt, varde, text) =>
      h(
        'button',
        {
          type: 'button',
          class: 'small',
          onclick: async () => {
            if (falt === 'testlage' && varde === 'av' && !confirm('Kontrollera att alla provkunder är avslutade. Riktiga fakturor kan skapas och aktuella mejl gå till kunderna även om ni redan fått testmejl. Fortsätta?')) return;
            try {
              await api('automatik', { method: 'PATCH', body: { [falt]: varde } });
              toast('Sparat');
              visaAutomatik();
            } catch (e) {
              toast(e.message, true);
            }
          },
        },
        text,
      );
    set(
      box,
      h('h2', { style: 'font-size:1rem' }, 'Automatiska mejl'),
      h('p', {}, a.utskick === 'pa' ? (a.testlage === 'pa' ? 'På, i testläge: allt går till vår egen adress.' : 'På: mejlen går till kunderna.') : 'Av: inga automatiska mejl skickas.'),
      !a.resend ? h('p', { class: 'note-warn' }, 'Mejlen är inte inkopplade än. Måns behöver skapa ett konto hos Resend, se guiden i docs/admin.md under Automatiska mejl.') : null,
      h(
        'div',
        { class: 'dialog-buttons', style: 'justify-content:flex-start' },
        a.utskick === 'pa' ? knapp('utskick', 'av', 'Stäng av alla') : knapp('utskick', 'pa', 'Slå på'),
        a.testlage === 'pa' ? knapp('testlage', 'av', 'Stäng av testläget') : knapp('testlage', 'pa', 'Tillbaka till testläge'),
      ),
    );
  } catch (e) {
    set(box, h('p', { class: 'note-bad' }, e.message));
  }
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

function open(k = null, lead = null) {
  editing = k;
  franLead = lead;
  const f = $('#form');
  f.reset();
  $('#dtitle').textContent = k ? `Ändra ${k.namn}` : 'Ny kund';
  fill($('#k-paket'), PAKET.map((p) => [p, p]), k?.paket || 'UF');
  fill($('#k-steg'), Object.entries(STEG), k?.steg || 'intervju');
  fill($('#k-betalt'), Object.entries(BETALT), k?.betalt || 'nej');
  const people = [['', 'Ingen'], ...team.map((n) => [n, n])];
  if (k?.ansvarig && !team.includes(k.ansvarig)) people.push([k.ansvarig, k.ansvarig]);
  fill($('#k-ansvarig'), people, k ? k.ansvarig || '' : '');
  for (const name of ['namn', 'adress_sida', 'kontakt_namn', 'epost', 'faktura_adress', 'sida', 'formular_epost', 'saknas', 'nasta_steg', 'nasta_datum', 'belopp', 'anteckning']) f.elements[name].value = k?.[name] ?? '';
  $('#k-paket').required = Boolean(lead);
  if (lead) {
    // Paketet styr priset i avtalet, så det måste väljas.
    $('#dtitle').textContent = `Lägg in ${lead.foretag} som kund`;
    fill($('#k-paket'), [['', 'Välj paket'], ...PAKET.map((p) => [p, p])], '');
    fill($('#k-steg'), Object.entries(STEG), 'utkast_skickat');
    fill($('#k-ansvarig'), people, team.includes(lead.agare) ? lead.agare : '');
    f.elements.namn.value = lead.foretag;
    f.elements.epost.value = lead.epost || '';
  }
  $('#k-auto').checked = Boolean(k?.auto);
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
    body.auto = $('#k-auto').checked ? 1 : 0;
    if (franLead) body.lead_id = franLead.id;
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
  visaAutomatik();
  // Från Ring eller Leads: /admin/kunder?lead=12 öppnar formuläret ifyllt.
  const leadId = Number(new URLSearchParams(location.search).get('lead'));
  if (!leadId) return;
  history.replaceState(null, '', location.pathname);
  try {
    const { lead } = await api(`leads/${leadId}`);
    if (lead.status === 'kund') toast(`${lead.foretag} är redan kund.`);
    else open(null, lead);
  } catch (e) {
    toast(e.message, true);
  }
}

start();
