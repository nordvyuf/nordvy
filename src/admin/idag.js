// Idag: allt den inloggade behöver se på morgonen, i ett anrop. Plus godkännande av morgonagentens förslag.
import { adminJson, fel, readFields, todayStockholm, stockholmMidnight, addDays, teamNamn, SPARR_SQL } from './util.js';
import { resultat } from './resultat.js';
import { fakturaNr } from './fakturor.js';
import { setLeadStatus } from './leads.js';
import { mejlFel } from './automatik.js';
import { lasAutomatik } from './regler.js';
import { kunderAttGora } from './kundkoll.js';

export const MEJLGRANS = 30;
// Statuskollen körs var 30:e minut. Har den inte kört på 90 minuter säger sidan det.
const KOLL_GAMMAL_MS = 90 * 60 * 1000;

function parse(json) {
  try {
    return JSON.parse(json || '{}') || {};
  } catch {
    return {};
  }
}

async function systemStatus(db, now = Date.now()) {
  const { results } = await db
    .prepare('SELECT mal, ok, http, ms, detalj, tid FROM status_koll WHERE tid = (SELECT MAX(tid) FROM status_koll) ORDER BY mal')
    .all();
  if (!results.length) return { ok: null, text: 'Statuskollen har inte kört än.', fel: [] };
  const senast = results.reduce((a, r) => (r.tid > a ? r.tid : a), '');
  const fel = results.filter((r) => !r.ok).map((r) => ({ mal: r.mal, http: r.http, detalj: r.detalj, tid: r.tid }));
  const gammal = now - Date.parse(senast) > KOLL_GAMMAL_MS;
  if (fel.length) return { ok: false, text: fel.length === 1 ? '1 sak fungerar inte' : `${fel.length} saker fungerar inte`, fel, senast };
  if (gammal) return { ok: null, text: 'Statuskollen har inte kört på över en timme.', fel: [], senast };
  return { ok: true, text: 'Allt fungerar', fel: [], senast, antal: results.length };
}

