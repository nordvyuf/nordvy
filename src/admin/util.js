// Små hjälpfunktioner för adminsidans API: svar, indata, datum och normalisering.

export function adminJson(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

export const fel = (error, status = 400) => adminJson({ error }, status);

export const BOLAGSFORM = ['AB', 'HB', 'EF', 'UF', 'okänd'];
export const KALLA = ['lista1', 'lista2', 'mässa', 'tips', 'agent', 'annat'];
export const STATUS = ['förslag', 'ej_kontaktad', 'kontaktad', 'svarat', 'intervju', 'utkast', 'kund', 'nej_tack', 'inte_aktuell'];
export const KANAL = ['ring', 'besök', 'mejl', 'dm', 'mässa'];

// Teamets förnamn. Alla loggar in med samma konto, så var och en väljer vem den är i webbläsaren
// ("Vem är du?"). Namnen kan ändras i tabellen installningar (nyckeln team_namn, en JSON-lista).
export const TEAM_NAMN = ['Måns', 'Wille', 'Philip', 'Noah'];

export async function teamNamn(db) {
  try {
    const v = await db.prepare("SELECT varde FROM installningar WHERE nyckel = 'team_namn'").first('varde');
    const list = JSON.parse(v || 'null');
    if (Array.isArray(list) && list.length && list.every((n) => typeof n === 'string' && n.trim() && n.length <= 40)) return list.map((n) => n.trim());
  } catch {
    // ogiltig lista: använd standard
  }
  return TEAM_NAMN;
}

// Läser JSON-kroppen med en storleksgräns. Ger null vid fel.
export async function readBody(request, max = 64_000) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > max) return null;
  const text = await request.text();
  if (text.length > max) return null;
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

// Text från användaren: sträng, utan styrtecken, högst max tecken. Tom = null.
export function text(value, max) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const s = String(value)
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim();
  if (s.length > max) return undefined;
  return s || null;
}

// Svenska namn på fälten, till felmeddelanden.
const LABEL = {
  foretag: 'Företaget', bolagsform: 'Bolagsformen', bransch: 'Branschen', ort: 'Orten', telefon: 'Telefonnumret', epost: 'E-postadressen',
  webb_social: 'Webbadressen', kalla: 'Källan', tipsad_av: 'Tipsad av', poang: 'Poängen', agare: 'Ägaren', status: 'Statusen',
  url: 'Länken', omdomen: 'Omdömena', krok: 'Texten om förslaget', hej: 'Förnamnet', visar: 'Beskrivningen', fragor: 'Frågorna', tips: 'Tipset', tider: 'Ringtiderna', sms: 'Smstexten',
  nasta_steg: 'Nästa steg', faktura_adress: 'Fakturaadressen', sida: 'Kundsidans mapp', formular_epost: 'Formulärets e-post', nasta_datum: 'Nästa datum', anteckning: 'Anteckningen', namn: 'Namnet', paket: 'Paketet',
  adress_sida: 'Adressen till sidan', ansvarig: 'Ansvarig', betalt: 'Betalt', belopp: 'Beloppet', titel: 'Titeln', klart_senast: 'Datumet', veckomal: 'Veckomålet',
  steg: 'Steget', kontakt_namn: 'Kontaktpersonen', saknas: 'Det som saknas', auto: 'Automatiska mejl',
};

// Kontrollerar fälten i input enligt rules: { fält: maxlängd | [tillåtna värden] | { int: [min, max] } | 'date' | 'url' | 'email' }.
// 'email' sparas med små bokstäver.
// Bara fält som skickas med kontrolleras. Tillåtna värden får aldrig vara tomma.
// Ger { ok: true, values } eller { ok: false, error }.
export function readFields(input, rules) {
  const values = {};
  for (const [key, rule] of Object.entries(rules)) {
    if (!(key in input)) continue;
    const raw = input[key];
    const name = LABEL[key] || key;
    const empty = raw === null || raw === '';
    if (Array.isArray(rule)) {
      if (!rule.includes(raw)) return { ok: false, error: `${name} har ett ogiltigt värde.` };
      values[key] = raw;
    } else if (rule?.int) {
      const n = Number(raw);
      if (empty) values[key] = null;
      else if (typeof raw === 'boolean' || !Number.isInteger(n) || n < rule.int[0] || n > rule.int[1]) return { ok: false, error: `${name} ska vara ett heltal mellan ${rule.int[0]} och ${rule.int[1]}.` };
      else values[key] = n;
    } else if (rule === 'date') {
      if (empty) values[key] = null;
      else if (!isDate(raw)) return { ok: false, error: `${name} ska skrivas ÅÅÅÅ-MM-DD.` };
      else values[key] = raw;
    } else if (rule === 'url') {
      const v = text(raw, 300);
      if (v === undefined) return { ok: false, error: `${name} är för lång.` };
      if (v && !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s]*)?$/i.test(v)) return { ok: false, error: `${name} ska börja med https://.` };
      values[key] = v;
    } else if (rule === 'email') {
      const v = text(raw, 200);
      if (v === undefined) return { ok: false, error: `${name} är för lång.` };
      if (v && !normEmail(v)) return { ok: false, error: `${name} ser inte ut som en e-postadress.` };
      values[key] = v ? v.toLowerCase() : null;
    } else {
      const v = text(raw, rule);
      if (v === undefined) return { ok: false, error: `${name} är för lång (högst ${rule} tecken).` };
      values[key] = v;
    }
  }
  return { ok: true, values };
}

