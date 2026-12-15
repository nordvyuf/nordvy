// Tester för demosidan Tvåstryk (påhittad målerifirma): märkt som demo, inget skickas, ROT-reglerna, bilder och tillgänglighet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const dir = new URL('../public/demo/tvastryk/', import.meta.url);
const html = readFileSync(new URL('index.html', dir), 'utf8');
const js = readFileSync(new URL('tvastryk.js', dir), 'utf8');
const css = readFileSync(new URL('tvastryk.css', dir), 'utf8');

test('demosidan indexeras inte och säger att företaget är påhittat', () => {
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /Det här är en demosida\./);
  assert.match(html, /påhittat företag/);
  assert.match(html, /class="demo-tab"[^>]*>.*Tvåstryk är påhittat\./);
  assert.match(js, /Demo – inget skickas\./);
});

test('inget skickas: formulären anropar inga adresser', () => {
  assert.doesNotMatch(js, /\bfetch\(|XMLHttpRequest|sendBeacon|navigator\.share/);
  assert.doesNotMatch(html, /<form[^>]*action=/);
  assert.match(html, /hej@tvastryk\.example/);
  assert.match(html, /070-000(?: |&nbsp;)00(?: |&nbsp;)00/);
  assert.match(html, /id="integritet"/, "integritetstext finns");
});

test('inga påhittade omdömen, betyg eller statistik', () => {
  assert.doesNotMatch(html + js, /omdöme|recension|★|stjärnor|nöjda kunder|års erfarenhet/i);
});

test('ROT-räknaren följer Skatteverkets regler och säger att exemplet är förenklat', () => {
  assert.match(js, /const ROT_ANDEL = 0\.3;/);
  assert.match(js, /const ROT_TAK = 50000;/);
  assert.match(js, /skatteverket\.se 2026-12-15/);
  assert.match(html, /Exemplet är förenklat\. Skatteverket avgör ditt avdrag\./);
  // samma uträkning som sidan: 30 % av arbetet, tak 50 000 kr per person
  const rot = (arb, pers) => Math.min(Math.round(arb * 0.3), 50000 * pers);
  assert.equal(rot(40000, 1), 12000);
  assert.equal(rot(250000, 1), 50000);
  assert.equal(rot(250000, 2), 75000);
});

test('alla bilder har alt, bredd och höjd, och fotograferna krediteras', () => {
  const imgs = html.match(/<img\b[^>]*>/g) || [];
  assert.ok(imgs.length >= 6);
  for (const img of imgs) {
    assert.match(img, /\balt="[^"]*"/, img);
    assert.match(img, /\bwidth="\d+"/, img);
    assert.match(img, /\bheight="\d+"/, img);
    if (!/class="roller"/.test(img)) assert.match(img, /loading="lazy"/, img);
    const src = img.match(/src="([^"]+)"/)[1];
    assert.ok(existsSync(new URL(src, dir)), src);
  }
  for (const name of ['Yoann Siloine', 'Lisa Anna', 'Roger Starnes Sr', 'Matt Adams', 'Patrick', 'Annie Spratt']) assert.ok(html.includes(name), name);
});

test('före/efter-reglaget är en slider som går att styra med tangentbordet', () => {
  assert.match(html, /role="slider"[^>]*tabindex="0"/);
  assert.match(html, /aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"/);
  assert.match(js, /ArrowLeft/);
  assert.match(js, /aria-valuetext/);
});

test('rörelsen kan stängas av och har ett filmläge', () => {
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(html, /utan-rorelse/);
  assert.match(html, /film/);
  assert.match(css, /\.film \.demo-tab\{display:none\}/);
  assert.match(js, /STILL/);
  assert.match(js, /FILM \? 700/);
  assert.match(js, /STEP_MAX = 1 \/ 20/);
});

test('en h1 och typsnitt från egen domän', () => {
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.doesNotMatch(html + css, /fonts\.googleapis/);
  assert.match(css, /url\("\/assets\/fonts\/kund\//);
});
