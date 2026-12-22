// Leads: lista, detaljer, ny, ändra och snabbknappar. Varje statusändring loggas i lead_events.
// Den som sägs nej tack läggs i spärren, och en spärrad lead kan inte sättas till kontaktad.

import {
  adminJson,
  fel,
  text,
  readFields,
  isDate,
  nowIso,
  todayStockholm,
  addWeekdays,
  teamNamn,
  norms,
  findMatch,
  SPARR_SQL,
  BOLAGSFORM,
  KALLA,
  STATUS,
  KANAL,
} from './util.js';

const LEAD_COLS = 'l.id, l.affarsvarde, l.chans, l.avslutsdatum, l.foretag, l.bolagsform, l.bransch, l.ort, l.telefon, l.epost, l.webb_social, l.kalla, l.tipsad_av, l.poang, l.agare, l.status, l.nasta_steg, l.nasta_datum, l.anteckning, l.skapad, l.uppdaterad';
const AVSLUTADE = ['nej_tack', 'inte_aktuell'];
const SV = new Intl.Collator('sv', { sensitivity: 'base' });
// Statusar som räknas som "kontakta" och därför stoppas av spärren.
const KONTAKT_STATUS = ['kontaktad'];

// Fält som kan skickas in, med maxlängd eller tillåtna värden.
const FIELDS = {
  foretag: 120,
  bolagsform: BOLAGSFORM,
  bransch: 80,
  ort: 80,
  telefon: 40,
  epost: 254,
  webb_social: 300,
  kalla: KALLA,
  tipsad_av: 80,
  poang: { int: [-1000, 1000] },
  agare: 60,
  status: STATUS,
  nasta_steg: 300,
  nasta_datum: 'date',
  anteckning: 2000,
};

// Kontrollerar indata. Ger { ok, values } eller { ok: false, error }.
export function readLead(input, { partial = false } = {}) {
  const r = readFields(input, partial ? {
    ...FIELDS, affarsvarde:{int:[0,10000000]}, chans:{int:[0,100]}, avslutsdatum:'date',
  } : FIELDS);
  if (!r.ok) return r;
  const values = r.values;
  if (!partial && !values.foretag) return { ok: false, error: 'Skriv företagets namn.' };
  if ('foretag' in values && !values.foretag) return { ok: false, error: 'Företaget måste ha ett namn.' };
  if (values.epost && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.epost)) return { ok: false, error: 'E-postadressen ser fel ut.' };
  return { ok: true, values };
}

export async function getLead(db, id) {
  return db.prepare(`SELECT ${LEAD_COLS}, ${SPARR_SQL} AS sparr_datum FROM leads l WHERE l.id = ?`).bind(id).first();
}

async function events(db, id) {
  const { results } = await db.prepare('SELECT id, typ, fran, till, kanal, text, vem, tid FROM lead_events WHERE lead_id = ? ORDER BY tid DESC, id DESC LIMIT 200').bind(id).all();
  return results;
}

const spärrFel = (datum) => `Sa nej tack ${String(datum).slice(0, 10)} – kontakta inte.`;

