// Online-kokboken (The Macro Book): visas bara för inloggade som har betalat. Allt innehåll kommer från API:et.
//
// Två vyer i samma sida: innehållet (alla recept, filter per kategori och kalkylatorn) och ett recept.
// Adressen visar receptet (#recept-<id>), så att bakåtknappen och bokmärken fungerar.
import { api, text, $, $$, el } from './api.js';

// Bokens egen färgkodning (sidan Kategorisering i PDF:en).
export const KATEGORIER = {
  protein: 'Proteinrik',
  fiber: 'Fiberrik',
  kolhydrat: 'Låga kolhydrater',
  kalori: 'Lågkalori',
};

let bok = null;
let filter = 'alla';

function visa(vy) {
  $('#laddar').hidden = true;
  for (const v of ['bok', 'vantar', 'fel']) $(`#vy-${v}`).hidden = v !== vy;
}

const bild = (r, klass, lazy = true) => (r.bild
  ? el('img', { class: klass, src: `../bilder/recept/${r.bild}`, width: '720', height: '720', alt: '', ...(lazy ? { loading: 'lazy', decoding: 'async' } : {}) })
  : null);

const etikett = (kat) => (KATEGORIER[kat] ? el('span', { class: `kat kat-${kat}`, text: KATEGORIER[kat] }) : null);

function mangdTabell(rader) {
  return el('table', { class: 'mangd' },
    el('colgroup', {}, el('col', { class: 'c-mangd' }), el('col')),
    el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Mängd' }), el('th', { scope: 'col', text: 'Ingrediens' }))),
    el('tbody', {}, ...rader.map(([m, t]) => el('tr', { class: m ? '' : 'utan-mangd' }, el('td', { text: m }), el('td', { text: t })))),
  );
}

/* ------------------------------------------------------------ innehållet */

function ruta(r) {
  const n = r.naring || {};
  const kort = [n.energi, n.protein && `${n.protein} protein`].filter(Boolean).join(' · ');
  return el('li', { class: 'ruta' },
    el('a', { href: `#recept-${r.id}` },
      bild(r, 'ruta-bild'),
      el('span', { class: 'ruta-text' },
        etikett(r.kategori),
        el('span', { class: 'ruta-namn', text: r.namn }),
        kort ? el('span', { class: 'ruta-varden', text: kort }) : null,
      ),
    ),
  );
}

function ritaFilter() {
  const antal = (k) => bok.recept.filter((r) => k === 'alla' || r.kategori === k).length;
  const val = [['alla', 'Alla'], ...Object.entries(KATEGORIER)].filter(([k]) => antal(k) > 0);
  $('#filter').hidden = val.length < 3;
  $('#filter').replaceChildren(...val.map(([k, namn]) => {
    const b = el('button', { type: 'button', class: `filterknapp${k === 'alla' ? '' : ` kat-${k}`}`, 'aria-pressed': String(k === filter) },
      namn, el('span', { class: 'antal', text: ` ${antal(k)}` }));
    b.addEventListener('click', () => {
      filter = k;
      $$('#filter button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      ritaRutnat();
    });
    return b;
  }));
}

function ritaRutnat() {
  const lista = bok.recept.filter((r) => filter === 'alla' || r.kategori === filter);
  $('#rutnat').replaceChildren(...lista.map(ruta));
  $('#antal-visas').textContent = filter === 'alla' ? '' : `Visar ${lista.length} av ${bok.recept.length} recept.`;
}

/* ------------------------------------------------------------ ett recept */

function receptKort(r) {
  const meta = [r.portioner && ['Portioner', r.portioner], r.tid && ['Tid', r.tid]].filter(Boolean);
  const n = r.naring || {};
  const naring = [['Protein', n.protein], ['Kolhydrater', n.kolhydrater], ['Fett', n.fett], ['Fiber', n.fiber]].filter(([, v]) => v);
  return el('article', { class: 'recept', 'aria-labelledby': 'recept-namn' },
    el('header', { class: 'recept-topp' },
      el('div', { class: 'recept-bild-ram' }, bild(r, 'recept-bild', false)),
      el('div', { class: 'recept-intro' },
        etikett(r.kategori),
        el('h2', { id: 'recept-namn', tabindex: '-1', text: r.namn }),
        r.beskrivning ? el('p', { class: 'recept-besk', text: r.beskrivning }) : null,
        meta.length ? el('dl', { class: 'recept-meta' }, ...meta.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])) : null,
      ),
    ),
    el('div', { class: 'kort recept-kort' },
      el('div', {},
        el('h3', { class: 'kort-h', text: 'Ingredienser' }),
        ...(r.ingredienser || []).flatMap((g) => [g.grupp ? el('h4', { class: 'kort-grupp', text: g.grupp }) : null, mangdTabell(g.rader || [])]),
        r.not ? el('p', { class: 'kort-not', text: r.not }) : null,
      ),
      el('div', {},
        el('h3', { class: 'kort-h', text: 'Gör så här' }),
        el('ol', { class: 'gor' }, ...(r.steg || []).map((s) => el('li', { text: s }))),
      ),
      n.energi || naring.length ? el('div', { class: 'naring' },
        el('h3', { class: 'naring-h', text: 'Näringsvärde' }),
        el('p', { class: 'per', text: n.per || 'Per portion' }),
        el('ul', {},
          n.energi ? el('li', { class: 'kcal' }, el('span', { text: 'Energi' }), el('span', { text: n.energi })) : null,
          ...naring.map(([k, v]) => el('li', {}, el('span', { text: k }), el('span', { text: v }))),
        ),
      ) : null,
    ),
  );
}

