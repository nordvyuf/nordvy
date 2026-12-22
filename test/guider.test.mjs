// Guiderna: skapade av scripts/guider.mjs, i sidkartan, med rätt priser, och frågorna på /fragor som strukturerad data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GUIDES, firstYear, questions, render, withFaq } from '../scripts/guider.mjs';

const read = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const ld = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);

test('filerna är desamma som skriptet skapar', () => {
  for (const page of GUIDES) assert.equal(read(`${page.slug}.html`), render(page), `${page.slug}: kör node scripts/guider.mjs`);
  assert.equal(read('fragor.html'), withFaq(read('fragor.html')), 'fragor: kör node scripts/guider.mjs');
});

test('guiderna har bra längd på titel och beskrivning, finns i sidkartan och länkas från sidfoten', async () => {
  const worker = (await import('../src/worker.js')).default;
  const env = { ASSETS: { fetch: async () => new Response('nej', { status: 404 }) }, SITE_URL: 'https://nordvyuf.se' };
  const map = await (await worker.fetch(new Request('https://nordvyuf.se/sitemap.xml'), env)).text();
  for (const page of GUIDES) {
    assert.ok(page.title.length <= 62, page.title);
    assert.ok(page.description.length <= 160, `${page.slug}: ${page.description.length}`);
    assert.ok(map.includes(`<loc>https://nordvyuf.se/${page.slug}</loc>`));
    for (const f of ['index', 'arbete', 'hemsida-frisor']) assert.ok(read(`${f}.html`).includes(`href="/${page.slug}"`), f);
  }
});

test('första året är engångspriset och tolv månader', () => {
  assert.deepEqual([firstYear('uf'), firstYear('bas'), firstYear('premium')], [499, 4787, 9587]);
  assert.match(read('hemsida-malmo.html'), /4 787 kr/);
});

test('strukturerad data går att läsa och frågorna är samma som på sidan', () => {
  const faq = ld(read('fragor.html'))['@graph'].find((x) => x['@type'] === 'FAQPage');
  assert.ok(faq.mainEntity.length >= 14);
  assert.equal(faq.mainEntity.length, questions(read('fragor.html')).length);
  assert.equal(ld(read('index.html'))['@graph'][0].name, 'Nordvy UF');
  for (const f of ['favicon.ico', 'apple-touch-icon.png']) assert.ok(existsSync(new URL(`../public/${f}`, import.meta.url)), f);
});
