// Import av leads från CSV (kalkylarken i Obsidian, exporterade som CSV). Först en förhandsvisning
// som visar vilka rader som blir nya, vilka som är dubbletter och vilka som matchar spärren.
// Sedan bekräftar man, och samma kontroll görs igen på servern innan något sparas.

import { fyllPoang } from './poang.js';
import { adminJson, fel, nowIso, norms, findMatch, normEmail, isDate, BOLAGSFORM, KALLA, STATUS } from './util.js';
import { readLead } from './leads.js';

export const MAX_CSV = 600_000;
export const MAX_ROWS = 2000;

// Tolkar CSV med komma eller semikolon, citattecken och radbrytningar i fält. Tar bort BOM.
export function parseCsv(input) {
  const src = String(input || '').replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] || '';
  const count = (ch) => {
    let n = 0;
    let quoted = false;
    for (const c of firstLine) {
      if (c === '"') quoted = !quoted;
      else if (c === ch && !quoted) n += 1;
    }
    return n;
  };
  const delim = count(';') > count(',') ? ';' : count('\t') > count(',') ? '\t' : ',';
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === delim) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  const clean = rows.map((r) => r.map((f) => f.trim())).filter((r) => r.some((f) => f !== ''));
  return { delim, headers: clean[0] || [], rows: clean.slice(1) };
}

// Rubriker i kalkylarken → fält. Jämförs utan stora bokstäver, mellanslag och tecken.
const SYNONYMS = {
  foretag: ['företag', 'foretag', 'företagsnamn', 'namn', 'firma', 'bolag', 'company', 'kund'],
  bolagsform: ['bolagsform', 'form', 'företagsform', 'typ'],
  bransch: ['bransch', 'kategori', 'verksamhet'],
  ort: ['ort', 'stad', 'kommun', 'plats', 'område'],
  telefon: ['telefon', 'tel', 'telefonnummer', 'mobil', 'nummer', 'tfn', 'phone'],
  epost: ['epost', 'e-post', 'mejl', 'mail', 'email', 'e-mail', 'mejladress', 'mailadress'],
  webb_social: ['webb', 'hemsida', 'webbplats', 'instagram', 'facebook', 'sociala medier', 'länk', 'url', 'webb social'],
  kalla: ['källa', 'kalla', 'lista'],
  tipsad_av: ['tipsad av', 'tips från', 'tipsare'],
  poang: ['poäng', 'poang', 'betyg', 'prio', 'prioritet'],
  agare: ['ägare', 'agare', 'ansvarig', 'vem'],
  status: ['status', 'läge'],
  nasta_steg: ['nästa steg', 'nasta steg', 'att göra'],
  nasta_datum: ['nästa datum', 'nasta datum', 'datum', 'följ upp', 'uppföljning'],
  anteckning: ['anteckning', 'anteckningar', 'kommentar', 'kommentarer', 'notering', 'övrigt'],
};
export const IMPORT_FIELDS = Object.keys(SYNONYMS);
const key = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function suggestMapping(headers) {
  const used = new Set();
  return headers.map((h) => {
    const k = key(h);
    for (const [field, words] of Object.entries(SYNONYMS)) {
      if (!used.has(field) && words.some((w) => key(w) === k)) {
        used.add(field);
        return field;
      }
    }
    return '';
  });
}

const STATUS_WORDS = {
  'ej kontaktad': 'ej_kontaktad', 'inte kontaktad': 'ej_kontaktad', ny: 'ej_kontaktad', '': 'ej_kontaktad',
  kontaktad: 'kontaktad', ringd: 'kontaktad', mejlad: 'kontaktad', svarat: 'svarat', svar: 'svarat',
  intervju: 'intervju', utkast: 'utkast', kund: 'kund', 'nej tack': 'nej_tack', nej: 'nej_tack',
  'inte aktuell': 'inte_aktuell', 'ej aktuell': 'inte_aktuell',
};
const KALLA_WORDS = { 'lista 1': 'lista1', 'lista 2': 'lista2', massa: 'mässa', tips: 'tips', tipsad: 'tips', agent: 'agent', annat: 'annat' };

function toDate(s) {
  const v = String(s || '').trim();
  if (isDate(v)) return v;
  const m = v.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (m) {
    const d = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (isDate(d)) return d;
  }
  return null;
}

