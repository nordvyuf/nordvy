// Tass i Klass Hundsalong (utkast från Nordvy UF): "öppet nu", dagens rad i öppettiderna och bokningsrutan.
// Så länge sidan är ett utkast (DRAFT) är bokningen inte kopplad: knappen visar bara en ruta.

const DRAFT = true;
// Öppettider från Google. 0 = söndag. Varje pass är [från, till] i timmar.
const HOURS = { 2: [[11, 19]], 3: [[11, 19]], 4: [[11, 19]], 5: [[11, 19]], 6: [[11, 16]] };
const DAYS = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'];

const $ = (s) => document.querySelector(s);
const fmt = (h) => (h % 1 ? `${Math.floor(h)}.${String(Math.round((h % 1) * 60)).padStart(2, '0')}` : String(h));

/* ---------------------------------------------------------------- öppet nu */
// Tid i Sverige, oavsett var besökaren är.
const parts = Object.fromEntries(
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false })
    .formatToParts(new Date()).map((p) => [p.type, p.value]),
);
const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
const now = (Number(parts.hour) % 24) + Number(parts.minute) / 60;

function status() {
  // Källorna anger olika stängningstid på fredagar.
  if (day === 5 && now >= 11 && now < 19) {
    return { open: false, text: 'Ring för fredagens öppettider' };
  }
  const today = HOURS[day] || [];
  const open = today.find(([f, t]) => now >= f && now < t);
  if (open) return { open: true, text: `Öppet nu, till ${fmt(open[1])}` };
  const later = today.find(([f]) => now < f);
  if (later) return { open: false, text: `Stängt nu. Öppnar i dag ${fmt(later[0])}` };
  for (let i = 1; i <= 7; i++) {
    const d = (day + i) % 7;
    if ((HOURS[d] || []).length) {
      return { open: false, text: `Stängt nu. Öppnar ${i === 1 ? 'i morgon' : 'på ' + DAYS[d]} ${fmt(HOURS[d][0][0])}` };
    }
  }
  return { open: false, text: 'Stängt nu' };
}
const s = status();
document.querySelectorAll('[data-nu]').forEach((el) => {
  el.textContent = s.text;
  el.dataset.open = String(s.open);
});
// Markera dagens rad i tabellen med öppettider.
document.querySelectorAll('[data-dagar]').forEach((row) => {
  if (row.dataset.dagar.split(',').map(Number).includes(day)) row.classList.add('idag');
});

/* ---------------------------------------------------------------- bokning */
const dialog = $('#bokaruta');
document.querySelectorAll('[data-boka]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    if (!DRAFT) return; // på en riktig sida går länken till bokningen
    e.preventDefault();
    dialog.showModal();
  });
});
dialog?.querySelector('[data-stang]')?.addEventListener('click', () => dialog.close());
dialog?.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

/* ---------------------------------------------------------------- testläge */
// ?utan-foton visar platshållare i stället för fotona.
if (new URLSearchParams(location.search).has('utan-foton')) document.documentElement.classList.add('nophoto');
