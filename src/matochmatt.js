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
// Lagring: konton, inloggningar och engångslänkar i D1 (bindningen MATOCHMATT_DB). Boken ligger i KV
// (bindningen MATOCHMATT, nyckeln "bok"). Inga lösenord i klartext (PBKDF2 med salt).
// Boken skickas bara via API:et. Den ligger aldrig i public/, eftersom repot är publikt.
//
// Varför D1 och inte KV för kontona: KV visar ändringar först efter upp till en minut på andra ställen,
// och listan i KV ännu senare. Då låg en köpare kvar under "Väntar" efter Godkänn, och boken öppnades
// inte förrän man hade laddat om flera gånger. D1 visar alltid det senaste.
// Konton som skapades när allt låg i KV flyttas över automatiskt (importeraFranKV).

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

const publikt = (k) => ({ namn: k.namn, epost: k.epost, status: k.status });
const adminRad = (k) => ({ epost: k.epost, namn: k.namn || '', status: k.status || 'vantar', skapad: k.skapad || '' });
const TOKEN = /^[A-Za-z0-9_-]{30,60}$/;
const nuSek = () => Math.floor(Date.now() / 1000);

/* ------------------------------------------------------------ lagringen (D1) */

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS mm_konton (
    epost TEXT PRIMARY KEY, namn TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'vantar', skapad TEXT NOT NULL, samtycke TEXT, andrad TEXT)`,
  `CREATE TABLE IF NOT EXISTS mm_sessioner (token TEXT PRIMARY KEY, epost TEXT, admin INTEGER NOT NULL DEFAULT 0, utgar INTEGER NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS mm_sessioner_epost ON mm_sessioner (epost)',
  `CREATE TABLE IF NOT EXISTS mm_aterstall (kod TEXT PRIMARY KEY, epost TEXT NOT NULL, utgar INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS mm_meta (nyckel TEXT PRIMARY KEY, varde TEXT)`,
];

