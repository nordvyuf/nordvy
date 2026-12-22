// Branschsidorna: skapade av scripts/branschsidor.mjs, rätt priser, länkade och med i sidkartan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PAGES, PRICES, QUOTES, render } from '../scripts/branschsidor.mjs';

const read = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const priser = read('priser.html');
const exempel = read('exempel.html');
const plain = (html) => html.replaceAll('\u00a0', ' ');

test('filerna i public är desamma som skriptet skapar', () => {
  for (const page of PAGES) assert.equal(read(`${page.slug}.html`), render(page), `${page.slug}: kör node scripts/branschsidor.mjs`);
});

test('priserna är samma som på prissidan', () => {
  for (const [key, title] of [['uf', 'UF-paket'], ['bas', 'Bas'], ['premium', 'Premium']]) {
    const from = priser.indexOf(`<h3>${title}</h3>`);
    const card = plain(priser.slice(from, priser.indexOf('</article>', from)));
    assert.ok(card.includes(`${PRICES[key].once} <small>kr engångspris`), title);
    if (PRICES[key].month) assert.ok(card.includes(`<b>${PRICES[key].month} kr</b> per månad`), title);
  }
});

test('varje sida har egen titel, beskrivning, demo och länk från exempelsidan, och finns i sidkartan', async () => {
  const worker = (await import('../src/worker.js')).default;
  const env = { ASSETS: { fetch: async () => new Response('nej', { status: 404 }) }, SITE_URL: 'https://nordvyuf.se' };
  const sitemap = await (await worker.fetch(new Request('https://nordvyuf.se/sitemap.xml'), env)).text();
  assert.equal(new Set(PAGES.map((p) => p.title)).size, PAGES.length);
  assert.equal(new Set(PAGES.map((p) => p.description)).size, PAGES.length);
  for (const page of PAGES) {
    assert.ok(page.title.length <= 62, `${page.slug}: titeln är ${page.title.length} tecken`);
    assert.ok(page.description.length <= 160, `${page.slug}: beskrivningen är ${page.description.length} tecken`);
    assert.ok(existsSync(new URL(`../public/demo/${page.demo}/index.html`, import.meta.url)));
    assert.ok(existsSync(new URL(`../public/assets/img/demo/${page.demo}.webp`, import.meta.url)));
    assert.match(page.demoText, /påhitta/);
    assert.ok(exempel.includes(`href="/${page.slug}"`));
    assert.ok(sitemap.includes(`<loc>https://nordvyuf.se/${page.slug}</loc>`));
    const html = read(`${page.slug}.html`);
    assert.equal(html.match(/<h1>/g).length, 1);
    assert.doesNotMatch(html, /undefined|aria-current/);
    for (const m of html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>/g)) assert.match(m[1], /application\/ld\+json/);
  }
});

test('branschsidorna lovar inget som paketet saknar', () => {
  const arbete = read('arbete.html');
  for (const q of Object.values(QUOTES)) assert.ok(arbete.includes(q.text), q.who);
  const page = (slug) => read(`${slug}.html`);
  assert.match(page('hemsida-hantverkare'), /ingår inte i Bas/);
  assert.match(page('hemsida-boende'), /eget konto hos Smoobu/);
  for (const s of ['hemsida-frisor', 'hemsida-kafe']) assert.match(page(s), /Cal\.com/);
  for (const p of PAGES) assert.doesNotMatch(page(p.slug), /#sjalvintervju/);
  for (const d of ['fogstreck', 'fogen-snickeri', 'solkorn', 'havsglas-uf', 'korn', 'vik', 'falt', 'svallrum', 'morgonapplet', 'blinkflock-uf']) assert.match(read(`demo/${d}/index.html`), /href="\/intervju" target="_top"/);
});
