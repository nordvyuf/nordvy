// Ring: förslagen vi redan har byggt, med telefonbild, manus, svar och knappar för hur det gick.
import { api, h, $, set, shell, icon, fmtDate, fmtTime, toast, telHref } from './admin.js';
import { byggprompt, manus, nastaText, SVAR, HJALP, smsText, smsHref, tiderText, braTid, svenskTid, grupp, ordna, ar_uppfoljning } from './ring-data.js';

let data;
let namn = '';
let valt = Number(location.hash.slice(1)) || 0;
let bara = 'alla';
const bilder = new Map();
const bred = matchMedia('(min-width: 900px)');

const EXEMPEL = [
  ['Saltö Havsbad', '/demo/salto/'],
  ['Sump kafferosteri', '/demo/sump/'],
  ['Fogstreck snickeri', '/demo/fogstreck/'],
  ['Tvåstryk måleri', '/demo/tvastryk/'],
];

// Priser och antal ska inte delas på två rader.
const ihop = (t) => t.replace(/(\d) (?=\d|kr)/g, '$1\u00a0');

const hitta = (id) => data.utkast.find((u) => u.id === id);

function lage(u) {
  if (u.sparr_datum || u.status === 'nej_tack') return ['Nej tack', 'nej'];
  if (u.status === 'kund') return ['Kund', 'ja'];
  if (u.status === 'inte_aktuell') return ['Inte aktuell', ''];
  if (u.nasta_steg === 'Skicka avtalet') return ['Sa ja', 'ja'];
  if (u.nasta_datum > data.datum) return [`Ring ${fmtDate(u.nasta_datum)}`, ''];
  if (ar_uppfoljning(u)) return ['Har fått länken', 'folj'];
  if (braTid(u.tider, svenskTid())) return ['Bra tid nu', 'nu'];
  return [tiderText(u.tider), ''];
}

// ---------- Listan ----------

function lista() {
  const visa = data.utkast.filter((u) => bara === 'alla' || u.agare === namn);
  const g = ordna(visa, data.datum, svenskTid());
  const rad = (u) => {
    const [text, cls] = lage(u);
    return h('li', {}, h('a', { href: `#${u.id}`, class: 'val', 'aria-current': u.id === valt ? 'true' : null },
      h('b', {}, u.foretag),
      h('span', { class: 'val-ort' }, [u.ort, u.agare].filter(Boolean).join(', ')),
      text ? h('span', { class: `val-lage ${cls}` }, text) : null));
  };
  const del = (titel, rader) => (rader.length ? [h('h2', {}, titel, h('span', {}, String(rader.length))), h('ul', {}, rader.map(rad))] : null);
  const flik = (v, t) => h('button', { type: 'button', 'aria-pressed': String(bara === v), onclick: () => { bara = v; ritaLista(); } }, t);
  return [
    h('h1', { class: 'sr' }, 'Ring'),
    h('p', { class: 'dagens' }, h('b', {}, data.dag.ringda), ' ringda i dag, ', h('b', {}, data.dag.vill_se), ' vill se, ', h('b', {}, data.dag.ja), ' ja'),
    h('div', { class: 'seg' }, flik('alla', 'Alla'), flik('mina', 'Mina')),
    visa.length ? null : h('p', { class: 'empty' }, 'Du har inga företag än. De du ringer hamnar här.'),
    del('Ring i dag', g.ring), del('Väntar', g.vantar), del('Klara', g.klar),
    h('div', { class: 'list-fot' },
      h('button', { type: 'button', class: 'small', onclick: byggHarnast }, 'Bygg härnäst'),
      h('button', { type: 'button', class: 'small', onclick: () => redigera() }, 'Lägg till förslag'),
      h('button', { type: 'button', class: 'small quiet', onclick: importera }, 'Läs in fil')),
  ];
}
const ritaLista = () => set($('#lista'), lista());

// ---------- Ett företag ----------

