// Sidan Ring (/admin/ring): förslag vi redan har byggt till företag, och vad som hände i samtalet.
// Företaget är en vanlig lead, så historik, spärr, Veckan och Säljpipeline fungerar som för alla andra.
import { adminJson, fel, readFields, isDate, stockholmMidnight, text, norms, findMatch, nowIso, todayStockholm, addWeekdays, teamNamn, SPARR_SQL } from './util.js';
import { getLead, statusChange, eventStatement } from './leads.js';

const TEXTER = { url: 'url', omdomen: 120, krok: 200, hej: 40, visar: 400, fragor: 1500, tips: 600, tider: 80, sms: 600 };
const LEADFALT = { foretag: 120, ort: 80, telefon: 40, bransch: 80 };
const MAX_BILD = 1_200_000; // en rad i D1 får vara högst 2 MB
export const MAX_UTKAST = MAX_BILD + 20_000;
const TIDER = /^[1-7](-[1-7])?( \d{2}:\d{2}-\d{2}:\d{2})+$/;
const SAKNAS = 'Tabellen för utkast saknas. Kör migrationen 0013_utkast.sql (se docs/admin.md).';

// Innan migrationen har körts ska resten av adminsidan fungera som vanligt.
export async function medTabell(fn) {
  try {
    return await fn();
  } catch (error) {
    if (/no such table: utkast/i.test(String(error?.message || error))) return fel(SAKNAS, 503);
    throw error;
  }
}

const COLS = `u.id, u.lead_id, u.url, u.omdomen, u.krok, u.hej, u.visar, u.fragor, u.tips, u.tider, u.sms, u.bild IS NOT NULL AS har_bild,
  l.foretag, l.ort, l.telefon, l.bransch, l.status, l.agare, l.nasta_steg, l.nasta_datum, l.uppdaterad AS version, ${SPARR_SQL} AS sparr_datum,
  (SELECT COUNT(*) FROM lead_events e WHERE e.lead_id = l.id AND e.typ = 'kontakt' AND e.kanal = 'ring') AS samtal,
  (SELECT MAX(tid) FROM lead_events e WHERE e.lead_id = l.id AND e.typ = 'kontakt' AND e.kanal = 'ring') AS senast,
  (SELECT e.text FROM lead_events e WHERE e.lead_id = l.id AND e.typ = 'anteckning' AND e.tid > u.skapad ORDER BY e.tid DESC, e.id DESC LIMIT 1) AS notering`;
const FROM = 'FROM utkast u JOIN leads l ON l.id = u.lead_id';
const ett = (db, id) => db.prepare(`SELECT ${COLS} ${FROM} WHERE u.id = ?`).bind(id).first();

export async function listUtkast(db, who) {
  const { results } = await db.prepare(`SELECT ${COLS} ${FROM} ORDER BY u.id`).all();
  const datum = todayStockholm();
  // Teamets samtal i dag, både härifrån och från den vanliga ringlistan.
  const dag = await db
    .prepare(
      `SELECT COUNT(DISTINCT CASE WHEN kanal = 'ring' AND typ IN ('kontakt', 'status') THEN COALESCE(lead_id, -id) END) AS ringda,
              COUNT(DISTINCT CASE WHEN typ = 'status' AND till = 'utkast' THEN COALESCE(lead_id, -id) END) AS vill_se,
              COUNT(DISTINCT CASE WHEN typ = 'kontakt' AND text = 'Sa ja' THEN COALESCE(lead_id, -id) END) AS ja
       FROM lead_events WHERE tid >= ?`,
    )
    .bind(stockholmMidnight(datum))
    .first();
  return adminJson({ utkast: results, dag, datum, jag: who.namn, nasta_vardag: addWeekdays(datum, 1) });
}

