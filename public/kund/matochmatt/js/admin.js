// Adminsidan för Mät & Mätt: godkänn köp när Swish-betalningen har kommit.
import { api, text, $, $$, el, kontrollera, medan } from './api.js';

const datum = (iso) => (iso ? new Date(iso).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

function visa(vy) {
  $('#vy-in').hidden = vy !== 'in';
  $('#vy-lista').hidden = vy !== 'lista';
  $('[data-logga-ut]').hidden = vy !== 'lista';
}

// Knapp som måste tryckas två gånger, i stället för en ruta som frågar "Är du säker?".
function dubbelKnapp(etikett, fraga, klass, jobb) {
  const b = el('button', { class: `knapp ${klass} r-knapp`, type: 'button', text: etikett });
  let timer = null;
  b.addEventListener('click', async () => {
    if (!b.dataset.redo) {
      b.dataset.redo = '1';
      b.textContent = fraga;
      timer = setTimeout(() => { delete b.dataset.redo; b.textContent = etikett; }, 5000);
      return;
    }
    clearTimeout(timer);
    delete b.dataset.redo;
    b.textContent = etikett;
    await medan(b, jobb);
  });
  return b;
}

function rad(k) {
  const li = el('li', { class: k.status === 'godkand' ? 'godkand' : '' },
    el('div', { class: 'vem' }, el('b', { text: k.namn || '(inget namn)' }), el('span', { text: datum(k.skapad) })),
    el('p', { text: k.epost }),
  );
  const knappar = el('div', { class: 'knappar' });
  const lankRuta = el('div', { class: 'lank-ruta', hidden: '' });

  if (k.status === 'godkand') {
    knappar.append(dubbelKnapp('Ta bort tillgången', 'Tryck igen för att ta bort', 'knapp-linje', () => andra('admin/godkann', { epost: k.epost, godkand: false })));
  } else {
    const g = el('button', { class: 'knapp knapp-oliv r-knapp', type: 'button', text: 'Betalningen har kommit – godkänn' });
    g.addEventListener('click', () => medan(g, () => andra('admin/godkann', { epost: k.epost, godkand: true }, `${k.namn || k.epost} har nu tillgång till boken.`)));
    knappar.append(g);
  }

  const ny = el('button', { class: 'knapp knapp-linje r-knapp', type: 'button', text: 'Länk för nytt lösenord' });
  ny.addEventListener('click', () => medan(ny, async () => {
    const svar = await api('admin/aterstall', { epost: k.epost });
    if (!svar.ok) return fel(svar);
    const falt = el('input', { type: 'text', readonly: '', value: svar.lank, 'aria-label': `Länk för nytt lösenord till ${k.epost}` });
    const kopiera = el('button', { class: 'knapp knapp-linje r-knapp', type: 'button', text: 'Kopiera länken' });
    kopiera.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(svar.lank); kopiera.textContent = 'Kopierad'; } catch { falt.select(); }
    });
    lankRuta.replaceChildren(el('p', { text: `Mejla länken till ${k.epost}. Den fungerar en gång i ${svar.dagar} dagar.` }), falt, kopiera);
    lankRuta.hidden = false;
  }));
  knappar.append(ny, dubbelKnapp('Ta bort kontot', 'Tryck igen för att ta bort', 'knapp-fara', () => andra('admin/ta-bort', { epost: k.epost })));
  li.append(knappar, lankRuta);
  return li;
}

function fel(svar) {
  if (svar.status === 401) return visa('in');
  $('#lista-svar').textContent = text(svar.error);
}

// Listan som visas. Efter Godkänn och Ta bort ändras den direkt med serverns svar, utan att hela listan hämtas om.
let konton = [];

const ordning = (a, b) => (a.status === b.status ? (b.skapad || '').localeCompare(a.skapad || '') : a.status === 'godkand' ? 1 : -1);

async function andra(vag, data, klart = '') {
  const svar = await api(vag, data);
  if (!svar.ok) return fel(svar);
  if (vag === 'admin/ta-bort') konton = konton.filter((k) => k.epost !== data.epost);
  else if (svar.konto) konton = [...konton.filter((k) => k.epost !== svar.konto.epost), svar.konto];
  rita();
  $('#lista-svar').textContent = klart;
}

function rita() {
  konton.sort(ordning);
  const vantar = konton.filter((k) => k.status !== 'godkand');
  const godkanda = konton.filter((k) => k.status === 'godkand');
  $('#vantar-rubrik').textContent = `Väntar på betalning (${vantar.length})`;
  $('#godkand-rubrik').textContent = `Har tillgång till boken (${godkanda.length})`;
  $('#vantar').replaceChildren(...(vantar.length ? vantar.map(rad) : [el('li', { class: 'tom', text: 'Ingen väntar just nu.' })]));
  $('#godkanda').replaceChildren(...(godkanda.length ? godkanda.map(rad) : [el('li', { class: 'tom', text: 'Ingen än.' })]));
}

async function ladda() {
  const svar = await api('admin/konton');
  if (!svar.ok) {
    if (svar.status === 401) return visa('in');
    $('#admin-svar').textContent = text(svar.error);
    return visa('in');
  }
  konton = svar.konton;
  rita();
  $('#lista-svar').textContent = '';
  visa('lista');
}

// Nya köpare dyker upp av sig själva var 15:e sekund medan sidan är öppen. Listan ritas inte om
// mitt i något: inte när en knapp väntar på andra trycket, en länk visas eller fokus är i listan.
function upptagen() {
  return Boolean($('#vy-lista [data-redo], #vy-lista .lank-ruta:not([hidden])') || $('#vy-lista').contains(document.activeElement) && document.activeElement !== document.body);
}
setInterval(() => {
  if (document.hidden || $('#vy-lista').hidden || upptagen()) return;
  ladda();
}, 15000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('#vy-lista').hidden && !upptagen()) ladda();
});

$('#adminform').addEventListener('submit', async (e) => {
  e.preventDefault();
  const losen = $('#aLosen');
  $('#admin-svar').textContent = '';
  if (!kontrollera([[losen, () => (losen.value ? '' : 'Skriv lösenordet.')]])) return;
  const svar = await medan(e.submitter || $('#adminform button[type=submit]'), () => api('admin/logga-in', { losen: losen.value }));
  if (!svar.ok) { $('#admin-svar').textContent = svar.error === 'fel_uppgifter' ? 'Lösenordet stämmer inte.' : text(svar.error); return; }
  losen.value = '';
  await ladda();
  $('#admin-rubrik').focus();
});

$$('[data-logga-ut]').forEach((b) => b.addEventListener('click', async () => {
  await api('admin/logga-ut', {});
  visa('in');
}));

ladda();
