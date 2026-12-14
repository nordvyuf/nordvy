// Tester för demosidan Sump (påhittat kafferosteri): märkt som demo, inget skickas, bilder och tillgänglighet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dir = new URL('../public/demo/sump/', import.meta.url);
const html = readFileSync(new URL('index.html', dir), 'utf8');
const js = readFileSync(new URL('sump.js', dir), 'utf8');
const css = readFileSync(new URL('sump.css', dir), 'utf8');

test('demosidan indexeras inte och säger att företaget är påhittat', () => {
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /Det här är en demosida\./);
  assert.match(html, /påhittat företag/);
  assert.match(html, /class="demo-tab"/);
  assert.match(js, /Demo – inga beställningar skickas\./);
});

test('inget skickas: formuläret och kassan anropar inga adresser', () => {
  assert.doesNotMatch(js, /\bfetch\(|XMLHttpRequest|sendBeacon/);
  assert.doesNotMatch(html, /<form[^>]*action=/);
  assert.match(html, /hej@sump\.example/);
});

test('inga påhittade omdömen eller betyg', () => {
  assert.doesNotMatch(html + js, /omdöme|recension|★|stjärnor|nöjda kunder/i);
});

test('alla bilder har alt, bredd och höjd, och fotograferna krediteras', () => {
  const imgs = html.match(/<img\b[^>]*>/g) || [];
  assert.ok(imgs.length >= 8);
  for (const img of imgs) {
    assert.match(img, /\balt="[^"]+"/, img);
    assert.match(img, /\bwidth="\d+"/, img);
    assert.match(img, /\bheight="\d+"/, img);
    assert.match(img, /loading="lazy"/, img);
  }
  for (const name of ['George Dagerotip', 'Tim Mossholder', 'Nadia Valko', 'Nathan Dumlao', 'Yanapi Senaud']) assert.ok(html.includes(name), name);
});

test('rörelsen kan stängas av', () => {
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(html, /utan-rorelse/);
  assert.match(js, /STILL/);
});

test('en h1 och typsnitt från egen domän', () => {
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.doesNotMatch(html, /fonts\.googleapis/);
  assert.match(html, /\/assets\/fonts\/kund\/typsnitt\.css/);
});
