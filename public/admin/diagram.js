import { h, set } from './admin.js';

export const pengar = ore => ore === null ? 'Saknas' : (ore/100).toLocaleString('sv-SE',{maximumFractionDigits:2})+' kr';
const namn = m => new Date(m+'-01T12:00Z').toLocaleDateString('sv-SE',{month:'short',timeZone:'UTC'}).replace('.','');
const svg = (tag,attrs) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  return el;
};

export function diagram(data) {
  const alla = [...data.historik,...data.prognos];
  const values = alla.flatMap(r=>[r.intakt,r.kostnad,r.vinst]).filter(v=>v!==null);
  const max = Math.max(100,...values);
  const min = Math.min(0,...values);
  const y = n => 156-140*(n-min)/(max-min);
  const graph = svg('svg',{viewBox:'0 0 540 170','aria-hidden':true});
  graph.append(svg('rect',{x:360,y:0,width:180,height:170,fill:'#203655',rx:8}));
  for (const n of [max,max/2,0,min]) graph.append(svg('line',{x1:0,x2:540,y1:y(n),y2:y(n),stroke:n?'#30425c':'#586d88'}));
  const focus = svg('rect',{y:0,width:56,height:170,rx:8,fill:'#ffffff0c',stroke:'#7fcdea'});
  graph.append(focus);
  const summary = h('div',{class:'fin-values','aria-live':'polite'});
  const labels = h('div',{class:'fin-months'});
  const choose = i => {
    const r = alla[i];
    focus.setAttribute('x',60*i+2);
    [...labels.children].forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)));
    set(summary,h('div',{class:'fin-period'},i>5?'Prognos':'Utfall',' · ',r.m),
      ...['Intäkter','Kostnader','Resultat'].map((s,j)=>h('div',{},
        h('span',{class:'fin-key fin-k'+j},i>5 && !j?'Avtalsintäkter':s),
        h('strong',{},pengar([r.intakt,r.kostnad,r.vinst][j])))));
  };
  alla.forEach((r,i)=>{
    const x = 30+60*i;
    [r.intakt,r.kostnad].forEach((v,j)=>{
      if (!v) return;
      graph.append(svg('rect',{x:x-18+j*19,y:Math.min(y(v),y(0)),width:16,height:Math.abs(y(v)-y(0)),rx:3,
        fill:j?'#ffbb77':'#66c6ff',opacity:i>5?0.65:1}));
    });
  });
  alla.forEach((r,i)=>{
    const x = 30+60*i;
    if (r.vinst!==null) {
      if (i && alla[i-1].vinst!==null) graph.append(svg('line',{x1:x-60,y1:y(alla[i-1].vinst),x2:x,y2:y(r.vinst),stroke:'#83ebc5','stroke-width':2.5,'stroke-dasharray':i>5?'5 4':'none'}));
      graph.append(svg('circle',{cx:x,cy:y(r.vinst),r:4,fill:'#83ebc5',stroke:'#102038'}));
    }
    const hit = svg('rect',{x:x-30,width:60,height:170,fill:'transparent',cursor:'pointer'});
    hit.addEventListener('click',()=>choose(i));
    graph.append(hit);
    labels.append(h('button',{type:'button',onclick:()=>choose(i),'aria-label':r.m+(i>5?' prognos':' utfall')},namn(r.m)));
  });
  choose(5);
  const p = data.prognos[0];
  return h('div',{class:'fin-board'},
    h('div',{class:'uf-group'},h('div',{class:'uf-title'},'Resultat per månad',h('small',{class:'muted'},'Välj månad')),
      summary,graph,labels),
    h('div',{class:'uf-group fin-forecast'},h('h2',{},'Nästa tre månader'),
      h('p',{class:'muted'},'Prognos för resultatet'),
      h('strong',{},p.vinst===null?'Saknar underlag':pengar(data.prognos.reduce((sum,r)=>sum+r.vinst,0))),
      h('div',{class:'uf-row'},'Avtal per månad',h('b',{},pengar(p.intakt))),
      h('div',{class:'uf-row'},'Kostnad per månad',h('b',{},pengar(p.kostnad))),
      h('p',{class:'uf-note'},'Blå bakgrund visar prognos. Vi räknar med oförändrade godkända månadsavtal för lanserade kunder, utan nyförsäljning. ',
        data.underlag ? 'Kostnadssnittet bygger på de tre senaste avslutade månaderna. Månader med registrerade kostnader ingår ('+data.underlag+' av 3).' : 'Lägg in kostnader från de tre senaste avslutade månaderna för att se beräknat resultat.'),
      location.pathname.startsWith('/admin/ekonomi') ? null : h('a',{href:'/admin/ekonomi'},'Hantera intäkter och kostnader ↗')));
}
