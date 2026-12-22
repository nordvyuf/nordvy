// Regelmotorn för kundflödets automatiska mejl. Körs av cron var 30:e minut (src/worker.js, scheduled).
// En regel: "kunden har steg X sedan dag Y → skicka mall Z". Regeln gäller i FONSTER_DAGAR efter sin dag,
// så att en kund som slås på i efterhand inte får gamla mejl. Tabellen mejl har UNIQUE (kund_id, nyckel, testlage),
// så samma mejl skickas aldrig två gånger. Steg 2 och 3 (avtal, fakturor) lägger till regler här.
import { todayStockholm } from './util.js';
import { renderMall, mallVarden } from './mallar.js';
import { skickaResend } from './mejl.js';
import { skapaAutomatiskaFakturor } from './fakturor-auto.js';
import { fakturaJobb, mejlTillagg } from './faktura-mejl.js';
import { rapportJobb } from './rapport.js';

// fran: 'steg' räknar från steg_sedan, 'live' från live_sedan, 'godkant' från när avtalet godkändes.
export const REGLER = [
  { id: 'tack-intervju', steg: ['intervju'], dag: 0, mall: 'tack-intervju', fran: 'steg' },
  { id: 'paminn-material-1', steg: ['väntar_material'], dag: 3, mall: 'paminn-material', fran: 'steg' },
  { id: 'paminn-material-2', steg: ['väntar_material'], dag: 7, mall: 'paminn-material', fran: 'steg' },
  { id: 'guide-konton', steg: ['avtal_godkänt'], dag: 0, mall: 'guide-konton', fran: 'steg', paket: ['Premium'] },
  { id: 'live', steg: ['live'], dag: 0, mall: 'live', fran: 'live' },
  { id: 'omdome', steg: ['live', 'aktiv'], dag: 14, mall: 'omdome', fran: 'live' },
  // Avtalet (steg 2). kraver: fältet måste finnas på kundraden. nyckel: ett mejl per avtalsversion.
  { id: 'avtal', steg: ['avtal_skickat'], dag: 0, mall: 'avtal', fran: 'steg', kraver: 'avtal_token', nyckel: (k) => `avtal-${k.avtal_id}` },
  { id: 'paminn-avtal', steg: ['avtal_skickat'], dag: 3, mall: 'paminn-avtal', fran: 'steg', kraver: 'avtal_token', nyckel: (k) => `paminn-avtal-${k.avtal_id}` },
  { id: 'avtal-kopia', steg: ['avtal_godkänt', 'betald', 'bygg'], dag: 0, mall: 'avtal-kopia', fran: 'godkant', kraver: 'avtal_godkant_id', nyckel: (k) => `avtal-kopia-${k.avtal_godkant_id}` },
];

const FONSTER_DAGAR = 2;
const MAX_FORSOK = 3;
const MAX_PER_KORNING = 20;
const FRAN_TIMME = 8;
const TILL_TIMME = 20;
const FAST_MS = 60 * 60 * 1000; // en rad som stått i "skickar" i en timme räknas som misslyckad