export function isDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export const nowIso = () => new Date().toISOString();

// Dagens datum i Sverige, YYYY-MM-DD.
export function todayStockholm(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

// Svenska helgdagar och aftnar då företag oftast har stängt (påskdagen med Butchers metod).
export function helgdag(date) {
  const [y, m, day] = date.split('-').map(Number);
  if (['01-01', '01-06', '05-01', '06-06', '12-24', '12-25', '12-26', '12-31'].includes(date.slice(5))) return true;
  const d = Date.UTC(y, m - 1, day);
  if (m === 6 && day >= 19 && day <= 25 && new Date(d).getUTCDay() === 5) return true; // midsommarafton
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - Math.floor(b / 4) - g + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const k = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * k + 114;
  const pask = Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  // Långfredag, annandag påsk och Kristi himmelsfärd.
  return [-2, 1, 39].includes(Math.round((d - pask) / 86_400_000));
}

// Lägger till n vardagar till ett datum. Helger och helgdagar hoppas över.
export function addWeekdays(date, n) {
  const d = new Date(`${date}T12:00:00Z`);
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6 && !helgdag(d.toISOString().slice(0, 10))) left -= 1;
  }
  return d.toISOString().slice(0, 10);
}

// Normalisering för dubbletter och spärren.
export function normEmail(s) {
  const e = String(s || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : '';
}

export function normPhone(s) {
  let d = String(s || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+46')) d = `0${d.slice(3)}`;
  else if (d.startsWith('0046')) d = `0${d.slice(4)}`;
  else if (d.startsWith('46') && d.length >= 11) d = `0${d.slice(2)}`;
  d = d.replace(/\D/g, '');
  return d.length >= 6 ? d : '';
}

export function normName(s) {
  return String(s || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/\b(aktiebolag|handelsbolag|ab|hb|uf|ef|enskild firma)\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function normOrt(s) {
  return String(s || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function norms(lead) {
  return {
    namn_norm: normName(lead.foretag) || null,
    ort_norm: normOrt(lead.ort) || null,
    tel_norm: normPhone(lead.telefon) || null,
    epost_norm: normEmail(lead.epost) || null,
  };
}

// Söker en matchande rad i tabellen (leads eller sparr): samma e-post, samma telefon, eller samma företag och ort.
export async function findMatch(db, table, n, { exceptId = null, phoneAndNameOnly = false } = {}) {
  const conds = [];
  const args = [];
  if (n.tel_norm) {
    conds.push('tel_norm = ?');
    args.push(n.tel_norm);
  }
  if (n.epost_norm && !phoneAndNameOnly) {
    conds.push('epost_norm = ?');
    args.push(n.epost_norm);
  }
  if (n.namn_norm && n.ort_norm) {
    conds.push('(namn_norm = ? AND ort_norm = ?)');
    args.push(n.namn_norm, n.ort_norm);
  }
  if (!conds.length) return null;
  let sql = `SELECT * FROM ${table} WHERE (${conds.join(' OR ')})`;
  if (exceptId !== null) {
    sql += ' AND id != ?';
    args.push(exceptId);
  }
  return db.prepare(`${sql} ORDER BY id LIMIT 1`).bind(...args).first();
}

// SQL som ger spärrdatumet för en lead (alias l), eller NULL.
export const SPARR_SQL = `(SELECT s.datum FROM sparr s WHERE (s.tel_norm IS NOT NULL AND s.tel_norm = l.tel_norm)
  OR (s.epost_norm IS NOT NULL AND s.epost_norm = l.epost_norm)
  OR (s.namn_norm IS NOT NULL AND s.ort_norm IS NOT NULL AND s.namn_norm = l.namn_norm AND s.ort_norm = l.ort_norm)
  ORDER BY s.datum LIMIT 1)`;

// Hur många millisekunder Sverige ligger före UTC vid tidpunkten t (1 eller 2 timmar).
function stockholmOffset(t) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Stockholm', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(t))
      .map((p) => [p.type, p.value]),
  );
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second) - Math.floor(t / 1000) * 1000;
}

// Midnatt svensk tid för ett datum (YYYY-MM-DD), som tidpunkt i UTC (ISO 8601).
export function stockholmMidnight(date) {
  const wall = Date.parse(`${date}T00:00:00Z`);
  let t = wall - stockholmOffset(wall);
  t = wall - stockholmOffset(t);
  return new Date(t).toISOString();
}

// Måndagen i den svenska vecka som datumet ligger i.
export function mondayOf(date) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export function addDays(date, n) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
