// Tester för bokföringsexporten, Idag, statuskollen och gallringen av avslutade kunder. Påhittade kunder.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { skapaFaktura, markeraBetald } from '../src/admin/fakturor.js';
import { checkFakturor } from '../src/admin/statuskoll.js';
import { gallraKunder } from '../src/admin/gallring.js';

const HOST = 'http://localhost:8787';
const NU = new Date('2027-01-12T09:00:00Z');

function client(db = sqliteD1()) {
  db.raw.exec("INSERT INTO team (email, namn) VALUES ('test@example.com', 'Testa')");
  const env = { ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com', ADMIN_DB: db, ASSETS: { fetch: async () => new Response('x') } };
  const raw = (path) => worker.fetch(new Request(HOST + path), env);
  const call = async (path, method = 'GET', data) => {
    const headers = data === undefined ? {} : { 'content-type': 'application/json', origin: HOST };
    const res = await worker.fetch(new Request(HOST + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) }), env);
    return { status: res.status, data: await res.json() };
  };
  return { call, raw, db, env };
}

test('bokföringsexporten: månadens riktiga fakturor och betalningar, semikolon och decimalkomma', async () => {
  const { call, raw, db } = client();
  const id = (await call('/api/admin/kunder', 'POST', { namn: '=Testbageriet; AB', paket: 'Bas' })).data.kund.id;
  const f = await skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'Extra ändring', belopp: 195 }] }, NU);
  await skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'Prov', belopp: 1 }], test: true }, NU);
  await skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'Februari', belopp: 2 }] }, new Date('2027-02-02T09:00:00Z'));
  await markeraBetald(db, f.id, '2027-01-20', NU);
  db.raw.prepare("INSERT INTO betalningar (rad_nyckel, datum, belopp_ore, text, faktura_id, status, uppladdad) VALUES ('x', '2027-01-20', 19500, 'NV-1001', ?, 'kopplad', '2027-01-21T09:00:00Z')").run(f.id);
  const res = await raw('/api/admin/ekonomi/export?manad=2027-01');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/csv/);
  assert.match(res.headers.get('content-disposition'), /nordvy-bokforing-2027-01\.csv/);
  const bytes = Buffer.from(await res.arrayBuffer());
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'BOM, så att Excel läser UTF-8');
  const csv = bytes.toString('utf8');
  assert.ok(csv.startsWith('﻿Typ;Datum;Fakturanummer;Kund;Beskrivning;Belopp (kr);Status'));
  assert.match(csv, /Faktura;2027-01-12;NV-1001;"'=Testbageriet; AB";Extra ändring;195,00;betald/);
  assert.match(csv, /Betalning;2027-01-20;NV-1001;;NV-1001;195,00;/);
  assert.doesNotMatch(csv, /Prov|Februari/);
  assert.equal((await raw('/api/admin/ekonomi/export?manad=2027-13')).status, 400);
});

test('Idag: fakturor tio dagar efter förfallodagen och betalningar att granska', async () => {
  const { call, db } = client();
  const id = (await call('/api/admin/kunder', 'POST', { namn: 'Testbageriet AB', paket: 'Bas' })).data.kund.id;
  await skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'Gammal', belopp: 195 }] }, new Date('2026-01-02T09:00:00Z'));
  await skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'Ny', belopp: 195 }] });
  db.raw.exec("INSERT INTO betalningar (rad_nyckel, datum, belopp_ore, text, status, uppladdad) VALUES ('y', '2027-01-20', 100, 'Okänd', 'granska', '2027-01-21T09:00:00Z')");
  const d = (await call('/api/admin/idag')).data;
  assert.deepEqual(d.fakturor_sena.map((f) => f.nr), ['NV-1001']);
  assert.equal(d.att_granska, 1);
});

test('statuskollen: ingen rad utan fakturor, röd utan kontouppgifter', async () => {
  const { call, db, env } = client();
  assert.equal(await checkFakturor(env), null);
  const id = (await call('/api/admin/kunder', 'POST', { namn: 'Testbageriet AB', paket: 'Bas' })).data.kund.id;
  await skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'X', belopp: 1 }] }, NU);
  const rod = await checkFakturor(env);
  assert.equal(rod.ok, 0);
  assert.match(rod.detalj, /FAKTURA_ADRESS, FAKTURA_KONTO, FAKTURA_SWISH/);
  const gron = await checkFakturor({ ...env, FAKTURA_ADRESS: 'a', FAKTURA_KONTO: 'b', FAKTURA_SWISH: 'c' });
  assert.deepEqual([gron.mal, gron.ok, gron.detalj], ['Fakturor', 1, null]);
});

test('gallring: avslutade kunders kontaktuppgifter efter 12 månader, fakturan behåller sin kopia', async () => {
  const { call, db } = client();
  const id = (await call('/api/admin/kunder', 'POST', { namn: 'Testbageriet AB', paket: 'Bas', kontakt_namn: 'Anna Test', epost: 'anna@example.com', steg: 'avslutad' })).data.kund.id;
  await skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'X', belopp: 1 }] }, NU);
  db.raw.prepare("UPDATE kunder SET uppdaterad = '2026-01-01T09:00:00Z' WHERE id = ?").run(id);
  assert.deepEqual(await gallraKunder(db, new Date('2026-06-01T09:00:00Z')), { ok: true, kunder: 0 }, 'inte 12 månader än');
  assert.deepEqual(await gallraKunder(db, new Date('2027-02-01T09:00:00Z')), { ok: true, kunder: 1 });
  const k = await db.prepare('SELECT namn, kontakt_namn, epost, auto FROM kunder WHERE id = ?').bind(id).first();
  assert.deepEqual({ ...k }, { namn: 'Testbageriet AB', kontakt_namn: null, epost: null, auto: 0 });
  assert.equal(await db.prepare('SELECT kund_epost FROM fakturor').first('kund_epost'), 'anna@example.com');
});