export async function idag(db, who, now = new Date()) {
  const datum = todayStockholm(now);
  const morgonRad = await db.prepare('SELECT datum, sammanfattning, raw_json, skapad FROM morgon WHERE datum = ?').bind(datum).first();
  const raw = parse(morgonRad?.raw_json);
  const timmarSedan = morgonRad ? (now.getTime() - Date.parse(morgonRad.skapad)) / 3_600_000 : 0;
  const utkast = morgonRad && Array.isArray(raw.osanda_utkast)
    ? raw.osanda_utkast.map((u) => ({ amne: u.amne || '', till_doman: u.till_doman || '', alder_timmar: Math.round((Number(u.alder_timmar) || 0) + timmarSedan) }))
    : [];

  const forslagUppgifter = (
    await db
      .prepare("SELECT u.id, u.titel, u.ansvarig, u.klart_senast, u.bradskande, k.namn AS kund_namn FROM uppgifter u LEFT JOIN kunder k ON k.id = u.kund_id WHERE u.status = 'förslag' ORDER BY u.bradskande DESC, u.id")
      .all()
  ).results;
  const forslagLeads = (
    await db
      .prepare("SELECT f.id, f.lead_id, f.ny_status, f.varfor, f.datum, l.foretag, l.status AS nu_status FROM lead_forslag f LEFT JOIN leads l ON l.id = f.lead_id WHERE f.status = 'förslag' ORDER BY f.id")
      .all()
  ).results;
  const minaUppgifter = (
    await db
      .prepare("SELECT id, titel, klart_senast, bradskande, lead_id, kund_id FROM uppgifter WHERE status = 'öppen' AND ansvarig = ? AND klart_senast IS NOT NULL AND klart_senast <= ? ORDER BY klart_senast, id")
      .bind(who.namn, datum)
      .all()
  ).results;
  const foljUpp = (
    await db
      .prepare(
        `SELECT id, foretag, ort, status, agare, nasta_datum, nasta_steg, telefon FROM leads l
         WHERE ${SPARR_SQL} IS NULL AND nasta_datum IS NOT NULL AND nasta_datum <= ? AND status NOT IN ('förslag', 'nej_tack', 'inte_aktuell', 'kund')
         ORDER BY CASE WHEN agare = ? THEN 0 WHEN agare IS NULL OR agare = '' THEN 2 ELSE 1 END, agare, nasta_datum, foretag COLLATE NOCASE`,
      )
      .bind(datum, who.namn)
      .all()
  ).results;

  // Ring nästa: ej kontaktade utan datum som inte är spärrade, mina eller utan ägare, högst poäng först.
  const ringBas = `FROM leads l WHERE l.status = 'ej_kontaktad' AND l.nasta_datum IS NULL AND ${SPARR_SQL} IS NULL AND coalesce(l.anteckning,'') NOT LIKE '%Webbkoll · Pausa%'`;
  const ringNasta = (
    await db
      .prepare(
        `SELECT l.id, l.foretag, l.ort, l.bransch, l.telefon, l.bolagsform, l.poang, l.nasta_steg, l.anteckning, l.agare ${ringBas}
         AND (l.agare IS NULL OR l.agare = '' OR l.agare = ?)
         ORDER BY CASE WHEN length(trim(l.telefon)) >= 6 THEN 0 ELSE 1 END, CASE WHEN l.agare = ? THEN 0 ELSE 1 END, l.poang IS NULL, l.poang DESC, l.id LIMIT 150`,
      )
      .bind(who.namn, who.namn)
      .all()
  ).results;
  // Företag med ett färdigt förslag rings från sidan Ring, med ett eget manus. Tabellen saknas innan migration 0013.
  let forslag = [];
  try {
    forslag = (await db.prepare(`SELECT u.id, u.lead_id, l.status, l.nasta_datum, l.nasta_steg, ${SPARR_SQL} AS sparr_datum FROM utkast u JOIN leads l ON l.id = u.lead_id`).all()).results;
  } catch (error) {
    if (!/no such table/i.test(String(error?.message || error))) throw error;
  }
  const forslagId = new Map(forslag.map((f) => [f.lead_id, f.id]));
  const forslagRing = forslag.filter((f) => !f.sparr_datum && !['nej_tack', 'inte_aktuell', 'kund'].includes(f.status) && f.nasta_steg !== 'Skicka avtalet' && (!f.nasta_datum || f.nasta_datum <= datum)).length;
  const medTelefon = ringNasta.filter(l => !forslagId.has(l.id) && (l.telefon || '').replace(/\D/g,'').length >= 6);
  const egna = medTelefon.filter(l => l.agare === who.namn);
  const attRinga = (await db.prepare(`SELECT COUNT(*) AS n ${ringBas}`).first('n')) || 0;

  return adminJson({
    datum,
    resultat: await resultat(db,datum),
    oversikt: await oversikt(db, datum),
    antal: { att_ringa: attRinga, folj_upp: foljUpp.length, uppgifter: minaUppgifter.length },
    ring_nasta: ringNasta.slice(0,3),
    ringlista: egna.length ? egna : medTelefon,
    ringt: await db.prepare("SELECT COUNT(DISTINCT lead_id) AS n FROM lead_events WHERE kanal='ring' AND vem=? AND tid>=? AND typ IN ('kontakt','status')")
      .bind(who.namn,stockholmMidnight(datum)).first('n'),
    jag: who.namn,
    morgon: morgonRad ? { sammanfattning: morgonRad.sammanfattning, skapad: morgonRad.skapad } : null,
    mejlkvot: morgonRad && Number.isFinite(Number(raw.mejlkvot_kvar)) ? { kvar: Number(raw.mejlkvot_kvar), grans: MEJLGRANS } : null,
    osanda_utkast: utkast,
    att_godkanna: { uppgifter: forslagUppgifter, leads: forslagLeads },
    mina_uppgifter: minaUppgifter,
    utan_person: (await db.prepare("SELECT COUNT(*) AS n FROM uppgifter WHERE status = 'öppen' AND (ansvarig IS NULL OR ansvarig NOT IN (SELECT value FROM json_each(?)))").bind(JSON.stringify([...(await teamNamn(db)), who.namn])).first('n')) || 0,
    folj_upp: foljUpp.map((l) => ({ ...l, utkast_id: forslagId.get(l.id) ?? null })),
    forslag_att_ringa: forslagRing,
    kunder_att_gora: await kunderAttGora(db, who, now),
    mejl_fel: await mejlFel(db),
    // Obetalda fakturor tio dagar efter förfallodagen: någon ringer kunden.
    fakturor_sena: (
      await db
        .prepare("SELECT id, nummer, belopp, forfallo, kund_namn FROM fakturor WHERE status = 'obetald' AND test = 0 AND typ != 'kredit' AND forfallo <= ? ORDER BY forfallo")
        .bind(addDays(datum, -10))
        .all()
    ).results.map((f) => ({ ...f, nr: fakturaNr(f) })),
    att_granska: Number((await db.prepare("SELECT COUNT(*) AS n FROM betalningar WHERE status = 'granska'").first('n')) || 0),
    automatik: await lasAutomatik(db),
    system: await systemStatus(db, now.getTime()),
  });
}

