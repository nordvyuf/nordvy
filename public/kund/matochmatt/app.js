// Mät & Mätt UF: köpknapp och kontakt.
//
// Kontaktformuläret blir ett färdigskrivet mejl (mailto:) till företaget. Mejlet är inte skickat
// förrän besökaren trycker på skicka i sitt mejlprogram. Så länge sidan är ett utkast (DRAFT)
// öppnas inget mejl.

const DRAFT = true;
const EPOST = 'macrobook65@gmail.com';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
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

/* ------------------------------------------------------------ köp (kommer snart) */

// Inloggning och köp byggs när kunden har skickat mer om den digitala boken.
// Tills dess visar köpknappen en ruta som säger att köpet öppnar snart.
const ruta = $('#bestall');
let oppnare = null;
$$('[data-bestall]').forEach((b) => b.addEventListener('click', () => {
  oppnare = b;
  ruta.showModal();
  requestAnimationFrame(() => $('.stang', ruta).focus());
}));
$$('[data-stang]', ruta).forEach((b) => b.addEventListener('click', () => ruta.close()));
ruta.addEventListener('click', (e) => { if (e.target === ruta) ruta.close(); });
ruta.addEventListener('close', () => oppnare?.focus());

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
