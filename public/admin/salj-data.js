export const stages = ['ej_kontaktad','kontaktad','svarat','intervju','utkast'];
const sum = (rows,key) => rows.reduce((s,r)=>s+(r[key]??0),0);
export function forecastMonth(l,datum) {
  return l.avslutsdatum && l.avslutsdatum>=datum && l.affarsvarde!=null && l.chans!=null ? l.avslutsdatum.slice(0,7) : null;
}
export function metrics(data, owner='') {
  const match = name => !owner || (name || '-')===owner;
  const open = data.leads.filter(l=>match(l.agare));
  const closed = data.utfall.filter(r=>match(r.saljare));
  const won = sum(closed,'vunna'), total = sum(closed,'avgjorda');
  const months = [0,1,2].map(i=>{
    const m = new Date(Date.UTC(+data.datum.slice(0,4),+data.datum.slice(5,7)-1+i,1)).toISOString().slice(0,7);
    const rows = open.filter(l=>forecastMonth(l,data.datum)===m);
    return {m,count:rows.length,value:sum(rows,'affarsvarde'),weighted:rows.reduce((s,l)=>s+l.affarsvarde*l.chans,0)/100};
  });
  return {open,won,total,missing:sum(closed,'saknas'),revenue:sum(closed,'varde'),
    rate:total ? Math.round(1000*won/total)/10 : null,
    months,potential:sum(open,'affarsvarde'),forecast:sum(months,'weighted'),included:sum(months,'count')};
}
