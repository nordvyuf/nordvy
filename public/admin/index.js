// Idag: tre siffror, Ring nästa, morgonkollen, förslag att godkänna, dina uppgifter, uppföljningar,
// osända utkast och längst ner systemstatus och mejlkvot.
import { callGuide, webStatus } from './samtal.js';
import { diagram } from './diagram.js';
import { api, h, $, set, fill, shell, icon, fmtDate, fmtTime, isLate, toast, statusTag, STATUS_TEXT, splitNote, telHref, addDays, visaMejltext } from './admin.js';

let team = [];
let nextIndex = 0;
let latest;
let view = location.hash === '#folj-upp' ? 'todo' : 'calls';
function choose(i) {
  nextIndex=i;
  render(latest);
}

const longDate = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${d}T12:00:00Z`));
const age = (hours) => (hours < 24 ? `${hours} timmar` : `${Math.floor(hours / 24)} ${Math.floor(hours / 24) === 1 ? 'dag' : 'dagar'}`);

// En liten dialog för "Ändra" på ett förslag. fields: [{ name, label, type, value, options, max }]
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
  form.append(h('div', { class: 'dialog-buttons' }, h('button', { type: 'button', onclick: () => dialog.close() }, 'Avbryt'), h('button', { type: 'submit', class: 'primary' }, 'Godkänn')));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (await onSave(Object.fromEntries(new FormData(form)))) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

async function post(path, body, message) {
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

// ---------- Ring nästa ----------

function nextPanel(list) {
  if (!list.length) {
    return h('div',{class:'next'},h('h2',{},'Din ringlista är klar'),h('a',{href:'/admin/leads'},'Visa alla leads ↗'));
  }
  const l = list[nextIndex % list.length];
  const tel = telHref(l.telefon);
  const { say } = splitNote(l.anteckning);
  const outcome = (label, handling, cls = '') =>
    h('button', { type: 'button', class: cls, onclick: async ev => {
      if (handling==='nej_tack' && !confirm('Spärra fortsatt kontakt med '+l.foretag+'?')) return;
      const buttons=ev.currentTarget.parentElement.querySelectorAll('button');
      buttons.forEach(b=>b.disabled=true);
      const ok=await post(`leads/${l.id}/events`, { handling, kanal: 'ring' }, handling === 'ringde' ? 'Sparat. Följ upp om två vardagar.' : handling === 'vill_ha' ? 'Sparat. Måns har fått uppgiften att bygga utkastet.' : handling === 'svarat' ? 'Sparat. Den ligger under Att göra om två vardagar.' : 'Sparat');
      if(!ok) buttons.forEach(b=>b.disabled=false);
    } }, label);
  return h(
    'section',
    { class: 'next', 'aria-label': 'Ring nästa' },
    h('div', { class: 'label' }, l.agare ? 'Min ringlista · '+list.length+' kvar' : 'Gemensam ringlista · '+list.length+' kvar'),
    h('h2', {}, h('a', { href: `/admin/leads#${l.id}` }, l.foretag)),
    h(
      'div',
      { class: 'meta' },
      l.ort ? h('span', {}, l.ort) : null,
      l.bransch ? h('span', {}, l.bransch) : null,

      l.bolagsform === 'EF' ? h('span', {}, 'Enskild firma') : null,
    ),
    callGuide(l,latest.jag) || h('blockquote', { class: 'say' }, h('span', { class: 'say-label' }, 'Förslag på öppning'),
      say || 'Hej, jag ringer från Nordvy UF. Hur brukar era kunder hitta er och ta kontakt idag?'),
    webStatus(l) ? null : h('a',{class:'checksite',href:'https://www.google.com/search?q='+encodeURIComponent(l.foretag+' '+(l.ort||'')),target:'_blank',rel:'noopener noreferrer'},'Kolla företagets hemsida ↗'),
    tel
      ? h('a', { class: 'btn call big', href: tel }, icon('ring'), `Ring ${l.telefon}`)
      : h('p', { class: 'note-warn' }, `Inget telefonnummer. ${l.nasta_steg || 'Besök eller skicka ett DM.'}`),
    h('div', { class: 'outcomes' }, outcome('Inget svar', 'ringde'), outcome('Svarade', 'svarat'), outcome('Vill ha utkast', 'vill_ha'), outcome('Nej tack', 'nej_tack', 'danger')),
    list.length > 1
      ? h(
          'div',
          { class: 'skip' },
          h('a',{href:'/admin/leads#'+l.id},'Anteckningar ↗'),
          h('button', { type: 'button', class: 'quiet small', onclick: () => {
            choose(nextIndex+1);
          } }, 'Visa nästa'),
        )
      : null,
  );
}

