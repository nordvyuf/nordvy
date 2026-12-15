// Omdömen: kön av omdömen om Nordvy som väntar på Godkänn eller Neka (tabellen omdomen, se src/omdomen.js).
// Bara inloggade i teamet når hit (index.js och api.js kontrollerar det).
import { adminJson, fel, nowIso } from './util.js';

export const OMDOME_STATUS = ['vantar', 'godkand', 'nekad'];
const COLS = 'id, site, namn, betyg, text, datum, kalla, kalla_url, status, skapad, beslut_av, beslutad';

export async function listOmdomen(db) {
  try {
    const { results } = await db
      .prepare(`SELECT ${COLS} FROM omdomen ORDER BY CASE status WHEN 'vantar' THEN 0 WHEN 'godkand' THEN 1 ELSE 2 END, skapad DESC LIMIT 300`)
      .all();
    return adminJson({ omdomen: results });
  } catch (error) {
    if (/no such table/i.test(String(error?.message))) return fel('Tabellen för omdömen finns inte än. Kör: npx wrangler d1 migrations apply nordvy-admin --remote', 503);
    throw error;
  }
}

export async function decideOmdome(db, id, input, who) {
  if (!OMDOME_STATUS.includes(input?.status)) return fel('Statusen har ett ogiltigt värde.');
  const old = await db.prepare('SELECT id FROM omdomen WHERE id = ?').bind(id).first();
  if (!old) return fel('Omdömet finns inte.', 404);
  await db.prepare('UPDATE omdomen SET status = ?, beslut_av = ?, beslutad = ? WHERE id = ?').bind(input.status, who.namn || null, nowIso(), id).run();
  return adminJson({ omdome: await db.prepare(`SELECT ${COLS} FROM omdomen WHERE id = ?`).bind(id).first() });
}