// SQL för att lägga in en spärr när en lead säger nej tack (om den inte redan finns).
async function sparrStatements(db, lead, now) {
  const n = norms(lead);
  if (await findMatch(db, 'sparr', n)) return [];
  return [
    db
      .prepare('INSERT INTO sparr (foretag, ort, epost, telefon, datum, namn_norm, ort_norm, tel_norm, epost_norm) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(lead.foretag, lead.ort || null, lead.epost || null, lead.telefon || null, now, n.namn_norm, n.ort_norm, n.tel_norm, n.epost_norm),
  ];
}

export function eventStatement(db, { lead_id, typ, fran = null, till = null, kanal = null, text: t = null, vem, tid }) {
  return db.prepare('INSERT INTO lead_events (lead_id, typ, fran, till, kanal, text, vem, tid) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(lead_id, typ, fran, till, kanal, t, vem, tid);
}

// Byter status: loggar händelsen, lägger nej tack i spärren och tömmer nästa datum för avslutade.
// Ger { error } eller { statements }.
export async function statusChange(db, lead, till, { vem, kanal = null, now }) {
  if (lead.status === till) return { statements: [] };
  if (KONTAKT_STATUS.includes(till) && lead.sparr_datum) return { error: spärrFel(lead.sparr_datum), status: 409 };
  const out = [eventStatement(db, { lead_id: lead.id, typ: 'status', fran: lead.status, till, kanal, vem, tid: now })];
  if (till === 'nej_tack') out.push(...(await sparrStatements(db, lead, now)));
  return { statements: out };
}

// Sortering i koden, så att Å, Ä och Ö hamnar rätt (databasen lägger Ä före Å).
// prio (standard) = försenade och dagens först (äldst först), sedan högst poäng, sedan namn.
// namn = A–Ö. nasta = nästa datum, utan datum sist.
function sorter(sort, today) {
  const namn = (a, b) => SV.compare(a.foretag, b.foretag);
  if (sort === 'namn') return namn;
  if (sort === 'nasta') return (a, b) => (a.nasta_datum ? 0 : 1) - (b.nasta_datum ? 0 : 1) || String(a.nasta_datum).localeCompare(String(b.nasta_datum)) || namn(a, b);
  const due = (l) => Boolean(l.nasta_datum) && l.nasta_datum <= today;
  return (a, b) =>
    (due(a) ? 0 : 1) - (due(b) ? 0 : 1) ||
    (due(a) && due(b) ? a.nasta_datum.localeCompare(b.nasta_datum) : 0) ||
    (a.poang == null ? 1 : 0) - (b.poang == null ? 1 : 0) ||
    (b.poang ?? 0) - (a.poang ?? 0) ||
    namn(a, b);
}

export async function listLeads(db, params) {
  const where = [];
  const args = [];
  const flik = params.get('flik');
  const status = params.get('status');
  if (flik === 'forslag') where.push("l.status = 'förslag'");
  else {
    where.push("l.status != 'förslag'");
    if (status && STATUS.includes(status)) {
      where.push('l.status = ?');
      args.push(status);
    } else if (params.get('avslutade') !== '1') {
      where.push(`l.status NOT IN (${AVSLUTADE.map(() => '?').join(', ')})`);
      args.push(...AVSLUTADE);
    }
  }
  for (const key of ['agare', 'ort', 'kalla']) {
    const v = params.get(key);
    if (!v) continue;
    if (key === 'agare' && v === '-') where.push("(l.agare IS NULL OR l.agare = '')");
    else {
      where.push(`l.${key} = ?`);
      args.push(v.slice(0, 80));
    }
  }
  const q = (params.get('q') || '').trim().slice(0, 80);
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push("(l.foretag LIKE ? ESCAPE '\\' OR l.ort LIKE ? ESCAPE '\\' OR l.bransch LIKE ? ESCAPE '\\' OR l.epost LIKE ? ESCAPE '\\' OR l.telefon LIKE ? ESCAPE '\\')");
    args.push(like, like, like, like, like);
  }
  const sql = `SELECT ${LEAD_COLS}, ${SPARR_SQL} AS sparr_datum FROM leads l WHERE ${where.join(' AND ')} ORDER BY l.id LIMIT 1000`;
  const { results } = await db.prepare(sql).bind(...args).all();
  results.sort(sorter(params.get('sort'), todayStockholm()));
  const orter = (await db.prepare("SELECT DISTINCT ort FROM leads WHERE ort IS NOT NULL AND ort != '' ORDER BY ort COLLATE NOCASE").all()).results.map((r) => r.ort);
  const forslag = (await db.prepare("SELECT COUNT(*) AS n FROM leads WHERE status = 'förslag'").first('n')) || 0;
  return { leads: results, orter, antal_forslag: forslag };
}

export async function createLead(db, input, who) {
  const parsed = readLead(input);
  if (!parsed.ok) return fel(parsed.error);
  const v = { status: 'ej_kontaktad', kalla: 'annat', bolagsform: 'okänd', ...parsed.values };
  if (v.status !== 'ej_kontaktad' && v.status !== 'förslag') return fel('En ny lead börjar som ej kontaktad.');
  const n = norms(v);
  if (input.tillat_dublett !== true) {
    const dup = await findMatch(db, 'leads', n);
    if (dup) {
      const sp = await findMatch(db, 'sparr', n);
      const why = sp ? ` ${spärrFel(sp.datum)}` : '';
      return adminJson({ error: `Finns redan: ${dup.foretag}${dup.ort ? `, ${dup.ort}` : ''}.${why}`, dublett: { id: dup.id, foretag: dup.foretag } }, 409);
    }
  }
  const now = nowIso();
  const res = await db
    .prepare(
      `INSERT INTO leads (foretag, bolagsform, bransch, ort, telefon, epost, webb_social, kalla, tipsad_av, poang, agare, status, nasta_steg, nasta_datum, anteckning, namn_norm, ort_norm, tel_norm, epost_norm, skapad, uppdaterad)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(v.foretag, v.bolagsform, v.bransch ?? null, v.ort ?? null, v.telefon ?? null, v.epost ?? null, v.webb_social ?? null, v.kalla, v.tipsad_av ?? null, v.poang ?? null, v.agare ?? null, v.status, v.nasta_steg ?? null, v.nasta_datum ?? null, v.anteckning ?? null, n.namn_norm, n.ort_norm, n.tel_norm, n.epost_norm, now, now)
    .run();
  const id = res.meta.last_row_id;
  await eventStatement(db, { lead_id: id, typ: 'anteckning', text: 'Lead skapad', vem: who.namn, tid: now }).run();
  return adminJson({ lead: await getLead(db, id) }, 201);
}

export async function updateLead(db, id, input, who) {
  const lead = await getLead(db, id);
  if (!lead) return fel('Leaden finns inte.', 404);
  if (input.version && input.version !== lead.uppdaterad) return fel('Kortet har ändrats. Ladda om sidan innan du sparar.',409);
  const parsed = readLead(input, { partial: true });
  if (!parsed.ok) return fel(parsed.error);
  const v = parsed.values;
  const now = nowIso();
  const statements = [];
  if (v.status && v.status !== lead.status) {
    const change = await statusChange(db, { ...lead, ...v, status: lead.status }, v.status, { vem: who.namn, kanal: KANAL.includes(input.kanal) ? input.kanal : null, now });
    if (change.error) return fel(change.error, change.status);
    statements.push(...change.statements);
    if (AVSLUTADE.includes(v.status) && !('nasta_datum' in v)) v.nasta_datum = null;
  }
  const merged = { ...lead, ...v };
  const n = norms(merged);
  const cols = Object.keys(v);
  const sets = [...cols.map((c) => `${c} = ?`), 'namn_norm = ?', 'ort_norm = ?', 'tel_norm = ?', 'epost_norm = ?', 'uppdaterad = ?'];
  statements.unshift(db.prepare(`UPDATE leads SET ${sets.join(', ')} WHERE id = ?`).bind(...cols.map((c) => v[c]), n.namn_norm, n.ort_norm, n.tel_norm, n.epost_norm, now, id));
  await db.batch(statements);
  return adminJson({ lead: await getLead(db, id), handelser: await events(db, id) });
}

export async function showLead(db, id) {
  const lead = await getLead(db, id);
  if (!lead) return fel('Leaden finns inte.', 404);
  return adminJson({ lead, handelser: await events(db, id) });
}

// Snabbknapparna i detaljvyn.
const HANDLINGAR = {
  ringde: { typ: 'kontakt', kanal: 'ring' },
  kontaktad: { till: 'kontaktad' },
  svarat: { till: 'svarat' },
  vill_ha: { till: 'svarat', bygg: true }, // vill se ett gratis utkast: någon måste bygga det
  intervju: { till: 'intervju' },
  nej_tack: { till: 'nej_tack' },
  inte_aktuell: { till: 'inte_aktuell' },
  anteckning: { typ: 'anteckning' },
};

export async function leadAction(db, id, input, who) {
  const lead = await getLead(db, id);
  if (!lead) return fel('Leaden finns inte.', 404);
  const h = HANDLINGAR[input.handling];
  if (!h) return fel('Okänd handling.');
  if (input.kanal != null && input.kanal !== '' && !KANAL.includes(input.kanal)) return fel('Okänd kanal.');
  const kanal = input.kanal || h.kanal || null;
  const now = nowIso();
  const statements = [];
  const sets = ['uppdaterad = ?'];
  const args = [now];

  if (h.typ === 'anteckning') {
    const t = text(input.text, 1000);
    if (!t) return fel('Skriv en anteckning (högst 1 000 tecken).');
    statements.push(eventStatement(db, { lead_id: id, typ: 'anteckning', text: t, vem: who.namn, tid: now }));
  } else if (h.typ === 'kontakt') {
    if (lead.sparr_datum) return fel(spärrFel(lead.sparr_datum), 409);
    statements.push(eventStatement(db, { lead_id: id, typ: 'kontakt', kanal, text: 'Inget svar', vem: who.namn, tid: now }));
    sets.push('nasta_datum = ?');
    // Standard: om två vardagar. Snabbvalen ("i morgon", "om en vecka") skickar ett eget datum.
    if (input.nasta_datum != null && input.nasta_datum !== '' && !isDate(input.nasta_datum)) return fel('Datumet ska skrivas ÅÅÅÅ-MM-DD.');
    args.push(input.nasta_datum || addWeekdays(todayStockholm(), 2));
  } else {
    if (lead.status === h.till) return fel('Leaden har redan den statusen.');
    const change = await statusChange(db, lead, h.till, { vem: who.namn, kanal, now });
    if (change.error) return fel(change.error, change.status);
    statements.push(...change.statements);
    sets.push('status = ?');
    args.push(h.till);
    if (AVSLUTADE.includes(h.till)) sets.push('nasta_datum = NULL');
    // Den som svarat men saknar datum hade annars försvunnit ur både ringlistan och uppföljningen.
    else if (h.till === 'svarat' && (!lead.nasta_datum || lead.nasta_datum < todayStockholm())) {
      sets.push('nasta_datum = ?');
      args.push(addWeekdays(todayStockholm(), 2));
    }
  }
  if (h.bygg) {
    const senast = addWeekdays(todayStockholm(), 2);
    sets.push('nasta_steg = ?', 'agare = ?');
    args.push('Bygg utkastet och skicka länken', lead.agare || who.namn);
    statements.push(
      db
        .prepare("INSERT INTO uppgifter (titel, ansvarig, klart_senast, status, kalla, lead_id, skapad) VALUES (?, ?, ?, 'öppen', 'manuell', ?, ?)")
        .bind(`Bygg utkast till ${lead.foretag}`, (await teamNamn(db)).includes('Måns') ? 'Måns' : who.namn, senast, id, now),
    );
  }
  statements.unshift(db.prepare(`UPDATE leads SET ${sets.join(', ')} WHERE id = ?`).bind(...args, id));
  await db.batch(statements);
  return adminJson({ lead: await getLead(db, id), handelser: await events(db, id) });
}

// Byter status på en lead utifrån ett godkänt förslag (Idag). Samma regler som knapparna:
// händelsen loggas, nej tack läggs i spärren och spärrade kan inte sättas till kontaktad.
// extra = satser som ska köras i samma batch (till exempel att förslaget markeras godkänt).
// Ger { ok: true } eller { ok: false, error, status }.
export async function setLeadStatus(db, id, till, who, extra = []) {
  if (!STATUS.includes(till) || till === 'förslag') return { ok: false, error: 'Ogiltig status.', status: 400 };
  const lead = await getLead(db, id);
  if (!lead) return { ok: false, error: 'Leaden finns inte längre.', status: 404 };
  const now = nowIso();
  const change = await statusChange(db, lead, till, { vem: who.namn, now });
  if (change.error) return { ok: false, error: change.error, status: change.status };
  const clear = AVSLUTADE.includes(till) ? ', nasta_datum = NULL' : '';
  await db.batch([db.prepare(`UPDATE leads SET status = ?, uppdaterad = ?${clear} WHERE id = ?`).bind(till, now, id), ...change.statements, ...extra]);
  return { ok: true };
}