function telefon(u) {
  const skarm = h('div', { class: 'skarm', tabindex: '0', role: 'group', 'aria-label': `Förslaget till ${u.foretag}, bläddra för att se hela` });
  const visa = (src) => set(skarm, h('img', { src, alt: `Så ser förslaget till ${u.foretag} ut i mobilen` }));
  if (bilder.has(u.id)) visa(bilder.get(u.id));
  else if (u.har_bild) {
    set(skarm, h('p', { class: 'muted' }, 'Hämtar bilden …'));
    api(`utkast/${u.id}/bild`).then(({ bild }) => { bilder.set(u.id, bild); visa(bild); }, () => set(skarm, h('p', { class: 'muted' }, 'Bilden gick inte att hämta. Öppna förslaget i stället.')));
  } else set(skarm, h('p', { class: 'muted' }, 'Ingen bild än. Öppna förslaget i stället.'));
  return h('aside', { class: 'visning', 'aria-label': 'Förslaget' },
    h('div', { class: 'telefon' }, skarm),
    h('a', { class: 'btn', href: u.url, target: '_blank', rel: 'noopener noreferrer' }, 'Öppna förslaget'),
    u.visar ? h('p', { class: 'visar' }, u.visar) : null,
    h('p', { class: 'visar' }, 'Visa bara förslaget för företaget självt. Vill de se något vi har gjort klart, visa: ',
      EXEMPEL.map(([t, href], i) => [i ? ', ' : '', h('a', { href, target: '_blank', rel: 'noopener' }, t)]), '.'));
}

function svarsdel() {
  const ruta = h('div', { class: 'svar', 'aria-live': 'polite' }, h('p', { class: 'muted' }, 'Tryck på det de säger, så får du ett svar att läsa upp.'));
  const knappar = (rader, cls) => rader.map(([fraga, svar]) => h('button', { type: 'button', class: cls, 'aria-pressed': 'false', onclick: (ev) => {
    for (const b of ev.currentTarget.closest('section').querySelectorAll('[aria-pressed]')) b.setAttribute('aria-pressed', String(b === ev.currentTarget));
    set(ruta, h('p', { class: 'sag' }, ihop(svar)));
    ruta.scrollIntoView({ block: 'nearest' });
  } }, fraga));
  return h('section', { class: 'sager' },
    h('h2', {}, 'När de säger …'), h('div', { class: 'fraser' }, knappar(SVAR, 'fras')), ruta,
    h('h3', {}, 'När du kör fast'), h('div', { class: 'fraser' }, knappar(HJALP, 'fras tyst')));
}

function smsdel(u) {
  const text = smsText(u, namn);
  const href = smsHref(u, namn);
  return h('section', { class: 'sms' },
    h('h2', {}, 'Sms med länken'),
    h('p', { class: 'muted' }, 'Skicka bara om de har sagt ja.'),
    h('p', { class: 'sms-text' }, text),
    h('div', { class: 'row-btns' },
      href ? h('a', { class: 'btn', href }, 'Öppna sms') : null,
      h('button', { type: 'button', onclick: () => kopiera(text, 'Sms:et är kopierat') }, 'Kopiera sms')),
    href ? null : h('p', { class: 'muted' }, 'Det här är inget mobilnummer. Fråga vilket nummer du ska skicka till.'));
}

function utfall(u) {
  const not = h('textarea', { id: 'not', maxlength: 1000, placeholder: 'Till exempel: vill ha andra bilder, ring efter 14' });
  const dag = h('input', { id: 'dag', type: 'date', min: data.datum, value: data.nasta_vardag });
  const spara = async (typ, klart) => {
    if (typ === 'nej' && !confirm(`Ska ${u.foretag} strykas? Då kan ingen av er ringa dem igen.`)) return;
    const knappar = $('#utfall').querySelectorAll('button');
    knappar.forEach((b) => (b.disabled = true));
    try {
      const { utkast } = await api(`utkast/${u.id}/samtal`, { method: 'POST', body: { utfall: typ, version: u.version, nasta_datum: dag.value || null, anteckning: not.value } });
      data.utkast = data.utkast.map((x) => (x.id === utkast.id ? utkast : x));
      toast(typeof klart === 'function' ? klart(utkast) : klart);
      not.value = '';
      if (typ === 'lank' || typ === 'ja') {
        // Sms:et ska skickas, eller uppgiften läsas, innan man går vidare.
        rita();
        if (typ === 'lank') $('.sms').scrollIntoView({ block: 'center' });
        else scrollTo(0, 0);
        return;
      }
      const nasta = ordna(data.utkast, data.datum, svenskTid()).ring.find((x) => x.id !== u.id);
      if (bred.matches && nasta) location.hash = nasta.id;
      else if (!bred.matches) location.hash = '';
      else rita();
    } catch (e) {
      toast(e.message, true);
      knappar.forEach((b) => (b.disabled = false));
      if (e.status === 409) hamta();
    }
  };
  const knapp = (typ, text, klart, cls = '') => h('button', { type: 'button', class: cls, onclick: () => spara(typ, klart) }, text);
  const igen = (x) => `Sparat. Ring igen ${fmtDate(x.nasta_datum)}.`;
  return h('section', { id: 'utfall', class: 'utfall' },
    h('h2', {}, 'Hur gick samtalet?'),
    h('div', { class: 'grid-2' },
      h('div', {}, h('label', { for: 'dag' }, 'Ring igen'), dag),
      h('div', {}, h('label', { for: 'not' }, 'Anteckning'), not)),
    h('div', { class: 'utfall-knappar' },
      knapp('inget_svar', 'Inget svar', igen),
      knapp('ring_igen', 'Ring igen senare', igen),
      ar_uppfoljning(u) ? null : knapp('lank', 'Vill se förslaget', (x) => `Sparat. Skicka sms:et nu och ring ${fmtDate(x.nasta_datum)}.`, 'primary'),
      knapp('ja', 'Ja, de vill ha sidan', 'Sparat. Måns har fått en uppgift att skicka avtalet.', ar_uppfoljning(u) ? 'primary' : ''),
      knapp('nej', 'Nej tack', 'Struken. Ingen ringer dem igen.', 'danger')));
}

