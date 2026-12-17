// Swish på kundsidor (Premium). Kunden behöver Swish Företag. Pengarna går direkt till kunden.
//   <div data-nv-swish data-nummer="123 000 00 00" data-belopp="450" data-meddelande="Presentkort"></div>
//   <script type="module" src="/assets/kund/swish.js"></script>
// Visar numret, beloppet och meddelandet med kopieringsknappar, och på mobil en knapp som öppnar Swish med allt ifyllt.
// data-belopp kan utelämnas (besökaren skriver själv). Sidan kan aldrig se om någon har betalat: texten säger därför
// att företaget bekräftar när betalningen syns. data-bekrafta ändrar den texten.
const mobil = matchMedia('(pointer: coarse)').matches;
const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;

function rad(etikett, varde, kopiera) {
  const dt = document.createElement('dt');
  dt.textContent = etikett;
  const dd = document.createElement('dd');
  const v = document.createElement('span');
  v.textContent = varde;
  dd.append(v);
  if (kopiera && navigator.clipboard) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'nv-swish-kopiera';
    b.textContent = 'Kopiera';
    b.setAttribute('aria-label', `Kopiera ${etikett.toLowerCase()}`);
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(kopiera);
        b.textContent = 'Kopierat';
        setTimeout(() => (b.textContent = 'Kopiera'), 1800);
      } catch {
        /* kopieringen är bara en hjälp */
      }
    });
    dd.append(b);
  }
  return [dt, dd];
}

for (const el of document.querySelectorAll('[data-nv-swish]')) {
  const nummer = (el.dataset.nummer || '').trim();
  if (!nummer) continue;
  const belopp = Number(el.dataset.belopp) > 0 ? Number(el.dataset.belopp) : null;
  const meddelande = (el.dataset.meddelande || '').trim().slice(0, 50);
  const dl = document.createElement('dl');
  dl.className = 'nv-swish-rader';
  dl.append(...rad('Swish-nummer', nummer, nummer.replace(/\s/g, '')));
  if (belopp) dl.append(...rad('Belopp', kr(belopp), String(belopp)));
  if (meddelande) dl.append(...rad('Meddelande', meddelande, meddelande));
  el.classList.add('nv-swish');
  el.replaceChildren(dl);
  if (mobil) {
    const p = new URLSearchParams({ sw: nummer.replace(/\D/g, ''), cur: 'SEK', src: 'qr' });
    if (belopp) p.set('amt', String(belopp));
    if (meddelande) p.set('msg', meddelande);
    const a = document.createElement('a');
    a.className = 'nv-swish-oppna';
    a.href = `https://app.swish.nu/1/p/sw/?${p}`;
    a.textContent = 'Öppna Swish';
    a.setAttribute('data-nv-klick', 'swish');
    el.append(a);
  }
  const info = document.createElement('p');
  info.className = 'nv-swish-info';
  info.textContent = el.dataset.bekrafta || 'När vi har sett betalningen bekräftar vi den.';
  el.append(info);
}
