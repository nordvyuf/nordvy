// Små hjälpfunktioner för adminsidans API: svar, indata, datum och normalisering.

export function adminJson(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

export const fel = (error, status = 400) => adminJson({ error }, status);

export const BOLAGSFORM = ['AB', 'HB', 'EF', 'UF', 'okänd'];
export const KALLA = ['lista1', 'lista2', 'mässa', 'tips', 'agent', 'annat'];
export const STATUS = ['förslag', 'ej_kontaktad', 'kontaktad', 'svarat', 'intervju', 'utkast', 'kund', 'nej_tack', 'inte_aktuell'];
export const KANAL = ['ring', 'besök', 'mejl', 'dm', 'mässa'];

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

// Lägger till n vardagar (mån–fre) till ett datum. Helgdagar räknas inte bort.
export function addWeekdays(date, n) {
  const d = new Date(`${date}T12:00:00Z`);
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) left -= 1;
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