// ---------- Att godkänna ----------

function approvals(att) {
  const items = [];
  for (const u of att.uppgifter) {
    const edit = () =>
      editDialog(
        'Ändra uppgiften',
        [
          { name: 'titel', label: 'Uppgift', value: u.titel, max: 200 },
          { name: 'ansvarig', label: 'Vem', value: u.ansvarig || '', options: [['', 'Ingen'], ...team.map((n) => [n, n])] },
          { name: 'klart_senast', label: 'Senast', type: 'date', value: u.klart_senast || '' },
        ],
        (v) => post(`forslag/uppgifter/${u.id}`, { beslut: 'godkann', ...v }, 'Uppgiften är tillagd'),
      );
    items.push(
      h(
        'li',
        { class: 'item' },
        h(
          'div',
          { class: 'main' },
          h('div', { class: 'title' }, u.titel),
          h('div', { class: 'meta' }, h('span', {}, 'Ny uppgift'), u.bradskande ? h('span', { class: 'urgent' }, 'Brådskande') : null, u.kund_namn ? h('span', {}, u.kund_namn) : null, u.ansvarig ? h('span', {}, u.ansvarig) : null),
          h(
            'div',
            { class: 'row-btns', style: 'margin-top:.5rem' },
            h('button', { type: 'button', class: 'primary small', onclick: () => post(`forslag/uppgifter/${u.id}`, { beslut: 'godkann' }, 'Uppgiften är tillagd') }, 'Godkänn'),
            h('button', { type: 'button', class: 'small', onclick: edit }, 'Ändra'),
            h('button', { type: 'button', class: 'quiet small', onclick: () => post(`forslag/uppgifter/${u.id}`, { beslut: 'ta_bort' }, 'Borttagen') }, 'Ta bort'),
          ),
        ),
      ),
    );
  }
  for (const f of att.leads) {
    const statuses = Object.entries(STATUS_TEXT).filter(([k]) => k !== 'förslag');
    const edit = () => editDialog(`Ändra status för ${f.foretag || 'leaden'}`, [{ name: 'ny_status', label: 'Ny status', value: f.ny_status, options: statuses }], (v) => post(`forslag/leads/${f.id}`, { beslut: 'godkann', ny_status: v.ny_status }, 'Leaden är uppdaterad'));
    items.push(
      h(
        'li',
        { class: 'item' },
        h(
          'div',
          { class: 'main' },
          h('div', { class: 'title' }, f.lead_id ? h('a', { href: `/admin/leads#${f.lead_id}` }, f.foretag) : f.foretag || 'Okänd lead'),
          h('div', { class: 'meta' }, h('span', {}, 'Ändra status från'), f.nu_status ? statusTag(f.nu_status) : null, h('span', {}, 'till'), statusTag(f.ny_status)),
          f.varfor ? h('p', { class: 'muted', style: 'margin-top:.25rem' }, f.varfor) : null,
          h(
            'div',
            { class: 'row-btns', style: 'margin-top:.5rem' },
            h('button', { type: 'button', class: 'primary small', disabled: !f.lead_id, onclick: () => post(`forslag/leads/${f.id}`, { beslut: 'godkann' }, 'Leaden är uppdaterad') }, 'Godkänn'),
            h('button', { type: 'button', class: 'small', disabled: !f.lead_id, onclick: edit }, 'Ändra'),
            h('button', { type: 'button', class: 'quiet small', onclick: () => post(`forslag/leads/${f.id}`, { beslut: 'ta_bort' }, 'Borttaget') }, 'Ta bort'),
          ),
        ),
      ),
    );
  }
  return items;
}

