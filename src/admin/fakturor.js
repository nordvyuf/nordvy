// Fakturorna: löpnummer, kreditfakturor och betalstatus. PDF:en byggs i faktura-pdf.js, mejlen skickas av regelmotorn
// (regler.js och faktura-mejl.js). Inget raderas: ett fel rättas med en kreditfaktura, så att nummerserien
// NV-1001, NV-1002 … är hel. Testfakturor (testläget) har inget nummer och visas som T-<id>.
import { adminJson, fel, readFields, todayStockholm, addDays } from './util.js';

export const FORFALLO_DAGAR = 10;
export const fakturaNr = (f) => (f.nummer ? `NV-${f.nummer}` : `T-${f.id}`);

const RAD_SQL = `SELECT f.*, (SELECT CASE WHEN g.nummer IS NULL THEN 'T-' || g.id ELSE 'NV-' || g.nummer END FROM fakturor g WHERE g.id = f.krediterar_id) AS krediterar_nr FROM fakturor f`;
const tolka = (r) => (r ? { ...r, rader: JSON.parse(r.rader), nr: fakturaNr(r) } : null);

export async function hamtaFaktura(db, id) {
  return tolka(await db.prepare(`${RAD_SQL} WHERE f.id = ?`).bind(id).first());
}

// Numret räknas fram i samma INSERT (D1 kör en skrivning i taget), och UNIQUE på nummer stoppar dubbletter.
// Indexet faktura_period gör att en start- eller månadsfaktura inte skapas två gånger (då ger funktionen null).
export async function skapaFaktura(db, { kundId, typ, period = null, rader, test = false, krediterarId = null, who = null }, now = new Date()) {
  const belopp = rader.reduce((s, r) => s + r.belopp, 0);
  const datum = todayStockholm(now);
  const forfallo = typ === 'kredit' ? datum : addDays(datum, FORFALLO_DAGAR);
  const t = test ? 1 : 0;
  const res = await db
    .prepare(
      `INSERT INTO fakturor (nummer, test, kund_id, typ, period, rader, belopp, datum, forfallo, krediterar_id, kund_namn, kund_kontakt, kund_adress, kund_epost, skapad, skapad_av)
       SELECT CASE WHEN ? = 1 THEN NULL ELSE COALESCE((SELECT MAX(nummer) FROM fakturor), 1000) + 1 END,
              ?, k.id, ?, ?, ?, ?, ?, ?, ?, k.namn, k.kontakt_namn, k.faktura_adress, k.epost, ?, ?
       FROM kunder k WHERE k.id = ?
       ON CONFLICT DO NOTHING`,
    )
    .bind(t, t, typ, period, JSON.stringify(rader), belopp, datum, forfallo, krediterarId, now.toISOString(), who, kundId)
    .run();
  if (!res.meta.changes) return null;
  return hamtaFaktura(db, res.meta.last_row_id);
}

// Fakturan är betald. Startfakturan flyttar också kunden från Avtal godkänt till Betald.
export async function markeraBetald(db, fakturaId, datum, now = new Date()) {
  const tid = now.toISOString();
  const res = await db
    .prepare("UPDATE fakturor SET status = 'betald', betald_datum = ?, betald_tid = ? WHERE id = ? AND test = 0 AND status = 'obetald' AND typ != 'kredit'")
    .bind(datum, tid, fakturaId)
    .run();
  if (!res.meta.changes) return false;
  const f = await db.prepare('SELECT typ, kund_id FROM fakturor WHERE id = ?').bind(fakturaId).first();
  if (f.typ === 'start') {
    await db
      .prepare(
        `UPDATE kunder SET betalt = 'ja', uppdaterad = ?,
           steg_sedan = CASE WHEN steg = 'avtal_godkänt' THEN ? ELSE steg_sedan END,
           steg = CASE WHEN steg = 'avtal_godkänt' THEN 'betald' ELSE steg END
         WHERE id = ?`,
      )
      .bind(tid, tid, f.kund_id)
      .run();
  }
  return true;
}

export async function listFakturor(db, { status } = {}) {
  const where = status === 'obetald' ? "WHERE f.status = 'obetald' AND f.typ != 'kredit'" : '';
  const { results } = await db.prepare(`${RAD_SQL} ${where} ORDER BY f.id DESC LIMIT 300`).all();
  return adminJson({ fakturor: results.map(tolka) });
}

