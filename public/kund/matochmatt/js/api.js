// Gemensamt för kontosidan, boken och adminsidan: anrop till /api/matochmatt/ och formulärfel.

export const EPOST = 'macrobook65@gmail.com';

const TEXTER = {
  ogiltigt_namn: 'Skriv ditt namn.',
  ogiltig_epost: 'Adressen ser inte rätt ut.',
  for_kort_losen: 'Lösenordet behöver vara minst 8 tecken.',
  samtycke_kravs: 'Kryssa i rutan för att kunna köpa.',
  finns_redan: 'Det finns redan ett konto med den e-posten. Logga in i stället.',
  fel_uppgifter: 'E-posten eller lösenordet stämmer inte.',
  ogiltig_kod: 'Länken fungerar inte längre. Be om en ny.',
  for_manga_forsok: 'För många försök. Vänta en minut och prova igen.',
  inte_kopplad: 'Inloggningen är inte kopplad än. Den öppnar snart.',
  kop_pausat: `Online-kokboken går snart att köpa här. Vill du veta när? Mejla ${'macrobook65@gmail.com'}.`,
  admin_saknas: 'Adminsidan är inte kopplad än. Nordvy behöver lägga in lösenordet.',
  natverk: 'Det gick inte att nå servern. Kontrollera internet och prova igen.',
};
export const text = (kod) => TEXTER[kod] || 'Något gick fel. Prova igen om en stund.';

export async function api(vag, data) {
  try {
    const r = await fetch(`/api/matochmatt/${vag}`, data === undefined
      ? { credentials: 'same-origin' }
      : { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
    const j = await r.json().catch(() => ({}));
    return { status: r.status, ...j };
  } catch {
    return { status: 0, ok: false, error: 'natverk' };
  }
}

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function knuff(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

// Visar ett fel under fältet (eller tar bort det). Raden heter <fältets id>-fel.
export function visaFel(falt, meddelande) {
  const rad = document.getElementById(`${falt.id}-fel`);
  if (rad) rad.textContent = meddelande || '';
  falt.setAttribute('aria-invalid', String(Boolean(meddelande)));
  if (meddelande) knuff(falt.closest('.val') || falt, 'r-fel');
  return !meddelande;
}

// Kontrollerar fälten i ordning. Felen försvinner när fältet blir rätt. Ger true om allt stämmer.
export function kontrollera(regler) {
  let forsta = null;
  for (const [falt, regel] of regler) {
    if (!falt.dataset.lyssnar) {
      falt.dataset.lyssnar = '1';
      const om = () => { if (falt.getAttribute('aria-invalid') === 'true') visaFel(falt, regel()); };
      falt.addEventListener('input', om);
      falt.addEventListener('change', om);
    }
    if (!visaFel(falt, regel()) && !forsta) forsta = falt;
  }
  forsta?.focus();
  return !forsta;
}

export const giltigEpost = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
export const epostRegel = (falt) => () => (!falt.value.trim() ? 'Skriv din e-post.' : giltigEpost(falt.value) ? '' : 'Adressen ser inte rätt ut.');

// Knappen visar att något händer och kan inte tryckas två gånger.
export async function medan(knapp, jobb) {
  const t = knapp.textContent;
  knapp.disabled = true;
  knapp.textContent = 'Vänta…';
  try { return await jobb(); } finally { knapp.disabled = false; knapp.textContent = t; }
}

export function el(tag, attr = {}, ...barn) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  for (const b of barn) if (b != null && b !== false) n.append(b);
  return n;
}
