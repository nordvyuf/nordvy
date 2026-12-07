// Tester för ingest från morgonagenten och den framtida leadsagenten. All data är påhittad.
// Inloggningen med service token testas i admin-sakerhet.test.mjs. Här körs localhost med ADMIN_DEV=1.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { todayStockholm } from '../src/admin/util.js';

const HOST = 'http://localhost:8787';
const today = todayStockholm();

function setup() {
  const db = sqliteD1();
  db.raw.exec(`INSERT INTO team (email, namn) VALUES ('test@example.com', 'Testa'), ('test2@example.com', 'Tvåan');
    INSERT INTO leads (foretag, ort, epost, webb_social, status, namn_norm, ort_norm, epost_norm, tel_norm, skapad, uppdaterad) VALUES
      ('Bageri Exempel HB', 'Lund', 'hej@bageri.example.com', NULL, 'kontaktad', 'bageri exempel', 'lund', 'hej@bageri.example.com', '0700000003', 'x', 'x'),
      ('Testfirman Café AB', 'Ystad', NULL, 'testfirman.se', 'kontaktad', 'testfirman café', 'ystad', NULL, NULL, 'x', 'x'),
      ('Redan Kund AB', 'Malmö', NULL, NULL, 'kund', 'redan kund', 'malmö', NULL, NULL, 'x', 'x');
    INSERT INTO kunder (namn, uppdaterad) VALUES ('Sommarglass UF', 'x');`);
  const env = { ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com', ADMIN_DB: db, ASSETS: { fetch: async () => new Response('x') } };
  const post = async (path, data, { raw } = {}) => {
    const res = await worker.fetch(new Request(HOST + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw ?? JSON.stringify(data) }), env);
    return { status: res.status, data: await res.json() };
  };
  const get = async (path) => (await worker.fetch(new Request(HOST + path), env)).json();
  return { db, post, get };
}

const morning = (extra = {}) => ({
  datum: today,
  sammanfattning: '2 nya svar. Bageri Exempel vill boka intervju.',
  mejlkvot_kvar: 27,
  osanda_utkast: [{ amne: 'Ditt utkast', till_doman: 'example.com', alder_timmar: 30 }],
  forslag_uppgifter: [
    { titel: 'Svara Sommarglass om bilderna', ansvarig_gissning: 'wille', kund: 'sommarglass uf', bradskande: true },
    { titel: 'Uppdatera prislistan', bradskande: false },
  ],
  forslag_leads: [
    { foretag_eller_epost: 'hej@bageri.example.com', ny_status: 'svarat', varfor: 'Svarade på mejlet' },
    { foretag_eller_epost: 'testfirman.se', ny_status: 'nej_tack', varfor: 'Vill inte just nu' },
    { foretag_eller_epost: 'Okänd Firma AB', ny_status: 'svarat', varfor: 'Frågade om priser' },
    { foretag_eller_epost: 'Bageri Exempel', ny_status: 'påhittad', varfor: 'x' },
  ],
  nya_intervjuer: [
    { foretag: 'Bageri Exempel HB', tid: 'i natt 02:14' },
    { foretag: 'Redan Kund AB', tid: 'i går' },
    { foretag: 'Helt Ny Frisör', tid: 'i morse' },
  ],
  ...extra,
});

test('morgonen sparas och allt blir förslag som syns på Idag', async () => {
  const { db, post, get } = setup();
  const res = await post('/api/admin/ingest/morning', morning());
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, { ok: true, datum: today, uppgifter: 3, lead_forslag: 3, okanda: 1, ogiltiga: 1 });
  // Inget har ändrats av sig självt.
  assert.deepEqual(db.raw.prepare('SELECT status FROM leads ORDER BY id').all().map((r) => r.status), ['kontaktad', 'kontaktad', 'kund']);
  const idag = await get('/api/admin/idag');
  assert.equal(idag.morgon.sammanfattning, '2 nya svar. Bageri Exempel vill boka intervju.');
  assert.deepEqual(idag.mejlkvot, { kvar: 27, grans: 30 });
  assert.equal(idag.osanda_utkast.length, 1);
  const titlar = idag.att_godkanna.uppgifter.map((u) => u.titel);
  assert.deepEqual(titlar, ['Svara Sommarglass om bilderna', 'Uppdatera prislistan', 'Okänt svar från Okänd Firma AB: Frågade om priser', 'Nytt intervjuunderlag från Helt Ny Frisör – lägg in som lead']);
  const forsta = idag.att_godkanna.uppgifter[0];
  assert.equal(forsta.ansvarig, 'Wille');
  assert.equal(forsta.kund_namn, 'Sommarglass UF');
  assert.equal(forsta.bradskande, 1);
  const lf = idag.att_godkanna.leads.map((f) => `${f.foretag}→${f.ny_status}`);
  assert.deepEqual(lf, ['Bageri Exempel HB→svarat', 'Testfirman Café AB→nej_tack', 'Bageri Exempel HB→intervju']);
  const raw = JSON.parse(db.raw.prepare('SELECT raw_json FROM morgon').get().raw_json);
  assert.deepEqual(Object.keys(raw).sort(), ['datum', 'forslag_leads', 'forslag_uppgifter', 'mejlkvot_kvar', 'nya_intervjuer', 'osanda_utkast', 'sammanfattning']);
});

