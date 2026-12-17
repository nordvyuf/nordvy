// Ekonomi: fakturor, uppladdning av kontoutdraget, Att granska och bokföringsexporten.
// All text sätts med textContent via h(), aldrig innerHTML.
import { setup, preview, receiptFields } from './underlag.js';
import { diagram, pengar } from './diagram.js';
import { api, h, $, set, shell, fmtTime, toast, statusTag } from './admin.js';

const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;
const STATUS = { obetald: 'Obetald', betald: 'Betald', krediterad: 'Krediterad' };

async function laddaUpp(fil) {
  // Bankens export kan vara UTF-8 eller Windows-1252 (äldre Excel-format). Prova UTF-8 först.
  const bytes = await fil.arrayBuffer();
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes);
  }
  try {
    const r = await api('betalningar/uppladdning', { method: 'POST', body: { text } });
    toast(`${r.kopplade} betalda, ${r.granska} att granska, ${r.dubbletter} redan inlästa${r.ogiltiga ? `, ${r.ogiltiga} rader gick inte att läsa` : ''}.`);
    load();
  } catch (e) {
    toast(e.message, true);
  }
}

function granskaRad(b, obetalda) {
  const select = h(
    'select',
    { 'aria-label': 'Faktura' },
    h('option', { value: '' }, 'Välj faktura'),
    obetalda.map((f) => {
      const o = h('option', { value: String(f.id) }, `${f.nr}, ${f.kund}, ${kr(f.belopp)}`);
      if (b.forslag?.id === f.id) o.selected = true;
      return o;
    }),
  );
  const koppla = async () => {
    if (!select.value) return toast('Välj fakturan först.', true);
    try {
      await api(`betalningar/${b.id}/koppla`, { method: 'POST', body: { faktura_id: Number(select.value) } });
      toast('Fakturan är betald. Kvittot finns under Alla fakturor.');
      load();
    } catch (e) {
      toast(e.message, true);
    }
  };
  const ignorera = async () => {
    try {
      await api(`betalningar/${b.id}/ignorera`, { method: 'POST', body: {} });
      load();
    } catch (e) {
      toast(e.message, true);
    }
  };
  return h(
    'li',
    { class: 'item' },
    h('div', { class: 'main' }, h('div', { class: 'title' }, `${kr(b.belopp_ore / 100)}, ${b.datum}`), h('div', { class: 'meta' }, h('span', {}, b.text || '(ingen text)')), h('div', { style: 'margin-top:.4rem' }, select)),
    h('div', { class: 'end', style: 'display:flex;flex-direction:column;gap:.4rem' }, h('button', { type: 'button', class: 'small', onclick: koppla }, 'Koppla'), h('button', { type: 'button', class: 'small', onclick: ignorera }, 'Ignorera')),
  );
}

