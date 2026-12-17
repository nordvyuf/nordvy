import { adminJson, fel, readFields, teamNamn, todayStockholm, stockholmMidnight, SPARR_SQL } from './util.js';

const giltig = m => typeof m === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(m);
export async function sparaMal(db, input) {
  const r = readFields(input,{namn:await teamNamn(db),kronor:{int:[1,100000000]},antal:{int:[1,100000]}});
  if (!r.ok) return fel(r.error);
  const {namn,kronor,antal} = r.values;
  if (!giltig(input.manad) || !namn || kronor===undefined || antal===undefined) return fel('Välj månad, säljare och mål.');
  await db.prepare(`INSERT INTO saljmal(manad,namn,kronor,antal) VALUES(?,?,?,?)
    ON CONFLICT(manad,namn) DO UPDATE SET kronor=excluded.kronor,antal=excluded.antal`)
    .bind(input.manad,namn,kronor,antal).run();
  return adminJson({ok:true});
}

export async function pipeline(db, manad, datum=todayStockholm()) {
  manad ??= datum.slice(0,7);
  if (!giltig(manad)) return fel('Välj en giltig månad.');
  const nasta = new Date(Date.UTC(+manad.slice(0,4),+manad.slice(5),1)).toISOString().slice(0,10);
  const [leads,mal,utfall] = await db.batch([
    db.prepare(`SELECT l.id,l.foretag,l.agare,l.status,l.affarsvarde,l.chans,l.avslutsdatum,l.nasta_steg,l.nasta_datum,l.uppdaterad
      FROM leads l WHERE l.status IN ('ej_kontaktad','kontaktad','svarat','intervju','utkast')
      AND ${SPARR_SQL} IS NULL ORDER BY l.nasta_datum IS NULL,l.nasta_datum,l.affarsvarde DESC,l.id`),
    db.prepare('SELECT namn,kronor,antal FROM saljmal WHERE manad=?').bind(manad),
    db.prepare(`WITH sista AS (
      SELECT saljare,ordervarde,till,fran,
       row_number() OVER (PARTITION BY coalesce(lead_id,-id) ORDER BY tid DESC,id DESC) AS nr
      FROM lead_events WHERE typ='status' AND tid>=? AND tid<?)
      SELECT saljare, count(*) AS avgjorda, count(*) FILTER(WHERE till='kund') AS vunna,
        coalesce(sum(ordervarde) FILTER(WHERE till='kund'),0) AS varde,
        count(*) FILTER(WHERE till='kund' AND ordervarde IS NULL) AS saknas
      FROM sista WHERE nr=1 AND till IN ('kund','nej_tack','inte_aktuell') AND coalesce(fran,'')!='förslag'
      GROUP BY saljare`).bind(stockholmMidnight(manad+'-01'),stockholmMidnight(nasta)),
  ]);
  return adminJson({datum,manad,leads:leads.results,mal:mal.results,utfall:utfall.results});
}
