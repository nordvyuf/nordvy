import { api,h,$,set,fill,shell,toast,STATUS_TEXT } from './admin.js';
import { metrics,stages,forecastMonth } from './salj-data.js';

const kr = v=>v==null?'Värde saknas':v.toLocaleString('sv-SE',{maximumFractionDigits:2})+' kr';
const pct = n=>n.toLocaleString('sv-SE',{maximumFractionDigits:1})+' %';
const opt = (items,value,attrs={})=>{
  const el=h('select',attrs);
  fill(el,items,value);
  return el;
};
const field = (label,el)=>h('label',{},label,el);
const number = (name,value,max,min=0)=>h('input',{name,type:'number',value,min,max,step:1,placeholder:'Ej angivet'});
const note = text=>h('p',{class:'uf-note'},text);
const names = list=>list.map(n=>[n,n]);
const owner = ()=>$('#owner').value;
let data,team,jag,request=0,filter='';

function modal(title,children,save) {
  const dialog=$('#edit');
  const submit=h('button',{class:'primary',type:'submit'},'Spara');
  const error=h('div',{role:'alert'});
  const form=h('form',{class:'grid'},h('h2',{id:'heading'},title),children,error,
    h('div',{class:'dialog-buttons'},h('button',{type:'button',onclick:()=>dialog.close()},'Avbryt'),submit));
  form.onsubmit=async ev=>{
    ev.preventDefault();
    submit.disabled=true;
    try {
      if (await save(Object.fromEntries(new FormData(form)))===false) return;
      dialog.close();
      toast('Sparat');
      await load();
    } catch(e) { error.textContent=e.message; }
    finally { submit.disabled=false; }
  };
  set(dialog,form);
  dialog.showModal();
}

function goals(name) {
  const select=opt(names(team),name,{name:'namn'});
  const amount=number('kronor',null,100000000,1);
  const count=number('antal',null,100000,1);
  const update=()=>{
    const g=data.mal.find(r=>r.namn===select.value);
    amount.value=g?.kronor??'';
    count.value=g?.antal??'';
  };
  select.onchange=update;
  update();
  modal('Mål för '+data.manad,[field('Säljare',select),field('Ordervärde i kr',amount),field('Antal vunna affärer',count),
    note('Lämna ett fält tomt för att ta bort det målet.')],
    body=>api('salj/mal',{method:'POST',body:{...body,manad:data.manad}}));
}

function edit(l,to=l.status) {
  const agents=[...new Set([...team,l.agare].filter(Boolean))];
  const status=opt([...stages,'kund','inte_aktuell','nej_tack'].map(s=>[s,s==='kund'?'Vunnen · Kund':STATUS_TEXT[s]]),to,{name:'status'});
  const value=number('affarsvarde',l.affarsvarde,10000000);
  const agent=opt([['','Utan ansvarig'],...names(agents)],l.agare||'',{name:'agare'});
  const check=()=>{ value.required=agent.required=status.value==='kund'; };
  status.onchange=check;
  check();
  modal(l.foretag,[
    h('div',{class:'grid-2'},field('Steg',status),field('Ansvarig',agent)),
    h('div',{class:'grid-2'},field('Affärsvärde i kr',value),field('Sannolikhet i %',number('chans',l.chans,100))),
    field('Förväntat avslut',h('input',{type:'date',name:'avslutsdatum',value:l.avslutsdatum})),
    field('Nästa steg',h('input',{name:'nasta_steg',maxlength:300,value:l.nasta_steg})),
    field('Följ upp',h('input',{type:'date',name:'nasta_datum',value:l.nasta_datum})),
    note('Ange överenskommet ordervärde vid vinst. Ingen faktura eller kundpost skapas automatiskt.'),
    h('a',{href:'/admin/leads#'+l.id},'Öppna lead och historik ↗')
  ],body=>{
    if (body.status==='nej_tack' && !confirm('Detta spärrar framtida kontakt med '+l.foretag+'. Fortsätta?')) return false;
    if (!stages.includes(body.status)) body.nasta_datum=null;
    return api('leads/'+l.id,{method:'PATCH',body:{...body,version:l.uppdaterad}});
  });
}

function target(n) {
  const m=metrics(data,n);
  const g=data.mal.find(r=>r.namn===n);
  const line=(v,t,unit)=>h('div',{class:'target-line'},
    h('span',{},v.toLocaleString('sv-SE')+' / '+(t?.toLocaleString('sv-SE')??'–')+' '+unit),
    t?h('progress',{'aria-label':n+' '+unit,max:t,value:Math.min(t,v)}):null);
  return h('button',{class:'target',onclick:()=>goals(n)},
    h('b',{},n),line(m.revenue,g?.kronor,'kr'),line(m.won,g?.antal,'affärer'));
}

