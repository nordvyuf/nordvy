// Tester för avtalen: skapa, lista, godkänna. Påhittade kunder.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { godkannAvtal, hittaAvtal } from '../src/admin/avtal.js';

const HOST = 'http://localhost:8787';

function client(db = sqliteD1()) {
  db.raw.exec("INSERT INTO team (email, namn) VALUES ('test@example.com', 'Testa')");
  const env = { ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com', ADMIN_DB: db, ASSETS: { fetch: async () => new Response('x') } };
  const call = async (path, method = 'GET', data) => {
    const headers = data === undefined ? {} : { 'content-type': 'application/json', origin: HOST };
    const res = await worker.fetch(new Request(HOST + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) }), env);
    return { status: res.status, data: await res.json() };
  };
  return { call, db, env };
}

async function nyKund(call, extra = {}) {
  return (await call('/api/admin/kunder', 'POST', { namn: 'Testbageriet AB', paket: 'Premium', kontakt_namn: 'Anna Test', epost: 'anna@example.com', auto: 1, ...extra })).data.kund.id;
}

test('skicka avtal: standardpriser, hemlig länk och steget Avtal skickat', async () => {
  const { call, db } = client();
  const id = await nyKund(call);
  const r = await call(`/api/admin/kunder/${id}/avtal`, 'POST', {});
  assert.equal(r.status, 201);
  assert.equal(r.data.avtal.belopp, 5999);
  assert.equal(r.data.avtal.manadsavgift, 299);
  assert.match(r.data.avtal.url, /^https:\/\/nordvyuf\.se\/avtal\/[a-f0-9]{32}$/);
  const k = await db.prepare('SELECT steg, belopp FROM kunder WHERE id = ?').bind(id).first();
  assert.deepEqual({ ...k }, { steg: 'avtal_skickat', belopp: 5999 });
  const rad = await db.prepare('SELECT text, version FROM avtal').first();
  assert.match(rad.text, /Testbageriet AB/);
});

test('nytt avtal ersätter det gamla, och egna priser går att ange', async () => {
  const { call } = client();
  const id = await nyKund(call);
  await call(`/api/admin/kunder/${id}/avtal`, 'POST', {});
  await call(`/api/admin/kunder/${id}/avtal`, 'POST', { belopp: 4999, manadsavgift: 249 });
  const list = await call(`/api/admin/kunder/${id}/avtal`);
  assert.deepEqual(list.data.avtal.map((a) => a.status), ['skickat', 'ersatt']);
  assert.equal(list.data.avtal[0].belopp, 4999);
  assert.equal(list.data.avtal[0].manadsavgift, 249);
  assert.ok(list.data.avtal[0].url);
  assert.equal(list.data.avtal[0].token, undefined, 'listan visar länken men inte koden separat');
});

test('skicka avtal kräver e-post och en kund som finns', async () => {
  const { call } = client();
  const id = await nyKund(call, { epost: null });
  const r = await call(`/api/admin/kunder/${id}/avtal`, 'POST', {});
  assert.equal(r.status, 400);
  assert.match(r.data.error, /e-post/);
  assert.equal((await call('/api/admin/kunder/999/avtal', 'POST', {})).status, 404);
  assert.equal((await call(`/api/admin/kunder/${id}/avtal`, 'POST', { belopp: -1 })).status, 400);
});

test('godkänna: namn, tid och IP sparas, och steget blir Avtal godkänt', async () => {
  const { call, db } = client();
  const id = await nyKund(call);
  const token = (await call(`/api/admin/kunder/${id}/avtal`, 'POST', {})).data.avtal.url.split('/').pop();
  const now = new Date('2027-01-12T09:00:00Z');
  assert.equal((await godkannAvtal(db, token, { namn: ' ', ip: '192.0.2.1' }, now)).status, 400);
  const ok = await godkannAvtal(db, token, { namn: 'Anna Test', ip: '192.0.2.1' }, now);
  assert.equal(ok.ok, true);
  const a = await hittaAvtal(db, token);
  assert.equal(a.status, 'godkänt');
  assert.equal(a.godkand_namn, 'Anna Test');
  assert.equal(a.godkand_ip, '192.0.2.1');
  assert.equal(a.godkand_tid, now.toISOString());
  const k = await db.prepare('SELECT steg, steg_sedan FROM kunder WHERE id = ?').bind(id).first();
  assert.deepEqual({ ...k }, { steg: 'avtal_godkänt', steg_sedan: now.toISOString() });
  assert.equal((await godkannAvtal(db, token, { namn: 'Anna Test' }, now)).status, 409, 'redan godkänt');
  assert.equal(await hittaAvtal(db, 'inte-en-kod'), null);
});

test('ett ersatt avtal går inte att godkänna', async () => {
  const { call, db } = client();
  const id = await nyKund(call);
  const gammal = (await call(`/api/admin/kunder/${id}/avtal`, 'POST', {})).data.avtal.url.split('/').pop();
  await call(`/api/admin/kunder/${id}/avtal`, 'POST', {});
  const r = await godkannAvtal(db, gammal, { namn: 'Anna Test' });
  assert.equal(r.status, 409);
  assert.equal(r.avtal.status, 'ersatt');
});
