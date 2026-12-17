// Statistik för kundsidor (Bas och Premium): räknar sidvisningar och klick per dag, utan kakor och utan IP-adresser.
// Siffrorna hamnar i månadsrapporten till kunden.
// Länka med <script type="module" src="/assets/kund/statistik.js"></script> och sätt kundsidans mapp på <html>:
//   <html lang="sv" data-nv-sida="salonglind">
// Knappar som ska räknas får data-nv-klick, till exempel <a href="…" data-nv-klick="boka">. Namnet: små bokstäver,
// siffror och bindestreck (boka, kop, ring, swish, presentkort).
// Inget räknas på förhandsvisningar, lokalt, i utkast (data-nv-utkast på <html>) eller om besökaren bett att inte spåras.
const root = document.documentElement;
const sida = root.dataset.nvSida;
const riktig = /^https:$/.test(location.protocol) && !/workers\.dev$|localhost/.test(location.hostname);
const av = !sida || !riktig || 'nvUtkast' in root.dataset || navigator.doNotTrack === '1' || navigator.webdriver;

function skicka(data) {
  if (av) return;
  try {
    fetch('/api/kund/statistik', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sida, ...data }) }).catch(() => {});
  } catch {
    /* statistiken får aldrig störa sidan */
  }
}

skicka({ sokvag: location.pathname });
document.addEventListener('click', (ev) => {
  const el = ev.target instanceof Element ? ev.target.closest('[data-nv-klick]') : null;
  if (el) skicka({ klick: el.getAttribute('data-nv-klick') });
});