// En CSV-rad → lead-fält med tillåtna värden. Okända värden blir standardvärden, inte fel.
export function rowToLead(row, mapping, defaults) {
  const raw = {};
  mapping.forEach((field, i) => {
    if (field && IMPORT_FIELDS.includes(field) && row[i] !== undefined && row[i] !== '') raw[field] = raw[field] ? `${raw[field]} ${row[i]}` : row[i];
  });
  const lead = {};
  for (const [k, v] of Object.entries(raw)) {
    const s = String(v).trim();
    if (k === 'bolagsform') {
      const up = s.toUpperCase().replace(/[^A-ZÅÄÖ]/g, '');
      lead.bolagsform = BOLAGSFORM.find((b) => b.toUpperCase() === up) || (/ENSKILD/.test(up) ? 'EF' : /AKTIEBOLAG/.test(up) ? 'AB' : /HANDELSBOLAG/.test(up) ? 'HB' : 'okänd');
    } else if (k === 'kalla') {
      const kk = key(s);
      lead.kalla = KALLA.includes(s) ? s : KALLA_WORDS[kk] || KALLA_WORDS[kk.replace(/ä/g, 'a')] || defaults.kalla;
    } else if (k === 'status') {
      const st = STATUS.includes(s) ? s : STATUS_WORDS[key(s)];
      lead.status = st && st !== 'förslag' ? st : 'ej_kontaktad';
    } else if (k === 'poang') {
      const n = Number(s.replace(',', '.'));
      lead.poang = Number.isFinite(n) ? Math.round(n) : null;
    } else if (k === 'nasta_datum') lead.nasta_datum = toDate(s);
    else lead[k] = s.slice(0, { foretag: 120, bransch: 80, ort: 80, telefon: 40, epost: 254, webb_social: 300, tipsad_av: 80, agare: 60, nasta_steg: 300, anteckning: 2000 }[k] || 300);
  }
  if (lead.epost && !normEmail(lead.epost)) {
    lead.anteckning = [lead.anteckning, `E-post i listan: ${lead.epost}`].filter(Boolean).join('\n').slice(0, 2000);
    delete lead.epost;
  }
  if (!lead.bolagsform && lead.foretag) {
    const m = lead.foretag.match(/\b(AB|HB|UF)\s*$/i);
    lead.bolagsform = m ? m[1].toUpperCase() : 'okänd';
  }
  lead.kalla = lead.kalla || defaults.kalla;
  lead.status = lead.status || 'ej_kontaktad';
  if (!lead.agare && defaults.agare) lead.agare = defaults.agare;
  return lead;
}

function readOptions(input) {
  if (typeof input.csv !== 'string' || !input.csv.trim()) return { error: 'Klistra in CSV-texten.' };
  if (input.csv.length > MAX_CSV) return { error: 'CSV-texten är för lång.' };
  const parsed = parseCsv(input.csv);
  if (!parsed.headers.length) return { error: 'Hittade inga kolumner.' };
  if (parsed.rows.length > MAX_ROWS) return { error: `Högst ${MAX_ROWS} rader åt gången.` };
  let mapping = suggestMapping(parsed.headers);
  if (Array.isArray(input.mapping)) {
    if (input.mapping.length !== parsed.headers.length) return { error: 'Kolumnerna stämmer inte. Förhandsvisa igen.' };
    if (input.mapping.some((f) => f !== '' && !IMPORT_FIELDS.includes(f))) return { error: 'Okänt fält i kolumnvalet.' };
    const picked = input.mapping.filter(Boolean);
    if (new Set(picked).size !== picked.length) return { error: 'Samma fält är valt för två kolumner.' };
    mapping = input.mapping;
  }
  if (!mapping.includes('foretag')) return { error: 'Välj vilken kolumn som är företaget.', parsed, mapping };
  const defaults = {
    kalla: KALLA.includes(input.kalla) ? input.kalla : 'lista1',
    agare: typeof input.agare === 'string' ? input.agare.trim().slice(0, 60) : '',
  };
  return { parsed, mapping, defaults };
}

