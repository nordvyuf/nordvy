// Tester för fakturorna: löpnummer, testfakturor, kreditfakturor och betalstatus. Påhittade kunder.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { skapaFaktura, markeraBetald, fakturaNr } from '../src/admin/fakturor.js';

const HOST = 'http://localhost:8787';
const NU = new Date('2027-01-12T09:00:00Z');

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
  return (await call('/api/admin/kunder', 'POST', { namn: 'Testbageriet AB', paket: 'Bas', kontakt_namn: 'Anna Test', epost: 'anna@example.com', ...extra })).data.kund.id;
}

test('löpnummer: 1001, 1002 … och testfakturor tar inget nummer', async () => {
  const { call, db } = client();
  const id = await nyKund(call);
  const rader = [{ text: 'Extra ändring', belopp: 195 }];
  const a = await skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader }, NU);
  const t = await skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader, test: true }, NU);
  const b = await skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader }, NU);
  assert.deepEqual([a.nummer, t.nummer, b.nummer], [1001, null, 1002]);
  assert.equal(fakturaNr(t), `T-${t.id}`);
  assert.equal(a.forfallo, '2027-01-22');
  assert.equal(a.kund_namn, 'Testbageriet AB');
  assert.equal(await skapaFaktura(db, { kundId: 999, typ: 'ovrigt', rader }, NU), null);
});

test('en startfaktura per kund, en månadsfaktura per kund och månad', async () => {
  const { call, db } = client();
  const id = await nyKund(call);
  const rader = [{ text: 'Hemsida', belopp: 2999 }];
  assert.ok(await skapaFaktura(db, { kundId: id, typ: 'start', period: 'start', rader }, NU));
  assert.equal(await skapaFaktura(db, { kundId: id, typ: 'start', period: 'start', rader }, NU), null);
  assert.ok(await skapaFaktura(db, { kundId: id, typ: 'start', period: 'start', rader, test: true }, NU), 'testfakturan räknas för sig');
  assert.ok(await skapaFaktura(db, { kundId: id, typ: 'manad', period: '2027-02', rader }, NU));
  assert.equal(await skapaFaktura(db, { kundId: id, typ: 'manad', period: '2027-02', rader }, NU), null);
});

test('API: ny faktura för hand, kontroll av fälten och fakturaadressen', async () => {
  const { call, db } = client();
  db.raw.exec("UPDATE installningar SET varde='av' WHERE nyckel='auto_testlage'");
  const id = await nyKund(call);
  assert.equal((await call(`/api/admin/kunder/${id}`, 'PATCH', { faktura_adress: 'Bagargatan 2\n123 45 Teststad' })).status, 200);
  const r = await call('/api/admin/fakturor', 'POST', { kund_id: id, text: 'Extra ändring', belopp: 195 });
  assert.equal(r.status, 201);
  assert.equal(r.data.faktura.nr, 'NV-1001');
  assert.equal(r.data.faktura.kund_adress, 'Bagargatan 2\n123 45 Teststad');
  assert.deepEqual(r.data.faktura.rader, [{ text: 'Extra ändring', belopp: 195 }]);
  assert.equal((await call('/api/admin/fakturor', 'POST', { kund_id: id, text: 'X', belopp: 0 })).status, 400);
  assert.equal((await call('/api/admin/fakturor', 'POST', { kund_id: id, text: '', belopp: 100 })).status, 400);
  assert.equal((await call('/api/admin/fakturor', 'POST', { kund_id: 999, text: 'X', belopp: 100 })).status, 404);
});

test('kreditera: ny faktura med minusbelopp, originalet blir krediterat, och det går bara en gång', async () => {
  const { call, db } = client();
  db.raw.exec("UPDATE installningar SET varde='av' WHERE nyckel='auto_testlage'");
  const id = await nyKund(call);
  const f = (await call('/api/admin/fakturor', 'POST', { kund_id: id, text: 'Extra ändring', belopp: 195 })).data.faktura;
  const k = await call(`/api/admin/fakturor/${f.id}/kreditera`, 'POST', {});
  assert.equal(k.status, 200);
  assert.equal(k.data.kredit.nr, 'NV-1002');
  assert.equal(k.data.kredit.belopp, -195);
  assert.equal(k.data.kredit.krediterar_nr, 'NV-1001');
  assert.equal((await call(`/api/admin/fakturor/${f.id}/kreditera`, 'POST', {})).status, 409);
  assert.equal((await call(`/api/admin/fakturor/${k.data.kredit.id}/kreditera`, 'POST', {})).status, 409);
  const alla = (await call('/api/admin/fakturor')).data.fakturor;
  assert.deepEqual(alla.map((x) => [x.nr, x.status]), [['NV-1002', 'obetald'], ['NV-1001', 'krediterad']]);
  assert.equal((await call('/api/admin/fakturor?status=obetald')).data.fakturor.length, 0, 'kreditfakturor räknas inte som obetalda');
});

test('markeraBetald: startfakturan flyttar kunden till Betald', async () => {
  const { call, db } = client();
  const id = await nyKund(call, { steg: 'avtal_godkänt' });
  const f = await skapaFaktura(db, { kundId: id, typ: 'start', period: 'start', rader: [{ text: 'Hemsida', belopp: 2999 }] }, NU);
  assert.equal(await markeraBetald(db, f.id, '2027-01-15', NU), true);
  assert.equal(await markeraBetald(db, f.id, '2027-01-15', NU), false, 'redan betald');
  const k = await db.prepare('SELECT steg, betalt FROM kunder WHERE id = ?').bind(id).first();
  assert.deepEqual({ ...k }, { steg: 'betald', betalt: 'ja' });
  const ny = await db.prepare('SELECT status, betald_datum, betald_tid FROM fakturor WHERE id = ?').bind(f.id).first();
  assert.deepEqual({ ...ny }, { status: 'betald', betald_datum: '2027-01-15', betald_tid: NU.toISOString() });
});

test('Manuell testfaktura får inget löpnummer och kan inte bli bankbetalning', async () => {
  const { call, db } = client();
  const id = await nyKund(call);
  const f = (await call('/api/admin/fakturor','POST',{kund_id:id,text:'Prov',belopp:125})).data.faktura;
  assert.equal(f.test, 1);
  assert.equal(f.nummer, null);
  assert.equal(await markeraBetald(db,f.id,'2027-01-12'), false);
});
