// Frågesidan: sök bland frågorna. Alla frågor finns i HTML även utan skript.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const input = $('#sok');
const items = $$('.faq details').map((node) => ({ node, text: node.textContent.toLocaleLowerCase('sv-SE') }));

// Vardagsord som inte står i svaren.
const same = { avbryta: 'säg', avsluta: 'säg', uppsägning: 'säg', bindningstid: 'bindningstid', mobilen: 'sida', kort: 'kortbetalning', kosta: 'kostar', pris: 'kostar', pengar: 'betala', garanti: 'testveckan', ångra: 'testveckan' };
input.addEventListener('input', () => {
  const words = input.value.toLocaleLowerCase('sv-SE').split(/\s+/).filter((w) => w.length > 1);
  let hits = 0;
  for (const { node, text } of items) {
    const hit = words.every((w) => text.includes(w) || (same[w] && text.includes(same[w])));
    node.hidden = !hit;
    node.open = hit && words.length > 0 && hits < 2;
    if (hit) hits += 1;
  }
  $$('.faq-group').forEach((group) => { group.hidden = !$('details:not([hidden])', group); });
  $('.faq-none').hidden = hits > 0;
});
$('.find').hidden = false;
if (location.hash) $(location.hash)?.scrollIntoView();
