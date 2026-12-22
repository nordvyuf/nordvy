// Veckan: den här och förra veckan (måndag–söndag, svensk tid), räknat från lead_events.
// Inget lagras dubbelt: siffrorna räknas fram vid varje anrop.
//
// Så räknas det:
//   Kontakter  = leads som fick ett kontaktförsök (Ringde – inget svar) eller blev kontaktade,
//                också när de svarade direkt på första samtalet (knappen har då en kanal). En lead räknas en gång per person och vecka.
//   Svar       = leads som gick från ej kontaktad/kontaktad till svarat, intervju, utkast, kund eller nej tack. "Nej tack" är ett svar.
//   Intervjuer, Utkast, Nya kunder = statusbyten till intervju, utkast och kund.
// Händelser vars lead har raderats (gallringen efter 12 månader) räknas var för sig.

import { adminJson, fel, readFields, todayStockholm, mondayOf, addDays, stockholmMidnight, teamNamn } from './util.js';

const KEY = 'COALESCE(lead_id, -id)';
const KONTAKT = "(typ = 'kontakt' OR (typ = 'status' AND (till = 'kontaktad' OR (kanal IS NOT NULL AND fran = 'ej_kontaktad' AND till IN ('svarat', 'intervju', 'utkast', 'kund', 'nej_tack')))))";
const SVAR = "(typ = 'status' AND (till IN ('svarat', 'nej_tack') OR (till IN ('intervju', 'utkast', 'kund') AND (fran IS NULL OR fran IN ('förslag', 'ej_kontaktad', 'kontaktad')))))";
const MATT = {
  kontakter: KONTAKT,
  svar: SVAR,
  intervjuer: "(typ = 'status' AND till = 'intervju')",
  utkast: "(typ = 'status' AND till = 'utkast')",
  kunder: "(typ = 'status' AND till = 'kund')",
};

async function week(db, monday) {
  const from = stockholmMidnight(monday);
  const to = stockholmMidnight(addDays(monday, 7));
  const cols = Object.entries(MATT)
    .map(([k, cond]) => `COUNT(DISTINCT CASE WHEN ${cond} THEN ${KEY} END) AS ${k}`)
    .join(', ');
  const totalt = await db.prepare(`SELECT ${cols} FROM lead_events WHERE tid >= ? AND tid < ?`).bind(from, to).first();
  const { results } = await db.prepare(`SELECT COALESCE(vem, '') AS vem, ${cols} FROM lead_events WHERE tid >= ? AND tid < ? GROUP BY vem`).bind(from, to).all();
  return { fran: monday, till: addDays(monday, 6), totalt, per_person: results };
}

export async function veckan(db, now = new Date()) {
  const monday = mondayOf(todayStockholm(now));
  const mal = Number((await db.prepare("SELECT varde FROM installningar WHERE nyckel = 'veckomal'").first('varde')) || 32);
  const team = await teamNamn(db);
  const sedanStart = await db
    .prepare(
      `SELECT COUNT(DISTINCT CASE WHEN ${KONTAKT} THEN ${KEY} END) AS kontakter,
              COUNT(DISTINCT CASE WHEN ${SVAR} THEN ${KEY} END) AS svar,
              COUNT(DISTINCT CASE WHEN ${MATT.kunder} THEN ${KEY} END) AS kunder
       FROM lead_events`,
    )
    .first();
  return adminJson({
    veckomal: mal,
    team,
    denna: await week(db, monday),
    forra: await week(db, addDays(monday, -7)),
    sedan_start: sedanStart,
  });
}

export async function getInstallningar(db) {
  const { results } = await db.prepare('SELECT nyckel, varde FROM installningar').all();
  const m = Object.fromEntries(results.map((r) => [r.nyckel, r.varde]));
  return adminJson({ veckomal: Number(m.veckomal || 32) });
}

export async function setInstallningar(db, input) {
  const r = readFields(input, { veckomal: { int: [1, 1000] } });
  if (!r.ok) return fel(r.error);
  if (r.values.veckomal == null) return fel('Skriv ett veckomål.');
  await db.prepare("INSERT INTO installningar (nyckel, varde) VALUES ('veckomal', ?) ON CONFLICT (nyckel) DO UPDATE SET varde = excluded.varde").bind(String(r.values.veckomal)).run();
  return getInstallningar(db);
}
