import {api,h,set,toast} from './admin.js';

export async function preview(kind,id){
  const path=kind+'/'+id+'/';
  try {
    const m=await api(path+'utkast');
    const close=()=>dlg.close();
    const status=h('p',{class:'muted',role:'status'},m.hinder.join(' '));
    const send=h('button',{class:'primary',disabled:m.hinder.length>0,onclick:async()=>{
      if(!confirm('Skicka '+m.fil+' till '+m.till+'?'))return;
      send.disabled=true;
      try{
        await api(path+'skicka',{method:'POST',body:{key:m.key,till:m.till,test:m.test}});
        status.textContent='Mejlet är överlämnat till Resend.';
      }catch(e){status.textContent=e.message;}
    }},m.test?'Skicka test':'Skicka med PDF');
    const dlg=h('dialog',{'aria-label':'Mejl och PDF'},
      h('h2',{},m.kund),h('p',{},m.test?'Testläge · '+m.till:'Till '+m.till),
      h('b',{},m.amne),h('p',{style:'white-space:pre-wrap'},m.text),
      h('a',{class:'btn',href:'/api/admin/'+path+'underlag'},'Hämta '+m.fil),
      h('a',{class:'btn',href:'/api/admin/'+path+'eml'},'Hämta mejl med PDF'),
      h('p',{class:'muted'},'Manuella mejl registreras inte som skickade. Undvik att även skicka automatiskt.'+(m.test?' Mottagarfältet lämnas tomt i den hämtade filen.':'')),
      h('button',{class:'quiet',onclick:async()=>{
        try{await navigator.clipboard.writeText(m.text);status.textContent='Mejltexten är kopierad.';}catch{status.textContent='Markera texten och kopiera den.';}
      }},'Kopiera text'),status,h('div',{class:'dialog-buttons'},h('button',{onclick:close},'Stäng'),send));
    document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.showModal();
  } catch(e){toast(e.message,true);}
}

export async function setup(box){
  try{
    const a=await api('automatik');
    const missing=[!a.resend&&'RESEND_API_KEY',a.testlage==='pa'&&!a.testadress&&'MAIL_TEST_TO',...a.saknas].filter(Boolean);
    set(box,h('summary',{},'Automatiska mejl · '+(a.utskick==='pa'?'På':'Av')+(a.testlage==='pa'?' · Testläge':' · Kundläge')),
      h('p',{},'Godkänt avtal → startfaktura. Lansering → välkomstmejl. Betald faktura → betald PDF. För Swish utan faktura väljer du kund när du lägger in intäkten.'),
      h('p',{},'Kontroll sker varje halvtimme kl. 08–20. Betalningar måste registreras via bankfil eller bekräftas manuellt.'),
      missing.length?h('p',{class:'urgent'},'Saknas i Cloudflare: '+missing.join(', ')):null,
      h('p',{},'Resend levererar mejlen. Verifiera avsändardomänen och lägg till nyckeln i Cloudflare. Ange testadress, postadress, konto och Swish där också.'),
      h('a',{href:'/admin/kunder#automatik'},'Hantera testläge och utskick per kund →'));
  }catch(e){set(box,h('summary',{},e.message));}
}

export async function receiptFields(){
  const [{kunder},a]=await Promise.all([api('kunder'),api('automatik')]);
  const options=kunder.filter(k=>k.epost&&k.steg!=='avslutad');
  const customer=h('select',{name:'kund_id'},h('option',{value:''},'Ingen kund · bara intäkt'),options.map(k=>h('option',{value:k.id},k.namn)));
  const auto=h('input',{type:'checkbox',style:'width:auto'});
  const label=h('span',{});
  const fields=h('div',{hidden:true},h('label',{},'Betalat via',h('select',{name:'betalsatt'},['Swish','Banköverföring','Kort','Kontant'].map(x=>h('option',{},x)))),
    h('label',{},auto,' ',label));
  const selected=()=>options.find(k=>String(k.id)===customer.value);
  const test=a.testlage==='pa';
  customer.onchange=()=>{
    const k=selected();fields.hidden=!k;auto.checked=false;
    if(!k)return;
    auto.disabled=!k.auto||a.utskick!=='pa'||!a.resend||(test&&!a.testadress);
    label.textContent=auto.disabled?'Enbart utkast med PDF. Kontrollera utskick under Fakturor & bank.':test?'Skicka kvitto till testadressen':'Mejla kvitto automatiskt till '+k.epost;
  };
  return {el:h('div',{},h('label',{},'Kvitto till kund',customer),fields),values:()=>({kvitto_auto:auto.checked,test,epost:selected()?.epost})};
}