function bladder(i) {
  const forra = bok.recept[i - 1];
  const nasta = bok.recept[i + 1];
  return el('nav', { class: 'bladder', 'aria-label': 'Fler recept' },
    forra ? el('a', { class: 'forra', href: `#recept-${forra.id}` }, el('span', { text: 'Förra receptet' }), el('b', { text: forra.namn })) : el('span'),
    nasta ? el('a', { class: 'nasta', href: `#recept-${nasta.id}` }, el('span', { text: 'Nästa recept' }), el('b', { text: nasta.namn })) : el('span'),
  );
}

/* ------------------------------------------------------------ vy efter adressen */

let forraVy = null;
function route() {
  if (!bok) return;
  const id = decodeURIComponent(location.hash.replace(/^#recept-/, ''));
  const i = location.hash.startsWith('#recept-') ? bok.recept.findIndex((r) => r.id === id) : -1;
  const iRecept = i >= 0;
  $('#vy-innehall').hidden = iRecept;
  $('#vy-recept').hidden = !iRecept;
  document.title = iRecept ? `${bok.recept[i].namn} – The Macro Book` : 'The Macro Book – Mät & Mätt UF';
  if (iRecept) {
    $('#recept-plats').replaceChildren(receptKort(bok.recept[i]), bladder(i));
    window.scrollTo({ top: 0 });
    $('#recept-namn').focus({ preventScroll: true });
  } else if (forraVy) {
    // Tillbaka till innehållet: till receptet man kom ifrån.
    const a = $(`#rutnat a[href="#recept-${forraVy}"]`);
    if (a) { a.scrollIntoView({ block: 'center' }); a.focus({ preventScroll: true }); }
  }
  forraVy = iRecept ? bok.recept[i].id : null;
}
window.addEventListener('hashchange', route);

$('#till-innehall').addEventListener('click', () => {
  if (history.state?.franInnehall) history.back();
  else location.hash = 'innehall-lista';
});
document.addEventListener('click', (e) => {
  const a = e.target.closest('#rutnat a');
  if (a) { e.preventDefault(); history.pushState({ franInnehall: true }, '', a.getAttribute('href')); route(); }
});
window.addEventListener('popstate', route);

/* ------------------------------------------------------------ kalkylatorn (bokens sida Näringsberäkning) */

const kalk = $('#kalkyl');
const tal = (v) => Number(String(v).replace(',', '.').trim());
kalk.addEventListener('submit', (e) => {
  e.preventDefault();
  const vikt = tal($('#kVikt').value);
  const langd = tal($('#kLangd').value);
  const alder = tal($('#kAlder').value);
  const kon = kalk.querySelector('input[name=kon]:checked')?.value;
  const faktor = tal($('#kFaktor').value);
  const ut = $('#kalkyl-svar');
  const fel = [];
  if (!kon) fel.push('välj man eller kvinna');
  if (!(vikt >= 25 && vikt <= 300)) fel.push('skriv din vikt i kg');
  if (!(langd >= 100 && langd <= 250)) fel.push('skriv din längd i cm');
  if (!(alder >= 10 && alder <= 110)) fel.push('skriv din ålder');
  if (fel.length) { ut.textContent = `För att räkna: ${fel.join(', ')}.`; ut.classList.add('fel'); return; }
  const bas = 10 * vikt + 6.25 * langd - 5 * alder + (kon === 'man' ? 5 : -161);
  const fmt = (x) => Math.round(x / 10) * 10;
  ut.classList.remove('fel');
  ut.replaceChildren(
    el('span', { class: 'kalkyl-tal', text: `${fmt(bas * faktor).toLocaleString('sv-SE')} kcal` }),
    el('span', { text: ` per dag. Utan träningsfaktorn är det ${fmt(bas).toLocaleString('sv-SE')} kcal.` }),
  );
});

/* ------------------------------------------------------------ start */

$$('[data-logga-ut]').forEach((b) => b.addEventListener('click', async () => {
  await api('logga-ut', {});
  location.replace('../konto/#logga-in');
}));

(async () => {
  const svar = await api('bok');
  if (svar.status === 401) return location.replace('../konto/#logga-in');
  $('[data-logga-ut]').hidden = !svar.konto;
  if (svar.error === 'vantar_pa_betalning') {
    $('#v-epost').textContent = svar.konto.epost;
    $('#v-swish').textContent = svar.swish || 'Mät & Mätt (Swish-koden finns i vår monter)';
    // Boken öppnas av sig själv när Mät & Mätt har godkänt betalningen.
    const koll = setInterval(async () => {
      if (document.hidden) return;
      const nu = await api('bok');
      if (nu.ok) { clearInterval(koll); location.reload(); }
    }, 8000);
    return visa('vantar');
  }
  if (!svar.ok) {
    $('#fel-text').textContent = text(svar.error);
    return visa('fel');
  }
  bok = svar.bok;
  $('#inloggad-som').textContent = `${bok.recept.length} recept · inloggad som ${svar.konto.namn}`;
  $('#bok-exempel').hidden = !bok.exempel;
  ritaFilter();
  ritaRutnat();
  visa('bok');
  route();
})();