// Nästa företag att bygga förslag till: högst poäng, telefonnummer och ingen egen sida enligt webbkollen.
export async function kandidater(db) {
  const { results } = await db
    .prepare(
      `SELECT l.id, l.foretag, l.ort, l.telefon, l.bransch, l.poang, l.webb_social FROM leads l
       WHERE l.status = 'ej_kontaktad' AND l.poang >= 8 AND length(trim(coalesce(l.telefon, ''))) >= 6
         AND (l.anteckning LIKE '%Webbkoll · Ingen egen sida%' OR l.anteckning LIKE '%Webbkoll · Bara profil%')
         AND ${SPARR_SQL} IS NULL AND NOT EXISTS (SELECT 1 FROM utkast u WHERE u.lead_id = l.id)
       ORDER BY l.poang DESC, l.id LIMIT 12`,
    )
    .all();
  return adminJson({ kandidater: results });
}

export async function bildUtkast(db, id) {
  const bild = await db.prepare('SELECT bild FROM utkast WHERE id = ?').bind(id).first('bild');
  return bild ? adminJson({ bild }) : fel('Utkastet har ingen bild.', 404);
}

// Lägger in ett utkast. Finns företaget redan som lead kopplas utkastet dit, annars skapas en lead.
// Finns utkastet redan uppdateras fälten som skickas med.
export async function sparaUtkast(db, input, who) {
  const r = readFields(input, TEXTER);
  if (!r.ok) return fel(r.error);
  const l = readFields(input, LEADFALT);
  if (!l.ok) return fel(l.error);
  const v = r.values;
  if (v.tider && !TIDER.test(v.tider)) return fel('Skriv ringtiderna så här: 1-5 10:00-11:00 (1 är måndag).');
  if (input.bild != null) {
    if (typeof input.bild !== 'string' || input.bild.length > MAX_BILD || !/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(input.bild)) return fel('Bilden ska vara webp och högst 900 kB.');
    v.bild = input.bild;
  }
  if (!l.values.foretag) return fel('Skriv företagets namn.');
  if ('url' in v && !v.url) return fel('Klistra in länken till utkastet.');

  const n = norms(l.values);
  const sparr = await findMatch(db, 'sparr', n);
  if (sparr) return fel(`Sa nej tack ${String(sparr.datum).slice(0, 10)} – kontakta inte.`, 409);
  let lead = await findMatch(db, 'leads', n);
  const now = nowIso();
  if (!lead) {
    if (!v.url) return fel('Klistra in länken till utkastet.');
    const ny = await db
      .prepare("INSERT INTO leads (foretag, ort, telefon, bransch, kalla, status, namn_norm, ort_norm, tel_norm, skapad, uppdaterad) VALUES (?, ?, ?, ?, 'annat', 'ej_kontaktad', ?, ?, ?, ?, ?)")
      .bind(l.values.foretag, l.values.ort ?? null, l.values.telefon ?? null, l.values.bransch ?? null, n.namn_norm, n.ort_norm, n.tel_norm, now, now)
      .run();
    lead = { id: ny.meta.last_row_id };
    await eventStatement(db, { lead_id: lead.id, typ: 'anteckning', text: 'Lead skapad', vem: who.namn, tid: now }).run();
  }
  const finns = await db.prepare('SELECT id FROM utkast WHERE lead_id = ?').bind(lead.id).first('id');
  const falt = Object.keys(v);
  if (finns) {
    await db.prepare(`UPDATE utkast SET ${[...falt.map((f) => `${f} = ?`), 'uppdaterad = ?'].join(', ')} WHERE id = ?`).bind(...falt.map((f) => v[f]), now, finns).run();
    return adminJson({ utkast: await ett(db, finns), nytt: false });
  }
  if (!v.url) return fel('Klistra in länken till utkastet.');
  const res = await db
    .prepare(`INSERT INTO utkast (lead_id, ${falt.join(', ')}, skapad, uppdaterad) VALUES (?, ${falt.map(() => '?').join(', ')}, ?, ?)`)
    .bind(lead.id, ...falt.map((f) => v[f]), now, now)
    .run();
  return adminJson({ utkast: await ett(db, res.meta.last_row_id), nytt: true }, 201);
}

