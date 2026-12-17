import { adminJson, fel, readFields, todayStockholm } from './util.js';

const kategorier = ['Programvara', 'Domän och drift', 'Marknadsföring', 'Material', 'Resor', 'Övrigt'];

const inkomster = ['Försäljning','Startavgift','Månadsavgift','Extra arbete','Övrigt'];

export async function kostnad(db, input, who, inkomst = false) {
  const r = readFields(input, { datum:'date', kategori:inkomst ? inkomster : kategorier, beskrivning:120, ore:{int:[1,100000000]} });
  if (!r.ok) return fel(r.error);
  const { datum, kategori, beskrivning, ore } = r.values;
  if (!datum || datum > todayStockholm() || !kategori || !beskrivning || !ore) return fel('Fyll i alla fält och välj ett datum senast idag.');
  if (inkomst && input.kund_id) {
    const k=await db.prepare("SELECT id,namn,epost,auto FROM kunder WHERE id=? AND steg!='avslutad'").bind(Number(input.kund_id)).first();
    if (!k?.epost || !['Swish','Banköverföring','Kort','Kontant'].includes(input.betalsatt)) return fel('Välj en kund med e-post och ett betalningssätt.');
    let auto=0;
    if(input.kvitto_auto===true){
      const mode=await db.prepare("SELECT varde FROM installningar WHERE nyckel='auto_testlage'").first('varde');
      const on=await db.prepare("SELECT varde FROM installningar WHERE nyckel='auto_utskick'").first('varde');
      if(!k.auto || on!=='pa' || input.test!==(mode!=='av') || input.epost!==k.epost) return fel('Utskicken eller mottagaren har ändrats. Öppna på nytt.',409);
      auto=mode==='av'?1:2;
    }
    const result=await db.prepare(`INSERT INTO intakter(datum,kategori,beskrivning,ore,skapad_av,skapad,kund_id,kund_namn,kund_epost,betalsatt,kvitto_text,kvitto_auto)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).bind(datum,kategori,beskrivning,ore,who.namn,new Date().toISOString(),k.id,k.namn,k.epost,input.betalsatt,beskrivning,auto).run();
    return adminJson({ok:true,id:result.meta.last_row_id},201);
  }
  await db.prepare(`INSERT INTO ${inkomst?'intakter':'kostnader'}(datum,kategori,beskrivning,ore,skapad_av,skapad) VALUES(?,?,?,?,?,?)`)
    .bind(datum,kategori,beskrivning,ore,who.namn,new Date().toISOString()).run();
  return adminJson({ok:true},201);
}

export async function stryk(db,id,who,inkomst = false) {
  const res = await db.prepare(`UPDATE ${inkomst?'intakter':'kostnader'} SET struken=?, struken_av=? WHERE id=? AND struken IS NULL`)
    .bind(new Date().toISOString(),who.namn,id).run();
  return res.meta.changes ? adminJson({ok:true}) : fel('Posten är redan struken eller saknas.',409);
}

// Faktura och kredit hör till sina respektive fakturadatum. Alla beräkningar görs i öre.
export async function resultat(db, datum, lista = false) {
  const manad = datum.slice(0,7);
  const period = i => new Date(Date.UTC(+manad.slice(0,4), +manad.slice(5)-1+i, 1)).toISOString().slice(0,7);
  const fran = period(-5)+'-01';
  const [f,k,a,b] = await db.batch([
    db.prepare(`SELECT substr(datum,1,7) m, sum(belopp)*100 ore FROM fakturor
      WHERE test=0 AND datum BETWEEN ? AND ? GROUP BY m`).bind(fran,datum),
    db.prepare(`SELECT substr(datum,1,7) m, sum(ore) ore FROM kostnader
      WHERE struken IS NULL AND datum BETWEEN ? AND ? GROUP BY m`).bind(fran,datum),
    db.prepare(`SELECT coalesce(sum(a.manadsavgift),0)*100 ore FROM kunder k
      JOIN avtal a ON a.id=(SELECT id FROM avtal WHERE kund_id=k.id AND status='godkänt' ORDER BY id DESC LIMIT 1)
      WHERE k.steg IN ('live','aktiv') AND k.live_sedan IS NOT NULL AND k.paket IN ('Bas','Premium')`),
    db.prepare(`SELECT substr(datum,1,7) m, sum(ore) ore FROM intakter
      WHERE struken IS NULL AND datum BETWEEN ? AND ? GROUP BY m`).bind(fran,datum),
  ]);
  const historik = Array.from({length:6},(_,i) => {
    const m = period(i-5);
    const intakt = (f.results.find(r=>r.m===m)?.ore ?? 0) + (b.results.find(r=>r.m===m)?.ore ?? 0);
    const kostnad = k.results.find(r=>r.m===m)?.ore ?? 0;
    return {m,intakt,kostnad,vinst:intakt-kostnad};
  });
  const intakt = a.results[0].ore;
  const underlag = historik.slice(2,5).filter(r=>r.kostnad>0);
  const snitt = underlag.length ? underlag.reduce((s,r)=>s+r.kostnad,0)/underlag.length : null;
  // Fördela avrundningen så att tremånaderssumman stämmer på öret.
  const prognos = [1,2,3].map(i=>{
    const kostnad = snitt === null ? null : Math.round(i*snitt)-Math.round((i-1)*snitt);
    return {m:period(i),intakt,kostnad,vinst:kostnad===null?null:intakt-kostnad};
  });
  const data = {datum,historik,prognos,underlag:underlag.length};
  if (lista) {
    data.kategorier = kategorier;
    data.inkomster = inkomster;
    data.intakter = (await db.prepare('SELECT id,datum,beskrivning,kategori,ore,kund_id,kvitto_auto FROM intakter WHERE struken IS NULL ORDER BY datum DESC,id DESC').all()).results;
    data.fakturor = (await db.prepare('SELECT datum,kund_namn beskrivning,typ,status,belopp*100 ore FROM fakturor WHERE test=0 ORDER BY datum DESC,id DESC').all()).results;
    data.poster = (await db.prepare('SELECT id,datum,beskrivning,kategori,ore FROM kostnader WHERE struken IS NULL ORDER BY datum DESC,id DESC').all()).results;
  }
  return data;
}
