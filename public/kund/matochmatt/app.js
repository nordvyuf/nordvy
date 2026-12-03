// Mät & Mätt UF: beställning och kontakt.
//
// UF-paketet har ingen betalning på sidan. En beställning blir ett färdigskrivet mejl (mailto:)
// till företaget, och besökaren betalar sedan med Swish. Mejlet är inte skickat förrän besökaren
// trycker på skicka i sitt mejlprogram, så sidan skriver aldrig "Tack för din beställning".
// Så länge sidan är ett utkast (DRAFT) öppnas inget mejl.

const DRAFT = true;
const EPOST = 'macrobook65@gmail.com';
const VAROR = {
  online: { namn: 'Online-kokboken', pris: 49 },
  tryckt: { namn: 'Den tryckta boken', pris: 249 }, // "runt 249 kr", bekräftas av kunden
};
const MAX_ANTAL = 10;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;
const giltigEpost = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

function knuff(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

function mailto(amne, rader) {
  return `mailto:${EPOST}?subject=${encodeURIComponent(amne)}&body=${encodeURIComponent(rader.join('\n'))}`;
}

// Visar eller tar bort ett fel och kopplar det till fältet.
function visaFel(falt, text) {
  const rad = document.getElementById(`${falt.id}-fel`);
  rad.textContent = text;
  falt.setAttribute('aria-invalid', String(Boolean(text)));
  if (text) knuff(falt.closest('.val') || falt, 'r-fel');
  return !text;
}

function epostFel(v) {
  if (!v.trim()) return 'Skriv din e-post, så att vi kan svara.';
  if (!giltigEpost(v)) return 'Adressen ser inte rätt ut.';
  return '';
}

// Felet försvinner när fältet blir rätt.
function lyssnaPaRattning(falt, kontroll) {
  falt.addEventListener('input', () => { if (falt.getAttribute('aria-invalid') === 'true') visaFel(falt, kontroll()); });
  falt.addEventListener('change', () => { if (falt.getAttribute('aria-invalid') === 'true') visaFel(falt, kontroll()); });
}

/* ------------------------------------------------------------ beställning */

const ruta = $('#bestall');
const form = $('#bestallform');
const klar = $('#bestall-klar');
const f = {
  namn: $('#bNamn'),
  epost: $('#bEpost'),
  adress: $('#bAdress'),
  anger: $('#bAnger'),
};
let antal = 1;

const vald = () => form.querySelector('input[name=vara]:checked')?.value || 'online';
const skickas = () => form.querySelector('input[name=leverans]:checked')?.value === 'skicka';

const kontroller = {
  namn: () => (f.namn.value.trim() ? '' : 'Skriv ditt namn.'),
  epost: () => epostFel(f.epost.value),
  adress: () => (vald() === 'tryckt' && skickas() && !f.adress.value.trim() ? 'Skriv adressen dit boken ska skickas.' : ''),
  anger: () => (vald() === 'online' && !f.anger.checked ? 'Kryssa i rutan för att kunna köpa online-kokboken.' : ''),
};
for (const [k, falt] of Object.entries(f)) lyssnaPaRattning(falt, kontroller[k]);

function uppdatera() {
  const v = vald();
  $('.del-tryckt', form).hidden = v !== 'tryckt';
  $('.del-online', form).hidden = v !== 'online';
  $('.del-adress', form).hidden = !(v === 'tryckt' && skickas());
  $('#antal').textContent = String(antal);
  $('[data-antal="-1"]', form).disabled = antal <= 1;
  $('[data-antal="1"]', form).disabled = antal >= MAX_ANTAL;
  const summa = v === 'online' ? VAROR.online.pris : VAROR.tryckt.pris * antal;
  $('#summa').textContent = v === 'tryckt' && skickas() ? `${kr(summa)} + frakt` : kr(summa);
}

form.addEventListener('change', uppdatera);
$$('[data-antal]', form).forEach((b) =>
  b.addEventListener('click', () => {
    antal = Math.min(MAX_ANTAL, Math.max(1, antal + Number(b.dataset.antal)));
    uppdatera();
  }),
);

let oppnare = null;
function oppna(vara, knapp) {
  oppnare = knapp;
  form.reset();
  antal = 1;
  for (const falt of Object.values(f)) visaFel(falt, '');
  form.querySelector(`input[name=vara][value=${vara}]`).checked = true;
  form.hidden = false;
  klar.hidden = true;
  uppdatera();
  ruta.showModal();
  requestAnimationFrame(() => f.namn.focus());
}

$$('[data-bestall]').forEach((b) => b.addEventListener('click', () => oppna(b.dataset.bestall, b)));
$$('[data-stang]', ruta).forEach((b) => b.addEventListener('click', () => ruta.close()));
ruta.addEventListener('click', (e) => { if (e.target === ruta) ruta.close(); });
ruta.addEventListener('close', () => oppnare?.focus());

form.addEventListener('submit', (e) => {
  e.preventDefault();
  let forsta = null;
  for (const k of ['namn', 'epost', 'adress', 'anger']) {
    const ok = visaFel(f[k], kontroller[k]());
    if (!ok && !forsta) forsta = f[k];
  }
  if (forsta) return forsta.focus();

  const v = vald();
  const vara = VAROR[v];
  const rader = [
    `Vara: ${vara.namn}`,
    v === 'tryckt' ? `Antal: ${antal}` : null,
    `Pris: ${v === 'online' ? kr(vara.pris) : kr(vara.pris * antal)}${v === 'tryckt' && skickas() ? ' + frakt' : ''}`,
    v === 'tryckt' ? `Leverans: ${skickas() ? 'skicka till adressen nedan' : 'hämtar i Malmö'}` : 'Leverans: mejla online-kokboken till min e-post',
    v === 'tryckt' && skickas() ? `Adress: ${f.adress.value.trim()}` : null,
    '',
    `Namn: ${f.namn.value.trim()}`,
    `E-post: ${f.epost.value.trim()}`,
    v === 'online' ? '\nJag vill få online-kokboken direkt efter betalningen och förstår att ångerrätten då upphör.' : null,
  ].filter((r) => r !== null);

  if (!DRAFT) location.href = mailto(`Beställning: ${vara.namn}`, rader);

  $('#klar-text').textContent = DRAFT
    ? 'Utkast: inget mejl öppnas än. På den färdiga sidan öppnas nu ett mejl med din beställning. Skicka det, så är beställningen klar. Sedan betalar du med Swish.'
    : 'Nu öppnas ett mejl med din beställning. Skicka det, så är beställningen klar. Sedan betalar du med Swish, och vi hör av oss när vi har sett betalningen.';
  form.hidden = true;
  klar.hidden = false;
  requestAnimationFrame(() => klar.focus());
});

/* ------------------------------------------------------------ kontakt */

const kform = $('#kontaktform');
const k = { namn: $('#kNamn'), epost: $('#kEpost'), text: $('#kText') };
const kkontroller = {
  namn: () => (k.namn.value.trim() ? '' : 'Skriv ditt namn.'),
  epost: () => epostFel(k.epost.value),
  text: () => (k.text.value.trim() ? '' : 'Skriv ditt meddelande.'),
};
for (const [n, falt] of Object.entries(k)) lyssnaPaRattning(falt, kkontroller[n]);

kform.addEventListener('submit', (e) => {
  e.preventDefault();
  let forsta = null;
  for (const n of ['namn', 'epost', 'text']) {
    const ok = visaFel(k[n], kkontroller[n]());
    if (!ok && !forsta) forsta = k[n];
  }
  const svar = $('#kSvar');
  if (forsta) { svar.textContent = ''; return forsta.focus(); }
  if (!DRAFT) {
    location.href = mailto('Fråga via hemsidan', [`Namn: ${k.namn.value.trim()}`, `E-post: ${k.epost.value.trim()}`, '', k.text.value.trim()]);
  }
  svar.textContent = DRAFT
    ? 'Utkast: inget skickas än. På den färdiga sidan öppnas ett mejl med ditt meddelande, som du skickar.'
    : `Nu öppnas ett mejl med ditt meddelande. Skicka det, så får vi det. Öppnades inget mejl? Skriv till ${EPOST}.`;
  knuff(svar, 'r-klar');
});