const NY = { kund_id: { int: [1, 1_000_000_000] }, text: 200, belopp: { int: [1, 1_000_000] } };

// En faktura för hand (Ekonomi → Ny faktura), till exempel en extra ändring. Alltid en riktig faktura med nummer.
export async function nyFaktura(db, input, who, now = new Date()) {
  const r = readFields(input, NY);
  if (!r.ok) return fel(r.error);
  const { kund_id: kundId, text, belopp } = r.values;
  if (!kundId || !text || !belopp) return fel('Fyll i kund, vad fakturan gäller och belopp.');
  const test = (await db.prepare("SELECT varde FROM installningar WHERE nyckel='auto_testlage'").first('varde')) !== 'av';
  if (input.test !== undefined && input.test !== test) return fel('Testläget har ändrats. Öppna formuläret igen.',409);
  const f = await skapaFaktura(db, { kundId, test, typ: 'ovrigt', rader: [{ text, belopp }], who: who?.namn ?? null }, now);
  if (!f) return fel('Kunden finns inte.', 404);
  return adminJson({ faktura: f }, 201);
}

// Kreditfaktura: samma rader med minusbelopp. Originalet markeras först, så att två tryck inte ger två krediter.
export async function krediteraFaktura(db, id, who, now = new Date()) {
  const f = await hamtaFaktura(db, id);
  if (!f) return fel('Fakturan finns inte.', 404);
  if (f.typ === 'kredit') return fel('En kreditfaktura kan inte krediteras.', 409);
  const testlage = (await db.prepare("SELECT varde FROM installningar WHERE nyckel='auto_testlage'").first('varde')) !== 'av';
  if (testlage !== Boolean(f.test)) return fel('Fakturan tillhör ett annat testläge. Ingen kreditering gjordes.',409);
  const upd = await db.prepare("UPDATE fakturor SET status = 'krediterad' WHERE id = ? AND status != 'krediterad'").bind(id).run();
  if (!upd.meta.changes) return fel('Fakturan är redan krediterad.', 409);
  const kredit = await skapaFaktura(
    db,
    { kundId: f.kund_id, typ: 'kredit', rader: f.rader.map((r) => ({ text: `Kredit: ${r.text}`, belopp: -r.belopp })), test: !!f.test, krediterarId: f.id, who: who?.namn ?? null },
    now,
  );
  return adminJson({ kredit, var_betald: f.status === 'betald' });
}

export async function betaldForHand(db,id,input,who,now=new Date()){
  const r=readFields(input,{datum:'date',belopp:{int:[1,1000000]}});
  if(!r.ok||!r.values.datum||r.values.datum>todayStockholm(now))return fel('Ange verkligt betalningsdatum.');
  const tid=now.toISOString();
  const [res]=await db.batch([
    db.prepare(`INSERT INTO betalningar(rad_nyckel,datum,belopp_ore,text,faktura_id,status,uppladdad,uppladdad_av)
      SELECT 'manuell-'||id,?,belopp*100,'Manuellt bekräftad betalning',id,'kopplad',?,?
      FROM fakturor WHERE id=? AND test=0 AND typ!='kredit' AND status='obetald' AND belopp=? AND datum<=?
      AND (SELECT varde FROM installningar WHERE nyckel='auto_testlage')='av' ON CONFLICT DO NOTHING`)
      .bind(r.values.datum,tid,who.namn,id,r.values.belopp,r.values.datum),
    db.prepare(`UPDATE fakturor SET status='betald',betald_datum=?,betald_tid=? WHERE id=? AND status='obetald'
      AND EXISTS(SELECT 1 FROM betalningar WHERE rad_nyckel='manuell-'||fakturor.id AND uppladdad=?)`).bind(r.values.datum,tid,id,tid),
    db.prepare(`UPDATE kunder SET betalt='ja',uppdaterad=?,steg_sedan=CASE WHEN steg='avtal_godkänt' THEN ? ELSE steg_sedan END,
      steg=CASE WHEN steg='avtal_godkänt' THEN 'betald' ELSE steg END
      WHERE id=(SELECT kund_id FROM fakturor WHERE id=? AND typ='start' AND status='betald' AND betald_tid=?)`).bind(tid,tid,id,tid)
  ]);
  return res.meta.changes?adminJson({ok:true}):fel('Kontrollera läge, datum, belopp och om fakturan redan är betald.',409);
}
