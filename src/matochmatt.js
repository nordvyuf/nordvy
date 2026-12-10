// Mät & Mätt UF: konton, inloggning och den låsta online-kokboken.
//
//   POST /api/matochmatt/registrera      skapa konto (namn, e-post, lösenord, samtycke) och logga in
//   POST /api/matochmatt/logga-in        logga in med e-post och lösenord
//   POST /api/matochmatt/logga-ut
//   POST /api/matochmatt/aterstall       nytt lösenord med en engångskod från adminsidan
//   GET  /api/matochmatt/jag             vem är inloggad, och är köpet godkänt?
//   GET  /api/matochmatt/bok             online-kokboken, bara för godkända köpare
//   POST /api/matochmatt/admin/logga-in  Mät & Mätts adminsida (lösenordet är hemligheten MATOCHMATT_ADMIN)
//   GET  /api/matochmatt/admin/konton
//   POST /api/matochmatt/admin/godkann   { epost, godkand } när betalningen har synts i Swish
//   POST /api/matochmatt/admin/aterstall { epost } ger en länk för nytt lösenord
//   POST /api/matochmatt/admin/ta-bort   { epost }
//
// Lagring: Cloudflare KV i bindningen MATOCHMATT. Inga lösenord i klartext (PBKDF2 med salt).
// Boken skickas bara via API:et. Den ligger aldrig i public/, eftersom repot är publikt.

import { EXEMPELBOK } from './matochmatt-bok.js';

// Swish-numret (Swish Företag) som köparen betalar till. Tomt går bra: då betalar köparen med Mät & Mätts
// Swish-kod (QR) i montern på UF-mässan, eller mejlar och får uppgifterna. Kan också sättas med variabeln MATOCHMATT_SWISH.
export const SWISH = '';
const swishNr = (env) => String(env.MATOCHMATT_SWISH || SWISH).trim();
// Köpet kan pausas utan kodändring med variabeln MATOCHMATT_KOP = "pausat". Inloggningen fungerar ändå.
const kopOppet = (env) => String(env.MATOCHMATT_KOP || '').trim() !== 'pausat';

const API = '/api/matochmatt/';
const SIDA = '/kund/matochmatt/';
const KUND_KAKA = 'mm_kund';
const ADMIN_KAKA = 'mm_admin';
const KUND_DAGAR = 30;
const ADMIN_TIMMAR = 12;
const ATERSTALL_DAGAR = 7;
const ITERATIONER = 100_000; // högsta som Cloudflare Workers tillåter för PBKDF2
const EPOST = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BODY = 4_000;

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function slump(bytes = 32) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return b64u(a);
}

async function hasha(losen, salt) {
  const nyckel = await crypto.subtle.importKey('raw', enc.encode(losen), 'PBKDF2', false, ['deriveBits']);
  const bitar = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITERATIONER }, nyckel, 256);
  return b64u(bitar);
}

// Jämför utan att tiden avslöjar hur många tecken som stämde.
async function lika(a, b) {
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(String(s)))));
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let d = 0;
  for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i];
  return d === 0;
}

const rensa = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
const normEpost = (v) => rensa(v, 254).toLowerCase();

function svar(data, status = 200, kakor = []) {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const k of kakor) headers.append('set-cookie', k);
  return new Response(JSON.stringify(data), { status, headers });
}
const fel = (error, status = 400) => svar({ ok: false, error }, status);

