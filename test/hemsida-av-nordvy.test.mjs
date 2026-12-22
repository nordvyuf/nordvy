// Kundsidornas länk till oss, öppettiderna och nyckelfilen för IndexNow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('kundsidorna länkar till oss med nofollow', () => {
  for (const f of ['matochmatt/index', 'matochmatt/boken/index', 'matochmatt/konto/index', 'reboard/index']) {
    const a = read(`public/kund/${f}.html`).match(/<a [^>]*href="https:\/\/nordvyuf\.se\/"[^>]*>Hemsida av Nordvy<\/a>/);
    assert.ok(a, f);
    assert.match(a[0], /rel="nofollow noopener"/, f);
  }
});

test('öppettiderna är samma på kontaktsidan och i strukturerad data', () => {
  assert.match(read('public/kontakt.html'), /Mån–fre 15\.30–19, lör 10–15/);
  const ld = JSON.parse(read('public/index.html').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(ld['@graph'][0].openingHoursSpecification.map((o) => [o.opens, o.closes]), [['15:30', '19:00'], ['10:00', '15:00']]);
});

test('nyckelfilen för IndexNow stämmer med skriptet', () => {
  const key = read('scripts/indexnow.mjs').match(/const key = '([0-9a-f]{32})'/)[1];
  assert.equal(read(`public/${key}.txt`), key);
});