function detalj(u) {
  const klar = grupp(u, data.datum) === 'klar';
  const nej = u.sparr_datum || u.status === 'nej_tack';
  const tel = telHref(u.telefon);
  const nu = braTid(u.tider, svenskTid());
  const efterRing = () => { const r = $('.ringrad'); if (r) set(r, h('a', { class: 'btn big', href: '#utfall', onclick: (e) => { e.preventDefault(); $('#utfall').scrollIntoView(); } }, 'Fyll i hur det gick')); };
  const ringknapp = () => h('a', { class: 'btn call big', href: tel, onclick: () => setTimeout(efterRing, 800) }, icon('ring'), `Ring ${u.telefon}`);
  const huvud = h('header', { class: 'fhuvud' },
    h('a', { class: 'btn quiet small tillbaka', href: '#' }, 'Alla företag'),
    h('h1', {}, u.foretag),
    h('div', { class: 'meta' }, [u.ort, u.bransch, u.omdomen].filter(Boolean).map((t) => h('span', {}, t)), h('a', { href: `/admin/leads#${u.lead_id}` }, 'Historik')),
    u.samtal ? h('p', { class: 'muted' }, `Ringd ${u.samtal} ${u.samtal === 1 ? 'gång' : 'gånger'}, senast ${fmtTime(u.senast)}.`) : null,
    u.notering ? h('p', { class: 'notering' }, u.notering) : null);
  const andra = h('div', { class: 'list-fot' }, h('button', { type: 'button', class: 'small quiet', onclick: () => redigera(u) }, 'Ändra uppgifterna'));

  if (nej) return [h('div', { class: 'samtal' }, huvud, h('p', { class: 'note-bad' }, 'De har sagt nej tack. Ring inte igen.'))];
  if (klar) {
    return [h('div', { class: 'samtal' }, huvud,
      h('p', { class: 'note-ok' }, u.status === 'kund' ? 'Företaget är kund.' : u.status === 'inte_aktuell' ? 'Inte aktuell just nu.' : 'De har sagt ja. Måns har uppgiften att skicka avtalet.'),
      u.nasta_steg === 'Skicka avtalet' ? h('p', { style: 'margin-top:.8rem' }, h('a', { class: 'btn primary', href: `/admin/kunder?lead=${u.lead_id}` }, 'Lägg in som kund'), h('span', { class: 'muted', style: 'display:block;margin-top:.4rem' }, 'Fyll i paket och e-post. Sedan kan avtalet skickas från Kunder.')) : null, andra), telefon(u)];
  }
  const fragor = (u.fragor || '').split('\n').filter(Boolean);
  return [
    h('div', { class: 'samtal' },
      huvud,
      h('div', { class: 'ringblock' },
        tel ? h('div', { class: 'ringrad' }, ringknapp()) : h('p', { class: 'note-warn' }, 'Telefonnummer saknas. Lägg till det under Ändra uppgifterna.'),
        u.tider ? h('p', { class: nu ? 'tid nu' : 'tid' }, nu ? `Bra tid att ringa nu (${tiderText(u.tider)})` : `Bäst att ringa ${tiderText(u.tider)}`) : null),
      h('a', { class: 'btn small se-mobil', href: '#forslag', onclick: (e) => { e.preventDefault(); $('.visning').scrollIntoView(); } }, 'Se förslaget'),
      u.tips ? h('section', { class: 'fore' }, h('h2', {}, 'Innan du ringer'), h('p', {}, u.tips)) : null,
      h('section', {}, h('h2', {}, ar_uppfoljning(u) ? 'Manus, andra samtalet' : 'Manus'),
        h('ol', { class: 'manus' }, manus(u, namn, nastaText(data.datum, data.nasta_vardag)).map((s) => h('li', {}, h('p', { class: 'gor' }, s.gor), h('p', { class: 'sag' }, ihop(s.sag)))))),
      svarsdel(),
      fragor.length ? h('section', { class: 'fragor' }, h('h2', {}, 'Frågor till dem'),
        h('p', { class: 'muted' }, ar_uppfoljning(u) ? 'De här sakerna är gula på förslaget.' : 'De här sakerna är gula på förslaget. Spara dem till andra samtalet om de har bråttom.'),
        h('ul', {}, fragor.map((f) => h('li', {}, f)))) : null,
      smsdel(u),
      utfall(u),
      andra),
    telefon(u),
  ];
}