async function done(u) {
  try {
    await api(`uppgifter/${u.id}`, { method: 'PATCH', body: { status: 'klar' } });
    toast('Klar');
    load();
  } catch (e) {
    toast(e.message, true);
  }
}

// En kund att följa upp. "Vänta en vecka" flyttar bara fram datumet, inget skickas.
function kundRad(k, datum) {
  const spara = async (body, text) => {
    try {
      await api(`kunder/${k.id}`, { method: 'PATCH', body });
      toast(text);
      load();
    } catch (e) {
      toast(e.message, true);
    }
  };
  return h('li', { class: 'item' }, h('div', { class: 'main' },
    h('div', { class: 'title' }, h('a', { href: `/admin/kunder#kund-${k.id}` }, k.namn)),
    h('p', { style: 'margin-top:.2rem' }, k.text),
    h('div', { class: 'meta' }, h('span', {}, k.ansvarig || 'Ingen ansvarig'), k.epost_saknas ? h('span', { class: 'late' }, 'E-post saknas') : null),
    h('div', { class: 'row-btns', style: 'margin-top:.5rem' },
      k.mejl ? h('button', { type: 'button', class: 'small', onclick: () => visaMejltext(k.mejl, `Påminn ${k.namn}`, 'Kopiera texten och skicka den från Nordvys Gmail. Tryck sedan på Vänta en vecka.') }, 'Visa mejl') : null,
      k.typ === 'faktura' ? h('a', { class: 'btn small', href: '/admin/ekonomi#fakturor' }, 'Till fakturorna') : null,
      k.typ === 'planerat' ? h('button', { type: 'button', class: 'small', onclick: () => spara({ nasta_steg: '', nasta_datum: '' }, 'Klar') }, 'Klar') : null,
      k.typ === 'godkant' ? null : h('button', { type: 'button', class: 'quiet small', onclick: () => spara({ nasta_datum: addDays(datum, 7) }, 'Kunden kommer tillbaka hit om en vecka') }, 'Vänta en vecka'))));
}

const secHead = (title, count) => h('div', { class: 'sec-head' }, h('h2', {}, title), count ? h('span', { class: 'count' }, String(count)) : null);