// Delar upp raderna i nya, dubbletter, spärrade och ogiltiga.
async function classify(db, parsed, mapping, defaults) {
  const seen = { tel: new Map(), epost: new Map(), namn: new Map() };
  const out = [];
  for (const [i, row] of parsed.rows.entries()) {
    const lead = rowToLead(row, mapping, defaults);
    const check = readLead(lead);
    const n = norms(lead);
    const item = { rad: i + 2, lead, typ: 'ny', info: '' };
    if (!check.ok) {
      item.typ = 'ogiltig';
      item.info = check.error;
      out.push(item);
      continue;
    }
    const samma = (n.tel_norm && seen.tel.get(n.tel_norm)) || (n.epost_norm && seen.epost.get(n.epost_norm)) || (n.namn_norm && n.ort_norm && seen.namn.get(`${n.namn_norm}|${n.ort_norm}`));
    // Spärren först: den som har sagt nej tack ska synas som det, även om leaden finns kvar.
    const sp = samma ? null : await findMatch(db, 'sparr', n);
    const dup = samma || sp ? null : await findMatch(db, 'leads', n);
    if (samma) {
      item.typ = 'dublett';
      item.info = `Samma som rad ${samma} i filen`;
    } else if (sp) {
      item.typ = 'sparr';
      item.info = `Sa nej tack ${String(sp.datum).slice(0, 10)} – kontakta inte. Importeras inte.`;
    } else if (dup) {
      item.typ = 'dublett';
      item.info = `Finns redan: ${dup.foretag}${dup.ort ? `, ${dup.ort}` : ''}`;
    }
    if (item.typ !== 'dublett') {
      if (n.tel_norm) seen.tel.set(n.tel_norm, item.rad);
      if (n.epost_norm) seen.epost.set(n.epost_norm, item.rad);
      if (n.namn_norm && n.ort_norm) seen.namn.set(`${n.namn_norm}|${n.ort_norm}`, item.rad);
    }
    out.push(item);
  }
  return out;
}

const summary = (items) => ({
  ny: items.filter((x) => x.typ === 'ny').length,
  dublett: items.filter((x) => x.typ === 'dublett').length,
  sparr: items.filter((x) => x.typ === 'sparr').length,
  ogiltig: items.filter((x) => x.typ === 'ogiltig').length,
});

export async function importPreview(db, input) {
  const o = readOptions(input);
  if (o.error && !o.parsed) return fel(o.error);
  if (o.error) return adminJson({ error: o.error, rubriker: o.parsed.headers, mapping: o.mapping, falt: IMPORT_FIELDS, rader: [], summa: summary([]) }, 400);
  const items = await classify(db, o.parsed, o.mapping, o.defaults);
  return adminJson({ avgransare: o.parsed.delim, rubriker: o.parsed.headers, mapping: o.mapping, falt: IMPORT_FIELDS, rader: items, summa: summary(items) });
}

// Sparar bara nya rader. Dubbletter, spärrade och ogiltiga hoppas över.
export async function importCommit(db, input, who) {
  const o = readOptions(input);
  if (o.error) return fel(o.error);
  const items = await classify(db, o.parsed, o.mapping, o.defaults);
  const now = nowIso();
  const save = items.filter((x) => x.typ === 'ny');
  const statements = [];
  for (const { lead } of save) {
    const n = norms(lead);
    statements.push(
      db
        .prepare(
          `INSERT INTO leads (foretag, bolagsform, bransch, ort, telefon, epost, webb_social, kalla, tipsad_av, poang, agare, status, nasta_steg, nasta_datum, anteckning, namn_norm, ort_norm, tel_norm, epost_norm, skapad, uppdaterad)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(lead.foretag, lead.bolagsform, lead.bransch ?? null, lead.ort ?? null, lead.telefon ?? null, lead.epost ?? null, lead.webb_social ?? null, lead.kalla, lead.tipsad_av ?? null, lead.poang ?? null, lead.agare || null, lead.status, lead.nasta_steg ?? null, lead.nasta_datum ?? null, lead.anteckning ?? null, n.namn_norm, n.ort_norm, n.tel_norm, n.epost_norm, now, now),
      db.prepare("INSERT INTO lead_events (lead_id, typ, text, vem, tid) VALUES (last_insert_rowid(), 'anteckning', 'Importerad', ?, ?)").bind(who.namn, now),
    );
  }
  // Två satser per rad (lead och händelse). Delas i mindre batcher så att D1 inte slår i taket.
  for (let i = 0; i < statements.length; i += 50) await db.batch(statements.slice(i, i + 50));
  await fyllPoang(db);
  return adminJson({ sparade: save.length, summa: summary(items) });
}
