// Saltö Havsbad (påhittad demo): julafton och juldagen går inte att boka.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const js = readFileSync(new URL('../public/demo/salto/salt.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/demo/salto/index.html', import.meta.url), 'utf8');

test('Saltö: 24 och 25 december är stängda i bokningen', () => {
  const m = js.match(/const closed=i=>\{[^\n]+\}/);
  assert.ok(m, 'closed() finns');
  let base = new Date(2026, 11, 21, 12);
  const date = (i) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + i + 1, 12);
  const closed = new Function('date', `${m[0]};return closed`)(date);
  // 21/12 + i + 1: i=2 är 24/12, i=3 är 25/12.
  assert.deepEqual([0, 1, 2, 3, 4].map(closed), [false, false, true, true, false]);
  base = new Date(2027, 0, 10, 12);
  assert.equal([...Array(90).keys()].some(closed), false);
  assert.match(js, /\(closed\(i\)\?' disabled':''\)/);
  assert.match(html, /utom julafton och juldagen/);
  assert.match(html, /<meta name="robots" content="noindex">/);
});
