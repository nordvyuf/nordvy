import { adminJson, fel } from './util.js';
import { hamtaFaktura } from './fakturor.js';
import { direktPost } from './direkt.js';
import { mejlTillagg } from './faktura-mejl.js';
import { mallVarden, renderMall } from './mallar.js';
import { lasAutomatik, skickaEtt } from './regler.js';

export async function dokument(env,typ,id,action,input,fetchImpl=fetch) {
  const db=env.ADMIN_DB;
  const direkt=typ==='intakter';
  const p=direkt?await direktPost(db,id):await hamtaFaktura(db,id);
  if(!p||p.status==='krediterad')return fel('Underlaget är inte aktuellt.',409);
  const k=await db.prepare('SELECT * FROM kunder WHERE id=?').bind(p.kund_id).first();
  if(!k||k.steg==='avslutad'||!k.epost||k.epost!==p.kund_epost)return fel('Kontrollera kundens e-post och att den stämmer med underlaget.',409);
  const a=await lasAutomatik(db);
  const test=a.testlage==='pa';
  const mall=direkt?'direkt':p.status==='betald'?'kvitto':p.typ==='kredit'?'kreditfaktura':'faktura';
  const key=(direkt?'direkt':mall==='kvitto'?'kvitto':'faktura')+'-'+id;
  const log=await db.prepare('SELECT status,skickad FROM mejl WHERE kund_id=? AND nyckel=? AND testlage=?').bind(k.id,key,test?1:0).first();
  let extra;
  try {extra=await mejlTillagg(env,k,key);} catch(e){return fel(e.message,409);}
  const mail=renderMall(mall,{...mallVarden(k),...extra.varden});
  const file=extra.bilagor[0];
  if(action==='underlag')return new Response(atob(file.innehall),{headers:{'content-type':'application/pdf','content-disposition':'attachment; filename="'+file.filnamn+'"','cache-control':'no-store'}});
  if(action==='eml'){
    const base=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
    const chunks=s=>s.match(/.{1,76}/g).join('\r\n');
    const subject=Array.from(mail.amne).reduce((a,c,i)=>{
      if(i%14===0)a.push('');
      a[a.length-1]+=c;
      return a;
    },[]).map(s=>'=?UTF-8?B?'+base(s)+'?=').join('\r\n ');
    // Ett manuellt utkast ska aldrig förifylla en riktig mottagare i testläge.
    const to=test||p.test?'':k.epost;
    const eml=['X-Unsent: 1','To: '+to,'Subject: '+subject,'MIME-Version: 1.0',
      'Content-Type: multipart/mixed; boundary="nordvy-mixed"','','--nordvy-mixed',
      'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',chunks(base(mail.text)),
      '--nordvy-mixed','Content-Type: application/pdf; name="'+file.filnamn+'"',
      'Content-Disposition: attachment; filename="'+file.filnamn+'"','Content-Transfer-Encoding: base64','',
      chunks(file.innehall),'--nordvy-mixed--',''].join('\r\n');
    return new Response(eml,{headers:{'content-type':'message/rfc822','content-disposition':'attachment; filename="'+key+'.eml"','cache-control':'no-store'}});
  }
  const hinder=[];
  if(!direkt&&Boolean(p.test)!==test)hinder.push('Underlaget tillhör ett annat testläge.');
  if(!env.RESEND_API_KEY||!env.MAIL_FROM)hinder.push('Resend är inte anslutet.');
  if(test&&!env.MAIL_TEST_TO)hinder.push('Testadress saknas.');
  if(!k.auto||a.utskick!=='pa')hinder.push('Utskick är avstängda för kunden eller hela teamet.');
  if(log&&log.status!=='fel')hinder.push('Mejlstatus: '+log.status);
  const till=test?env.MAIL_TEST_TO||'Testadress saknas':k.epost;
  if(action==='utkast')return adminJson({...mail,till,test,key,hinder,fil:file.filnamn,kund:k.namn});
  if(hinder.length||input.key!==key||input.till!==till||input.test!==test)return fel(hinder.join(' ')||'Uppgifterna har ändrats. Öppna på nytt.',409);
  const result=await skickaEtt(env,k,key,mall,test,new Date(),fetchImpl);
  return result==='skickad'?adminJson({ok:true}):fel('Mejlet skickades inte igen. Kontrollera mejlloggen under Kunder.',409);
}
