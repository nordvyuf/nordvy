// Gemensamt för adminsidorna: anrop till API:t, "Vem är du?", menyn, ikoner, datum och ett litet
// verktyg för att bygga element. All text sätts med textContent, aldrig innerHTML.

const TZ = 'Europe/Stockholm';
const SOM_KEY = 'nordvy-som';

// Vem i teamet som använder den här webbläsaren (alla delar samma inloggning).
export const som = () => {
  try {
    return localStorage.getItem(SOM_KEY) || '';
  } catch {
    return '';
  }
};

export async function api(path, { method = 'GET', body } = {}) {
  const init = { method, headers: { accept: 'application/json' }, credentials: 'same-origin' };
  const namn = som();
  if (namn) init.headers['x-nordvy-som'] = encodeURIComponent(namn);
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(`/api/admin/${path}`, init);
  } catch {
    throw Object.assign(new Error('Ingen kontakt med servern. Är du uppkopplad?'), { status: 0 });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Något gick fel (${res.status}).`), { status: res.status, data });
  return data;
}

// h('div', { class: 'x', onclick: fn }, 'text', barn...)
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false || c === '') continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

// Byter innehållet i el. Hoppar över null, undefined och false (replaceChildren skulle skriva ut dem som text).
export function set(el, ...children) {
  el.replaceChildren(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
}

export function fill(select, list, selected = '') {
  select.replaceChildren(
    ...list.map(([value, label]) => {
      const o = h('option', { value }, label);
      if (value === selected) o.selected = true;
      return o;
    }),
  );
}

// Ikoner (24 x 24, streck). Ritade här, inga bibliotek.
const ICONS = {
  idag: ['M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0', 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'],
  ring: ['M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2'],
  leads: ['M8 6h12M8 12h12M8 18h12', 'M4 6h.01M4 12h.01M4 18h.01'],
  mer: ['M5 12h.01M12 12h.01M19 12h.01'],
  kunder: ['M3 10l9-6 9 6', 'M5 9v11h14V9', 'M10 20v-6h4v6'],
  ekonomi: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 8h6', 'M9 12h6'],
  uppgifter: ['M4 4h16v16H4z', 'M8 12l3 3 5-6'],
  veckan: ['M5 20V11M11 20V5M17 20v-7M3 20h18'],
  omdomen: ['M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z'],
  klar: ['M5 12.5l4.5 4.5L19 7.5'],
  filter: ['M4 6h16M7 12h10M10 18h4'],
};
export function icon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ICONS[name] || []) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

// Dagens datum i Sverige, YYYY-MM-DD.
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export function addDays(date, n) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// "i dag", "i morgon", "i går" eller "tis 8 dec" för ett datum (YYYY-MM-DD).
export function fmtDate(d) {
  if (!d) return '';
  const t = today();
  if (d === t) return 'i dag';
  if (d === addDays(t, 1)) return 'i morgon';
  if (d === addDays(t, -1)) return 'i går';
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${d}T12:00:00Z`));
}

// "8 dec 14:05" för en tidpunkt i UTC (ISO 8601), visad i svensk tid.
export function fmtTime(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

export const isLate = (d) => Boolean(d) && d < today();
export const isDue = (d) => Boolean(d) && d <= today();

let toastTimer;
export function toast(message, bad = false) {
  let el = $('.toast');
  if (!el) {
    el = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  el.textContent = message;
  el.classList.toggle('bad', bad);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), bad ? 6000 : 2500);
}

export const STATUS_TEXT = {
  förslag: 'Förslag',
  ej_kontaktad: 'Ej kontaktad',
  kontaktad: 'Kontaktad',
  svarat: 'Svarat',
  intervju: 'Intervju',
  utkast: 'Utkast',
  kund: 'Kund',
  nej_tack: 'Nej tack',
  inte_aktuell: 'Inte aktuell',
};
export const KALLA_TEXT = { lista1: 'Lista 1', lista2: 'Lista 2', mässa: 'Mässa', tips: 'Tips', agent: 'Agent', annat: 'Annat' };
export const KANAL_TEXT = { ring: 'Ring', besök: 'Besök', mejl: 'Mejl', dm: 'DM', mässa: 'Mässa' };

// Status som en färgad prick och text.
export function statusTag(status, text = STATUS_TEXT[status] || status) {
  return h('span', { class: `st st-${status}` }, text);
}

// "Vad vi säger: …" ur anteckningen (från importen), och resten av anteckningen.
export function splitNote(anteckning) {
  const parts = String(anteckning || '').split(/\n\s*\n/);
  const i = parts.findIndex((p) => /^Vad vi säger:/i.test(p.trim()));
  if (i < 0) return { say: '', rest: String(anteckning || '').trim() };
  const say = parts[i].trim().replace(/^Vad vi säger:\s*/i, '');
  return { say, rest: parts.filter((_, j) => j !== i).join('\n\n').trim() };
}

// Teamet och vem man är. Hämtas en gång per sida.
let teamPromise;
export function team() {
  teamPromise ||= api('team');
  return teamPromise;
}

