// Tester för mejlmallarna. All data är påhittad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MALLAR, renderMall, mallVarden, svDatum } from '../src/admin/mallar.js';

const kund = { namn: 'Testbageriet AB', kontakt_namn: 'Anna Test', steg_sedan: '2027-01-12T09:00:00.000Z', saknas: null, adress_sida: 'https://testbageriet.nordvyuf.se/' };

test('svDatum skriver veckodag och datum på svenska', () => {
  assert.equal(svDatum('2027-01-14'), 'torsdag 14 januari');
});

test('mallVarden: förnamn, utkastdatum två vardagar fram och reservtext för det som saknas', () => {
  const v = mallVarden(kund);
  assert.equal(v.fornamn, 'Anna');
  assert.equal(v.foretag, 'Testbageriet AB');
  assert.equal(v.datum, 'torsdag 14 januari');
  assert.match(v.saknas, /förra mejl/);
  assert.equal(v.lank, 'https://testbageriet.nordvyuf.se/');
  assert.equal(mallVarden({ ...kund, kontakt_namn: null }).fornamn, 'där');
});

test('renderMall fyller i alla platshållare och lägger till signaturen', () => {
  const m = renderMall('tack-intervju', mallVarden(kund));
  assert.match(m.amne, /Anna/);
  assert.match(m.text, /torsdag 14 januari/);
  assert.match(m.text, /Nordvy UF\nnordvyuf\.se$/);
  assert.doesNotMatch(m.text + m.amne, /\{[a-z]+\}/);
});

test('renderMall vägrar när ett värde saknas', () => {
  assert.throws(() => renderMall('live', mallVarden({ ...kund, adress_sida: null })), /lank/);
  assert.throws(() => renderMall('finns-inte', {}), /finns-inte/);
});

test('alla mallar använder bara kända platshållare', () => {
  const kanda = new Set(['betalsatt','betald_datum','fornamn', 'foretag', 'datum', 'saknas', 'lank', 'avtal_lank', 'avtal_text', 'godkand', 'faktura_nr', 'faktura_belopp', 'forfallo', 'faktura_vad', 'krediterar', 'rapport_manad', 'rapport_besok', 'rapport_sidor', 'rapport_klick']);
  for (const [id, m] of Object.entries(MALLAR)) {
    for (const [, k] of `${m.amne} ${m.text}`.matchAll(/\{([a-z_]+)\}/g)) assert.ok(kanda.has(k), `${id}: okänd platshållare {${k}}`);
  }
});