function report() {
  const m=metrics(data,owner());
  const card=(title,val,sub)=>h('div',{class:'uf-card'},h('span',{},title),h('strong',{},val),h('small',{},sub));
  const max=Math.max(1,...m.months.map(r=>r.value));
  const visible=team.filter(n=>!owner()||n===owner());
  set($('#report'),
    h('div',{class:'uf-cards'},
      card('Öppet värde idag',m.open.length && m.open.every(l=>l.affarsvarde==null)?'–':kr(m.potential),m.open.length+' öppna · '+m.open.filter(l=>l.affarsvarde==null).length+' utan värde'),
      card('Viktad prognos',m.included?kr(m.forecast):'–',m.included+' av '+m.open.length+' affärer ingår'),
      card('Vunnet · '+data.manad,m.won && m.missing===m.won?'–':kr(m.revenue),m.won+' vunna · '+m.missing+' utan värde'),
      card('Konvertering · '+data.manad,m.rate==null?'–':pct(m.rate),m.won+' av '+m.total+' avgjorda')),
    h('div',{class:'sales-panels'},
      h('div',{class:'uf-group'},h('h2',{},'Möjliga avslut'),
        h('div',{class:'forecast-key'},'Viktat värde / fullt värde · välj månad för att filtrera'),
        m.months.map(r=>h('button',{class:'projection',type:'button','aria-pressed':String(filter===r.m),
          onclick:()=>{ filter=filter===r.m?'':r.m; report(); if (filter) $('#clear').scrollIntoView({block:'center'}); }},
          h('div',{class:'uf-row'},r.m,h('b',{},r.count?kr(r.weighted)+' / '+kr(r.value):'–')),
          h('div',{class:'track'},h('div',{class:'full',style:'width:'+100*r.value/max+'%'},
            h('div',{class:'weighted',style:'width:'+(r.value?100*r.weighted/r.value:0)+'%'}))))),
        note('Värde × sannolikhet för öppna affärer med avslut från idag till slutet av '+m.months[2].m+'. Ofullständiga affärer ingår inte.')),
      h('div',{class:'uf-group'},h('h2',{},'Individuella mål · '+data.manad),
        visible.length?visible.map(target):note('Välj en teammedlem för att se mål.'),
        note('Välj en rad för att ändra målen. Konvertering räknas på vunna och förlorade affärer, utifrån sista statusbytet per lead under månaden.'))));
  board();
}

function board() {
  const q=$('#find').value.trim().toLowerCase();
  const leads=metrics(data,owner()).open.filter(l=>l.foretag.toLowerCase().includes(q) && (!filter || forecastMonth(l,data.datum)===filter));
  $('#clear').hidden=!filter;
  $('#clear').textContent='Avslut '+filter+' · Rensa filter ×';
  set($('#board'),stages.map(s=>{
    const rows=leads.filter(l=>l.status===s);
    const cards=h('div',{class:'deal-list'});
    let shown=0;
    const more=h('button',{class:'small',onclick:()=>append()},'Visa fler');
    function append() {
      for (const l of rows.slice(shown,shown+25)) {
        const card=h('button',{class:'deal',draggable:'true',onclick:()=>edit(l),
          ondragstart:e=>e.dataTransfer.setData('text/plain',String(l.id))},
          h('b',{},l.foretag),h('span',{},l.agare||'Utan ansvarig'),
          h('strong',{},kr(l.affarsvarde)),
          h('span',{},l.chans==null?'Chans saknas':pct(l.chans), ' · ',l.avslutsdatum||'Datum saknas'),
          l.nasta_steg?h('span',{},l.nasta_steg):null,
          l.nasta_datum?h('span',{class:l.nasta_datum<data.datum?'urgent':''},'Följ upp '+l.nasta_datum):null);
        cards.append(card);
      }
      shown+=25;
      more.hidden=shown>=rows.length;
    }
    append();
    return h('div',{class:'stage',ondragover:e=>e.preventDefault(),ondrop:e=>{
      e.preventDefault();
      const l=leads.find(r=>String(r.id)===e.dataTransfer.getData('text/plain'));
      if (l && l.status!==s) edit(l,s);
    }},h('div',{class:'uf-title'},STATUS_TEXT[s],h('span',{},rows.length)),
    h('div',{class:'stage-total'},kr(rows.reduce((v,l)=>v+(l.affarsvarde||0),0))),
    rows.length?cards:note('Inga affärer'),more);
  }));
}

async function load() {
  const id=++request;
  const month=$('#month').value;
  try {
    const next=await api('salj'+(month?'?manad='+month:''));
    if(id!==request) return;
    data=next;
    $('#month').value=data.manad;
    const agents=[...new Set([...team,...data.leads.map(l=>l.agare),...data.utfall.map(r=>r.saljare)].filter(Boolean))];
    fill($('#owner'),[['','Hela teamet'],...names(agents),['-','Utan ansvarig']],owner());
    report();
  } catch(e) {
    if(data) $('#month').value=data.manad;
    else set($('#report'),h('p',{class:'note-bad'},e.message));
    toast(e.message,true);
  }
}

async function start() {
  const t=await shell('/admin/leads');
  team=t.team;
  jag=t.jag;
  $('#goal').onclick=()=>data&&goals(team.includes(owner())?owner():jag);
  $('#month').onchange=load;
  $('#owner').onchange=()=>data&&report();
  $('#clear').onclick=()=>{filter='';report();};
  $('#find').oninput=()=>data&&board();
  await load();
}
start();
