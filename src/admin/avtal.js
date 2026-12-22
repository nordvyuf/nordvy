// Avtalen: teamet skickar (adminsidan), kunden godkänner (src/avtal-sida.js). Mejlen skickas av regelmotorn (regler.js).
import { adminJson, fel, readFields, todayStockholm } from './util.js';
import { mejlGar } from './regler.js';
import { renderMall, mallVarden } from './mallar.js';
import { avtalText, standardPris, AVTAL_VERSION } from './avtal-text.js';

const BAS_URL = 'https://nordvyuf.se';
export const avtalUrl = (token) => `${BAS_URL}/avtal/${token}`;

function nyToken() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function skapaAvtal(db, kundId, input, who, now = new Date(), env = {}) {
  const kund = await db.prepare('SELECT id, namn, paket, epost, belopp, kontakt_namn, auto FROM kunder WHERE id = ?').bind(kundId).first();
  if (!kund) return fel('Kunden finns inte.', 404);
  if (!kund.epost) return fel('Fyll i kundens e-post först, så att avtalet kan mejlas.');
  const r = readFields(input, { belopp: { int: [0, 1_000_000] }, manadsavgift: { int: [0, 100_000] } });
  if (!r.ok) return fel(r.error);
  const std = standardPris(kund.paket);
  const belopp = r.values.belopp ?? kund.belopp ?? std.belopp;
  const manadsavgift = r.values.manadsavgift ?? std.manadsavgift;
  const tid = now.toISOString();
  const text = avtalText({ foretag: kund.namn, paket: kund.paket, belopp, manadsavgift, datum: todayStockholm(now) });
  const token = nyToken();
  // Mejlet går bara av sig självt när allt är påslaget. Annars får den inloggade texten och skickar den själv.
  const mejlas = await mejlGar(db, env, kund.auto);
  // Ett gammalt avtal som inte är godkänt ersätts. Steget sätts om även om kunden redan stod i Avtal skickat,
  // så att mejlet om det nya avtalet och påminnelsen räknas från nu.
  await db.batch([
    db.prepare("UPDATE avtal SET status = 'ersatt' WHERE kund_id = ? AND status = 'skickat'").bind(kundId),
    db
      .prepare("INSERT INTO avtal (kund_id, token, version, text, paket, belopp, manadsavgift, status, skapad, skapad_av) VALUES (?, ?, ?, ?, ?, ?, ?, 'skickat', ?, ?)")
      .bind(kundId, token, AVTAL_VERSION, text, kund.paket, belopp, manadsavgift, tid, who?.namn ?? null),
    db.prepare("UPDATE kunder SET steg = 'avtal_skickat', steg_sedan = ?, belopp = ?, uppdaterad = ? WHERE id = ?").bind(tid, belopp, tid, kundId),
    // Uppgiften bockas bara av när mejlet verkligen går i väg.
    ...(mejlas ? [db.prepare("UPDATE uppgifter SET status = 'klar', klar_tid = ? WHERE kund_id = ? AND status = 'öppen' AND titel LIKE 'Skicka avtal till %'").bind(tid, kundId)] : []),
  ]);
  const avtal = await db.prepare('SELECT id, version, paket, belopp, manadsavgift, status, skapad FROM avtal WHERE token = ?').bind(token).first();
  return adminJson({ avtal: { ...avtal, url: avtalUrl(token) }, mejlas, mejl: mejlas ? null : { till: kund.epost, ...renderMall('avtal', mallVarden({ ...kund, avtal_token: token })) } }, 201);
}

export async function listAvtal(db, kundId) {
  const { results } = await db
    .prepare('SELECT id, token, version, paket, belopp, manadsavgift, status, skapad, godkand_tid, godkand_namn FROM avtal WHERE kund_id = ? ORDER BY id DESC')
    .bind(kundId)
    .all();
  return adminJson({ avtal: results.map(({ token, ...a }) => ({ ...a, url: avtalUrl(token) })) });
}

export async function hittaAvtal(db, token) {
  if (!/^[a-f0-9]{32}$/.test(String(token || ''))) return null;
  return db.prepare('SELECT a.*, k.namn AS foretag, k.auto AS kund_auto FROM avtal a JOIN kunder k ON k.id = a.kund_id WHERE a.token = ?').bind(token).first();
}

export async function godkannAvtal(db, token, { namn, ip }, now = new Date()) {
  const a = await hittaAvtal(db, token);
  if (!a) return { ok: false, status: 404 };
  if (a.status !== 'skickat') return { ok: false, status: 409, avtal: a };
  const n = String(namn || '').normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (n.length < 2 || n.length > 120) return { ok: false, status: 400, error: 'Skriv ditt för- och efternamn.', avtal: a };
  const tid = now.toISOString();
  const [upd] = await db.batch([
    db.prepare("UPDATE avtal SET status = 'godkänt', godkand_tid = ?, godkand_namn = ?, godkand_ip = ? WHERE id = ? AND status = 'skickat'").bind(tid, n, String(ip || '').slice(0, 64) || null, a.id),
    db.prepare("UPDATE kunder SET steg = 'avtal_godkänt', steg_sedan = ?, uppdaterad = ? WHERE id = ? AND steg = 'avtal_skickat'").bind(tid, tid, a.kund_id),
    // Ett godkänt avtal har bevisligen skickats.
    db.prepare("UPDATE uppgifter SET status = 'klar', klar_tid = ? WHERE kund_id = ? AND status = 'öppen' AND titel LIKE 'Skicka avtal till %' AND EXISTS (SELECT 1 FROM avtal WHERE id = ? AND status = 'godkänt')").bind(tid, a.kund_id, a.id),
  ]);
  if (!upd?.meta?.changes) return { ok: false, status: 409, avtal: await hittaAvtal(db, token) };
  return { ok: true, avtal: await hittaAvtal(db, token) };
}
