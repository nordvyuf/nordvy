// Startsidan och ämnessidorna: demosidor, gemensam meny, länkar, priser och omdirigeringar. Och "Arbete vi gjort".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import worker from '../src/worker.js';
import { HAND, PRICES, withFrame } from '../scripts/branschsidor.mjs';

const read = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8');
const plain = (s) => s.replaceAll('\u00a0', ' ').replaceAll('&nbsp;', ' ');
const index = read('index.html');
const DEMOS = ['korn', 'svallrum', 'vik', 'morgonapplet', 'falt', 'blinkflock-uf', 'sump', 'tvastryk', 'salto', 'fogen-snickeri'];

test('exempelsidan har alla tio demosidor med bild, film och påhittad-text', () => {
  const items = [...read('exempel.html').matchAll(/<article class="demo-item"[^>]*>([\s\S]*?)<\/article>/g)].map((m) => m[1]);
  assert.deepEqual(items.map((i) => i.match(/class="shot" href="\/demo\/([^/]+)\/"/)[1]), DEMOS);
  for (const [i, d] of DEMOS.entries()) {
    assert.match(items[i], /påhitta/i, d);
    for (const f of [`demo/${d}/index.html`, `assets/img/demo/${d}.webp`, `assets/video/demo/${d}.mp4`]) assert.ok(existsSync(new URL(`../public/${f}`, import.meta.url)), f);
    assert.match(read(`demo/${d}/index.html`), /noindex/, d);
  }
});

test('startsidan är kort och bildspelet visar riktiga demosidor', () => {
  const main = index.slice(index.indexOf('<main'), index.indexOf('</main>'));
  const words = main.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  assert.ok(words < 300, `${words} ord`);
  const slides = [...main.matchAll(/class="slide-win" href="\/demo\/([^/]+)\/"/g)].map((m) => m[1]);
  assert.equal(slides.length, 6);
  for (const s of slides) assert.ok(DEMOS.includes(s), s);
  assert.doesNotMatch(main, /tryit|<input/);
});

test('alla sidor har samma sidhuvud och sidfot, egen titel och inga trasiga länkar', () => {
  const titles = new Set();
  for (const slug of [...HAND, 'arbete']) {
    const html = read(`${slug}.html`);
    if (slug !== 'arbete') assert.equal(html, withFrame(slug, html), `${slug}: kör node scripts/branschsidor.mjs`);
    assert.equal(html.match(/<h1[ >]/g).length, 1, slug);
    titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
    for (const m of html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>/g)) assert.match(m[1], /application\/ld\+json/, slug);
    // /api/ svarar workern på, inte en fil.
    for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      if (url.startsWith('/api/')) continue;
      const file = url === '/' ? 'index.html' : url.slice(1);
      const ok = [file, `${file}.html`, `${file}index.html`, `${file}/index.html`].some((f) => /\.\w+$/.test(f) && existsSync(new URL(`../public/${f}`, import.meta.url)));
      assert.ok(ok, `${slug} länkar till ${url}`);
    }
  }
  assert.equal(titles.size, HAND.length + 1);
});

test('priserna på startsidan och i svaren är samma som på prissidan', () => {
  const home = plain(index);
  const faq = plain(read('fragor.html'));
  for (const p of Object.values(PRICES)) {
    const once = plain(String(p.once));
    assert.ok(home.includes(`<b>${once} kr</b>`), once);
    assert.ok(faq.includes(`${once} kr`), once);
    if (p.month) assert.ok(home.includes(`+ ${p.month} kr i månaden`), p.month);
  }
});

test('salongdemon är borta, nya sidor finns i sidkartan och film kan hämtas i bitar', async () => {
  const film = new Uint8Array(1000).map((_, i) => i % 256);
  const env = { ASSETS: { fetch: async () => new Response(film, { headers: { 'content-type': 'video/mp4' } }) }, SITE_URL: 'https://nordvyuf.se' };
  const get = (path, headers = {}) => worker.fetch(new Request(`https://nordvyuf.se${path}`, { headers }), env);
  const old = await get('/demo/salong-ask/');
  assert.equal(old.status, 301);
  assert.equal(old.headers.get('location'), 'https://nordvyuf.se/exempel');
  const map = await (await get('/sitemap.xml')).text();
  for (const slug of HAND.slice(1)) assert.ok(map.includes(`<loc>https://nordvyuf.se/${slug}</loc>`), slug);
  const part = await get('/assets/video/demo/korn.mp4', { range: 'bytes=0-1' });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-range'), 'bytes 0-1/1000');
  assert.deepEqual([...new Uint8Array(await part.arrayBuffer())], [0, 1]);
  const tail = await get('/assets/video/demo/korn.mp4', { range: 'bytes=-100' });
  assert.equal(tail.headers.get('content-range'), 'bytes 900-999/1000');
  assert.equal((await get('/assets/video/demo/korn.mp4', { range: 'bytes=2000-' })).status, 416);
  const whole = await get('/assets/video/demo/korn.mp4');
  assert.equal(whole.status, 200);
  assert.equal(whole.headers.get('accept-ranges'), 'bytes');
});