function dashboard(d) {
  const o = d.oversikt;
  const kr = n => new Intl.NumberFormat('sv-SE').format(n) + ' kr';
  const k = o.kunder;
  const live = (k.live || 0) + (k.aktiv || 0);
  const sum = obj => Object.values(obj).reduce((a,b) => a+b, 0);
  const card = (href, label, value, note, cls = '') =>
    h('a', { class: 'uf-card ' + cls, href: '/admin/' + href },
      h('span', {}, label), h('strong', {}, value), h('small', {}, note));
  const group = (title, href, rows) => h('div', { class: 'uf-group' },
    h('a', { class: 'uf-title', href: '/admin/' + href }, title, h('span', {}, '↗')),
    rows.map(([label, count, filter]) => h(filter ? 'a' : 'div',
      { class: 'uf-row', href: filter ? '/admin/leads?status=' + filter : null },
      filter ? h('span',{class:'uf-stage'},label,h('progress',{
        'aria-label':label, value:count || 0, max:Math.max(1,sum(o.leads))
      })) : label, h('b', {}, count || 0))));
  return h('div', { class: 'uf-board' },
    h('div', { class: 'uf-cards' },
      card('ekonomi', 'Inbetalt i ' + new Intl.DateTimeFormat('sv-SE', { month:'long', timeZone:'UTC' }).format(new Date(d.datum)),
        kr(o.inbetalt), 'Betalda fakturor', 'uf-paid'),
      card('ekonomi', 'Obetalt totalt', kr(o.utestaende), o.sena ? kr(o.forfallet) + ' förfallet' : 'Inget förfallet', o.sena ? 'uf-late' : ''),
      card('kunder', 'Kunder med livesida', live, (sum(k)-live) + ' före lansering'),
      card('salj', 'Öppna leads', sum(o.leads), d.antal.folj_upp + ' att följa upp')),
    d.resultat ? diagram(d.resultat) : null,
    h('details', { class: 'uf-details', open: !matchMedia('(max-width:820px)').matches },
      h('summary', {}, 'Försäljning, kundprojekt och bevakning'),
      h('div', { class: 'uf-groups' },
      group('Säljpipeline', 'salj', Object.keys(STATUS_TEXT).filter(s =>
        ['ej_kontaktad','kontaktad','svarat','intervju','utkast'].includes(s)).map(s => [STATUS_TEXT[s], o.leads[s], s])),
      group('Kundprojekt', 'kunder', [
        ['Intervju eller utkast', (k.intervju || 0) + (k.utkast_skickat || 0)],
        ['Väntar på material', k.väntar_material],
        ['Avtal skickat', k.avtal_skickat],
        ['Avtal godkänt', k.avtal_godkänt],
        ['Betald eller under bygge', (k.betald || 0) + (k.bygg || 0)]]),
      group('Att bevaka', 'ekonomi', [
        ['Förfallna fakturor', o.sena], ['Betalningar att granska', d.att_granska],
        ['Mejlfel', d.mejl_fel.length], ['Osända utkast', d.osanda_utkast.length],
        ['Automatiska mejl', d.automatik.utskick !== 'pa' ? 'Av' : d.automatik.testlage === 'pa' ? 'Testläge' : 'På']]))),
    h('p', { class:'uf-note' }, 'Inbetalt avser betalda, ej krediterade fakturor. Testfakturor ingår aldrig.'));
}

function calls(d) {
  const list=d.ringlista || d.ring_nasta;
  const i=nextIndex%Math.max(1,list.length);
  const rows=list.slice(i+1).concat(list.slice(0,i)).slice(0,5);
  return h('div',{class:'desk'},
    nextPanel(list),
    h('aside',{class:'lineup'},
      h('div',{class:'line-title'},h('h2',{},'På tur'),h('a',{href:'/admin/leads'},'Alla leads ↗')),
      rows.map((l,j)=>h('button',{class:'pick',type:'button',onclick:()=>choose((i+j+1)%list.length)},
        h('span',{},h('b',{},l.foretag),h('small',{},[l.ort,l.bransch,webStatus(l)].filter(Boolean).join(' · '))),'→')),
      h('div',{class:'score'},h('strong',{},d.ringt||0),' företag du ringt idag')));
}

