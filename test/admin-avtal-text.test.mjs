// Tester för avtalstexten. Påhittad kund.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avtalText, standardPris, AVTAL_VERSION, PAKET_INNEHALL } from '../src/admin/avtal-text.js';

test('standardpriserna kommer från paketen på nordvyuf.se', () => {
  assert.deepEqual(standardPris('UF'), { belopp: 499, manadsavgift: 0 });
  assert.deepEqual(standardPris('Bas'), { belopp: 2999, manadsavgift: 149 });
  assert.deepEqual(standardPris('Premium'), { belopp: 5999, manadsavgift: 299 });
});

test('Premium: kund, priser, version, bilaga och inga hakparenteser kvar', () => {
  const t = avtalText({ foretag: 'Testbageriet AB', paket: 'Premium', belopp: 5999, manadsavgift: 299, datum: '2027-01-12' });
  assert.match(t, /mellan Nordvy UF och Testbageriet AB/);
  assert.match(t, /Engångspris: 5\s999 kr/);
  assert.match(t, /Månadsavgift: 299 kr i månaden/);
  assert.match(t, new RegExp(`Version ${AVTAL_VERSION}, 12 januari 2027`));
  assert.match(t, /registreras och betalas av Nordvy/);
  assert.match(t, /30 juni 2027/);
  for (const rad of PAKET_INNEHALL.Premium) assert.ok(t.includes(`- ${rad}`), rad);
  assert.doesNotMatch(t, /\[|\]/);
});

test('UF: ingen månadsavgift och ingen egen domän', () => {
  const t = avtalText({ foretag: 'Testglass UF', paket: 'UF', belopp: 499, manadsavgift: 0, datum: '2027-01-12' });
  assert.match(t, /Ingen månadsavgift/);
  assert.match(t, /adress under nordvyuf\.se/);
  assert.doesNotMatch(t, /registreras och betalas av Nordvy/);
});
