// Boende på kundsidor (Premium): lediga nätter och priser från kundens Smoobu, i en egen kalender.
//   <div data-nv-boende data-lagenhet="123456" data-namn="Dubbelrum" data-boka="https://…kundens Smoobu-bokningssida…"></div>
//   <script type="module" src="/assets/kund/boende.js"></script>
// Kundsidans mapp läses från <html data-nv-sida="…">. Gästen väljer ankomst och avresa, ser antal nätter och ungefärligt
// pris och går vidare till Smoobus bokningssida, där bokningen och betalningen görs. Vi tar aldrig emot betalningen.
// data-demo visar påhittade lediga datum utan att fråga servern. Servern: src/boende.js.
const MAN = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
const VDAG = ['mån', 'tis', 'ons', 'tor', 'fre', 'lör', 'sön'];
const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plus = (s, n) => {
  const d = new Date(`${s}T12:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const nattMellan = (a, b) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86_400_000);

function demoDagar(fran, antal) {
  const ut = [];
  for (let i = 0; i < antal; i++) {
    const d = plus(fran, i);
    const v = new Date(`${d}T12:00:00`).getDay();
    ut.push({ datum: d, ledig: (i * 7) % 11 > 2, pris: v === 5 || v === 6 ? 1650 : 1350, minNatter: 2 });
  }
  return ut;
}

async function hamta(el, fran, till) {
  if ('demo' in el.dataset) return demoDagar(fran, nattMellan(fran, till) + 1);
  const q = new URLSearchParams({ sida: document.documentElement.dataset.nvSida || '', lagenhet: el.dataset.lagenhet || '', fran, till });
  const res = await fetch(`/api/kund/boende?${q}`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'fel');
  return data.dagar;
}

function bygg(el, dagar, idag) {
  const perDag = new Map(dagar.map((d) => [d.datum, d]));
  const val = { in: null, ut: null };
  const kal = document.createElement('div');
  kal.className = 'nv-boende-kalender';
  const sammanfattning = document.createElement('p');
  sammanfattning.className = 'nv-boende-val';
  sammanfattning.setAttribute('aria-live', 'polite');
  const boka = document.createElement('a');
  boka.className = 'nv-boende-boka';
  boka.textContent = 'Fortsätt till bokningen';
  boka.setAttribute('data-nv-klick', 'boka');
  boka.hidden = true;
  if ('demo' in el.dataset) {
    boka.href = '#';
    boka.addEventListener('click', (ev) => {
      ev.preventDefault();
      sammanfattning.textContent += ' (Demosida: på en riktig sida öppnas boendets bokningssida här.)';
    });
  } else if (/^https:\/\//.test(el.dataset.boka || '')) boka.href = el.dataset.boka;

  // Ledig natt = ledig dag. Avresedagen behöver inte vara ledig.
  const ledigaNatter = (a, b) => {
    for (let d = a; d < b; d = plus(d, 1)) if (!perDag.get(d)?.ledig) return false;
    return true;
  };

  function visaVal() {
    for (const b of kal.querySelectorAll('button[data-datum]')) {
      const d = b.dataset.datum;
      b.classList.toggle('vald', d === val.in || d === val.ut);
      b.classList.toggle('mellan', !!(val.in && val.ut && d > val.in && d < val.ut));
      b.setAttribute('aria-pressed', String(d === val.in || d === val.ut));
    }
    if (!val.in) {
      sammanfattning.textContent = 'Välj ankomstdag.';
      boka.hidden = true;
    } else if (!val.ut) {
      sammanfattning.textContent = `Ankomst ${val.in}. Välj avresedag.`;
      boka.hidden = true;
    } else {
      const n = nattMellan(val.in, val.ut);
      let summa = 0;
      let kand = true;
      for (let d = val.in; d < val.ut; d = plus(d, 1)) {
        const p = perDag.get(d)?.pris;
        if (p) summa += p;
        else kand = false;
      }
      const min = perDag.get(val.in)?.minNatter || 1;
      if (n < min) {
        sammanfattning.textContent = `Minst ${min} nätter från ${val.in}. Välj en senare avresedag.`;
        boka.hidden = true;
        return;
      }
      sammanfattning.textContent = `${val.in} till ${val.ut}, ${n} ${n === 1 ? 'natt' : 'nätter'}${kand ? `, cirka ${kr(summa)}` : ''}. Det slutliga priset visas i bokningen.`;
      boka.hidden = !boka.getAttribute('href');
    }
  }

  function valj(d) {
    if (!val.in || val.ut || d <= val.in) {
      if (!perDag.get(d)?.ledig) return;
      val.in = d;
      val.ut = null;
    } else if (ledigaNatter(val.in, d)) val.ut = d;
    else {
      sammanfattning.textContent = 'Någon natt däremellan är redan bokad. Välj andra datum.';
      return;
    }
    visaVal();
  }

  const forsta = new Date(`${idag}T12:00:00`);
  for (let m = 0; m < 2; m++) {
    const manad = new Date(forsta.getFullYear(), forsta.getMonth() + m, 1, 12);
    const sek = document.createElement('section');
    sek.className = 'nv-boende-manad';
    const h = document.createElement('h3');
    h.textContent = `${MAN[manad.getMonth()]} ${manad.getFullYear()}`;
    const grid = document.createElement('div');
    grid.className = 'nv-boende-grid';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', h.textContent);
    for (const v of VDAG) {
      const s = document.createElement('span');
      s.className = 'nv-boende-vdag';
      s.textContent = v;
      s.setAttribute('aria-hidden', 'true');
      grid.append(s);
    }
    for (let i = 0; i < (manad.getDay() + 6) % 7; i++) grid.append(document.createElement('span'));
    for (let dag = 1; dag <= new Date(manad.getFullYear(), manad.getMonth() + 1, 0).getDate(); dag++) {
      const d = iso(new Date(manad.getFullYear(), manad.getMonth(), dag, 12));
      const info = perDag.get(d);
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.datum = d;
      const ledig = d >= idag && info?.ledig;
      b.className = ledig ? 'ledig' : 'upptagen';
      b.innerHTML = `<span class="nv-boende-dag">${dag}</span>${ledig && info.pris ? `<span class="nv-boende-pris">${new Intl.NumberFormat('sv-SE').format(info.pris)}</span>` : ''}`;
      b.setAttribute('aria-label', `${dag} ${MAN[manad.getMonth()]}${ledig ? `, ledig${info.pris ? `, ${kr(info.pris)} per natt` : ''}` : ', inte ledig'}`);
      if (d < idag) b.disabled = true;
      b.addEventListener('click', () => valj(d));
      grid.append(b);
    }
    sek.append(h, grid);
    kal.append(sek);
  }
  const forklaring = document.createElement('p');
  forklaring.className = 'nv-boende-forklaring';
  forklaring.textContent = `${el.dataset.namn ? `${el.dataset.namn}. ` : ''}Priset är per natt. Gråa dagar är bokade.`;
  el.replaceChildren(forklaring, kal, sammanfattning, boka);
  visaVal();
}

for (const el of document.querySelectorAll('[data-nv-boende]')) {
  const idag = iso(new Date());
  const start = `${idag.slice(0, 8)}01`;
  const d = new Date(`${start}T12:00:00`);
  const slut = iso(new Date(d.getFullYear(), d.getMonth() + 2, 0, 12));
  el.textContent = 'Lediga datum laddas …';
  hamta(el, start, slut)
    .then((dagar) => bygg(el, dagar, idag))
    .catch(() => {
      el.textContent = 'Lediga datum kunde inte visas just nu.';
      if (/^https:\/\//.test(el.dataset.boka || '')) {
        const a = document.createElement('a');
        a.href = el.dataset.boka;
        a.className = 'nv-boende-boka';
        a.textContent = 'Se lediga datum och boka';
        el.append(' ', a);
      }
    });
}
