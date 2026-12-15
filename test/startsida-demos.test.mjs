// Startsidan: fem demosidor med Sump först, och sidan "Arbete vi gjort" i menyn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const index = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const exempel = index.slice(index.indexOf('<section id="exempel"'), index.indexOf('</section>', index.indexOf('<section id="exempel"')));

test('startsidan har fem demosidor, Sump först, alla i samma mönster', () => {
  const items = [...exempel.matchAll(/<article class="demo-item[^"]*"[^>]*>([\s\S]*?)<\/article>/g)].map((m) => m[1]);
  assert.equal(items.length, 5);
  const hrefs = items.map((i) => i.match(/class="shot" href="([^"]+)"/)[1]);
  assert.deepEqual(hrefs, ['/demo/sump/', '/demo/salong-ask/', '/demo/fogen-snickeri/', '/demo/solkorn/', '/demo/havsglas-uf/']);
  for (const [i, item] of items.entries()) {
    assert.match(item, /<iframe src="\/demo\/[a-z-]+\/[^"]*" title="" loading="lazy" tabindex="-1" aria-hidden="true"><\/iframe>/, hrefs[i]);
    assert.match(item, /<p class="demo-meta"><span>Demo<\/span>/, hrefs[i]);
    assert.ok(existsSync(new URL(`../public${hrefs[i]}index.html`, import.meta.url)), hrefs[i]);
  }
  assert.match(exempel, /Fem demosidor/);
  assert.doesNotMatch(exempel, /Fyra demosidor/);
});
