// Gallring enligt integritetstexten: körs med statuskollen (cron).
// - Leads med status nej_tack eller inte_aktuell som inte har ändrats på 12 månader raderas.
//   Spärren (tabellen sparr) ligger kvar, så att vi inte hör av oss igen.
// - Deras anteckningar och texter i händelseloggen raderas. Statusbytena ligger kvar utan koppling
//   till leaden (lead_id blir NULL), så att veckostatistiken inte ändras.
// - Morgonagentens rader (morgon) äldre än 12 månader raderas.
// - Avslutade kunder: kontaktuppgifterna och mejlloggen raderas 12 månader efter sista ändringen. Fakturorna har egna kopior och sparas i sju år (bokföringslagen).

const MANADER = 12;

export function gransFor(now = new Date()) {
  const d = new Date(now);
  d.setUTCMonth(d.getUTCMonth() - MANADER);
  return d.toISOString();
}

export async function gallra(db, now = new Date()) {
  if (!db) return { ok: false };
  const grans = gransFor(now);
  const gamla = "SELECT id FROM leads WHERE status IN ('nej_tack', 'inte_aktuell') AND uppdaterad < ?";
  const antal = (await db.prepare(`SELECT COUNT(*) AS n FROM (${gamla})`).bind(grans).first('n')) || 0;
  const res = await db.batch([
    db.prepare(`DELETE FROM lead_events WHERE typ = 'anteckning' AND lead_id IN (${gamla})`).bind(grans),
    db.prepare(`UPDATE lead_events SET text = NULL WHERE lead_id IN (${gamla})`).bind(grans),
    db.prepare(`DELETE FROM leads WHERE id IN (${gamla})`).bind(grans),
    db.prepare('DELETE FROM morgon WHERE skapad < ?').bind(grans),
  ]);
  if (antal) console.log(`gallring: ${antal} gamla leads raderade`);
  return { ok: true, leads: antal, morgon: res[3]?.meta?.changes ?? 0 };
}

export async function gallraKunder(db, now = new Date()) {
  if (!db) return { ok: false };
  const grans = gransFor(now);
  const gamla = "SELECT id FROM kunder WHERE steg = 'avslutad' AND uppdaterad < ?";
  const res = await db.batch([
    db.prepare(`DELETE FROM mejl WHERE kund_id IN (${gamla})`).bind(grans),
    db
      .prepare(`UPDATE kunder SET kontakt_namn = NULL, epost = NULL, faktura_adress = NULL, saknas = NULL, auto = 0 WHERE id IN (${gamla}) AND (kontakt_namn IS NOT NULL OR epost IS NOT NULL OR faktura_adress IS NOT NULL OR saknas IS NOT NULL)`)
      .bind(grans),
  ]);
  // Statistiken (inga personuppgifter) behövs bara för månadsrapporten. Rader äldre än två år tas bort.
  await db.prepare('DELETE FROM statistik WHERE datum < ?').bind(new Date(now.getTime() - 730 * 86_400_000).toISOString().slice(0, 10)).run();
  const kunder = res[1]?.meta?.changes ?? 0;
  if (kunder) console.log(`gallring: kontaktuppgifter för ${kunder} avslutade kunder raderade`);
  return { ok: true, kunder };
}
