// Tester för adminsidans kunder och uppgifter. All data är påhittad.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';

const HOST = 'http://localhost:8787';

function client(email = 'test@example.com', db = null) {
  const d = db || sqliteD1();
  if (!db) d.raw.exec("INSERT INTO team (email, namn) VALUES ('test@example.com', 'Testa'), ('test2@example.com', 'Tvåan')");
  const env = { ADMIN_DEV: '1', ADMIN_DEV_EMAIL: email, ADMIN_DB: d, ASSETS: { fetch: async () => new Response('x') } };
  const call = async (path, method = 'GET', data) => {
    const headers = data === undefined ? {} : { 'content-type': 'application/json', origin: HOST };
    const res = await worker.fetch(new Request(HOST + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) }), env);
    return { status: res.status, data: await res.json() };
  };
  return { call, db: d };
}

test('kunder: ny, lista och ändra', async () => {
  const { call } = client();
  const ny = await call('/api/admin/kunder', 'POST', { namn: 'Testfirman UF', paket: 'UF', ansvarig: 'Testa', adress_sida: 'https://testfirman.nordvyuf.se/', belopp: 499 });
  assert.equal(ny.status, 201);
  assert.equal(ny.data.kund.steg, 'intervju');
  assert.equal(ny.data.kund.betalt, 'nej');
  assert.equal(ny.data.kund.auto, 0);
  const id = ny.data.kund.id;
  const upd = await call(`/api/admin/kunder/${id}`, 'PATCH', { steg: 'live', betalt: 'ja', nasta_steg: 'Följ upp om en månad', nasta_datum: '2027-01-10' });
  assert.equal(upd.status, 200);
  assert.equal(upd.data.kund.steg, 'live');
  assert.equal(upd.data.kund.paket, 'UF');
  await call('/api/admin/kunder', 'POST', { namn: 'Andra AB', paket: 'Bas' });
  const list = await call('/api/admin/kunder');
  assert.deepEqual(list.data.kunder.map((k) => k.namn), ['Andra AB', 'Testfirman UF']); // pågående före live
});

test('kunder: indata valideras', async () => {
  const { call } = client();
  assert.equal((await call('/api/admin/kunder', 'POST', {})).status, 400);
  assert.equal((await call('/api/admin/kunder', 'POST', { namn: 'X', paket: 'Guld' })).status, 400);
  assert.equal((await call('/api/admin/kunder', 'POST', { namn: 'X', steg: 'klar' })).status, 400);
  assert.equal((await call('/api/admin/kunder', 'POST', { namn: 'X', betalt: '' })).status, 400);
  assert.equal((await call('/api/admin/kunder', 'POST', { namn: 'X', belopp: -5 })).status, 400);
  assert.equal((await call('/api/admin/kunder', 'POST', { namn: 'X', belopp: 'mycket' })).status, 400);
  const js = await call('/api/admin/kunder', 'POST', { namn: 'X', adress_sida: 'javascript:alert(1)' });
  assert.equal(js.status, 400);
  assert.match(js.data.error, /https:\/\//);
  assert.equal((await call('/api/admin/kunder', 'POST', { namn: 'X', adress_sida: 'http://exempel.se' })).status, 400);
  assert.equal((await call('/api/admin/kunder/999', 'PATCH', { namn: 'Y' })).status, 404);
  const id = (await call('/api/admin/kunder', 'POST', { namn: 'X' })).data.kund.id;
  assert.equal((await call(`/api/admin/kunder/${id}`, 'PATCH', { namn: '' })).status, 400);
});

test('uppgifter: ny blir min som standard, och mina/alla/klara fungerar', async () => {
  const { call, db } = client();
  const a = await call('/api/admin/uppgifter', 'POST', { titel: 'Ring tillbaka Testfirman', klart_senast: '2026-12-08' });
  assert.equal(a.status, 201);
  assert.equal(a.data.uppgift.ansvarig, 'Testa');
  assert.equal(a.data.uppgift.status, 'öppen');
  await call('/api/admin/uppgifter', 'POST', { titel: 'Skicka utkast', ansvarig: 'Tvåan' });
  await call('/api/admin/uppgifter', 'POST', { titel: 'Ingen ansvarig', ansvarig: '' });
  assert.equal((await call('/api/admin/uppgifter?vy=mina')).data.uppgifter.length, 1);
  assert.equal((await call('/api/admin/uppgifter?vy=alla')).data.uppgifter.length, 3);
  // Tvåan ser sina egna.
  const tvaan = client('test2@example.com', db);
  assert.deepEqual((await tvaan.call('/api/admin/uppgifter')).data.uppgifter.map((u) => u.titel), ['Skicka utkast']);

  const klar = await call(`/api/admin/uppgifter/${a.data.uppgift.id}`, 'PATCH', { status: 'klar' });
  assert.ok(klar.data.uppgift.klar_tid);
  assert.equal((await call('/api/admin/uppgifter?vy=mina')).data.uppgifter.length, 0);
  assert.equal((await call('/api/admin/uppgifter?vy=klara')).data.uppgifter.length, 1);
  const angra = await call(`/api/admin/uppgifter/${a.data.uppgift.id}`, 'PATCH', { status: 'öppen' });
  assert.equal(angra.data.uppgift.klar_tid, null);
});

test('uppgifter: förslag syns inte i listorna och indata valideras', async () => {
  const { call, db } = client();
  db.raw.exec("INSERT INTO uppgifter (titel, ansvarig, status, kalla, skapad) VALUES ('Förslag från agenten', 'Testa', 'förslag', 'morgonagent', '2026-12-07T06:00:00Z')");
  assert.equal((await call('/api/admin/uppgifter?vy=alla')).data.uppgifter.length, 0);
  assert.equal((await call('/api/admin/uppgifter', 'POST', { titel: '' })).status, 400);
  assert.equal((await call('/api/admin/uppgifter', 'POST', { titel: 'x'.repeat(201) })).status, 400);
  assert.equal((await call('/api/admin/uppgifter', 'POST', { titel: 'A', klart_senast: 'i morgon' })).status, 400);
  assert.equal((await call('/api/admin/uppgifter?vy=hemliga')).status, 400);
  const id = (await call('/api/admin/uppgifter', 'POST', { titel: 'A' })).data.uppgift.id;
  assert.equal((await call(`/api/admin/uppgifter/${id}`, 'PATCH', { status: 'förslag' })).status, 400);
  assert.equal((await call(`/api/admin/uppgifter/${id}`, 'PATCH', { status: 'gjord' })).status, 400);
});
