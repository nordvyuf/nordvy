// Tester för Idag (morgonsammanfattning, förslag, uppföljning, systemstatus) och Veckan. All data är påhittad.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { todayStockholm, addDays } from '../src/admin/util.js';
import { veckan } from '../src/admin/veckan.js';

const HOST = 'http://localhost:8787';
const today = todayStockholm();

function client() {
  const db = sqliteD1();
  db.raw.exec("INSERT INTO team (email, namn) VALUES ('test@example.com', 'Testa'), ('test2@example.com', 'Tvåan')");
  const env = { ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com', ADMIN_DB: db, ASSETS: { fetch: async () => new Response('x') } };
  const call = async (path, method = 'GET', data) => {
    const headers = data === undefined ? {} : { 'content-type': 'application/json', origin: HOST };
    const res = await worker.fetch(new Request(HOST + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) }), env);
    return { status: res.status, data: await res.json() };
  };
  return { call, db };
}

const lead = (db, foretag, extra = '') => {
  db.raw.exec(`INSERT INTO leads (foretag, status, agare, nasta_datum, tel_norm, skapad, uppdaterad) VALUES ${extra || `('${foretag}', 'ej_kontaktad', NULL, NULL, NULL, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`}`);
  return Number(db.raw.prepare('SELECT MAX(id) AS id FROM leads').get().id);
};

test('Idag utan morgonrad: ingen sammanfattning, ingen mejlkvot, statuskollen har inte kört', async () => {
  const { call } = client();
  const { status, data } = await call('/api/admin/idag');
  assert.equal(status, 200);
  assert.equal(data.datum, today);
  assert.equal(data.morgon, null);
  assert.equal(data.mejlkvot, null);
  assert.deepEqual(data.osanda_utkast, []);
  assert.equal(data.system.ok, null);
});

test('Idag med morgonrad: sammanfattning, mejlkvot och utkast som åldras', async () => {
  const { call, db } = client();
  const skapad = new Date(Date.now() - 2 * 3_600_000).toISOString();
  const raw = { mejlkvot_kvar: 27, osanda_utkast: [{ amne: 'Ditt utkast', till_doman: 'example.com', alder_timmar: 23 }] };
  db.raw.prepare('INSERT INTO morgon (datum, sammanfattning, raw_json, skapad) VALUES (?, ?, ?, ?)').run(today, '2 nya svar.', JSON.stringify(raw), skapad);
  const { data } = await call('/api/admin/idag');
  assert.equal(data.morgon.sammanfattning, '2 nya svar.');
  assert.deepEqual(data.mejlkvot, { kvar: 27, grans: 30 });
  assert.equal(data.osanda_utkast[0].alder_timmar, 25); // 23 h när agenten körde + 2 h sedan dess
});

test('Idag: mina uppgifter till och med i dag, och uppföljning med mina först', async () => {
  const { call, db } = client();
  db.raw.exec(`INSERT INTO uppgifter (titel, ansvarig, klart_senast, status, skapad) VALUES
    ('Min i dag', 'Testa', '${today}', 'öppen', 'x'), ('Min sen', 'Testa', '${addDays(today, -3)}', 'öppen', 'x'),
    ('Min i morgon', 'Testa', '${addDays(today, 1)}', 'öppen', 'x'), ('Utan datum', 'Testa', NULL, 'öppen', 'x'),
    ('Tvåans', 'Tvåan', '${today}', 'öppen', 'x'), ('Klar', 'Testa', '${today}', 'klar', 'x')`);
  const t = (s) => `'${s}'`;
  db.raw.exec(`INSERT INTO leads (foretag, status, agare, nasta_datum, skapad, uppdaterad) VALUES
    ('Tvåans lead', 'kontaktad', 'Tvåan', ${t(addDays(today, -1))}, 'x', 'x'),
    ('Min lead', 'kontaktad', 'Testa', ${t(today)}, 'x', 'x'),
    ('Ingen ägare', 'svarat', NULL, ${t(today)}, 'x', 'x'),
    ('Framtid', 'kontaktad', 'Testa', ${t(addDays(today, 2))}, 'x', 'x'),
    ('Nej', 'nej_tack', 'Testa', ${t(today)}, 'x', 'x'),
    ('Förslag', 'förslag', 'Testa', ${t(today)}, 'x', 'x')`);
  const { data } = await call('/api/admin/idag');
  assert.deepEqual(data.mina_uppgifter.map((u) => u.titel), ['Min sen', 'Min i dag']);
  assert.deepEqual(data.folj_upp.map((l) => l.foretag), ['Min lead', 'Tvåans lead', 'Ingen ägare']);
});

test('förslag på uppgifter: godkänn med ändring, och ta bort', async () => {
  const { call, db } = client();
  db.raw.exec("INSERT INTO uppgifter (titel, ansvarig, status, kalla, bradskande, skapad) VALUES ('Svara kunden', NULL, 'förslag', 'morgonagent', 1, 'x'), ('Onödig', NULL, 'förslag', 'morgonagent', 0, 'x')");
  let { data } = await call('/api/admin/idag');
  assert.equal(data.att_godkanna.uppgifter.length, 2);
  const [a, b] = data.att_godkanna.uppgifter;
  assert.equal((await call(`/api/admin/forslag/uppgifter/${a.id}`, 'POST', { beslut: 'godkann', titel: 'Svara kunden om bilderna', ansvarig: 'Tvåan', klart_senast: today })).status, 200);
  assert.equal((await call(`/api/admin/forslag/uppgifter/${b.id}`, 'POST', { beslut: 'ta_bort' })).status, 200);
  assert.equal((await call(`/api/admin/forslag/uppgifter/${b.id}`, 'POST', { beslut: 'godkann' })).status, 409);
  const rows = db.raw.prepare('SELECT titel, ansvarig, status FROM uppgifter ORDER BY id').all().map((r) => ({ ...r }));
  assert.deepEqual(rows, [{ titel: 'Svara kunden om bilderna', ansvarig: 'Tvåan', status: 'öppen' }, { titel: 'Onödig', ansvarig: null, status: 'struken' }]);
  ({ data } = await call('/api/admin/idag'));
  assert.equal(data.att_godkanna.uppgifter.length, 0);
});

test('förslag på leads: godkänn loggar händelsen, ändra byter status, spärren gäller', async () => {
  const { call, db } = client();
  const id = lead(db, 'Svarsfirman');
  const sp = lead(db, 'Spärrad', "('Spärrad', 'ej_kontaktad', NULL, NULL, '0700000099', 'x', 'x')");
  db.raw.exec("INSERT INTO sparr (foretag, tel_norm, datum) VALUES ('Spärrad', '0700000099', '2026-11-01T10:00:00Z')");
  db.raw.exec(`INSERT INTO lead_forslag (lead_id, vem_text, ny_status, varfor, datum, skapad) VALUES
    (${id}, 'Svarsfirman', 'svarat', 'Svarade på mejlet', '${today}', 'x'),
    (${id}, 'Svarsfirman', 'intervju', 'Bokade tid', '${today}', 'x'),
    (${sp}, 'Spärrad', 'kontaktad', 'Agenten tror att vi mejlade', '${today}', 'x')`);
  const { data } = await call('/api/admin/idag');
  const [f1, f2, f3] = data.att_godkanna.leads;
  assert.equal(f1.foretag, 'Svarsfirman');
  assert.equal((await call(`/api/admin/forslag/leads/${f1.id}`, 'POST', { beslut: 'godkann' })).status, 200);
  assert.equal((await call(`/api/admin/forslag/leads/${f2.id}`, 'POST', { beslut: 'godkann', ny_status: 'utkast' })).status, 200);
  const l = db.raw.prepare('SELECT status FROM leads WHERE id = ?').get(id);
  assert.equal(l.status, 'utkast');
  const ev = db.raw.prepare("SELECT fran, till, vem FROM lead_events WHERE lead_id = ? AND typ = 'status' ORDER BY id").all(id).map((r) => ({ ...r }));
  assert.deepEqual(ev, [{ fran: 'ej_kontaktad', till: 'svarat', vem: 'Testa' }, { fran: 'svarat', till: 'utkast', vem: 'Testa' }]);
  const stopp = await call(`/api/admin/forslag/leads/${f3.id}`, 'POST', { beslut: 'godkann' });
  assert.equal(stopp.status, 409);
  assert.match(stopp.data.error, /Sa nej tack/);
  assert.equal(db.raw.prepare('SELECT status FROM lead_forslag WHERE id = ?').get(f3.id).status, 'förslag');
  assert.equal((await call(`/api/admin/forslag/leads/${f3.id}`, 'POST', { beslut: 'godkann', ny_status: 'förslag' })).status, 400);
  assert.equal((await call(`/api/admin/forslag/leads/${f3.id}`, 'POST', { beslut: 'ta_bort' })).status, 200);
  assert.equal((await call(`/api/admin/forslag/leads/${f1.id}`, 'POST', { beslut: 'ta_bort' })).status, 409);
});

test('systemstatus: grönt, rött med vad som är fel, och gult när kollen är gammal', async () => {
  const { call, db } = client();
  const nu = new Date().toISOString();
  db.raw.exec(`INSERT INTO status_koll (mal, ok, http, ms, detalj, tid) VALUES ('api/health', 1, 200, 40, NULL, '${nu}'), ('Testkund UF', 1, 200, 300, NULL, '${nu}')`);
  assert.equal((await call('/api/admin/idag')).data.system.ok, true);
  db.raw.exec(`INSERT INTO status_koll (mal, ok, http, ms, detalj, tid) VALUES ('Testkund UF', 0, 503, 120, 'Svarade 503', '${new Date(Date.now() + 1000).toISOString()}')`);
  const red = (await call('/api/admin/idag')).data.system;
  assert.equal(red.ok, false);
  assert.equal(red.fel[0].mal, 'Testkund UF');
  db.raw.exec('DELETE FROM status_koll');
  db.raw.exec(`INSERT INTO status_koll (mal, ok, http, ms, tid) VALUES ('api/health', 1, 200, 40, '${new Date(Date.now() - 3 * 3_600_000).toISOString()}')`);
  assert.equal((await call('/api/admin/idag')).data.system.ok, null);
});

test('Veckan: räknar från händelserna, nej tack är ett svar, och veckan börjar måndag 00:00 svensk tid', async () => {
  const { db } = client();
  // Måndag 7 december 2026. Veckan börjar 2026-12-06T23:00:00Z (UTC+1).
  const now = new Date('2026-12-09T10:00:00Z');
  const ev = (lead, typ, fran, till, vem, tid) =>
    db.raw.prepare('INSERT INTO lead_events (lead_id, typ, fran, till, vem, tid) VALUES (?, ?, ?, ?, ?, ?)').run(lead, typ, fran, till, vem, tid);
  for (let i = 0; i < 4; i++) lead(db, `L${i}`);
  const [a, b, c, d] = [1, 2, 3, 4];
  ev(a, 'kontakt', null, null, 'Testa', '2026-12-07T08:00:00Z');
  ev(a, 'status', 'ej_kontaktad', 'kontaktad', 'Testa', '2026-12-07T09:00:00Z'); // samma lead: en kontakt
  ev(a, 'status', 'kontaktad', 'nej_tack', 'Testa', '2026-12-08T09:00:00Z'); // svar
  ev(b, 'status', 'ej_kontaktad', 'kontaktad', 'Tvåan', '2026-12-06T23:30:00Z'); // måndag 00:30 i Sverige: den här veckan
  ev(b, 'status', 'kontaktad', 'intervju', 'Tvåan', '2026-12-08T12:00:00Z'); // svar och intervju
  ev(b, 'status', 'intervju', 'kund', 'Tvåan', '2026-12-09T08:00:00Z');
  ev(c, 'status', 'ej_kontaktad', 'kontaktad', 'Testa', '2026-12-06T22:30:00Z'); // söndag 23:30 i Sverige: förra veckan
  ev(d, 'status', 'ej_kontaktad', 'kontaktad', 'Testa', '2026-11-30T10:00:00Z'); // förra veckan
  ev(null, 'status', 'kontaktad', 'svarat', 'Testa', '2026-11-30T11:00:00Z'); // raderad lead räknas ändå
  const data = await (await veckan(db, now)).json();
  assert.equal(data.denna.fran, '2026-12-07');
  assert.equal(data.denna.till, '2026-12-13');
  assert.deepEqual({ ...data.denna.totalt }, { kontakter: 2, svar: 2, intervjuer: 1, utkast: 0, kunder: 1 });
  assert.deepEqual({ ...data.forra.totalt }, { kontakter: 2, svar: 1, intervjuer: 0, utkast: 0, kunder: 0 });
  const testa = data.denna.per_person.find((p) => p.vem === 'Testa');
  assert.equal(testa.kontakter, 1);
  assert.equal(testa.svar, 1);
  assert.equal(data.veckomal, 32);
  assert.deepEqual({ ...data.sedan_start }, { kontakter: 4, svar: 3, kunder: 1 });
});

test('installningar: veckomålet kan ändras och valideras', async () => {
  const { call } = client();
  assert.equal((await call('/api/admin/installningar')).data.veckomal, 32);
  assert.equal((await call('/api/admin/installningar', 'PATCH', { veckomal: 40 })).data.veckomal, 40);
  assert.equal((await call('/api/admin/veckan')).data.veckomal, 40);
  assert.equal((await call('/api/admin/installningar', 'PATCH', { veckomal: 0 })).status, 400);
  assert.equal((await call('/api/admin/installningar', 'PATCH', { veckomal: 'många' })).status, 400);
  assert.equal((await call('/api/admin/installningar', 'PATCH', {})).status, 400);
});

test('Översikten skiljer på betalt, förfallet, test och krediterat', async () => {
  const { call, db } = client();
  lead(db, 'Exempel');
  db.raw.exec("INSERT INTO kunder (namn,steg,uppdaterad) VALUES ('A','aktiv','x'),('B','avslutad','x')");
  const insert = db.raw.prepare("INSERT INTO fakturor (kund_id,typ,rader,belopp,datum,forfallo,status,betald_datum,test,kund_namn,skapad) VALUES (1,'start','[]',?,?,?, ?,?,?,'A','x')");
  const igar = addDays(today,-1);
  insert.run(100,igar,igar,'betald',today,0);
  insert.run(200,igar,igar,'obetald',null,0);
  insert.run(300,igar,today,'obetald',null,0);
  insert.run(400,igar,igar,'betald',today,1);
  insert.run(500,igar,igar,'krediterad',today,0);
  insert.run(600,igar,igar,'betald',addDays(today.slice(0,7)+'-01',-1),0);
  const { data } = await call('/api/admin/idag');
  assert.deepEqual(data.oversikt, {
    inbetalt:100, utestaende:500, forfallet:200, sena:1, kunder:{aktiv:1}, leads:{ej_kontaktad:1},
  });
});