const LAGG_IN_KONTO = `INSERT OR IGNORE INTO mm_konton (epost, namn, salt, hash, status, skapad, samtycke, andrad) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
const kontoParam = (k) => [k.epost, k.namn || '', k.salt, k.hash, k.status === 'godkand' ? 'godkand' : 'vantar', k.skapad || new Date().toISOString(), k.samtycke || null, k.andrad || null];

// Tabellerna skapas och KV-kontona flyttas över en gång per databas och Worker-instans.
const redoFor = new WeakMap();
function redo(db, kv) {
  if (!redoFor.has(db)) {
    const p = (async () => {
      await db.batch(SCHEMA.map((s) => db.prepare(s)));
      if (kv && !(await db.prepare("SELECT varde FROM mm_meta WHERE nyckel = 'kv_import'").first('varde'))) await importeraFranKV(db, kv);
    })();
    redoFor.set(db, p);
    p.catch(() => redoFor.delete(db));
  }
  return redoFor.get(db);
}

// Alla konton som ligger i KV (från tiden före D1) kopieras in. Finns kontot redan i D1 rörs det inte.
async function importeraFranKV(db, kv) {
  const rader = [];
  let cursor;
  do {
    const sida = await kv.list({ prefix: 'konto:', cursor });
    for (const k of sida.keys) {
      const konto = await kv.get(k.name, 'json');
      if (konto?.epost && konto.salt && konto.hash) rader.push(db.prepare(LAGG_IN_KONTO).bind(...kontoParam(konto)));
    }
    cursor = sida.list_complete ? undefined : sida.cursor;
  } while (cursor);
  rader.push(db.prepare("INSERT OR REPLACE INTO mm_meta (nyckel, varde) VALUES ('kv_import', ?)").bind(new Date().toISOString()));
  await db.batch(rader);
}

// Ett konto som bara finns i KV (skapat precis när den nya versionen kom ut) hämtas in när det behövs.
async function hamtaKonto(db, kv, epost) {
  const k = await db.prepare('SELECT * FROM mm_konton WHERE epost = ?').bind(epost).first();
  if (k || !kv) return k;
  const gammalt = await kv.get(`konto:${epost}`, 'json');
  if (!gammalt?.salt || !gammalt.hash) return null;
  await db.prepare(LAGG_IN_KONTO).bind(...kontoParam(gammalt)).run();
  return db.prepare('SELECT * FROM mm_konton WHERE epost = ?').bind(epost).first();
}

async function nySession(db, { epost = null, admin = false }, sekunder) {
  const t = slump();
  await db.batch([
    db.prepare('DELETE FROM mm_sessioner WHERE utgar <= ?').bind(nuSek()),
    db.prepare('INSERT INTO mm_sessioner (token, epost, admin, utgar) VALUES (?, ?, ?, ?)').bind(t, epost, admin ? 1 : 0, nuSek() + sekunder),
  ]);
  return t;
}

async function arAdmin(db, request) {
  const t = lasKaka(request, ADMIN_KAKA);
  if (!TOKEN.test(t)) return false;
  return Boolean(await db.prepare('SELECT 1 AS ja FROM mm_sessioner WHERE token = ? AND admin = 1 AND utgar > ?').bind(t, nuSek()).first('ja'));
}

// Kunden och kontot i ett enda anrop. Inloggningar från tiden före D1 (i KV) flyttas över, så att ingen loggas ut.
async function inloggadKund(db, kv, request) {
  const t = lasKaka(request, KUND_KAKA);
  if (!TOKEN.test(t)) return null;
  const k = await db.prepare(`SELECT k.* FROM mm_sessioner s JOIN mm_konton k ON k.epost = s.epost
    WHERE s.token = ? AND s.admin = 0 AND s.utgar > ?`).bind(t, nuSek()).first();
  if (k || !kv) return k;
  const gammal = await kv.get(`session:${t}`, 'json');
  if (!gammal?.epost) return null;
  const konto = await hamtaKonto(db, kv, gammal.epost);
  if (!konto) return null;
  await db.prepare('INSERT OR IGNORE INTO mm_sessioner (token, epost, admin, utgar) VALUES (?, ?, 0, ?)').bind(t, konto.epost, nuSek() + KUND_DAGAR * 86400).run();
  return konto;
}

async function loggaInSvar(db, konto) {
  const t = await nySession(db, { epost: konto.epost }, KUND_DAGAR * 86400);
  return svar({ ok: true, konto: publikt(konto) }, 200, [kaka(KUND_KAKA, t, KUND_DAGAR * 86400)]);
}

async function registrera(db, kv, request, env) {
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
  if (await hamtaKonto(db, kv, epost)) return fel('finns_redan', 409);
  const salt = slump(16);
  const nu = new Date().toISOString();
  const konto = { namn, epost, salt, hash: await hasha(losen, salt), status: 'vantar', skapad: nu, samtycke: nu };
  const r = await db.prepare(LAGG_IN_KONTO).bind(...kontoParam(konto)).run();
  if (!r.meta?.changes) return fel('finns_redan', 409); // två flikar som skapade samma konto samtidigt
  return loggaInSvar(db, konto);
}

async function loggaIn(db, kv, request) {
  const in_ = await lasJson(request);
  if (!in_) return fel('ogiltig_begaran');
  const epost = normEpost(in_.epost);
  const konto = EPOST.test(epost) ? await hamtaKonto(db, kv, epost) : null;
  // Räkna ett lösenord även när kontot saknas, så att svarstiden inte avslöjar vilka adresser som finns.
  const hash = await hasha(String(in_.losen ?? ''), konto?.salt || 'saknas');
  if (!konto || !(await lika(hash, konto.hash))) return fel('fel_uppgifter', 401);
  return loggaInSvar(db, konto);
}

async function loggaUt(db, request, namn) {
  const t = lasKaka(request, namn);
  if (TOKEN.test(t)) await db.prepare('DELETE FROM mm_sessioner WHERE token = ?').bind(t).run();
  return svar({ ok: true }, 200, [tomKaka(namn)]);
}

async function aterstall(db, request) {
  const in_ = await lasJson(request);
  const kod = rensa(in_?.kod, 80);
  const losen = String(in_?.losen ?? '');
  if (!TOKEN.test(kod)) return fel('ogiltig_kod');
  if (losen.length < 8 || losen.length > 200) return fel('for_kort_losen');
  // Koden tas bort i samma steg som den läses, så att den bara fungerar en gång.
  const rad = await db.prepare('DELETE FROM mm_aterstall WHERE kod = ? AND utgar > ? RETURNING epost').bind(kod, nuSek()).first();
  const konto = rad ? await db.prepare('SELECT * FROM mm_konton WHERE epost = ?').bind(rad.epost).first() : null;
  if (!konto) return fel('ogiltig_kod');
  konto.salt = slump(16);
  konto.hash = await hasha(losen, konto.salt);
  await db.batch([
    db.prepare('UPDATE mm_konton SET salt = ?, hash = ?, andrad = ? WHERE epost = ?').bind(konto.salt, konto.hash, new Date().toISOString(), konto.epost),
    // Nytt lösenord loggar ut alla andra inloggningar på kontot.
    db.prepare('DELETE FROM mm_sessioner WHERE epost = ? AND admin = 0').bind(konto.epost),
  ]);
  return loggaInSvar(db, konto);
}

async function hamtaBok(kv) {
  return (kv && (await kv.get('bok', 'json'))) || EXEMPELBOK;
}

/* ------------------------------------------------------------ admin */

async function adminLoggaIn(db, request, env, limited) {
  if (!env.MATOCHMATT_ADMIN) return fel('admin_saknas', 503);
  if (await limited(request, env, 'mm-admin')) return fel('for_manga_forsok', 429);
  const in_ = await lasJson(request);
  if (!(await lika(String(in_?.losen ?? ''), String(env.MATOCHMATT_ADMIN)))) return fel('fel_uppgifter', 401);
  const t = await nySession(db, { admin: true }, ADMIN_TIMMAR * 3600);
  return svar({ ok: true }, 200, [kaka(ADMIN_KAKA, t, ADMIN_TIMMAR * 3600)]);
}

// Väntande först, nyast överst i varje grupp.
async function listaKonton(db) {
  const { results } = await db.prepare(`SELECT epost, namn, status, skapad FROM mm_konton
    ORDER BY CASE WHEN status = 'godkand' THEN 1 ELSE 0 END, skapad DESC`).all();
  return results.map(adminRad);
}

async function admin(db, request, env, vag, origin) {
  if (!env.MATOCHMATT_ADMIN || !(await arAdmin(db, request))) return fel('inte_inloggad', 401);
  if (vag === 'admin/konton' && request.method === 'GET') return svar({ ok: true, konton: await listaKonton(db) });
  if (request.method !== 'POST') return fel('fel_metod', 405);
  if (vag === 'admin/logga-ut') return loggaUt(db, request, ADMIN_KAKA);
  const in_ = await lasJson(request);
  const epost = normEpost(in_?.epost);
  if (!EPOST.test(epost)) return fel('okant_konto', 404);
  if (vag === 'admin/godkann') {
    const konto = await db.prepare('UPDATE mm_konton SET status = ?, andrad = ? WHERE epost = ? RETURNING epost, namn, status, skapad')
      .bind(in_.godkand === true ? 'godkand' : 'vantar', new Date().toISOString(), epost).first();
    if (!konto) return fel('okant_konto', 404);
    return svar({ ok: true, konto: adminRad(konto) });
  }
  if (vag === 'admin/aterstall') {
    if (!(await db.prepare('SELECT 1 AS ja FROM mm_konton WHERE epost = ?').bind(epost).first('ja'))) return fel('okant_konto', 404);
    const kod = slump();
    await db.batch([
      db.prepare('DELETE FROM mm_aterstall WHERE utgar <= ?').bind(nuSek()),
      db.prepare('INSERT INTO mm_aterstall (kod, epost, utgar) VALUES (?, ?, ?)').bind(kod, epost, nuSek() + ATERSTALL_DAGAR * 86400),
    ]);
    return svar({ ok: true, lank: `${origin}${SIDA}konto/?aterstall=${kod}`, dagar: ATERSTALL_DAGAR });
  }
  if (vag === 'admin/ta-bort') {
    const [borta] = await db.batch([
      db.prepare('DELETE FROM mm_konton WHERE epost = ?').bind(epost),
      db.prepare('DELETE FROM mm_sessioner WHERE epost = ?').bind(epost),
      db.prepare('DELETE FROM mm_aterstall WHERE epost = ?').bind(epost),
    ]);
    if (!borta.meta?.changes) return fel('okant_konto', 404);
    // Det gamla KV-kontot tas också bort, annars skulle det kunna hämtas in igen.
    await env.MATOCHMATT?.delete(`konto:${epost}`);
    return svar({ ok: true });
  }
  return fel('hittades_inte', 404);
}

/* ------------------------------------------------------------ in */

// limited(request, env, bucket) och sameOrigin(request) kommer från worker.js.
export async function handleMatochmatt(request, env, url, { limited, sameOrigin, origin }) {
  const vag = url.pathname.slice(API.length).replace(/\/$/, '');
  const db = env.MATOCHMATT_DB;
  const kv = env.MATOCHMATT; // boken, och konton från tiden före D1
  if (!db) return fel('inte_kopplad', 503);
  if (request.method === 'POST' && !sameOrigin(request)) return fel('forbjuden', 403);
  await redo(db, kv);

  // Adminsidan har en egen spärr för lösenordsförsöken. Inloggad admin spärras inte: på UF-mässan delar
  // Mät & Mätt och alla köpare samma nät (samma IP), och då skulle köparnas anrop stoppa Godkänn.
  if (vag === 'admin/logga-in' && request.method === 'POST') return adminLoggaIn(db, request, env, limited);
  if (vag.startsWith('admin/')) return admin(db, request, env, vag, origin);
  if (request.method === 'POST' && (await limited(request, env, 'mm'))) return fel('for_manga_forsok', 429);

  if (request.method === 'GET') {
    if (vag === 'jag') {
      const konto = await inloggadKund(db, kv, request);
      const kop = { kop: kopOppet(env), swish: swishNr(env) };
      return svar(konto ? { ok: true, inloggad: true, konto: publikt(konto), ...kop } : { ok: true, inloggad: false, ...kop });
    }
    if (vag === 'bok') {
      const konto = await inloggadKund(db, kv, request);
      if (!konto) return fel('inte_inloggad', 401);
      if (konto.status !== 'godkand') return svar({ ok: false, error: 'vantar_pa_betalning', konto: publikt(konto), swish: swishNr(env) }, 403);
      return svar({ ok: true, konto: publikt(konto), bok: await hamtaBok(kv) });
    }
    return fel('hittades_inte', 404);
  }
  if (request.method !== 'POST') return fel('fel_metod', 405);
  if (vag === 'registrera') return registrera(db, kv, request, env);
  if (vag === 'logga-in') return loggaIn(db, kv, request);
  if (vag === 'logga-ut') return loggaUt(db, request, KUND_KAKA);
  if (vag === 'aterstall') return aterstall(db, request);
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
