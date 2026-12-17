// Tester för avprickningen. Kontoutdraget är påhittat, i samma form som Swedbanks CSV-export
// (en rad med rubrik och period först, sedan kolumnerna). Formatet verifieras mot en riktig export före sammanslagning.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { skapaFaktura } from '../src/admin/fakturor.js';
import { tillOre, lasKontoutdrag } from '../src/admin/avprickning.js';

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

const UTDRAG = `* Transaktioner Period 2027-01-01 – 2027-01-31 Skapad 2027-02-01 10:00
Radnummer,Clearingnummer,Kontonummer,Produkt,Valuta,Bokföringsdag,Transaktionsdag,Valutadag,Referens,Beskrivning,Belopp,Bokfört saldo
1,"1234","0000000000","Företagskonto","SEK","2027-01-20","2027-01-20","2027-01-20","NV-1001","Testbageriet AB","2999.00","3000.00"
2,"1234","0000000000","Företagskonto","SEK","2027-01-21","2027-01-21","2027-01-21","Swish","NV1002 tack","195.00","3195.00"
3,"1234","0000000000","Företagskonto","SEK","2027-01-22","2027-01-22","2027-01-22","","Anna Test","500.00","3695.00"
4,"1234","0000000000","Företagskonto","SEK","2027-01-23","2027-01-23","2027-01-23","NV-1003","Fel belopp AB","100.00","3795.00"
5,"1234","0000000000","Företagskonto","SEK","2027-01-24","2027-01-24","2027-01-24","Hyra","Lokal","-500.00","3295.00"
`;

async function fyraFakturor(call, db) {
  const id = (await call('/api/admin/kunder', 'POST', { namn: 'Testbageriet AB', paket: 'Bas', steg: 'avtal_godkänt' })).data.kund.id;
  const f = (typ, belopp) => skapaFaktura(db, { kundId: id, typ, period: typ === 'start' ? 'start' : null, rader: [{ text: 'X', belopp }] }, NU);
  await f('start', 2999); // NV-1001
  await f('ovrigt', 195); // NV-1002
  await f('ovrigt', 500); // NV-1003
  return id;
}

test('tillOre: punkt, komma, tusentalsavgränsare och minus', () => {
  assert.equal(tillOre('2999.00'), 299900);
  assert.equal(tillOre('1 234,50'), 123450);
  assert.equal(tillOre('1.234,50'), 123450);
  assert.equal(tillOre('-500,00'), -50000);
  assert.equal(tillOre('195'), 19500);
  assert.equal(tillOre('abc'), null);
  assert.equal(tillOre(''), null);
});

test('lasKontoutdrag: hittar kolumnerna, hoppar över utbetalningar, semikolon fungerar också', () => {
  const l = lasKontoutdrag(UTDRAG);
  assert.equal(l.ok, true);
  assert.deepEqual(l.rader.map((r) => [r.datum, r.ore]), [['2027-01-20', 299900], ['2027-01-21', 19500], ['2027-01-22', 50000], ['2027-01-23', 10000]]);
  assert.match(l.rader[0].text, /NV-1001/);
  const semi = lasKontoutdrag('Datum;Text;Belopp\n2027-01-20;NV-1001;2 999,00\n');
  assert.deepEqual(semi.rader.map((r) => [r.datum, r.ore, r.text]), [['2027-01-20', 299900, 'NV-1001']]);
  assert.equal(lasKontoutdrag('hej\nhopp').ok, false);
});

test('uppladdning: säkra träffar betalas, resten granskas, och samma fil två gånger ger dubbletter', async () => {
  const { call, db } = client();
  const kundId = await fyraFakturor(call, db);
  const r = await call('/api/admin/betalningar/uppladdning', 'POST', { text: UTDRAG });
  assert.equal(r.status, 200);
  assert.deepEqual(r.data, { nya: 4, kopplade: 2, granska: 2, dubbletter: 0, ogiltiga: 0 });
  const status = (await db.prepare('SELECT nummer, status FROM fakturor ORDER BY nummer').all()).results.map((f) => [f.nummer, f.status]);
  assert.deepEqual(status, [[1001, 'betald'], [1002, 'betald'], [1003, 'obetald']]);
  assert.equal((await db.prepare('SELECT steg FROM kunder WHERE id = ?').bind(kundId).first('steg')), 'betald', 'startfakturan betald');
  const igen = await call('/api/admin/betalningar/uppladdning', 'POST', { text: UTDRAG });
  assert.deepEqual(igen.data, { nya: 0, kopplade: 0, granska: 0, dubbletter: 4, ogiltiga: 0 });
});

test('att granska: förslag, koppla och ignorera', async () => {
  const { call, db } = client();
  await fyraFakturor(call, db);
  await call('/api/admin/betalningar/uppladdning', 'POST', { text: UTDRAG });
  const g = (await call('/api/admin/betalningar')).data;
  assert.deepEqual(g.granska.map((b) => [b.belopp_ore, b.forslag?.nr ?? null]), [[50000, 'NV-1003'], [10000, 'NV-1003']]);
  assert.deepEqual(g.obetalda.map((f) => f.nr), ['NV-1003']);
  const [utanRef, felBelopp] = g.granska;
  assert.equal((await call(`/api/admin/betalningar/${utanRef.id}/koppla`, 'POST', { faktura_id: utanRef.forslag.id })).status, 200);
  assert.equal((await call(`/api/admin/betalningar/${felBelopp.id}/koppla`, 'POST', { faktura_id: utanRef.forslag.id })).status, 409, 'fakturan är redan betald');
  assert.equal((await call(`/api/admin/betalningar/${felBelopp.id}/ignorera`, 'POST', {})).status, 200);
  assert.equal((await call(`/api/admin/betalningar/${felBelopp.id}/ignorera`, 'POST', {})).status, 409);
  assert.deepEqual((await call('/api/admin/betalningar')).data.granska, []);
  assert.equal((await call('/api/admin/betalningar/uppladdning', 'POST', { text: '' })).status, 400);
});
