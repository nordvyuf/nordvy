// Startsidan: sju demosidor med Sump, Tvåstryk och Saltö först, och sidan "Arbete vi gjort" i menyn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const index = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const exempel = index.slice(index.indexOf('<section id="exempel"'), index.indexOf('</section>', index.indexOf('<section id="exempel"')));

test('startsidan har sju demosidor, Sump, Tvåstryk och Saltö först, alla i samma mönster', () => {
  const items = [...exempel.matchAll(/<article class="demo-item[^"]*"[^>]*>([\s\S]*?)<\/article>/g)].map((m) => m[1]);
  assert.equal(items.length, 7);
  const hrefs = items.map((i) => i.match(/class="shot" href="([^"]+)"/)[1]);
  assert.deepEqual(hrefs, ['/demo/sump/', '/demo/tvastryk/', '/demo/salto/', '/demo/salong-ask/', '/demo/fogen-snickeri/', '/demo/solkorn/', '/demo/havsglas-uf/']);
  for (const [i, item] of items.entries()) {
    assert.match(item, /<iframe src="\/demo\/[a-z-]+\/[^"]*" title="" loading="lazy" tabindex="-1" aria-hidden="true"><\/iframe>/, hrefs[i]);
    assert.match(item, /<p class="demo-meta"><span>Demo<\/span>/, hrefs[i]);
    assert.ok(existsSync(new URL(`../public${hrefs[i]}index.html`, import.meta.url)), hrefs[i]);
  }
  assert.match(exempel, /Sju demosidor/);
  assert.doesNotMatch(exempel, /(Fyra|Fem|Sex) demosidor/);
});

/* ------------------------------------------------------------- Arbete vi gjort */

const arbete = readFileSync(new URL('../public/arbete.html', import.meta.url), 'utf8');

test('/arbete finns, och huvudmenyn på startsidan och på /arbete länkar dit', async () => {
  const nav = (html) => html.slice(html.indexOf('<nav class="nav" id="nav"'), html.indexOf('</nav>'));
  assert.match(nav(index), /<a href="\/arbete">Arbete vi gjort<\/a>/);
  assert.match(nav(arbete), /<a href="\/arbete" aria-current="page"[^>]*>Arbete vi gjort<\/a>/);
  // Menyn på /arbete pekar tillbaka till startsidans avsnitt.
  assert.match(nav(arbete), /href="\/#paket"/);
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
  assert.match(arbete, /href="\/#exempel">Våra demosidor/);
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

test('varje bransch sitter på rätt demokort, även efter att ordningen ändras', () => {
  const labels = [...exempel.matchAll(/<article class="demo-item" data-category="([^"]+)">\s*<a class="shot" href="([^"]+)"/g)];
  assert.deepEqual(Object.fromEntries(labels.map(([, label, url]) => [label, url])), {
    Kafé: '/demo/sump/', Måleri: '/demo/tvastryk/', Havsbad: '/demo/salto/',
    Salong: '/demo/salong-ask/', Snickeri: '/demo/fogen-snickeri/',
    Bageri: '/demo/solkorn/', 'UF-butik': '/demo/havsglas-uf/',
  });
});
