// Salong Lind, Nordvys Premium-demo (påhittat företag). Bokningslänkarna är inte kopplade till något Cal.com-konto,
// så de öppnar en förklaring. På en riktig sida: import { bindBookingLinks } from '/assets/cal.js' och kundens konto.
const dialog = document.getElementById('boka-demo');
for (const a of document.querySelectorAll('[data-boka]')) {
  a.addEventListener('click', (ev) => {
    ev.preventDefault();
    dialog.querySelector('[data-tjanst]').textContent = a.dataset.boka;
    dialog.showModal();
  });
}
dialog.querySelector('button').addEventListener('click', () => dialog.close());

// ?utan-foton visar platshållarna, så att sidan kan bedömas utan lånade foton.
if (new URLSearchParams(location.search).has('utan-foton')) document.documentElement.classList.add('utan-foton');