test('kör agenten två gånger samma dag: raden skrivs över och ohanterade förslag ersätts', async () => {
  const { db, post } = setup();
  await post('/api/admin/ingest/morning', morning());
  // Någon godkänner en uppgift mellan körningarna. Den ska ligga kvar.
  db.raw.exec("UPDATE uppgifter SET status = 'öppen' WHERE titel = 'Uppdatera prislistan'");
  const res = await post('/api/admin/ingest/morning', morning({ sammanfattning: 'Andra körningen.', forslag_leads: [], nya_intervjuer: [] }));
  assert.equal(res.status, 200);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM morgon').get().n, 1);
  assert.equal(db.raw.prepare('SELECT sammanfattning FROM morgon').get().sammanfattning, 'Andra körningen.');
  assert.equal(db.raw.prepare("SELECT COUNT(*) AS n FROM lead_forslag WHERE status = 'förslag'").get().n, 0);
  const u = db.raw.prepare('SELECT titel, status FROM uppgifter ORDER BY id').all().map((r) => `${r.titel}:${r.status}`);
  assert.deepEqual(u, ['Uppdatera prislistan:öppen', 'Svara Sommarglass om bilderna:förslag', 'Uppdatera prislistan:förslag']);
});

test('morgonens indata valideras', async () => {
  const { post } = setup();
  assert.equal((await post('/api/admin/ingest/morning', morning({ datum: 'i dag' }))).status, 400);
  assert.equal((await post('/api/admin/ingest/morning', morning({ sammanfattning: 'x'.repeat(1501) }))).status, 400);
  assert.equal((await post('/api/admin/ingest/morning', morning({ mejlkvot_kvar: 'många' }))).status, 400);
  assert.equal((await post('/api/admin/ingest/morning', null, { raw: 'inte json' })).status, 400);
  const tomt = await post('/api/admin/ingest/morning', { datum: today, sammanfattning: 'Lugn dag.' });
  assert.equal(tomt.status, 200);
  assert.deepEqual(tomt.data, { ok: true, datum: today, uppgifter: 0, lead_forslag: 0, okanda: 0, ogiltiga: 0 });
});

test('gratis mejldomäner matchar ingen lead på domänen', async () => {
  const { db, post } = setup();
  db.raw.exec("INSERT INTO leads (foretag, epost, epost_norm, status, skapad, uppdaterad) VALUES ('Frilansaren', 'frilans@gmail.example', 'frilans@gmail.example', 'kontaktad', 'x', 'x')");
  const res = await post('/api/admin/ingest/morning', morning({ forslag_uppgifter: [], nya_intervjuer: [], forslag_leads: [{ foretag_eller_epost: 'gmail.example', ny_status: 'svarat', varfor: 'Svar från en Gmail-adress' }, { foretag_eller_epost: 'frilans@gmail.example', ny_status: 'svarat', varfor: 'Svar' }] }));
  assert.equal(res.data.okanda, 1);
  assert.equal(res.data.lead_forslag, 1);
});

test('leadsagenten: nya blir förslag, dubbletter och spärrade hoppas över och räknas', async () => {
  const { db, post, get } = setup();
  db.raw.exec("INSERT INTO sparr (foretag, tel_norm, datum) VALUES ('Nej AB', '0700000099', '2026-11-01T00:00:00Z')");
  const res = await post('/api/admin/ingest/leads', {
    leads: [
      { foretag: 'Ny Frisör', ort: 'Lund', telefon: '070-000 00 50', status: 'kund', kalla: 'lista1', agare: 'Testa' },
      { foretag: 'Ny Frisör', ort: 'Lund' }, // samma i listan
      { foretag: 'Annat namn', telefon: '+46 70 000 00 03' }, // samma telefon som Bageri Exempel
      { foretag: 'Bageri Exempel', ort: 'Lund' }, // samma företag och ort
      { foretag: 'Spärrad', telefon: '0700000099' },
      { foretag: '' },
      'skräp',
    ],
  });
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, { ok: true, nya: 1, dubbletter: 3, sparrade: 1, ogiltiga: 2 });
  const ny = db.raw.prepare("SELECT status, kalla, agare FROM leads WHERE foretag = 'Ny Frisör'").get();
  assert.deepEqual({ ...ny }, { status: 'förslag', kalla: 'agent', agare: null });
  assert.equal((await get('/api/admin/leads?flik=forslag')).leads.length, 1);
  assert.equal((await post('/api/admin/ingest/leads', { leads: 'fel' })).status, 400);
  assert.equal((await post('/api/admin/ingest/leads', { leads: Array(201).fill({ foretag: 'x' }) })).status, 400);
});
