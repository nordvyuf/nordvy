// Kontosidan: skapa konto (köp), logga in, nytt lösenord och "betala med Swish".
import { api, text, $, $$, kontrollera, epostRegel, medan } from './api.js';

const VYER = ['skapa', 'logga-in', 'aterstall', 'vantar', 'fel'];

function visa(vy, { fokus = true } = {}) {
  $('#laddar').hidden = true;
  for (const v of VYER) $(`#vy-${v}`).hidden = v !== vy;
  if (fokus) $(`#vy-${vy} h1`).focus();
}

let swish = '';

let koll = null;
function visaKonto(konto) {
  if (konto.status === 'godkand') return location.replace('../boken/');
  $('#v-epost').textContent = konto.epost;
  $('#v-swish').textContent = swish || 'Mät & Mätt';
  $('#v-utan-nummer').hidden = Boolean(swish);
  visa('vantar');
  // Boken öppnas av sig själv när Mät & Mätt har godkänt betalningen (till exempel i montern på UF-mässan).
  clearInterval(koll);
  koll = setInterval(async () => {
    if (document.hidden || $('#vy-vantar').hidden) return;
    const jag = await api('jag');
    if (jag.konto?.status === 'godkand') { clearInterval(koll); location.replace('../boken/'); }
  }, 8000);
}

function serverFel(ruta, svar) {
  if (svar.error === 'inte_kopplad' || svar.error === 'kop_pausat') { $('#fel-text').textContent = text(svar.error); return visa('fel'); }
  ruta.textContent = text(svar.error);
}

$$('[data-vy]').forEach((b) => b.addEventListener('click', () => {
  history.replaceState(null, '', b.dataset.vy === 'logga-in' ? '#logga-in' : location.pathname);
  visa(b.dataset.vy);
}));

$$('[data-logga-ut]').forEach((b) => b.addEventListener('click', async () => {
  await api('logga-ut', {});
  visa('logga-in');
}));

// Skapa konto
const s = { namn: $('#sNamn'), epost: $('#sEpost'), losen: $('#sLosen'), samtycke: $('#sSamtycke') };
$('#skapaform').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ruta = $('#skapa-svar');
  ruta.textContent = '';
  const ok = kontrollera([
    [s.namn, () => (s.namn.value.trim() ? '' : 'Skriv ditt namn.')],
    [s.epost, epostRegel(s.epost)],
    [s.losen, () => (s.losen.value.length >= 8 ? '' : 'Lösenordet behöver vara minst 8 tecken.')],
    [s.samtycke, () => (s.samtycke.checked ? '' : 'Kryssa i rutan för att kunna köpa.')],
  ]);
  if (!ok) return;
  const svar = await medan(e.submitter || $('#skapaform button[type=submit]'), () =>
    api('registrera', { namn: s.namn.value, epost: s.epost.value, losen: s.losen.value, samtycke: s.samtycke.checked }));
  if (svar.ok) return visaKonto(svar.konto);
  serverFel(ruta, svar);
});

// Logga in
const i = { epost: $('#iEpost'), losen: $('#iLosen') };
$('#inform').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ruta = $('#in-svar');
  ruta.textContent = '';
  const ok = kontrollera([
    [i.epost, epostRegel(i.epost)],
    [i.losen, () => (i.losen.value ? '' : 'Skriv ditt lösenord.')],
  ]);
  if (!ok) return;
  const svar = await medan(e.submitter || $('#inform button[type=submit]'), () => api('logga-in', { epost: i.epost.value, losen: i.losen.value }));
  if (svar.ok) return visaKonto(svar.konto);
  serverFel(ruta, svar);
});

// Nytt lösenord via länk från Mät & Mätt
const kod = new URLSearchParams(location.search).get('aterstall');
$('#nyform').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ruta = $('#ny-svar');
  ruta.textContent = '';
  const losen = $('#nLosen');
  if (!kontrollera([[losen, () => (losen.value.length >= 8 ? '' : 'Lösenordet behöver vara minst 8 tecken.')]])) return;
  const svar = await medan(e.submitter || $('#nyform button[type=submit]'), () => api('aterstall', { kod, losen: losen.value }));
  if (svar.ok) { history.replaceState(null, '', location.pathname); return visaKonto(svar.konto); }
  serverFel(ruta, svar);
});

// Vilken vy ska visas först?
(async () => {
  if (kod) return visa('aterstall', { fokus: false });
  const jag = await api('jag');
  if (jag.error === 'inte_kopplad') { $('#fel-text').textContent = text('inte_kopplad'); return visa('fel', { fokus: false }); }
  swish = jag.swish || '';
  if (jag.inloggad) return visaKonto(jag.konto);
  if (location.hash === '#logga-in') return visa('logga-in', { fokus: false });
  if (!jag.kop) { $('#fel-text').textContent = text('kop_pausat'); return visa('fel', { fokus: false }); }
  visa('skapa', { fokus: false });
})();