function fakturaRad(f) {
  const kredit = f.typ === 'kredit';
  const kreditera = async () => {
    const text = `Kreditera ${f.nr} (${f.kund_namn}, ${kr(f.belopp)})?\n\nEn kreditfaktura skapas i samma läge som originalet. Fakturan går inte att använda igen.${f.status === 'betald' ? '\n\nFakturan är betald: pengarna betalas tillbaka för hand.' : ''}`;
    if (!confirm(text)) return;
    try {
      await api(`fakturor/${f.id}/kreditera`, { method: 'POST', body: {} });
      toast('Kreditfakturan är skapad.');
      load();
    } catch (e) {
      toast(e.message, true);
    }
  };
  return h(
    'li',
    { class: 'item' },
    h(
      'div',
      { class: 'main' },
      h('div', { class: 'title' }, `${f.nr}, ${f.kund_namn}`),
      h(
        'div',
        { class: 'meta' },
        kredit ? statusTag('kredit', `Kreditfaktura för ${f.krediterar_nr}`) : statusTag(f.status, STATUS[f.status]),
        f.test ? h('span', {}, 'Testfaktura') : null,
        h('span', {}, kr(f.belopp)),
        h('span', {}, `Fakturadatum ${f.datum}`),
        !kredit && f.status === 'obetald' ? h('span', { class: f.forfallo < new Date().toISOString().slice(0, 10) ? 'urgent' : '' }, `Förfaller ${f.forfallo}`) : null,
        f.betald_datum ? h('span', {}, `Betald ${f.betald_datum}`) : null,
      ),
      h('div', { class: 'meta' }, h('span', {}, f.rader.map((r) => r.text).join(', '))),
    ),
    h(
      'div',
      { class: 'end', style: 'display:flex;flex-direction:column;gap:.4rem' },
      h('a', { class: 'btn small', href: `/api/admin/fakturor/${f.id}/pdf`, target: '_blank', rel: 'noopener' }, 'PDF'),
      f.status!=='krediterad'?h('button',{class:'small',onclick:()=>preview('fakturor',f.id)},'Mejl & PDF'):null,
      !kredit&&!f.test&&f.status==='obetald'?h('button',{class:'small',onclick:async()=>{
        const datum=prompt('Bekräfta att hela beloppet '+kr(f.belopp)+' har kommit in. Ange betalningsdatum (ÅÅÅÅ-MM-DD). Ett kvitto kan skickas automatiskt.');
        if(!datum)return;
        try{
          await api('fakturor/'+f.id+'/betald',{method:'POST',body:{datum,belopp:f.belopp}});
          toast('Betalningen är registrerad.');load();preview('fakturor',f.id);
        }catch(e){toast(e.message,true);}
      }},'Markera betald'):null,
      !kredit && f.status !== 'krediterad' ? h('button', { type: 'button', class: 'small', onclick: kreditera }, 'Kreditera') : null,
    ),
  );
}

async function load() {
  ekonomi();
  try {
    const [{ fakturor }, { granska, obetalda }] = await Promise.all([api(`fakturor${$('#filter').value ? `?status=${$('#filter').value}` : ''}`), api('betalningar')]);
    $('#count').textContent = `${obetalda.length} obetalda, ${granska.length} betalningar att granska`;
    $('#granska-sektion').hidden = !granska.length;
    set($('#granska'), granska.map((b) => granskaRad(b, obetalda)));
    set($('#list'), fakturor.length ? fakturor.map(fakturaRad) : h('li', { class: 'empty' }, $('#filter').value ? 'Inga obetalda fakturor.' : 'Inga fakturor än.'));
  } catch (e) {
    set($('#list'), h('li', { class: 'note-bad' }, e.message));
  }
}

async function oppnaNy() {
  try {
    const [{ kunder },lage] = await Promise.all([api('kunder'),api('automatik')]);
    $('#form').dataset.test = lage.testlage;
    $('#f-lage').textContent = lage.testlage === 'pa' ? 'Testläge. Fakturan får inget riktigt nummer och ingår inte i resultatet.' : 'En riktig faktura med nästa nummer skapas. Kontrollera kund och belopp.';
    set($('#f-kund'), [h('option', { value: '' }, 'Välj kund'), ...kunder.filter((k) => k.steg !== 'avslutad').map((k) => h('option', { value: String(k.id) }, k.namn))]);
    $('#form').reset();
    $('#dialog').showModal();
  } catch (e) {
    toast(e.message, true);
  }
}

async function skapa(ev) {
  ev.preventDefault();
  const fd = new FormData($('#form'));
  try {
    const { faktura } = await api('fakturor', { method: 'POST', body: { test: $('#form').dataset.test === 'pa', kund_id: Number(fd.get('kund_id')), text: fd.get('text'), belopp: Number(fd.get('belopp')) } });
    $('#dialog').close();
    toast(`Faktura ${faktura.nr} är skapad.`);
    if(faktura.kund_epost)preview('fakturor',faktura.id);
    load();
  } catch (e) {
    toast(e.message, true);
  }
}

