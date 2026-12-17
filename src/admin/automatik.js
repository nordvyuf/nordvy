// Huvudbrytaren, testläget och mejlloggen för kundflödets automatiska mejl.
import { adminJson, fel, readFields } from './util.js';
import { lasAutomatik } from './regler.js';

export async function getAutomatik(db, env) {
  const a = await lasAutomatik(db);
  return adminJson({ ...a, saknas:['FAKTURA_ADRESS','FAKTURA_KONTO','FAKTURA_SWISH'].filter(k=>!String(env[k]||'').trim()), resend: Boolean(env.RESEND_API_KEY && env.MAIL_FROM), testadress: Boolean(env.MAIL_TEST_TO) });
}

export async function setAutomatik(db, env, input) {
  const r = readFields(input, { utskick: ['pa', 'av'], testlage: ['pa', 'av'] });
  if (!r.ok) return fel(r.error);
  const satt = (nyckel, varde) =>
    db.prepare('INSERT INTO installningar (nyckel, varde) VALUES (?, ?) ON CONFLICT (nyckel) DO UPDATE SET varde = excluded.varde').bind(nyckel, varde);
  const andringar = [];
  if (r.values.utskick) andringar.push(satt('auto_utskick', r.values.utskick));
  if (r.values.testlage) andringar.push(satt('auto_testlage', r.values.testlage));
  if (andringar.length) await db.batch(andringar);
  return getAutomatik(db, env);
}

export async function listMejl(db, kundId) {
  const { results } = await db
    .prepare('SELECT id, nyckel, mall, till, amne, status, testlage, forsok, fel_text, skapad, skickad FROM mejl WHERE kund_id = ? ORDER BY id DESC')
    .bind(kundId)
    .all();
  return adminJson({ mejl: results });
}

// Mejl som gav upp efter tre försök. Visas på Idag.
export async function mejlFel(db) {
  const { results } = await db
    .prepare("SELECT m.id, m.kund_id, k.namn, m.mall, m.fel_text, m.forsok FROM mejl m JOIN kunder k ON k.id = m.kund_id WHERE m.status = 'gav_upp' ORDER BY m.id DESC LIMIT 20")
    .all();
  return results;
}

// "Försök igen": nästa cron-körning provar mejlet på nytt, tre nya försök.
export async function forsokIgen(db, id) {
  const rad = await db.prepare('SELECT id, status FROM mejl WHERE id = ?').bind(id).first();
  if (!rad) return fel('Mejlet finns inte.', 404);
  if (rad.status !== 'gav_upp' && rad.status !== 'fel') return fel('Mejlet behöver inte provas igen.', 409);
  await db.prepare("UPDATE mejl SET status = 'fel', forsok = 0 WHERE id = ?").bind(id).run();
  return adminJson({ ok: true });
}
