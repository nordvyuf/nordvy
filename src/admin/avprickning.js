// Avprickning: kontoutdraget (CSV från banken) laddas upp på Ekonomi. En insättning med fakturans nummer (NV-1001)
// och rätt belopp markerar fakturan som betald. Allt annat hamnar i "Att granska", där en människa kopplar eller
// ignorerar raden. Kolumnerna hittas på namn (Bokföringsdag eller Datum, Belopp, Referens, Beskrivning, Meddelande …),
// eftersom formatet inte är verifierat mot en riktig export än. Samma rad läses aldrig in två gånger (rad_nyckel).
import { adminJson, fel, readFields } from './util.js';
import { parseCsv } from './import.js';
import { markeraBetald, fakturaNr } from './fakturor.js';

export const MAX_UTDRAG = 600_000;
const MAX_RADER = 3000;
const REF = /NV[\s-]?(\d{4,6})/i;

export function tillOre(s) {
  let t = String(s ?? '').replace(/[\s ]/g, '').replace(/kr$/i, '');
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(/,/g, '');
  if (!/^[-+]?\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}

function tillDatum(s) {
  const t = String(s ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  if (/^\d{8}$/.test(t)) return `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6)}`;
  return null;
}

export function lasKontoutdrag(input) {
  const rader = String(input || '').replace(/^﻿/, '').split(/\r?\n/);
  // Rubrikraden är den första som har en kolumn som heter Belopp. Swedbank har en rad med period före.
  const start = rader.findIndex((r) => /(^|[",;\t])\s*belopp\s*("|[,;\t]|$)/i.test(r));
  if (start < 0) return { ok: false, error: 'Hittar ingen kolumn som heter Belopp. Är det kontoutdraget som CSV?' };
  const { headers, rows } = parseCsv(rader.slice(start).join('\n'));
  const namn = headers.map((h) => h.toLowerCase());
  const iBelopp = namn.findIndex((h) => h.startsWith('belopp'));
  const iDatum = ['bokföringsdag', 'bokföringsdatum', 'transaktionsdag', 'datum'].map((n) => namn.indexOf(n)).find((i) => i >= 0) ?? -1;
  const iText = namn.map((h, i) => (/referens|beskrivning|meddelande|^text|mottagare|avsändare|namn/.test(h) ? i : -1)).filter((i) => i >= 0);
  if (iDatum < 0) return { ok: false, error: 'Hittar ingen datumkolumn (Bokföringsdag eller Datum).' };
  const sett = new Map();
  const ut = [];
  let ogiltiga = 0;
  for (const r of rows.slice(0, MAX_RADER)) {
    const ore = tillOre(r[iBelopp]);
    const datum = tillDatum(r[iDatum]);
    if (ore === null || !datum) {
      ogiltiga += 1;
      continue;
    }
    if (ore <= 0) continue; // utbetalningar
    const text = iText.map((i) => String(r[i] ?? '').trim()).filter(Boolean).join(' ').slice(0, 300);
    const bas = `${datum}|${ore}|${text}`;
    const n = (sett.get(bas) || 0) + 1; // två likadana rader i samma fil är två betalningar
    sett.set(bas, n);
    ut.push({ datum, ore, text, nyckel: `${bas}|${n}` });
  }
  return { ok: true, rader: ut, ogiltiga };
}

export function matcha(rad, obetalda) {
  const m = REF.exec(rad.text);
  const ref = m ? obetalda.find((f) => f.nummer === Number(m[1])) : null;
  if (ref && ref.belopp * 100 === rad.ore) return { status: 'kopplad', faktura: ref };
  const sammaBelopp = obetalda.filter((f) => f.belopp * 100 === rad.ore);
  return { status: 'granska', forslag: ref || (sammaBelopp.length === 1 ? sammaBelopp[0] : null) };
}

// Bara riktiga fakturor (inte testfakturor eller kreditfakturor) kan betalas via kontoutdraget.
async function obetaldaFakturor(db) {
  return (await db.prepare("SELECT id, nummer, belopp, kund_namn FROM fakturor WHERE status = 'obetald' AND test = 0 AND typ != 'kredit' AND nummer IS NOT NULL ORDER BY nummer").all()).results;
}
const kort = (f) => ({ id: f.id, nr: fakturaNr(f), kund: f.kund_namn, belopp: f.belopp });

export async function laddaUppKontoutdrag(db, input, who, now = new Date()) {
  const text = typeof input?.text === 'string' ? input.text : '';
  if (!text.trim() || text.length > MAX_UTDRAG) return fel('Välj kontoutdraget som CSV (högst 600 kB).');
  const l = lasKontoutdrag(text);
  if (!l.ok) return fel(l.error);
  const obetalda = await obetaldaFakturor(db);
  const tid = now.toISOString();
  const res = { nya: 0, kopplade: 0, granska: 0, dubbletter: 0, ogiltiga: l.ogiltiga };
  for (const rad of l.rader) {
    const m = matcha(rad, obetalda);
    const ins = await db
      .prepare('INSERT INTO betalningar (rad_nyckel, datum, belopp_ore, text, faktura_id, status, uppladdad, uppladdad_av) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (rad_nyckel) DO NOTHING')
      .bind(rad.nyckel, rad.datum, rad.ore, rad.text, m.faktura?.id ?? null, m.status, tid, who?.namn ?? null)
      .run();
    if (!ins.meta.changes) {
      res.dubbletter += 1;
      continue;
    }
    res.nya += 1;
    if (m.status === 'kopplad' && (await markeraBetald(db, m.faktura.id, rad.datum, now))) {
      res.kopplade += 1;
      obetalda.splice(obetalda.indexOf(m.faktura), 1);
    } else {
      if (m.status === 'kopplad') await db.prepare("UPDATE betalningar SET status = 'granska', faktura_id = NULL WHERE id = ?").bind(ins.meta.last_row_id).run();
      res.granska += 1;
    }
  }
  return adminJson(res);
}

export async function listBetalningar(db) {
  const { results } = await db.prepare("SELECT id, datum, belopp_ore, text, uppladdad FROM betalningar WHERE status = 'granska' ORDER BY datum, id LIMIT 200").all();
  const obetalda = await obetaldaFakturor(db);
  return adminJson({
    granska: results.map((b) => {
      const r = matcha({ text: b.text, ore: b.belopp_ore }, obetalda);
      const f = r.faktura || r.forslag;
      return { ...b, forslag: f ? kort(f) : null };
    }),
    obetalda: obetalda.map(kort),
  });
}

export async function kopplaBetalning(db, id, input, now = new Date()) {
  const r = readFields(input || {}, { faktura_id: { int: [1, 1_000_000_000] } });
  if (!r.ok || !r.values.faktura_id) return fel('Välj fakturan som betalningen hör till.');
  const b = await db.prepare('SELECT id, datum, status FROM betalningar WHERE id = ?').bind(id).first();
  if (!b) return fel('Betalningen finns inte.', 404);
  if (b.status !== 'granska') return fel('Betalningen är redan hanterad.', 409);
  if (!(await markeraBetald(db, r.values.faktura_id, b.datum, now))) return fel('Fakturan är redan betald, krediterad eller finns inte.', 409);
  await db.prepare("UPDATE betalningar SET status = 'kopplad', faktura_id = ? WHERE id = ?").bind(r.values.faktura_id, id).run();
  return adminJson({ ok: true });
}

export async function ignoreraBetalning(db, id) {
  const res = await db.prepare("UPDATE betalningar SET status = 'ignorerad' WHERE id = ? AND status = 'granska'").bind(id).run();
  return res.meta.changes ? adminJson({ ok: true }) : fel('Betalningen finns inte eller är redan hanterad.', 409);
}
