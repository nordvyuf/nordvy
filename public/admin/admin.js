// Gemensamt för adminsidorna: anrop till API:t, menyn, datum och ett litet verktyg för att bygga
// element. All text sätts med textContent, aldrig innerHTML.

const TZ = 'Europe/Stockholm';

export async function api(path, { method = 'GET', body } = {}) {
  const init = { method, headers: { accept: 'application/json' }, credentials: 'same-origin' };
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
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

// Byter innehållet i el. Hoppar över null, undefined och false (replaceChildren skulle skriva ut dem som text).
export function set(el, ...children) {
  el.replaceChildren(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
}

// Dagens datum i Sverige, YYYY-MM-DD.
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

// "mån 8 dec" för ett datum (YYYY-MM-DD). I dag och i morgon skrivs ut.
export function fmtDate(d) {
  if (!d) return '';
  const t = today();
  if (d === t) return 'i dag';
  const tomorrow = new Date(`${t}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  if (d === tomorrow.toISOString().slice(0, 10)) return 'i morgon';
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${d}T12:00:00Z`));
}

// "8 dec 14:05" för en tidpunkt i UTC (ISO 8601), visad i svensk tid.
export function fmtTime(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

export const isLate = (d) => Boolean(d) && d < today();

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

export function statusChip(status) {
  const tone = { kund: 'ok', intervju: 'ok', utkast: 'ok', svarat: 'ok', nej_tack: 'bad', inte_aktuell: 'bad', förslag: 'warn' }[status] || '';
  return h('span', { class: `chip ${tone}` }, STATUS_TEXT[status] || status);
}

// Vem som är inloggad, och teamets namn. Hämtas en gång per sida.
let teamPromise;
export function team() {
  teamPromise ||= api('team');
  return teamPromise;
}

const MENU = [
  ['/admin/', 'Idag'],
  ['/admin/leads', 'Leads'],
  ['/admin/kunder', 'Kunder'],
  ['/admin/uppgifter', 'Uppgifter'],
  ['/admin/veckan', 'Veckan'],
];

// Sidhuvud med meny och "Inloggad som …". active = sökvägen i MENU.
export async function shell(active) {
  const who = h('div', { class: 'who' });
  const nav = h(
    'nav',
    { class: 'nav', 'aria-label': 'Meny' },
    MENU.map(([href, label]) => h('a', { href, 'aria-current': href === active ? 'page' : null }, label)),
  );
  document.body.prepend(h('header', { class: 'top' }, h('a', { class: 'brand', href: '/admin/' }, 'Nordvy ', h('span', {}, 'admin')), nav, who));
  try {
    const t = await team();
    who.textContent = `Inloggad som ${t.jag}`;
    return t;
  } catch (error) {
    who.textContent = '';
    $('main').prepend(h('p', { class: 'note-bad' }, error.message));
    throw error;
  }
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
