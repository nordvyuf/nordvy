// Kontaktformulär för kundsidor (Bas och Premium). Meddelandet mejlas till kundens formulärsadress via Nordvys server,
// med besökaren som svarsadress. Kunden svarar direkt i sitt mejlprogram.
//   <form data-nv-formular novalidate>
//     <label for="f-namn">Namn</label><input id="f-namn" name="namn" required autocomplete="name">
//     <label for="f-epost">E-post</label><input id="f-epost" name="epost" type="email" required autocomplete="email">
//     <label for="f-tel">Telefon (valfritt)</label><input id="f-tel" name="telefon" autocomplete="tel">
//     <label for="f-medd">Meddelande</label><textarea id="f-medd" name="meddelande" required></textarea>
//     <button type="submit">Skicka</button>
//     <p data-nv-status role="status" aria-live="polite"></p>
//   </form>
//   <script type="module" src="/assets/kund/formular.js"></script>
// Kundsidans mapp läses från <html data-nv-sida="…">. data-demo på formuläret skickar inget (utkast och demosidor).
// Skydd mot robotar: ett dolt fält och en minsta tid. Felet visas vid fältet, kopplat med aria-describedby.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TEXT = {
  namn: 'Skriv ditt namn.',
  epost: 'Skriv din e-postadress, så att vi kan svara.',
  epostFel: 'Adressen ser inte rätt ut. Kontrollera den.',
  meddelande: 'Skriv vad du vill fråga om.',
  skickar: 'Skickar …',
  klart: 'Tack! Ditt meddelande är skickat. Vi svarar så snart vi kan.',
  demo: 'Det här är en demosida, så inget skickades. På en riktig sida går meddelandet direkt till företaget.',
  fel: 'Det gick inte att skicka just nu. Försök igen om en stund, eller ring oss.',
};

function felVid(falt, text) {
  const id = `${falt.id || falt.name}-fel`;
  let p = document.getElementById(id);
  if (!text) {
    p?.remove();
    falt.removeAttribute('aria-invalid');
    return;
  }
  if (!p) {
    p = document.createElement('p');
    p.id = id;
    p.className = 'nv-falt-fel';
    falt.insertAdjacentElement('afterend', p);
  }
  p.textContent = text;
  falt.setAttribute('aria-invalid', 'true');
  falt.setAttribute('aria-describedby', id);
}

function kontrollera(form) {
  const f = form.elements;
  const fel = [];
  const satt = (falt, text) => {
    if (!falt) return;
    felVid(falt, text);
    if (text) fel.push(falt);
  };
  satt(f.namn, f.namn?.value.trim() ? '' : TEXT.namn);
  const epost = f.epost?.value.trim() || '';
  satt(f.epost, !epost ? TEXT.epost : EMAIL.test(epost) ? '' : TEXT.epostFel);
  satt(f.meddelande, f.meddelande?.value.trim() ? '' : TEXT.meddelande);
  return fel;
}

for (const form of document.querySelectorAll('form[data-nv-formular]')) {
  const startad = Date.now();
  const status = form.querySelector('[data-nv-status]');
  // Dolt fält som bara robotar fyller i.
  const falla = document.createElement('div');
  falla.setAttribute('aria-hidden', 'true');
  falla.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden';
  falla.innerHTML = '<label>Lämna tomt<input name="webbplats" tabindex="-1" autocomplete="off"></label>';
  form.append(falla);
  let provat = false;
  form.addEventListener('input', () => provat && kontrollera(form));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    provat = true;
    const fel = kontrollera(form);
    if (fel.length) return fel[0].focus();
    const knapp = form.querySelector('[type="submit"]');
    const visa = (text) => status && (status.textContent = text);
    if ('demo' in form.dataset) {
      visa(TEXT.demo);
      return;
    }
    knapp && (knapp.disabled = true);
    visa(TEXT.skickar);
    const data = Object.fromEntries(new FormData(form));
    try {
      const res = await fetch('/api/kund/formular', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...data, sida: document.documentElement.dataset.nvSida, startad }) });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      provat = false;
      visa(TEXT.klart);
      form.dispatchEvent(new CustomEvent('nv-skickat', { bubbles: true }));
    } catch {
      visa(TEXT.fel);
    } finally {
      knapp && (knapp.disabled = false);
    }
  });
}
