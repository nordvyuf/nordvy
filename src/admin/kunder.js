// Kunder: ett kort per kund med steg i kundflödet, paket, betalt och kontaktuppgifter för de automatiska mejlen.
// Kontaktuppgifterna ligger bara i D1. Underlag och anteckningar finns i kundanteckningen i Obsidian.
import { adminJson, fel, readFields, nowIso, normEmail } from './util.js';
import { getLead, statusChange } from './leads.js';

export const PAKET = ['UF', 'Bas', 'Premium'];
export const STEG = ['intervju', 'utkast_skickat', 'väntar_material', 'avtal_skickat', 'avtal_godkänt', 'betald', 'bygg', 'live', 'aktiv', 'avslutad'];
export const BETALT = ['nej', 'delvis', 'ja'];

const FIELDS = {
  namn: 120,
  paket: PAKET,
  steg: STEG,
  kontakt_namn: 120,
  epost: 'email',
  faktura_adress: 300,
  sida: 40,
  formular_epost: 'email',
  saknas: 1000,
  auto: { int: [0, 1] },
  adress_sida: 'url',
  ansvarig: 60,
  nasta_steg: 300,
  nasta_datum: 'date',
  betalt: BETALT,
  belopp: { int: [0, 1_000_000] },
  anteckning: 2000,
};
const COLS = 'id, namn, paket, steg, steg_sedan, live_sedan, kontakt_namn, epost, faktura_adress, sida, formular_epost, saknas, auto, adress_sida, ansvarig, nasta_steg, nasta_datum, betalt, belopp, anteckning, uppdaterad';
const ORDNING = `CASE steg WHEN 'avslutad' THEN 3 WHEN 'aktiv' THEN 2 WHEN 'live' THEN 1 ELSE 0 END`;

export async function listKunder(db) {
  const { results } = await db.prepare(`SELECT ${COLS} FROM kunder ORDER BY ${ORDNING}, nasta_datum IS NULL, nasta_datum, namn COLLATE NOCASE`).all();
  return adminJson({ kunder: results });
}

const hamta = (db, id) => db.prepare(`SELECT ${COLS} FROM kunder WHERE id = ?`).bind(id).first();

// Med lead_id blir företaget kund även under Leads, och uppgiften "Skicka avtal" kopplas till kunden.
export async function createKund(db, input, who) {
  const r = readFields(input, FIELDS);
  if (!r.ok) return fel(r.error);
  const v = { paket: 'UF', steg: 'intervju', betalt: 'nej', ...r.values };
  if (!v.namn) return fel('Skriv kundens namn.');
  v.auto = v.auto ? 1 : 0;
  const tid = nowIso();
  let lead = null;
  if (input.lead_id != null && input.lead_id !== '') {
    lead = Number.isInteger(Number(input.lead_id)) ? await getLead(db, Number(input.lead_id)) : null;
    if (!lead) return fel('Leaden finns inte.', 404);
    if (lead.sparr_datum) return fel('Företaget har sagt nej tack.', 409);
    if (lead.status === 'kund') return fel('Företaget är redan kund.', 409);
  }
  const rad = { ...v, steg_sedan: tid, live_sedan: v.steg === 'live' ? tid : null, uppdaterad: tid };
  const cols = Object.keys(rad);
  const satser = [db.prepare(`INSERT INTO kunder (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).bind(...cols.map((c) => rad[c]))];
  if (lead) {
    const byte = await statusChange(db, lead, 'kund', { vem: who.namn, now: tid });
    satser.push(
      db.prepare("UPDATE uppgifter SET kund_id = last_insert_rowid() WHERE lead_id = ? AND status = 'öppen' AND titel LIKE 'Skicka avtal till %'").bind(lead.id),
      db.prepare("UPDATE leads SET status = 'kund', nasta_steg = NULL, nasta_datum = NULL, uppdaterad = ? WHERE id = ?").bind(tid, lead.id),
      ...byte.statements,
    );
  }
  const [res] = await db.batch(satser);
  return adminJson({ kund: await hamta(db, res.meta.last_row_id) }, 201);
}

export async function updateKund(db, id, input) {
  const old = await db.prepare('SELECT id, steg, live_sedan FROM kunder WHERE id = ?').bind(id).first();
  if (!old) return fel('Kunden finns inte.', 404);
  const r = readFields(input, FIELDS);
  if (!r.ok) return fel(r.error);
  const v = { ...r.values };
  if ('namn' in v && !v.namn) return fel('Kunden måste ha ett namn.');
  if ('auto' in v) v.auto = v.auto ? 1 : 0;
  const tid = nowIso();
  // Nytt steg: klockan för reglerna startar om. live_sedan sätts första gången sidan går live.
  if ('steg' in v && v.steg !== old.steg) {
    v.steg_sedan = tid;
    if (v.steg === 'live' && !old.live_sedan) v.live_sedan = tid;
  }
  const cols = Object.keys(v);
  await db
    .prepare(`UPDATE kunder SET ${[...cols.map((c) => `${c} = ?`), 'uppdaterad = ?'].join(', ')} WHERE id = ?`)
    .bind(...cols.map((c) => v[c]), tid, id)
    .run();
  return adminJson({ kund: await hamta(db, id) });
}

// Självintervjun skapar kunden i steget "intervju" med automatiska mejl påslagna (src/worker.js, handleFinish).
// Finns redan en kund med samma e-post som inte är avslutad, används den.
export async function skapaKundFranIntervju(db, { foretag, kontaktNamn, epost, paket }, now = new Date()) {
  const e = normEmail(epost);
  if (!e) return { ok: false, reason: 'epost' };
  const finns = await db.prepare("SELECT id FROM kunder WHERE lower(epost) = ? AND steg != 'avslutad' ORDER BY id LIMIT 1").bind(e).first();
  if (finns) return { ok: true, id: finns.id, ny: false };
  const tid = now.toISOString();
  const res = await db
    .prepare("INSERT INTO kunder (namn, paket, steg, steg_sedan, kontakt_namn, epost, auto, uppdaterad) VALUES (?, ?, 'intervju', ?, ?, ?, 1, ?)")
    .bind(String(foretag || '').trim().slice(0, 120) || 'Okänd kund', PAKET.includes(paket) ? paket : 'UF', tid, String(kontaktNamn || '').trim().slice(0, 120) || null, e, tid)
    .run();
  return { ok: true, id: res.meta.last_row_id, ny: true };
}