// Hela kalenderdagar i Sverige mellan en tidpunkt och nu.
export function dagarSedan(iso, now) {
  const a = todayStockholm(new Date(iso));
  const b = todayStockholm(now);
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

export function iSandfonster(now) {
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Stockholm', hour: '2-digit', hourCycle: 'h23' }).format(now));
  return h >= FRAN_TIMME && h < TILL_TIMME;
}

export function forfallnaRegler(kund, now) {
  return REGLER.filter((r) => {
    if (!r.steg.includes(kund.steg)) return false;
    if (r.paket && !r.paket.includes(kund.paket)) return false;
    if (r.kraver && !kund[r.kraver]) return false;
    const fran = { steg: kund.steg_sedan, live: kund.live_sedan, godkant: kund.godkand_tid }[r.fran];
    if (!fran) return false;
    const d = dagarSedan(fran, now);
    return d >= r.dag && d <= r.dag + FONSTER_DAGAR;
  });
}

export async function lasAutomatik(db) {
  const { results } = await db.prepare("SELECT nyckel, varde FROM installningar WHERE nyckel IN ('auto_utskick', 'auto_testlage')").all();
  const m = Object.fromEntries(results.map((r) => [r.nyckel, r.varde]));
  return { utskick: m.auto_utskick === 'pa' ? 'pa' : 'av', testlage: m.auto_testlage === 'av' ? 'av' : 'pa' };
}

// Går mejlen till den här kunden i väg av sig själva? Bara när allt är påslaget och inkopplat.
export async function mejlGar(db, env, kundAuto) {
  const a = await lasAutomatik(db);
  return Boolean(kundAuto && a.utskick === 'pa' && a.testlage === 'av' && env.RESEND_API_KEY && env.MAIL_FROM);
}

// Skickar ett mejl (eller provar igen) och loggar resultatet. Ger 'skickad', 'fel', 'gav_upp' eller 'klar' (redan hanterat).
export async function skickaEtt(env, kund, nyckel, mallId, testlage, now, fetchImpl) {
  const db = env.ADMIN_DB;
  const tid = now.toISOString();
  const rad = await db.prepare('SELECT id, status, forsok, skapad FROM mejl WHERE kund_id = ? AND nyckel = ? AND testlage = ?').bind(kund.id, nyckel, testlage ? 1 : 0).first();
  if (rad && (rad.status === 'skickad' || rad.status === 'gav_upp')) return 'klar';
  if (rad && rad.status === 'skickar' && now.getTime() - Date.parse(rad.skapad) < FAST_MS) return 'klar';
  let id = rad?.id;
  if (!rad) {
    const res = await db
      .prepare("INSERT INTO mejl (kund_id, nyckel, mall, status, testlage, skapad) VALUES (?, ?, ?, 'skickar', ?, ?) ON CONFLICT (kund_id, nyckel, testlage) DO NOTHING")
      .bind(kund.id, nyckel, mallId, testlage ? 1 : 0, tid)
      .run();
    if (!res.meta.changes) return 'klar';
    id = res.meta.last_row_id;
  }
  if (rad) {
    const lock=await db.prepare("UPDATE mejl SET status='skickar',skapad=? WHERE id=? AND status=? AND skapad=?").bind(tid,id,rad.status,rad.skapad).run();
    if(!lock.meta.changes)return 'klar';
  }
  const forsok = (rad?.forsok || 0) + 1;
  let utfall;
  let till = null;
  let amne = null;
  try {
    const tillagg = await mejlTillagg(env, kund, nyckel);
    const m = renderMall(mallId, { ...mallVarden(kund), ...tillagg.varden, ...(testlage ? { avtal_lank: '[Testläge – ingen aktiv avtalslänk]' } : {}) });
    till = testlage ? env.MAIL_TEST_TO : kund.epost;
    if (!till) throw new Error('MAIL_TEST_TO saknas, och testläget är på');
    amne = testlage ? `[TEST till ${kund.epost}] ${m.amne}` : m.amne;
    utfall = await skickaResend(env, { till, amne, text: m.text, nyckel: `nordvy-${testlage ? 'test-' : ''}${kund.id}-${nyckel}`, bilagor: tillagg.bilagor }, fetchImpl);
  } catch (error) {
    utfall = { ok: false, error: String(error?.message || error).slice(0, 200) };
  }
  if (utfall.ok) {
    await db
      .prepare("UPDATE mejl SET status = 'skickad', till = ?, amne = ?, resend_id = ?, forsok = ?, testlage = ?, fel_text = NULL, skickad = ? WHERE id = ?")
      .bind(till, amne, utfall.id, forsok, testlage ? 1 : 0, tid, id)
      .run();
    return 'skickad';
  }
  const status = forsok >= MAX_FORSOK ? 'gav_upp' : 'fel';
  await db.prepare('UPDATE mejl SET status = ?, forsok = ?, fel_text = ? WHERE id = ?').bind(status, forsok, utfall.error, id).run();
  console.warn('kundflöde: mejl misslyckades', JSON.stringify({ kund: kund.id, nyckel, forsok, error: utfall.error }));
  return status;
}

// Kunderna med det senaste skickade och det senaste godkända avtalet, för avtalsreglerna och mallarna.
const KUND_SQL = `SELECT k.*,
  (SELECT a.id FROM avtal a WHERE a.kund_id = k.id AND a.status = 'skickat' ORDER BY a.id DESC LIMIT 1) AS avtal_id,
  (SELECT a.token FROM avtal a WHERE a.kund_id = k.id AND a.status = 'skickat' ORDER BY a.id DESC LIMIT 1) AS avtal_token,
  (SELECT a.id FROM avtal a WHERE a.kund_id = k.id AND a.status = 'godkänt' ORDER BY a.id DESC LIMIT 1) AS avtal_godkant_id,
  (SELECT a.text FROM avtal a WHERE a.kund_id = k.id AND a.status = 'godkänt' ORDER BY a.id DESC LIMIT 1) AS avtal_text_godkand,
  (SELECT a.godkand_namn FROM avtal a WHERE a.kund_id = k.id AND a.status = 'godkänt' ORDER BY a.id DESC LIMIT 1) AS godkand_namn,
  (SELECT a.godkand_tid FROM avtal a WHERE a.kund_id = k.id AND a.status = 'godkänt' ORDER BY a.id DESC LIMIT 1) AS godkand_tid
FROM kunder k WHERE k.auto = 1 AND k.steg != 'avslutad' AND k.epost IS NOT NULL AND k.epost != '' ORDER BY k.id`;

export async function korRegler(env, now = new Date(), fetchImpl = fetch) {
  const db = env.ADMIN_DB;
  if (!db) return { ok: false, reason: 'no_db' };
  const { utskick, testlage } = await lasAutomatik(db);
  if (utskick !== 'pa') return { ok: true, skickade: 0, fel: 0, av: true };
  if (!iSandfonster(now)) return { ok: true, skickade: 0, fel: 0, utanfor: true };
  // Fakturor som ska skapas nu (startfaktura, månadsfaktura) och Live → Aktiv. Se fakturor-auto.js.
  await skapaAutomatiskaFakturor(db, now, { testlage });

  const kunder = (await db.prepare(KUND_SQL).all()).results;
  const perId = new Map(kunder.map((k) => [k.id, k]));
  const jobb = [];
  const sett = new Set(); // ett försök per kund och mejl och körning
  const lagg = (kund, nyckel, mall) => {
    const k = `${kund.id}:${nyckel}`;
    if (sett.has(k)) return;
    sett.add(k);
    jobb.push({ kund, nyckel, mall });
  };
  // Först omförsök (fel, eller fastnat i "skickar"), sedan nya mejl.
  const fastGrans = new Date(now.getTime() - FAST_MS).toISOString();
  const omforsok = (await db.prepare("SELECT kund_id, nyckel, mall FROM mejl WHERE testlage = ? AND (status = 'fel' OR (status = 'skickar' AND skapad < ?)) ORDER BY id").bind(testlage === 'pa' ? 1 : 0, fastGrans).all()).results;
  for (const r of omforsok) if (perId.has(r.kund_id)) lagg(perId.get(r.kund_id), r.nyckel, r.mall);
  for (const k of kunder) for (const r of forfallnaRegler(k, now)) lagg(k, r.nyckel ? r.nyckel(k) : r.id, r.mall);
  for (const j of await fakturaJobb(db, now, testlage === 'pa')) if (perId.has(j.kund_id)) lagg(perId.get(j.kund_id), j.nyckel, j.mall);
  // Månadsrapporten den 1:a (se rapport.js).
  for (const j of await rapportJobb(db, now)) if (perId.has(j.kund_id)) lagg(perId.get(j.kund_id), j.nyckel, j.mall);

  let skickade = 0;
  let fel = 0;
  for (const j of jobb) {
    if (skickade + fel >= MAX_PER_KORNING) break;
    const s = await skickaEtt(env, j.kund, j.nyckel, j.mall, testlage === 'pa', now, fetchImpl);
    if (s === 'skickad') skickade += 1;
    else if (s === 'fel' || s === 'gav_upp') fel += 1;
  }
  return { ok: true, skickade, fel };
}