function render(d) {
  latest=d;
  const att = d.att_godkanna;
  const antalForslag = att.uppgifter.length + att.leads.length;
  const sys = d.system;
  const kvot = d.mejlkvot;
  const sysText = sys.ok === true ? 'Systemstatus: allt fungerar' : `Systemstatus: ${sys.text}`;

  const pending = antalForslag+d.mina_uppgifter.length+d.folj_upp.length+d.mejl_fel.length+d.fakturor_sena.length+d.att_granska+d.kunder_att_gora.length+d.osanda_utkast.length;
  const tab=(v,title)=>h('button',{type:'button','aria-pressed':String(view===v),onclick:()=>{view=v;render(d);}},title);
  const main=$('#main');
  set(main,
    h('div',{class:'welcome'},h('div',{},h('span',{},longDate(d.datum)),h('h1',{},'Hej '+d.jag+'!')),
      h('a',{class:'btn',href:'/admin/salj'},'Säljpipeline ↗')),
    h('nav',{class:'modes','aria-label':'Välj vy'},
      tab('calls','Ringlista'),tab('todo','Att göra'+(pending?' · '+pending:'')),tab('company','Företaget')),
    sys.ok===false ? h('details',{class:'note-bad sys-fel'},h('summary',{},sysText),
      h('ul',{},(sys.fel||[]).map(f=>h('li',{},h('b',{},f.mal),f.http?' (HTTP '+f.http+')':'',f.detalj?': '+f.detalj:'')))) : null,
    d.mejl_fel.length && view!=='todo' ? h('button',{onclick:()=>{view='todo';render(d);}},'Mejl som inte gick fram · '+d.mejl_fel.length) : null);
  if(view==='calls') {
    if(d.forslag_att_ringa) main.append(h('div',{class:'till-ring'},
      h('div',{},h('h2',{},d.forslag_att_ringa===1?'1 företag har ett färdigt förslag':d.forslag_att_ringa+' företag har ett färdigt förslag'),h('p',{},'Ring dem först. Manus och svar finns på ringsidan.')),
      h('a',{class:'btn primary',href:'/admin/ring'},'Öppna ringsidan')));
    main.append(calls(d));
    return;
  }
  const panel=h('div');
  main.append(panel);
  if(view==='company') panel.append(dashboard(d));
  if(view==='todo') set(panel,
    d.morgon ? h('details',{class:'uf-details'},h('summary',{},'Morgonkollen'),h('p',{class:'pre'},d.morgon.sammanfattning)) : null,
    antalForslag ? h('section', {}, secHead('Att godkänna', antalForslag), h('ul', { class: 'rows' }, approvals(att))) : null,

    d.kunder_att_gora.length ? h('section', {}, secHead('Kunder att följa upp', d.kunder_att_gora.length), h('ul', { class: 'rows' }, d.kunder_att_gora.map((k) => kundRad(k, d.datum)))) : null,

    h(
      'section',
      {},
      secHead('Dina uppgifter i dag', d.mina_uppgifter.length),
      d.utan_person ? h('p', { style: 'margin-bottom:.6rem' }, h('a', { href: '/admin/uppgifter' }, d.utan_person === 1 ? '1 uppgift har ingen tagit' : `${d.utan_person} uppgifter har ingen tagit`)) : null,
      d.mina_uppgifter.length
        ? h(
            'ul',
            { class: 'rows' },
            d.mina_uppgifter.map((u) =>
              h(
                'li',
                { class: 'item' },
                h('button', { type: 'button', class: 'done-btn', 'aria-label': `Klar: ${u.titel}`, onclick: () => done(u) }, icon('klar')),
                h('div', { class: 'main' }, h('div', { class: 'title' }, u.titel), h('div', { class: 'meta' }, h('span', { class: isLate(u.klart_senast) ? 'late' : '' }, `Senast ${fmtDate(u.klart_senast)}`), u.bradskande ? h('span', { class: 'urgent' }, 'Brådskande') : null)),
              ),
            ),
          )
        : h('p', { class: 'empty' }, 'Inget som måste göras i dag.'),
    ),

    h(
      'section',
      { id: 'folj-upp' },
      secHead('Följ upp i dag', d.folj_upp.length),
      d.folj_upp.length
        ? h(
            'ul',
            { class: 'rows' },
            d.folj_upp.map((l) => {
              const tel = telHref(l.telefon);
              return h(
                'li',
                { class: 'item' },
                h(
                  'a',
                  { class: 'main', href: l.utkast_id ? `/admin/ring#${l.utkast_id}` : `/admin/leads#${l.id}` },
                  h('div', { class: 'title' }, l.foretag),
                  h('div', { class: 'meta' }, statusTag(l.status), h('span', { class: isLate(l.nasta_datum) ? 'late' : '' }, fmtDate(l.nasta_datum)), h('span', {}, l.agare || 'Ingen ägare'), l.ort ? h('span', {}, l.ort) : null),
                  l.nasta_steg ? h('div', { class: 'muted', style: 'font-size:.9rem;margin-top:.15rem' }, l.nasta_steg) : null,
                ),
                tel ? h('div', { class: 'end' }, h('a', { class: 'btn callq round', href: tel, 'aria-label': `Ring ${l.foretag}` }, icon('ring'))) : null,
              );
            }),
          )
        : h('p', { class: 'empty' }, 'Ingen att följa upp i dag.'),
    ),

    d.mejl_fel?.length
      ? h(
          'section',
          {},
          secHead('Mejl som inte gick fram', d.mejl_fel.length),
          h(
            'ul',
            { class: 'rows' },
            d.mejl_fel.map((m) =>
              h(
                'li',
                { class: 'item' },
                h('a', { class: 'main', href: '/admin/kunder' }, h('div', { class: 'title' }, m.namn), h('div', { class: 'meta' }, h('span', {}, m.mall), h('span', { class: 'urgent' }, m.fel_text || 'Okänt fel'))),
                h('div', { class: 'end' }, h('button', { type: 'button', class: 'small', onclick: () => post(`mejl/${m.id}/igen`, {}, 'Provas igen vid nästa körning') }, 'Försök igen')),
              ),
            ),
          ),
        )
      : null,

    d.fakturor_sena?.length || d.att_granska
      ? h(
          'section',
          {},
          secHead('Fakturor att följa upp', (d.fakturor_sena?.length || 0) + (d.att_granska ? 1 : 0)),
          h(
            'ul',
            { class: 'rows' },
            (d.fakturor_sena || []).map((f) =>
              h('li', { class: 'item' }, h('a', { class: 'main', href: '/admin/ekonomi' }, h('div', { class: 'title' }, `${f.nr}, ${f.kund_namn}`), h('div', { class: 'meta' }, h('span', {}, `${new Intl.NumberFormat('sv-SE').format(f.belopp)} kr`), h('span', { class: 'urgent' }, `Förföll ${f.forfallo}. Ring kunden.`)))),
            ),
            d.att_granska ? h('li', { class: 'item' }, h('a', { class: 'main', href: '/admin/ekonomi' }, h('div', { class: 'title' }, d.att_granska === 1 ? '1 betalning att granska' : `${d.att_granska} betalningar att granska`), h('div', { class: 'meta' }, h('span', {}, 'Från kontoutdraget')))) : null,
          ),
        )
      : null,

    d.osanda_utkast.length
      ? h(
          'section',
          {},
          secHead('Osända utkast i Gmail', d.osanda_utkast.length),
          h(
            'ul',
            { class: 'rows' },
            d.osanda_utkast.map((u) =>
              h('li', { class: 'item' }, h('div', { class: 'main' }, h('div', { class: 'title' }, u.amne || '(utan ämne)'), h('div', { class: 'meta' }, u.till_doman ? h('span', {}, `Till ${u.till_doman}`) : null, h('span', { class: u.alder_timmar > 24 ? 'urgent' : '' }, `Har legat i ${age(u.alder_timmar)}`)))),
            ),
          ),
        )
      : null,

  );
  if(view==='company'||sys.ok===false) main.append(
    h(
      'footer',
      { class: 'footer-status' },
      h(
        'div',
        {},
        h('span', { class: `st ${sys.ok === true ? 'st-ok' : sys.ok === false ? 'st-bad' : 'st-warn'}` }, sysText),
        sys.fel?.length ? h('ul', {}, sys.fel.map((f) => h('li', { class: 'urgent' }, `${f.mal}: ${f.detalj || (f.http ? `svarade ${f.http}` : 'svarar inte')} (${fmtTime(f.tid)})`))) : null,
      ),
      h(
        'div',
        {},
        h(
          'span',
          { class: `st ${d.automatik?.utskick === 'pa' ? (d.automatik.testlage === 'pa' ? 'st-warn' : 'st-ok') : ''}` },
          d.automatik?.utskick === 'pa' ? (d.automatik.testlage === 'pa' ? 'Auto-mejl: testläge' : 'Auto-mejl: på') : 'Auto-mejl: av',
        ),
        ' ',
        kvot
          ? h('span', { class: `st ${kvot.kvar < 5 ? 'st-warn' : 'st-ok'}` }, kvot.kvar <= kvot.grans ? `${kvot.kvar} av ${kvot.grans} mejl kvar i dag` : `Google säger ${kvot.kvar} mejl kvar i dag. Vår egen gräns är ${kvot.grans}.`)
          : h('span', { class: 'st' }, 'Mejlkvoten syns när morgonagenten har kört'),
      ),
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