// "Vem är du?" – visas första gången i en webbläsare, och när man trycker på namnet uppe till höger.
function askWho(names, current) {
  return new Promise((resolve) => {
    const dialog = h('dialog', { 'aria-labelledby': 'who-title' });
    const pick = (n) => {
      try {
        localStorage.setItem(SOM_KEY, n);
      } catch {
        // privat läge: valet gäller bara den här sidan
      }
      dialog.close();
      resolve(n);
    };
    dialog.append(
      h('h2', { id: 'who-title' }, 'Vem är du?'),
      h('p', { class: 'muted', style: 'margin-top:.3rem' }, 'Ni delar inloggning. Välj ditt namn, så hamnar det du gör på dig. Valet sparas i den här webbläsaren.'),
      h('div', { class: 'picker' }, names.map((n) => h('button', { type: 'button', class: n === current ? 'primary' : '', onclick: () => pick(n) }, n))),
    );
    dialog.addEventListener('cancel', (e) => {
      if (!current) e.preventDefault();
    });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  });
}

// De fyra första syns alltid i mobilen. Resten ligger under Mer där, och i raden på datorn.
const SYNLIGA = 4;
const MENU = [
  ['/admin/', 'Översikt', 'idag'],
  ['/admin/ring', 'Ring', 'ring'],
  ['/admin/leads', 'Leads', 'leads'],
  ['/admin/kunder', 'Kunder', 'kunder'],
  ['/admin/ekonomi', 'Ekonomi', 'ekonomi'],
  ['/admin/uppgifter', 'Uppgifter', 'uppgifter'],
  ['/admin/veckan', 'Veckan', 'veckan'],
  ['/admin/omdomen', 'Omdömen', 'omdomen'],
];

// Sidhuvud med meny och namnet på den som är inloggad. active = sökvägen i MENU.
// Ger { team, jag } när man har valt vem man är.
export async function shell(active) {
  const who = h('button', { type: 'button', class: 'who', 'aria-label': 'Byt person' });
  const lank = ([href, label, ic]) => h('a', { href, 'aria-current': href === active ? 'page' : null }, icon(ic), h('span', {}, label));
  const merKnapp = h(
    'button',
    { type: 'button', class: `mer-knapp${MENU.slice(SYNLIGA).some(([href]) => href === active) ? ' har-aktiv' : ''}`, 'aria-expanded': 'false', 'aria-controls': 'mer' },
    icon('mer'),
    h('span', {}, 'Mer'),
  );
  const nav = h(
    'nav',
    { class: 'nav', 'aria-label': 'Meny' },
    MENU.slice(0, SYNLIGA).map(lank),
    merKnapp,
    h('div', { class: 'mer', id: 'mer' }, MENU.slice(SYNLIGA).map(lank)),
  );
  const oppna = (ja) => {
    nav.classList.toggle('oppen', ja);
    merKnapp.setAttribute('aria-expanded', String(ja));
  };
  merKnapp.addEventListener('click', () => oppna(!nav.classList.contains('oppen')));
  document.addEventListener('click', (e) => !nav.contains(e.target) && oppna(false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !nav.classList.contains('oppen')) return;
    oppna(false);
    merKnapp.focus();
  });
  document.body.prepend(h('header', { class: 'top' }, h('a', { class: 'brand', href: '/admin/' }, 'Nordvy'), nav, who));
  let t;
  try {
    t = await team();
  } catch (error) {
    $('main').prepend(h('p', { class: 'note-bad' }, error.message));
    throw error;
  }
  if (!t.valt && t.team.length) {
    await askWho(t.team, '');
    location.reload();
    return new Promise(() => {});
  }
  who.textContent = t.jag;
  who.addEventListener('click', async () => {
    const n = await askWho(t.team, t.jag);
    if (n !== t.jag) location.reload();
  });
  return t;
}

// Säker länk till en webbadress eller social profil. Annat visas som text.
export function webLink(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  const url = /^https?:\/\//i.test(v) ? v : /^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(v) ? `https://${v}` : '';
  try {
    if (url && ['http:', 'https:'].includes(new URL(url).protocol)) return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, v);
  } catch {
    // inte en adress
  }
  return v;
}

export function telHref(tel) {
  const d = String(tel || '').replace(/[^\d+]/g, '');
  return d.length >= 6 ? `tel:${d}` : null;
}

// Ett färdigt mejl att kopiera och skicka från Nordvys Gmail, när inget går av sig självt.
export function visaMejltext(mejl, titel, forklaring) {
  const kopiera = async (text, klart) => {
    try { await navigator.clipboard.writeText(text); toast(klart); } catch { toast('Det gick inte att kopiera. Markera texten i stället.', true); }
  };
  const dialog = h('dialog', { 'aria-labelledby': 'm-titel' },
    h('h2', { id: 'm-titel' }, titel),
    h('p', { class: 'muted', style: 'margin:.3rem 0 .9rem' }, forklaring),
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
