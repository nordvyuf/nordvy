// Uppgifter: mina, alla öppna och klara. Förslag från morgonagenten visas på Idag och godkänns där.
import { adminJson, fel, readFields, nowIso, teamNamn } from './util.js';

export const UPPGIFT_STATUS = ['förslag', 'öppen', 'klar', 'struken'];
const FIELDS = { titel: 200, ansvarig: 60, klart_senast: 'date', status: UPPGIFT_STATUS };
const COLS = 'u.id, u.titel, u.ansvarig, u.klart_senast, u.status, u.kalla, u.bradskande, u.kund_id, u.lead_id, u.skapad, u.klar_tid, k.namn AS kund_namn, l.foretag AS lead_foretag';
const FROM = 'FROM uppgifter u LEFT JOIN kunder k ON k.id = u.kund_id LEFT JOIN leads l ON l.id = u.lead_id';

const one = (db, id) => db.prepare(`SELECT ${COLS} ${FROM} WHERE u.id = ?`).bind(id).first();

export async function listUppgifter(db, params, who) {
  const vy = params.get('vy') || 'mina';
  let sql;
  const args = [];
  if (vy === 'klara') sql = `SELECT ${COLS} ${FROM} WHERE u.status = 'klar' ORDER BY u.klar_tid DESC LIMIT 100`;
  else if (vy === 'alla') sql = `SELECT ${COLS} ${FROM} WHERE u.status = 'öppen' ORDER BY u.klart_senast IS NULL, u.klart_senast, u.id`;
  else if (vy === 'mina') {
    sql = `SELECT ${COLS} ${FROM} WHERE u.status = 'öppen' AND u.ansvarig = ? ORDER BY u.klart_senast IS NULL, u.klart_senast, u.id`;
    args.push(who.namn);
  } else return fel('Okänd vy.');
  const { results } = await db.prepare(sql).bind(...args).all();
  if (vy !== 'mina') return adminJson({ uppgifter: results });
  // Uppgifter utan en person i teamet (till exempel "Nordvy") syntes förut inte för någon.
  const team = await teamNamn(db);
  const { results: oppna } = await db.prepare(`SELECT ${COLS} ${FROM} WHERE u.status = 'öppen' ORDER BY u.klart_senast IS NULL, u.klart_senast, u.id`).all();
  return adminJson({ uppgifter: results, gemensamma: oppna.filter((u) => u.ansvarig !== who.namn && !team.includes(u.ansvarig)) });
}

export async function createUppgift(db, input, who) {
  const r = readFields(input, FIELDS);
  if (!r.ok) return fel(r.error);
  const v = r.values;
  if (!v.titel) return fel('Skriv vad som ska göras.');
  const res = await db
    .prepare("INSERT INTO uppgifter (titel, ansvarig, klart_senast, status, kalla, skapad) VALUES (?, ?, ?, 'öppen', 'manuell', ?)")
    .bind(v.titel, 'ansvarig' in v ? v.ansvarig : who.namn, v.klart_senast ?? null, nowIso())
    .run();
  return adminJson({ uppgift: await one(db, res.meta.last_row_id) }, 201);
}

export async function updateUppgift(db, id, input) {
  const old = await one(db, id);
  if (!old) return fel('Uppgiften finns inte.', 404);
  const r = readFields(input, FIELDS);
  if (!r.ok) return fel(r.error);
  const v = r.values;
  if ('titel' in v && !v.titel) return fel('Uppgiften måste ha en titel.');
  if (v.status === 'förslag' && old.status !== 'förslag') return fel('En uppgift kan inte bli ett förslag igen.');
  if (v.status && v.status !== old.status) v.klar_tid = v.status === 'klar' ? nowIso() : null;
  const cols = Object.keys(v);
  if (!cols.length) return adminJson({ uppgift: old });
  await db
    .prepare(`UPDATE uppgifter SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`)
    .bind(...cols.map((c) => v[c]), id)
    .run();
  return adminJson({ uppgift: await one(db, id) });
}