async function start() {
  try {
    await shell('/admin/ekonomi');
  } catch {
    return;
  }
  for (const b of document.querySelectorAll('.money-tabs button')) b.onclick=()=>changeView(b.dataset.view);
  changeView(['#fakturor','#bank'].includes(location.hash)?'invoices':'overview');
  setup($('#mail-setup'));
  const nu = new Date();
  $('#manad').value = `${nu.getFullYear()}-${String(nu.getMonth() + 1).padStart(2, '0')}`;
  $('#export').addEventListener('click', () => {
    if (!/^\d{4}-\d{2}$/.test($('#manad').value)) return toast('Välj en månad.', true);
    location.href = `/api/admin/ekonomi/export?manad=${$('#manad').value}`;
  });
  $('#fil').addEventListener('change', (ev) => {
    const fil = ev.currentTarget.files?.[0];
    ev.currentTarget.value = '';
    if (fil) laddaUpp(fil);
  });
  $('#filter').addEventListener('change', load);
  $('#ny').addEventListener('click', oppnaNy);
  $('#avbryt').addEventListener('click', () => $('#dialog').close());
  $('#form').addEventListener('submit', skapa);
  load();
}

start();

let month = '';
let view = 'overview';
function changeView(next) {
  view = next;
  for (const b of document.querySelectorAll('.money-tabs button')) b.setAttribute('aria-pressed',String(b.dataset.view===view));
  for (const el of document.querySelectorAll('[data-page]')) el.hidden = el.dataset.page !== view;
}

async function entry(data,income) {
  let receipt;
  if(income)try{receipt=await receiptFields();}catch(e){toast('Kvitto kunde inte förberedas. '+e.message,true);return;}
  const title = income?'intäkt':'kostnad';
  const save = h('button',{type:'submit',class:'primary'},'Spara '+title);
  const close = () => dlg.close();
  const error = h('div',{role:'alert',class:'urgent'});
  const amount = h('input',{name:'belopp',inputmode:'decimal',placeholder:'0,00',required:true,autofocus:true});
  const form = h('form',{class:'grid'},
    h('h2',{id:'entry-title'},'Lägg till '+title),
    h('p',{class:'muted'},income?'För försäljning utan faktura, till exempel via Swish. En riktig faktura räknas redan som intäkt.':'Ange vad ni köpt och vad det kostade.'),
    h('label',{},'Belopp i kronor',amount),
    h('label',{},'Vad gäller det?',h('input',{name:'beskrivning',maxlength:120,placeholder:income?'T.ex. logotyp till en kund':'T.ex. domännamn',required:true})),
    h('label',{},'Datum',h('input',{type:'date',name:'datum',value:data.datum,max:data.datum,required:true})),
    h('label',{},'Kategori',h('select',{name:'kategori'},(income?data.inkomster:data.kategorier).map(k=>h('option',{},k)))),
    receipt?.el,h('small',{class:'muted'},'Sparas på riktigt även i testläge.'),
    error,h('div',{class:'dialog-buttons'},h('button',{type:'button',onclick:close},'Avbryt'),save));
  const dlg = h('dialog',{'aria-labelledby':'entry-title'},form);
  dlg.onclose=()=>dlg.remove();
  amount.oninput=()=>amount.setCustomValidity('');
  form.onsubmit=async ev=>{
    ev.preventDefault();
    if(save.disabled)return;
    const {belopp,...body}=Object.fromEntries(new FormData(form));
    const s=belopp.replace(/\s/g,'').replace(',','.');
    const ore=Math.round(Number(s)*100);
    if(!/^\d+(\.\d{1,2})?$/.test(s)||ore<1||ore>100000000){
      amount.setCustomValidity('Ange 0,01 till 1 000 000 kr med högst två decimaler.');
      return amount.reportValidity();
    }
    const rows=income?data.intakter:data.poster;
    if(rows.some(p=>p.datum===body.datum&&p.ore===ore&&p.beskrivning===body.beskrivning.trim())&&!confirm('Samma post finns redan. Vill du ändå lägga till den igen?'))return;
    if(income&&data.fakturor.some(p=>p.ore===ore&&p.status!=='krediterad')&&!confirm('En faktura med samma belopp finns redan. Är det här en separat försäljning?'))return;
    save.disabled=true;
    try {
      const saved=await api(income?'intakter':'kostnader',{method:'POST',body:{...body,ore,...receipt?.values()}});
      month=body.datum.slice(0,7);
      close();
      await ekonomi();
      if(saved.id)preview('intakter',saved.id);
      toast(income?'Intäkten är sparad.':'Kostnaden är sparad.');
    } catch(e){error.textContent=e.message;save.disabled=false;}
  };
  document.body.append(dlg);
  dlg.showModal();
}

