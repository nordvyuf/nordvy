import { pdf, bredd } from './pdf.js';

export function direktKvitto(p) {
  const nr = 'K-' + p.id;
  const belopp = (p.ore/100).toLocaleString('sv-SE',{minimumFractionDigits:2})+' kr';
  const o = [];
  const text = (x,y,text,storlek=11,fet=false)=>o.push({t:'text',x,y,text,storlek,fet});
  const linje = y=>o.push({t:'linje',x1:55,x2:540,y1:y,y2:y});
  text(55,777,'Nordvy UF',22,true);
  text(55,755,'nordvyuf.se',10);
  text(392,777,'KVITTO  '+nr,15,true);
  text(392,755,'Betalt  '+p.datum);
  linje(730);
  let y=690;
  const rad=(rubrik,varde)=>{
    text(55,y,rubrik,11,true);
    let s='';
    for(const c of String(varde).replace(/\s+/g,' ')){
      if(bredd(s+c,11)>345){text(190,y,s);s='';y-=16;}
      s+=c;
    }
    text(190,y,s);y-=32;
  };
  rad('Köpare',p.kund_namn);
  rad('E-post',p.kund_epost);
  rad('Avser',p.kvitto_text);
  rad('Betalningssätt',p.betalsatt);
  linje(y);y-=34;
  rad('Betalt',belopp);
  rad('Kvar att betala','0,00 kr');
  text(55,y-16,'Betalningen är mottagen. Ingen ytterligare betalning behövs.',12,true);
  text(55,76,'Nordvy UF  /  Ung Företagsamhet',10,true);
  text(55,58,'Ej momsregistrerat. Ingen moms har debiterats.',10);
  return {nr,belopp,filnamn:nr+'.pdf',pdf:pdf([o],{titel:'Kvitto '+nr+' - Nordvy UF'})};
}

export async function direktPost(db,id) {
  return db.prepare('SELECT * FROM intakter WHERE id=? AND struken IS NULL AND kund_id IS NOT NULL').bind(id).first();
}