// ---------- Lägg till, ändra och läs in ----------

const FALT = [
  ['foretag', 'Företag', 120, true], ['ort', 'Ort', 80], ['telefon', 'Telefon', 40], ['bransch', 'Bransch', 80],
  ['url', 'Länk till förslaget', 300, true, 'https://'], ['hej', 'Förnamn på den du ringer', 40],
  ['omdomen', 'Omdömen', 120, false, '180 omdömen på Google'], ['krok', 'Förslaget har …', 200, false, 'med er prislista och en knapp för bokning'],
  ['tider', 'Bra ringtider', 80, false, '1-5 10:00-11:00'],
  ['tips', 'Innan du ringer', 600, false, '', 'rader'], ['fragor', 'Frågor till dem, en per rad', 1500, false, '', 'rader'], ['visar', 'Vad förslaget visar', 400, false, '', 'rader'],
];

async function kopiera(text, klart) {
  try { await navigator.clipboard.writeText(text); toast(klart); } catch { toast('Det gick inte att kopiera.', true); }
}

async function byggHarnast() {
  let rader;
  try { rader = (await api('utkast/kandidater')).kandidater; } catch (e) { return toast(e.message, true); }
  const dialog = h('dialog', { 'aria-labelledby': 'b-titel' },
    h('h2', { id: 'b-titel' }, 'Bygg härnäst'),
    h('p', { class: 'muted', style: 'margin:.3rem 0 .9rem' }, 'Företag med höga poäng som saknade egen hemsida när vi kollade. Kopiera prompten och klistra in den hos Claude. Lägg till förslaget här när det är byggt.'),
    rader.length ? h('ul', { class: 'rows' }, rader.map((l) => h('li', { class: 'item bygg' },
      h('div', { class: 'main' }, h('a', { class: 'title', href: `/admin/leads#${l.id}` }, l.foretag), h('div', { class: 'meta' }, [l.ort, l.bransch, `Poäng ${l.poang}`].filter(Boolean).map((t) => h('span', {}, t)))),
      h('div', { class: 'row-btns' },
        h('button', { type: 'button', class: 'small', onclick: () => kopiera(byggprompt(l), 'Prompten är kopierad') }, 'Kopiera prompt'),
        h('button', { type: 'button', class: 'small quiet', onclick: () => { dialog.close(); redigera(null, l); } }, 'Lägg till'))))) : h('p', { class: 'empty' }, 'Inga företag med 8 poäng eller mer kvar. Importera fler under Leads.'),
    h('div', { class: 'dialog-buttons' }, h('button', { type: 'button', onclick: () => dialog.close() }, 'Stäng')));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

function redigera(u, forifyllt) {
  const dialog = h('dialog', { 'aria-labelledby': 'd-titel' });
  const felruta = h('div', { role: 'alert' });
  const form = h('form', { class: 'grid' }, h('h2', { id: 'd-titel' }, u ? `Ändra ${u.foretag}` : 'Lägg till förslag'),
    FALT.filter(([n]) => !u || !['foretag', 'ort', 'telefon', 'bransch'].includes(n)).map(([n, label, max, krav, ex, typ]) => {
      const el = h(typ ? 'textarea' : 'input', { id: `d-${n}`, name: n, maxlength: max, required: krav, placeholder: ex || null });
      el.value = (u || forifyllt)?.[n] || '';
      return h('div', {}, h('label', { for: `d-${n}` }, label), el);
    }),
    u ? h('p', { class: 'muted' }, 'Namn, ort och telefon ändrar du på ', h('a', { href: `/admin/leads#${u.lead_id}` }, 'leaden'), '.') : null,
    felruta,
    h('div', { class: 'dialog-buttons' },
      u ? h('button', { type: 'button', class: 'danger', onclick: async () => {
        if (!confirm('Ta bort förslaget härifrån? Företaget ligger kvar under Leads.')) return;
        try { await api(`utkast/${u.id}`, { method: 'DELETE', body: {} }); dialog.close(); location.hash = ''; valt = 0; toast('Förslaget är borttaget'); hamta(); } catch (e) { felruta.textContent = e.message; }
      } }, 'Ta bort') : null,
      h('button', { type: 'button', onclick: () => dialog.close() }, 'Avbryt'), h('button', { type: 'submit', class: 'primary' }, 'Spara')));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      const body = Object.fromEntries(new FormData(form));
      if (u) Object.assign(body, { foretag: u.foretag, ort: u.ort, telefon: u.telefon });
      const svar = await api('utkast', { method: 'POST', body });
      dialog.close();
      toast('Sparat');
      await hamta();
      location.hash = svar.utkast.id;
      rita();
    } catch (e) { felruta.textContent = e.message; }
  });
  dialog.append(form);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