async function ekonomi() {
  const box=$('#resultat');
  try {
    const data=await api('resultat');
    month ||= data.datum.slice(0,7);
    const period=h('input',{type:'month',value:month,max:data.datum.slice(0,7),'aria-label':'Visa månad'});
    const content=h('div',{'aria-live':'polite'});
    const render=()=>{
      if(!period.value||!period.validity.valid){period.value=month;return;}
      month=period.value;
      $('#manad').value=month;
      const rows=[...data.intakter.map(p=>({...p,kind:'intakter'})),...data.poster.map(p=>({...p,kind:'kostnader',ore:-p.ore})),
        ...data.fakturor.map(p=>({...p,kategori:p.typ==='kredit'?'Kreditfaktura':'Faktura · '+STATUS[p.status]}))]
        .filter(p=>p.datum.startsWith(month)).sort((a,b)=>b.datum.localeCompare(a.datum));
      const total=arr=>arr.reduce((s,p)=>s+p.ore,0);
      const sales=total(rows.filter(p=>p.kind!=='kostnader'));
      const costs=-total(rows.filter(p=>p.kind==='kostnader'));
      const item=p=>h('div',{class:'money-row'},
        h('div',{},h('b',{},p.beskrivning),h('small',{},p.datum+' · '+p.kategori)),
        h('strong',{class:p.ore<0?'minus':'plus'},(p.ore>0?'+':'')+pengar(p.ore)),
        p.kind==='intakter'&&p.kund_id?h('button',{class:'small',onclick:()=>preview('intakter',p.id)},'Kvitto & mejl'):null,
        p.kind?h('button',{type:'button',class:'small quiet',onclick:async()=>{
          if(!confirm('Stryk '+p.beskrivning+' på '+pengar(Math.abs(p.ore))+'?'))return;
          try{await api(p.kind+'/'+p.id+'/stryk',{method:'POST',body:{}});await ekonomi();}catch(e){toast(e.message,true);}
        }},'Stryk'):null);
      set(content,h('div',{class:'money-totals'},
        [['Intäkter',sales,'plus'],['Kostnader',costs,'minus'],['Resultat',sales-costs,sales>=costs?'plus':'minus']].map(([label,n,c])=>h('div',{},label,h('strong',{class:c},pengar(n))))),
        h('p',{class:'uf-note'},'Intäkter inkluderar manuella poster och riktiga fakturor, även obetalda, minus krediter. Resultatet visar vad som återstår efter kostnader.'),
        h('h2',{},'Månadens poster'),rows.length?rows.map(item):h('p',{class:'muted'},'Inga poster den här månaden. Börja med att lägga till en intäkt eller kostnad.'));
    };
    period.onchange=render;
    set(box,h('div',{class:'money-actions'},
      h('button',{class:'primary',onclick:()=>entry(data,true)},'+ Lägg till intäkt'),
      h('button',{onclick:()=>entry(data,false)},'+ Lägg till kostnad'),period),content);
    set($('#charts'),diagram(data));
    render();
  } catch(e){set(box,h('p',{class:'note-bad'},e.message));}
}