function kaka(namn, varde, sekunder) {
  return `${namn}=${varde}; Path=/; Max-Age=${sekunder}; HttpOnly; Secure; SameSite=Lax`;
}
const tomKaka = (namn) => `${namn}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

function lasKaka(request, namn) {
  for (const del of (request.headers.get('cookie') || '').split(';')) {
    const [k, ...v] = del.trim().split('=');
    if (k === namn) return v.join('=');
  }
  return '';
}

async function lasJson(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const data = JSON.parse(text || '{}');
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

const kontoNyckel = (epost) => `konto:${epost}`;
const publikt = (k) => ({ namn: k.namn, epost: k.epost, status: k.status });

async function sparaKonto(kv, k) {
  await kv.put(kontoNyckel(k.epost), JSON.stringify(k), { metadata: { namn: k.namn, status: k.status, skapad: k.skapad } });
}

async function nySession(kv, varde, sekunder) {
  const t = slump();
  await kv.put(`session:${t}`, JSON.stringify(varde), { expirationTtl: sekunder });
  return t;
}

async function session(kv, request, namn) {
  const t = lasKaka(request, namn);
  if (!/^[A-Za-z0-9_-]{30,60}$/.test(t)) return null;
  return kv.get(`session:${t}`, 'json');
}

async function inloggadKund(kv, request) {
  const s = await session(kv, request, KUND_KAKA);
  if (!s?.epost) return null;
  return kv.get(kontoNyckel(s.epost), 'json');
}

async function loggaInSvar(kv, konto) {
  const t = await nySession(kv, { epost: konto.epost }, KUND_DAGAR * 86400);
  return svar({ ok: true, konto: publikt(konto) }, 200, [kaka(KUND_KAKA, t, KUND_DAGAR * 86400)]);
}

async function registrera(kv, request, env) {
  if (!kopOppet(env)) return fel('kop_pausat', 503);
  const in_ = await lasJson(request);
  if (!in_) return fel('ogiltig_begaran');
  const namn = rensa(in_.namn, 100).replace(/\s+/g, ' ');
  const epost = normEpost(in_.epost);
  const losen = String(in_.losen ?? '');
  if (namn.length < 1) return fel('ogiltigt_namn');
  if (!EPOST.test(epost)) return fel('ogiltig_epost');
  if (losen.length < 8 || losen.length > 200) return fel('for_kort_losen');
  if (in_.samtycke !== true) return fel('samtycke_kravs');
  if (await kv.get(kontoNyckel(epost))) return fel('finns_redan', 409);
  const salt = slump(16);
  const nu = new Date().toISOString();
  const konto = { namn, epost, salt, hash: await hasha(losen, salt), status: 'vantar', skapad: nu, samtycke: nu };
  await sparaKonto(kv, konto);
  return loggaInSvar(kv, konto);
}

async function loggaIn(kv, request) {
  const in_ = await lasJson(request);
  if (!in_) return fel('ogiltig_begaran');
  const epost = normEpost(in_.epost);
  const konto = EPOST.test(epost) ? await kv.get(kontoNyckel(epost), 'json') : null;
  // Räkna ett lösenord även när kontot saknas, så att svarstiden inte avslöjar vilka adresser som finns.
  const hash = await hasha(String(in_.losen ?? ''), konto?.salt || 'saknas');
  if (!konto || !(await lika(hash, konto.hash))) return fel('fel_uppgifter', 401);
  return loggaInSvar(kv, konto);
}

async function loggaUt(kv, request, namn) {
  const t = lasKaka(request, namn);
  if (t) await kv.delete(`session:${t}`);
  return svar({ ok: true }, 200, [tomKaka(namn)]);
}

async function aterstall(kv, request) {
  const in_ = await lasJson(request);
  const kod = rensa(in_?.kod, 80);
  const losen = String(in_?.losen ?? '');
  if (!/^[A-Za-z0-9_-]{30,60}$/.test(kod)) return fel('ogiltig_kod');
  if (losen.length < 8 || losen.length > 200) return fel('for_kort_losen');
  const epost = await kv.get(`aterstall:${kod}`);
  const konto = epost ? await kv.get(kontoNyckel(epost), 'json') : null;
  if (!konto) return fel('ogiltig_kod');
  await kv.delete(`aterstall:${kod}`);
  konto.salt = slump(16);
  konto.hash = await hasha(losen, konto.salt);
  await sparaKonto(kv, konto);
  return loggaInSvar(kv, konto);
}

async function hamtaBok(kv) {
  return (await kv.get('bok', 'json')) || EXEMPELBOK;
}

/* ------------------------------------------------------------ admin */

async function adminLoggaIn(kv, request, env, limited) {
  if (!env.MATOCHMATT_ADMIN) return fel('admin_saknas', 503);
  if (await limited(request, env, 'mm-admin')) return fel('for_manga_forsok', 429);
  const in_ = await lasJson(request);
  if (!(await lika(String(in_?.losen ?? ''), String(env.MATOCHMATT_ADMIN)))) return fel('fel_uppgifter', 401);
  const t = await nySession(kv, { admin: true }, ADMIN_TIMMAR * 3600);
  return svar({ ok: true }, 200, [kaka(ADMIN_KAKA, t, ADMIN_TIMMAR * 3600)]);
}

async function listaKonton(kv) {
  const konton = [];
  let cursor;
  do {
    const sida = await kv.list({ prefix: 'konto:', cursor });
    for (const k of sida.keys) konton.push({ epost: k.name.slice(6), namn: k.metadata?.namn || '', status: k.metadata?.status || 'vantar', skapad: k.metadata?.skapad || '' });
    cursor = sida.list_complete ? undefined : sida.cursor;
  } while (cursor);
  return konton.sort((a, b) => (a.status === b.status ? b.skapad.localeCompare(a.skapad) : a.status === 'vantar' ? -1 : 1));
}

async function admin(kv, request, env, vag, origin) {
  const s = await session(kv, request, ADMIN_KAKA);
  if (!s?.admin || !env.MATOCHMATT_ADMIN) return fel('inte_inloggad', 401);
  if (vag === 'admin/konton' && request.method === 'GET') return svar({ ok: true, konton: await listaKonton(kv) });
  if (request.method !== 'POST') return fel('fel_metod', 405);
  if (vag === 'admin/logga-ut') return loggaUt(kv, request, ADMIN_KAKA);
  const in_ = await lasJson(request);
  const epost = normEpost(in_?.epost);
  const konto = EPOST.test(epost) ? await kv.get(kontoNyckel(epost), 'json') : null;
  if (!konto) return fel('okant_konto', 404);
  if (vag === 'admin/godkann') {
    konto.status = in_.godkand === true ? 'godkand' : 'vantar';
    konto.andrad = new Date().toISOString();
    await sparaKonto(kv, konto);
    return svar({ ok: true, konto: publikt(konto) });
  }
  if (vag === 'admin/aterstall') {
    const kod = slump();
    await kv.put(`aterstall:${kod}`, epost, { expirationTtl: ATERSTALL_DAGAR * 86400 });
    return svar({ ok: true, lank: `${origin}${SIDA}konto/?aterstall=${kod}`, dagar: ATERSTALL_DAGAR });
  }
  if (vag === 'admin/ta-bort') {
    await kv.delete(kontoNyckel(epost));
    return svar({ ok: true });
  }
  return fel('hittades_inte', 404);
}

/* ------------------------------------------------------------ in */

// limited(request, env, bucket) och sameOrigin(request) kommer från worker.js.
export async function handleMatochmatt(request, env, url, { limited, sameOrigin, origin }) {
  const vag = url.pathname.slice(API.length).replace(/\/$/, '');
  const kv = env.MATOCHMATT;
  if (!kv) return fel('inte_kopplad', 503);
  if (request.method === 'POST' && !sameOrigin(request)) return fel('forbjuden', 403);
  if (request.method === 'POST' && (await limited(request, env, 'mm'))) return fel('for_manga_forsok', 429);

  if (vag === 'admin/logga-in' && request.method === 'POST') return adminLoggaIn(kv, request, env, limited);
  if (vag.startsWith('admin/')) return admin(kv, request, env, vag, origin);

  if (request.method === 'GET') {
    if (vag === 'jag') {
      const konto = await inloggadKund(kv, request);
      const kop = { kop: kopOppet(env), swish: swishNr(env) };
      return svar(konto ? { ok: true, inloggad: true, konto: publikt(konto), ...kop } : { ok: true, inloggad: false, ...kop });
    }
    if (vag === 'bok') {
      const konto = await inloggadKund(kv, request);
      if (!konto) return fel('inte_inloggad', 401);
      if (konto.status !== 'godkand') return svar({ ok: false, error: 'vantar_pa_betalning', konto: publikt(konto), swish: swishNr(env) }, 403);
      return svar({ ok: true, konto: publikt(konto), bok: await hamtaBok(kv) });
    }
    return fel('hittades_inte', 404);
  }
  if (request.method !== 'POST') return fel('fel_metod', 405);
  if (vag === 'registrera') return registrera(kv, request, env);
  if (vag === 'logga-in') return loggaIn(kv, request);
  if (vag === 'logga-ut') return loggaUt(kv, request, KUND_KAKA);
  if (vag === 'aterstall') return aterstall(kv, request);
  return fel('hittades_inte', 404);
}

// KV i minnet, för den lokala servern och testerna. Samma metoder som Cloudflare KV använder här.
export function minnesKV() {
  const data = new Map();
  const meta = new Map();
  const ut = new Map();
  const levande = (k) => {
    if (ut.has(k) && ut.get(k) <= Date.now()) { data.delete(k); meta.delete(k); ut.delete(k); }
    return data.has(k);
  };
  return {
    _data: data,
    async get(k, typ) {
      if (!levande(k)) return null;
      return typ === 'json' ? JSON.parse(data.get(k)) : data.get(k);
    },
    async put(k, v, opt = {}) {
      data.set(k, String(v));
      if (opt.metadata) meta.set(k, opt.metadata); else meta.delete(k);
      if (opt.expirationTtl) ut.set(k, Date.now() + opt.expirationTtl * 1000); else ut.delete(k);
    },
    async delete(k) { data.delete(k); meta.delete(k); ut.delete(k); },
    async list({ prefix = '' } = {}) {
      const keys = [...data.keys()].filter((k) => k.startsWith(prefix) && levande(k)).sort().map((name) => ({ name, metadata: meta.get(name) }));
      return { keys, list_complete: true };
    },
  };
}