function importera() {
  const fil = h('input', { type: 'file', accept: '.json,application/json' });
  fil.addEventListener('change', async () => {
    let rader;
    try { rader = JSON.parse(await fil.files[0].text()).utkast; } catch { rader = null; }
    if (!Array.isArray(rader)) return toast('Filen går inte att läsa. Välj ringsida-import.json.', true);
    let klara = 0;
    const missar = [];
    for (const r of rader) {
      toast(`Läser in ${klara + missar.length + 1} av ${rader.length} …`);
      try { await api('utkast', { method: 'POST', body: r }); klara += 1; } catch (e) { missar.push(`${r.foretag}: ${e.message}`); }
    }
    bilder.clear();
    await hamta();
    toast(missar.length ? `${klara} inlästa. ${missar.join(' ')}` : `${klara} förslag inlästa`, missar.length > 0);
  });
  fil.click();
}

// ---------- Rita ----------

function rita() {
  const main = $('#main');
  if (!data.utkast.length) {
    set(main, h('div', { class: 'head' }, h('h1', {}, 'Ring')),
      h('p', {}, 'Här samlas förslagen vi har byggt, med manus och svar till varje samtal.'),
      h('div', { class: 'row-btns', style: 'margin-top:1rem' }, h('button', { type: 'button', class: 'primary', onclick: importera }, 'Läs in fil'), h('button', { type: 'button', onclick: () => redigera() }, 'Lägg till förslag'), h('button', { type: 'button', onclick: byggHarnast }, 'Bygg härnäst')));
    return;
  }
  if (valt && !hitta(valt)) valt = 0;
  if (!valt && bred.matches) {
    const g = ordna(data.utkast, data.datum, svenskTid());
    valt = [...g.ring, ...g.vantar, ...g.klar][0].id;
  }
  const u = valt && hitta(valt);
  main.classList.toggle('ett', Boolean(u));
  set(main, h('nav', { id: 'lista', class: 'lista', 'aria-label': 'Företag' }, lista()), u ? detalj(u) : null);
}

async function hamta() {
  try {
    const ny = await api('utkast');
    const fore = data && valt ? hitta(valt)?.version : null;
    data = ny;
    // Rita inte om medan någon skriver: bara listan uppdateras.
    if (fore && hitta(valt)?.version === fore) ritaLista();
    else if (fore && $('#not')?.value) { ritaLista(); toast('Någon annan har ändrat det här företaget. Ladda om innan du sparar.', true); }
    else rita();
  } catch (e) {
    if (!data) set($('#main'), h('div', { class: 'head' }, h('h1', {}, 'Ring')), h('p', { class: 'note-bad' }, e.message));
  }
}

async function start() {
  try { namn = (await shell('/admin/ring')).jag; } catch { return; }
  await hamta();
  addEventListener('hashchange', () => { valt = Number(location.hash.slice(1)) || 0; if (data) { rita(); scrollTo(0, 0); } });
  bred.addEventListener('change', () => data && rita());
  setInterval(() => { if (!document.hidden) hamta(); }, 60_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) hamta(); });
}
start();
