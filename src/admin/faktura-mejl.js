// Fakturamejlen i regelmotorn. fakturaJobb ger vilka mejl som ska ut (nyckeln faktura-<id>, kvitto-<id>,
// paminn-faktura-<id>), och mejlTillagg ger mallvärden och PDF-bilagor till ett mejl, både första gången och vid omförsök.
// Kopian av avtalet (avtal-kopia-<id>) får avtalet som PDF.
import { direktKvitto, direktPost } from './direkt.js';
import { todayStockholm } from './util.js';
import { hamtaFaktura } from './fakturor.js';
import { fakturaPdf, avtalPdf } from './faktura-pdf.js';
import { svDatum } from './mallar.js';
import { rapportVarden } from './rapport.js';

const FONSTER = 2; // samma som för de andra reglerna: ett mejl gäller i två dagar
const PAMINN_DAG = 3; // dagar efter förfallodagen
const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;

// Hela dagar i Sverige från ett datum (ÅÅÅÅ-MM-DD) eller en tidpunkt (ISO) till nu.
function dagarSedan(fran, now) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(fran) ? fran : todayStockholm(new Date(fran));
  return Math.round((Date.parse(`${todayStockholm(now)}T12:00:00Z`) - Date.parse(`${d}T12:00:00Z`)) / 86_400_000);
}
const inom = (d, dag) => d >= dag && d <= dag + FONSTER;

export async function fakturaJobb(db, now, testlage) {
  const { results } = await db
    .prepare("SELECT id, kund_id, typ, test, status, skapad, betald_tid, forfallo FROM fakturor WHERE status = 'obetald' OR skapad >= ? OR betald_tid >= ? ORDER BY id")
    .bind(new Date(now.getTime() - 7 * 86_400_000).toISOString(), new Date(now.getTime() - 7 * 86_400_000).toISOString())
    .all();
  const jobb = [];
  for (const f of results) {
    if (Boolean(f.test) !== testlage) continue; // en testfaktura ska aldrig nå en riktig kund
    const lagg = (nyckel, mall) => jobb.push({ kund_id: f.kund_id, nyckel, mall });
    if (f.status === 'obetald' && inom(dagarSedan(f.skapad, now), 0)) lagg(`faktura-${f.id}`, f.typ === 'kredit' ? 'kreditfaktura' : 'faktura');
    if (f.status === 'betald' && f.betald_tid && inom(dagarSedan(f.betald_tid, now), 0)) lagg(`kvitto-${f.id}`, f.typ === 'start' ? 'kvitto-start' : 'kvitto');
    if (f.status === 'obetald' && f.typ !== 'kredit' && inom(dagarSedan(f.forfallo, now), PAMINN_DAG)) lagg(`paminn-faktura-${f.id}`, 'paminn-faktura');
  }
  const poster = await db.prepare('SELECT id,kund_id FROM intakter WHERE kvitto_auto=? AND struken IS NULL AND skapad>=?').bind(testlage?2:1,new Date(now.getTime()-7*86400000).toISOString()).all();
  for(const p of poster.results) jobb.push({kund_id:p.kund_id,nyckel:'direkt-'+p.id,mall:'direkt'});
  return jobb;
}

export async function mejlTillagg(env, kund, nyckel) {
  const db = env.ADMIN_DB;
  const direkt = /^direkt-(\d+)$/.exec(nyckel);
  if(direkt){
    const p=await direktPost(db,Number(direkt[1]));
    if(!p||p.kund_id!==kund.id||p.kund_epost!==kund.epost) throw new Error('Kontrollera kvittot och kundens e-post.');
    const k=direktKvitto(p);
    return {varden:{faktura_nr:k.nr,faktura_belopp:k.belopp,betalsatt:p.betalsatt,betald_datum:new Date(p.datum+'T12:00Z').toLocaleDateString('sv-SE',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}),faktura_vad:p.kvitto_text},
      bilagor:[{filnamn:k.filnamn,innehall:btoa(k.pdf)}]};
  }
  let m = /^(faktura|kvitto|paminn-faktura)-(\d+)$/.exec(nyckel);
  if (m) {
    const f = await hamtaFaktura(db, Number(m[2]));
    if (!f || f.kund_id !== kund.id) throw new Error(`Fakturan till ${nyckel} finns inte`);
    if (f.kund_epost && f.kund_epost!==kund.epost) throw new Error('Fakturans mottagare har ändrats.');
    if (m[1]==='kvitto' ? f.status!=='betald' : f.status!=='obetald') throw new Error('Fakturastatus har ändrats.');
    const varden = {
      faktura_nr: f.nr,
      faktura_belopp: kr(Math.abs(f.belopp)),
      forfallo: svDatum(f.forfallo),
      faktura_vad: f.rader.map((r) => r.text.charAt(0).toLowerCase() + r.text.slice(1)).join(', '),
      krediterar: f.krediterar_nr || '',
    };
    const bilagor = [{ filnamn: `${f.nr}.pdf`, innehall: btoa(fakturaPdf(f, env)) }];
    return { varden, bilagor };
  }
  m = /^avtal-kopia-(\d+)$/.exec(nyckel);
  if (m) {
    const a = await db.prepare('SELECT a.text, a.godkand_namn, a.godkand_tid, k.namn AS foretag FROM avtal a JOIN kunder k ON k.id = a.kund_id WHERE a.id = ? AND a.kund_id = ?').bind(Number(m[1]), kund.id).first();
    if (!a) throw new Error(`Avtalet till ${nyckel} finns inte`);
    return { varden: {}, bilagor: [{ filnamn: 'Avtal om hemsida.pdf', innehall: btoa(avtalPdf(a)) }] };
  }
  m = /^rapport-(\d{4}-\d{2})$/.exec(nyckel);
  if (m) return { varden: await rapportVarden(db, kund.id, m[1]), bilagor: [] };
  return { varden: {}, bilagor: [] };
}
