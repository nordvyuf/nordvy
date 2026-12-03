// Online-kokboken: visas bara för inloggade som har betalat. Allt innehåll kommer från API:et.
import { api, text, $, $$, el } from './api.js';

function visa(vy) {
  $('#laddar').hidden = true;
  for (const v of ['bok', 'vantar', 'fel']) $(`#vy-${v}`).hidden = v !== vy;
}

function mangdTabell(rader) {
  return el('table', { class: 'mangd' },
    el('colgroup', {}, el('col', { class: 'c-mangd' }), el('col')),
    el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Mängd' }), el('th', { scope: 'col', text: 'Ingrediens' }))),
    el('tbody', {}, ...rader.map(([m, t]) => el('tr', {}, el('td', { text: m }), el('td', { text: t })))),
  );
}

function recept(r) {
  const id = `recept-${r.id}`;
  const meta = [r.portioner && ['Portioner', r.portioner], r.tid && ['Tid', r.tid]].filter(Boolean);
  const n = r.naring || {};
  const naring = [['Protein', n.protein], ['Kolhydrater', n.kolhydrater], ['Fett', n.fett], ['Fiber', n.fiber]].filter(([, v]) => v);
  return el('article', { class: 'kort', id, 'aria-labelledby': `${id}-rubrik` },
    el('div', { class: 'kort-topp' },
      el('h2', { id: `${id}-rubrik`, text: r.namn, style: 'font-size:clamp(1.6rem,4vw,2.2rem)' }),
      meta.length ? el('p', { class: 'kort-meta' }, ...meta.map(([k, v]) => el('span', {}, el('b', { text: `${k}: ` }), v))) : null,
    ),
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
      el('h3', { class: 'kort-h', text: 'Näringsvärde', style: 'margin:0;padding-bottom:8px;border-bottom:8px solid var(--svart);font-size:1.3rem' }),
      el('p', { class: 'per', text: n.per || 'Per portion' }),
      el('ul', {},
        n.energi ? el('li', { class: 'kcal' }, el('span', { text: 'Energi' }), el('span', { text: n.energi })) : null,
        ...naring.map(([k, v]) => el('li', {}, el('span', { text: k }), el('span', { text: v }))),
      ),
    ) : null,
  );
}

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
    $('#v-swish').textContent = svar.swish || 'Swish-numret, som kommer snart,';
    return visa('vantar');
  }
  if (!svar.ok) {
    $('#fel-text').textContent = text(svar.error);
    return visa('fel');
  }
  const { bok, konto } = svar;
  $('#inloggad-som').textContent = `Inloggad som ${konto.namn}`;
  $('#bok-exempel').hidden = !bok.exempel;
  const lista = $('#innehall-lista');
  lista.hidden = bok.recept.length < 2;
  lista.replaceChildren(...bok.recept.map((r) => el('li', {}, el('a', { href: `#recept-${r.id}`, text: r.namn }))));
  $('#recepten').replaceChildren(...bok.recept.map(recept));
  visa('bok');
})();
