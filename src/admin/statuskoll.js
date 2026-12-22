// Statuskollen: körs av en Cron Trigger var 30:e minut (wrangler.jsonc, "triggers").
// Kontrollerar vår egen hälsa och varje kundsida i tabellen kunder, sparar i status_koll
// och rensar rader äldre än 7 dagar. Ingen avisering via mejl (gränsen är 30 per dag): allt syns på Idag.
//
// Varför vi inte anropar https://nordvyuf.se/api/health över nätet: Cloudflares dokumentation
// säger inte att en Worker får fetch:a sin egen Custom Domain (bara andra Workers på samma zon),
// och workers.dev-adresser på samma konto kräver en service binding. Därför anropas workerns egen
// fetch-funktion direkt i koden (selfFetch) för nordvyuf.se, *.nordvyuf.se och workers.dev.
// Det testar samma kod och samma filer som besökarna får, men inte DNS eller Cloudflares kant.
// Kundsidor på andra domäner hämtas över nätet med 10 sekunders timeout.

import { lasAutomatik } from './regler.js';
import { checkClaudeKey } from '../interview.js';

const TIMEOUT_MS = 10_000;
const MAX_SIDOR = 40; // håller oss långt under gränsen för antal anrop per körning
const BEHALL_DAGAR = 7;

export function isOwnHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  return h === 'nordvyuf.se' || h.endsWith('.nordvyuf.se') || h.endsWith('.workers.dev');
}

async function timed(fn) {
  const start = Date.now();
  try {
    const res = await fn();
    return { res, ms: Date.now() - start };
  } catch (error) {
    return { error, ms: Date.now() - start };
  }
}

// Kontrollerar vår egen /api/health. Ok när ai, claude och mail alla är true.
export async function checkHealth(selfFetch) {
  const { res, error, ms } = await timed(() => selfFetch(new Request('https://nordvyuf.se/api/health')));
  if (error) return { mal: 'nordvyuf.se/api/health', ok: 0, http: null, ms, detalj: `Fel i koden: ${String(error?.message || error).slice(0, 150)}` };
  const data = await res.json().catch(() => null);
  const missing = ['ai', 'claude', 'mail'].filter((k) => data?.[k] !== true);
  const text = { ai: 'Workers AI saknas', claude: 'Claude-nyckeln saknas', mail: 'mejlskriptet saknas' };
  return {
    mal: 'nordvyuf.se/api/health',
    ok: res.status === 200 && !missing.length ? 1 : 0,
    http: res.status,
    ms,
    detalj: missing.length ? missing.map((k) => text[k]).join(', ') : null,
  };
}

// Intervjuns Claude-nyckel: rött när den gått ut eller krediterna är slut. Intervjun fungerar ändå, men sämre.
export async function checkClaude(env) {
  const start = Date.now();
  const r = await checkClaudeKey(env);
  return r && { mal: 'Claude i intervjun', ok: r.ok ? 1 : 0, http: r.status || null, ms: Date.now() - start, detalj: r.text };
}

// Kontrollerar en kundsida: status 200 och svarstid.
export async function checkSite(kund, selfFetch) {
  let url;
  try {
    url = new URL(kund.adress_sida);
  } catch {
    return { mal: kund.namn, ok: 0, http: null, ms: 0, detalj: 'Ogiltig adress' };
  }
  const own = isOwnHost(url.hostname);
  const { res, error, ms } = await timed(() =>
    own
      ? selfFetch(new Request(url, { redirect: 'manual' }))
      : fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'user-agent': 'Nordvy-statuskoll' } }),
  );
  if (error) {
    const timeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    return { mal: kund.namn, ok: 0, http: null, ms, detalj: timeout ? 'Svarade inte på 10 sekunder' : 'Gick inte att nå' };
  }
  // Vår egen worker skickar ibland vidare (till exempel till en kunds underadress). Följ en gång.
  let final = res;
  if (own && [301, 302, 307, 308].includes(res.status) && res.headers.get('location')) {
    const next = new URL(res.headers.get('location'), url);
    if (isOwnHost(next.hostname)) final = await selfFetch(new Request(next, { redirect: 'manual' }));
  }
  await final.body?.cancel?.();
  return {
    mal: kund.namn,
    ok: final.status === 200 ? 1 : 0,
    http: final.status,
    ms,
    detalj: final.status === 200 ? null : `Svarade ${final.status}`,
  };
}