// Tar bort utkastet från ringsidan. Företaget och historiken ligger kvar under Leads.
export async function taBortUtkast(db, id) {
  const res = await db.prepare('DELETE FROM utkast WHERE id = ?').bind(id).run();
  return res.meta.changes ? adminJson({ ok: true }) : fel('Utkastet finns inte.', 404);
}

// Knapparna efter samtalet. text står i historiken.
const UTFALL = {
  inget_svar: { text: 'Inget svar', steg: 'Ring igen' },
  lank: { text: 'Ville se förslaget', till: 'utkast', steg: 'Ring och hör vad de tyckte om förslaget' },
  ring_igen: { text: 'Pratade, ring igen', steg: 'Ring igen' },
  ja: { text: 'Sa ja', till: 'utkast', steg: 'Skicka avtalet' },
  nej: { text: 'Sa nej tack', till: 'nej_tack' },
};

// { utfall, nasta_datum?, anteckning?, version }
export async function samtal(db, id, input, who) {
  const rad = await db.prepare('SELECT lead_id FROM utkast WHERE id = ?').bind(id).first();
  if (!rad) return fel('Utkastet finns inte.', 404);
  const u = Object.hasOwn(UTFALL, input.utfall) ? UTFALL[input.utfall] : null;
  if (!u) return fel('Okänt utfall.');
  const lead = await getLead(db, rad.lead_id);
  if (lead.sparr_datum) return fel(`Sa nej tack ${String(lead.sparr_datum).slice(0, 10)} – kontakta inte.`, 409);
  if (input.version !== lead.uppdaterad) return fel('Någon annan har precis ändrat det här företaget. Listan är uppdaterad, kolla innan du ringer.', 409);
  const not = text(input.anteckning, 1000);
  if (not === undefined) return fel('Anteckningen är för lång (högst 1 000 tecken).');
  const idag = todayStockholm();
  if (input.nasta_datum && (!isDate(input.nasta_datum) || input.nasta_datum < idag)) return fel('Välj ett datum från och med i dag.');

  const now = nowIso();
  let till = u.till || lead.status;
  if (input.utfall === 'ring_igen' && lead.status === 'ej_kontaktad') till = 'kontaktad';
  if (lead.status === 'kund' && till !== 'kund') return fel('Företaget är redan kund.', 409);
  const datum = input.utfall === 'nej' ? null : input.utfall === 'ja' ? idag : input.nasta_datum || addWeekdays(idag, 1);
  const andring = await statusChange(db, lead, till, { vem: who.namn, kanal: 'ring', now });
  if (andring.error) return fel(andring.error, andring.status);

  const satser = [
    db.prepare('UPDATE leads SET status = ?, nasta_steg = ?, nasta_datum = ?, agare = ?, uppdaterad = ? WHERE id = ?').bind(till, u.steg || null, datum, lead.agare || who.namn, now, lead.id),
    eventStatement(db, { lead_id: lead.id, typ: 'kontakt', kanal: 'ring', text: u.text, vem: who.namn, tid: now }),
    ...andring.statements,
  ];
  if (not) satser.push(eventStatement(db, { lead_id: lead.id, typ: 'anteckning', text: not, vem: who.namn, tid: now }));
  if (input.utfall === 'ja') {
    // Måns skickar avtalen (Rutiner – sälj). Finns uppgiften redan läggs den inte in igen.
    const team = await teamNamn(db);
    satser.push(
      db
        .prepare("INSERT INTO uppgifter (titel, ansvarig, klart_senast, status, kalla, bradskande, lead_id, skapad) SELECT ?, ?, ?, 'öppen', 'manuell', 1, ?, ? WHERE NOT EXISTS (SELECT 1 FROM uppgifter WHERE lead_id = ? AND status = 'öppen' AND titel LIKE 'Skicka avtal till %')")
        .bind(`Skicka avtal till ${lead.foretag} (sa ja till ${who.namn})`.slice(0, 200), team.includes('Måns') ? 'Måns' : who.namn, idag, lead.id, now, lead.id),
    );
  }
  await db.batch(satser);
  return adminJson({ utkast: await ett(db, id) });
}
