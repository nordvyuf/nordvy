// Automatisk leadpoäng (src/admin/poang.js). Påhittade företag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { autoPoang, fyllPoang, skane } from '../src/admin/poang.js';

test('poängen följer säljplanen: Skåne, telefon, bokning och ingen egen sida', () => {
  assert.equal(autoPoang({ ort: 'Malmö', telefon: '070-000 00 01', bransch: 'Frisörsalong', webb_social: 'instagram.com/salongtest' }), 10);
  assert.equal(autoPoang({ ort: 'Göteborg', telefon: '070-000 00 01', bransch: 'Frisör', webb_social: '' }), 8);
  assert.equal(autoPoang({ ort: 'Lund', telefon: '', bransch: 'Bygg', webb_social: 'https://byggtest.se' }), 2);
  assert.equal(autoPoang({ ort: 'Ystad', telefon: '0411-00000', bransch: 'Bastu', webb_social: 'bastutest.se', anteckning: 'Webbkoll · Gammal sida, inte mobil' }), 9);
  assert.equal(autoPoang({ ort: 'Ystad', bransch: 'Café', webb_social: 'cafetest.se', anteckning: 'Webbkoll · Ingen hemsida' }), 8);
  assert.equal(autoPoang({}), 3);
  assert.ok(skane('Höllviken') && skane('Skåne') && skane('Malmö, Skåne') && !skane('Stockholm') && !skane(''));
});

test('fyllPoang fyller bara i leads som saknar poäng och rör inte kunder eller nej tack', async () => {
  const db = sqliteD1();
  const nu = '2026-12-21T10:00:00Z';
  const ins = (foretag, poang, status = 'ej_kontaktad') => db.raw.prepare(
    "INSERT INTO leads (foretag, ort, telefon, bransch, webb_social, poang, status, skapad, uppdaterad) VALUES (?, 'Malmö', '070-000 00 02', 'Salong', '', ?, ?, ?, ?)",
  ).run(foretag, poang, status, nu, nu);
  ins('Utan poäng', null);
  ins('Manuell poäng', 4);
  ins('Redan kund', null, 'kund');
  ins('Nej tack', null, 'nej_tack');
  assert.equal(await fyllPoang(db), 1);
  const rad = (f) => db.raw.prepare('SELECT poang FROM leads WHERE foretag = ?').get(f).poang;
  assert.equal(rad('Utan poäng'), 10);
  assert.equal(rad('Manuell poäng'), 4);
  assert.equal(rad('Redan kund'), null);
  assert.equal(rad('Nej tack'), null);
  assert.equal(await fyllPoang(db), 0);
});
