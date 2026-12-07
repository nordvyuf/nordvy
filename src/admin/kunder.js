// Kunder: ett kort per kund. Inga kontaktuppgifter här – kundanteckningen i Obsidian är facit.
import { adminJson, fel, readFields, nowIso } from './util.js';

export const PAKET = ['UF', 'Bas', 'Premium'];
export const KUND_STATUS = ['utkast', 'väntar_på_kund', 'live', 'pausad'];
export const BETALT = ['nej', 'delvis', 'ja'];

const FIELDS = {
  namn: 120,
  paket: PAKET,
  status: KUND_STATUS,
  adress_sida: 'url',
  ansvarig: 60,
  nasta_steg: 300,
  nasta_datum: 'date',
  betalt: BETALT,
  belopp: { int: [0, 1_000_000] },
  anteckning: 2000,
};
const COLS = 'id, namn, paket, status, adress_sida, ansvarig, nasta_steg, nasta_datum, betalt, belopp, anteckning, uppdaterad';

export async function listKunder(db) {
  const { results } = await db
    .prepare(`SELECT ${COLS} FROM kunder ORDER BY CASE status WHEN 'pausad' THEN 2 WHEN 'live' THEN 1 ELSE 0 END, nasta_datum IS NULL, nasta_datum, namn COLLATE NOCASE`)
    .all();
  return adminJson({ kunder: results });
}

export async function createKund(db, input) {
  const r = readFields(input, FIELDS);
  if (!r.ok) return fel(r.error);
  const v = { paket: 'UF', status: 'utkast', betalt: 'nej', ...r.values };
  if (!v.namn) return fel('Skriv kundens namn.');
  const res = await db
    .prepare('INSERT INTO kunder (namn, paket, status, adress_sida, ansvarig, nasta_steg, nasta_datum, betalt, belopp, anteckning, uppdaterad) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(v.namn, v.paket, v.status, v.adress_sida ?? null, v.ansvarig ?? null, v.nasta_steg ?? null, v.nasta_datum ?? null, v.betalt, v.belopp ?? null, v.anteckning ?? null, nowIso())
    .run();
  return adminJson({ kund: await db.prepare(`SELECT ${COLS} FROM kunder WHERE id = ?`).bind(res.meta.last_row_id).first() }, 201);
}

export async function updateKund(db, id, input) {
  const old = await db.prepare('SELECT id FROM kunder WHERE id = ?').bind(id).first();
  if (!old) return fel('Kunden finns inte.', 404);
  const r = readFields(input, FIELDS);
  if (!r.ok) return fel(r.error);
  const v = r.values;
  if ('namn' in v && !v.namn) return fel('Kunden måste ha ett namn.');
  const cols = Object.keys(v);
  await db
    .prepare(`UPDATE kunder SET ${[...cols.map((c) => `${c} = ?`), 'uppdaterad = ?'].join(', ')} WHERE id = ?`)
    .bind(...cols.map((c) => v[c]), nowIso(), id)
    .run();
  return adminJson({ kund: await db.prepare(`SELECT ${COLS} FROM kunder WHERE id = ?`).bind(id).first() });
}