// Kundflödets mejl: rött om utskicket är på men Resend inte är inställt, eller om mejl har gett upp.
// Ingen rad alls när huvudbrytaren är av.
export async function checkAutomatik(env) {
  const db = env.ADMIN_DB;
  const { utskick, testlage } = await lasAutomatik(db);
  if (utskick !== 'pa') return null;
  const saknas = [];
  if (!env.RESEND_API_KEY) saknas.push('RESEND_API_KEY');
  if (!env.MAIL_FROM) saknas.push('MAIL_FROM');
  if (testlage === 'pa' && !env.MAIL_TEST_TO) saknas.push('MAIL_TEST_TO');
  const gavUpp = Number((await db.prepare("SELECT COUNT(*) AS n FROM mejl WHERE status = 'gav_upp'").first('n')) || 0);
  const detalj = [saknas.length ? `Saknas: ${saknas.join(', ')}` : '', gavUpp ? `${gavUpp} mejl gick inte fram` : ''].filter(Boolean).join('. ');
  return { mal: 'Automatiska mejl', ok: detalj ? 0 : 1, http: null, ms: 0, detalj: detalj || null };
}

// Fakturor: Nordvys uppgifter finns, och nummerserien NV-1001 … har inga hål. Ingen rad förrän det finns fakturor
// eller huvudbrytaren är på.
export async function checkFakturor(env) {
  const db = env.ADMIN_DB;
  const s = await db.prepare('SELECT MIN(nummer) AS min, MAX(nummer) AS max, COUNT(nummer) AS n FROM fakturor').first();
  const { utskick } = await lasAutomatik(db);
  if (!s?.n && utskick !== 'pa') return null;
  const fel = [];
  const saknas = ['FAKTURA_ADRESS', 'FAKTURA_KONTO', 'FAKTURA_SWISH'].filter((k) => !String(env[k] || '').trim());
  if (saknas.length) fel.push(`Saknas: ${saknas.join(', ')}`);
  if (s?.n && (s.min !== 1001 || s.max - s.min + 1 !== s.n)) fel.push(`Hål i nummerserien (${s.n} fakturor, NV-${s.min} till NV-${s.max})`);
  return { mal: 'Fakturor', ok: fel.length ? 0 : 1, http: null, ms: 0, detalj: fel.join('. ') || null };
}

export async function runStatusCheck(env, selfFetch, now = new Date()) {
  const db = env.ADMIN_DB;
  if (!db) return { ok: false, reason: 'no_db' };
  const { results: kunder } = await db
    .prepare("SELECT id, namn, adress_sida FROM kunder WHERE adress_sida IS NOT NULL AND adress_sida != '' AND status != 'pausad' AND steg != 'avslutad' ORDER BY id LIMIT ?")
    .bind(MAX_SIDOR)
    .all();
  const rows = (await Promise.all([checkHealth(selfFetch), checkClaude(env), checkAutomatik(env), checkFakturor(env), ...kunder.map((k) => checkSite(k, selfFetch))])).filter(Boolean);
  const tid = now.toISOString();
  const gräns = new Date(now.getTime() - BEHALL_DAGAR * 86_400_000).toISOString();
  await db.batch([
    ...rows.map((r) => db.prepare('INSERT INTO status_koll (mal, ok, http, ms, detalj, tid) VALUES (?, ?, ?, ?, ?, ?)').bind(r.mal, r.ok, r.http, r.ms, r.detalj, tid)),
    db.prepare('DELETE FROM status_koll WHERE tid < ?').bind(gräns),
  ]);
  const fel = rows.filter((r) => !r.ok);
  if (fel.length) console.warn('statuskoll: fel', JSON.stringify(fel.map((r) => ({ mal: r.mal, http: r.http, detalj: r.detalj }))));
  return { ok: true, kontroller: rows.length, fel: fel.length };
}