// Godkänn, ändra eller ta bort ett förslag om en leaduppdatering.
// { beslut: 'godkann' | 'ta_bort', ny_status? } – ny_status ersätter agentens förslag ("Ändra").
export async function decideLeadForslag(db, id, input, who) {
  const f = await db.prepare("SELECT id, lead_id, ny_status, status FROM lead_forslag WHERE id = ?").bind(id).first();
  if (!f) return fel('Förslaget finns inte.', 404);
  if (f.status !== 'förslag') return fel('Förslaget är redan hanterat.', 409);
  const markera = (status) => db.prepare('UPDATE lead_forslag SET status = ? WHERE id = ?').bind(status, id);
  if (input.beslut === 'ta_bort') {
    await markera('struken').run();
    return adminJson({ ok: true });
  }
  if (input.beslut !== 'godkann') return fel('Okänt beslut.');
  if (!f.lead_id) return fel('Förslaget hör inte till någon lead.', 409);
  const till = input.ny_status === undefined ? f.ny_status : input.ny_status;
  const res = await setLeadStatus(db, f.lead_id, till, who, [markera('godkänd')]);
  if (!res.ok) return fel(res.error, res.status);
  return adminJson({ ok: true });
}

// Godkänn ett uppgiftsförslag, eventuellt med ändringar (titel, ansvarig, datum).
export async function approveUppgift(db, id, input) {
  const u = await db.prepare('SELECT id, status FROM uppgifter WHERE id = ?').bind(id).first();
  if (!u) return fel('Uppgiften finns inte.', 404);
  if (u.status !== 'förslag') return fel('Uppgiften är redan hanterad.', 409);
  const r = readFields(input, { titel: 200, ansvarig: 60, klart_senast: 'date' });
  if (!r.ok) return fel(r.error);
  if ('titel' in r.values && !r.values.titel) return fel('Uppgiften måste ha en titel.');
  const v = { ...r.values, status: input.beslut === 'ta_bort' ? 'struken' : 'öppen' };
  if (input.beslut !== 'ta_bort' && input.beslut !== 'godkann') return fel('Okänt beslut.');
  const cols = Object.keys(v);
  await db.prepare(`UPDATE uppgifter SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).bind(...cols.map((c) => v[c]), id).run();
  return adminJson({ ok: true });
}
// Dagens läge för hela teamet. Förfallna belopp ingår i utestående.
async function oversikt(db, datum) {
  const [pengar, kunder, leads] = await db.batch([
    db.prepare(`SELECT
      coalesce(sum(belopp) FILTER (WHERE status='betald' AND betald_datum BETWEEN ? AND ?),0) AS inbetalt,
      coalesce(sum(belopp) FILTER (WHERE status='obetald'),0) AS utestaende,
      coalesce(sum(belopp) FILTER (WHERE status='obetald' AND forfallo < ?),0) AS forfallet,
      count(*) FILTER (WHERE status='obetald' AND forfallo < ?) AS sena
      FROM fakturor WHERE test=0 AND typ!='kredit'`).bind(datum.slice(0,7)+'-01', datum, datum, datum),
    db.prepare("SELECT steg, count(*) AS antal FROM kunder WHERE steg!='avslutad' GROUP BY steg"),
    db.prepare(`SELECT status, count(*) AS antal FROM leads l WHERE status IN ('ej_kontaktad','kontaktad','svarat','intervju','utkast') AND ${SPARR_SQL} IS NULL GROUP BY status`),
  ]);
  return {
    ...pengar.results[0],
    kunder: Object.fromEntries(kunder.results.map(r => [r.steg, r.antal])),
    leads: Object.fromEntries(leads.results.map(r => [r.status, r.antal])),
  };
}