/* ------------------------------------------------------------- Arbete vi gjort */

const arbete = readFileSync(new URL('../public/arbete.html', import.meta.url), 'utf8');

test('/arbete finns, och huvudmenyn på startsidan och på /arbete länkar dit', async () => {
  const nav = (html) => html.slice(html.indexOf('<nav class="nav" id="nav"'), html.indexOf('</nav>'));
  assert.match(nav(index), /<a href="\/arbete">Arbete vi gjort<\/a>/);
  assert.match(nav(arbete), /<a href="\/arbete" aria-current="page"[^>]*>Arbete vi gjort<\/a>/);
  const worker = (await import('../src/worker.js')).default;
  const env = { ASSETS: { fetch: async (req) => new URL(req.url).pathname === '/arbete' ? new Response(arbete, { headers: { 'content-type': 'text/html; charset=utf-8' } }) : new Response('nej', { status: 404 }) }, SITE_URL: 'https://nordvyuf.se' };
  const res = await worker.fetch(new Request('https://nordvyuf.se/arbete'), env);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
  assert.match(await res.text(), /<link rel="canonical" href="https:\/\/nordvyuf\.se\/arbete">/);
  const sitemap = await (await worker.fetch(new Request('https://nordvyuf.se/sitemap.xml'), env)).text();
  assert.match(sitemap, /<loc>https:\/\/nordvyuf\.se\/arbete<\/loc>/);
});

test('/arbete visar bara riktiga kunder, inga demosidor, och följer CSP:n', () => {
  const kunder = [...arbete.matchAll(/<article class="kund[^"]*">[\s\S]*?<\/article>/g)].map((m) => m[0]);
  assert.equal(kunder.length, 2);
  assert.match(kunder[0], /href="https:\/\/reboard\.nordvyuf\.se\/"/);
  assert.match(kunder[1], /href="https:\/\/matochmatt\.nordvyuf\.se\/"/);
  assert.doesNotMatch(arbete, /\/demo\/|Gamla Mejeriet|Spiideo|Njoy/i);
  assert.match(arbete, /href="\/exempel">Våra demosidor/);
  // Inga inbäddade skript (CSP), bara egna filer.
  assert.doesNotMatch(arbete, /<script(?![^>]*\ssrc=)[^>]*>/);
  for (const m of arbete.matchAll(/<script[^>]*src="([^"]+)"/g)) assert.match(m[1], /^\/assets\//);
  // Skärmbilderna finns.
  for (const m of arbete.matchAll(/src="(\/assets\/img\/arbete\/[^"]+)"/g)) assert.ok(existsSync(new URL(`../public${m[1]}`, import.meta.url)), m[1]);
  // Kundernas omdömen är ordagranna, samma som i omdomen.json.
  const { reviews } = JSON.parse(readFileSync(new URL('../public/kund/nordvy/omdomen.json', import.meta.url), 'utf8'));
  assert.ok(kunder[0].includes(`<blockquote>${reviews[0].text}</blockquote>`));
  assert.ok(kunder[1].includes(`<blockquote>${reviews[1].text}</blockquote>`));
});

test('varje sida har en delningsbild som finns', () => {
  for (const f of ['index', 'exempel', 'priser', 'om-oss', 'kontakt', 'hemsida-frisor', 'hemsida-hantverkare', 'hemsida-kafe', 'hemsida-boende', 'hemsida-uf-foretag']) {
    const m = read(`${f}.html`).match(/property="og:image" content="__ORIGIN__\/(assets\/img\/og-[a-z]+\.jpg)"/);
    assert.ok(m, f);
    assert.ok(existsSync(new URL(`../public/${m[1]}`, import.meta.url)), m[1]);
  }
});
