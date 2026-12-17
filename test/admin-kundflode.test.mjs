// Tester för kundflödet: kundsteg, intervjun som skapar kunden, regler och mejl. All data är påhittad.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { skapaKundFranIntervju } from '../src/admin/kunder.js';
import { runStatusCheck } from '../src/admin/statuskoll.js';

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

test('migrationen: huvudbrytaren av och testläget på', async () => {
  const db = sqliteD1();
  assert.equal(await db.prepare("SELECT varde FROM installningar WHERE nyckel = 'auto_utskick'").first('varde'), 'av');
  assert.equal(await db.prepare("SELECT varde FROM installningar WHERE nyckel = 'auto_testlage'").first('varde'), 'pa');
});

test('kunder: steg, kontakt och auto sparas, och steg_sedan följer steget', async () => {
  const { call } = client();
  const ny = await call('/api/admin/kunder', 'POST', { namn: 'Testbageriet AB', kontakt_namn: 'Anna Test', epost: 'Anna@Example.com', auto: 1 });
  assert.equal(ny.status, 201);
  const k = ny.data.kund;
  assert.equal(k.steg, 'intervju');
  assert.equal(k.epost, 'anna@example.com');
  assert.equal(k.auto, 1);
  assert.ok(k.steg_sedan);
  const upd = await call(`/api/admin/kunder/${k.id}`, 'PATCH', { steg: 'live' });
  assert.equal(upd.data.kund.steg, 'live');
  assert.ok(upd.data.kund.live_sedan);
  assert.ok(upd.data.kund.steg_sedan >= k.steg_sedan);
  const samma = await call(`/api/admin/kunder/${k.id}`, 'PATCH', { anteckning: 'bara en anteckning' });
  assert.equal(samma.data.kund.steg_sedan, upd.data.kund.steg_sedan, 'steg_sedan ändras bara när steget ändras');
});

test('kunder: fel steg och fel e-post nekas', async () => {
  const { call } = client();
  assert.equal((await call('/api/admin/kunder', 'POST', { namn: 'X', steg: 'klar' })).status, 400);
  const e = await call('/api/admin/kunder', 'POST', { namn: 'X', epost: 'inte-en-adress' });
  assert.equal(e.status, 400);
  assert.match(e.data.error, /e-post/i);
  assert.equal((await call('/api/admin/kunder', 'POST', { namn: 'X', auto: 2 })).status, 400);
});

test('intervjun skapar kunden en gång per e-postadress', async () => {
  const db = sqliteD1();
  const now = new Date('2027-01-12T09:00:00Z');
  const a = await skapaKundFranIntervju(db, { foretag: 'Testbageriet AB', kontaktNamn: 'Anna Test', epost: 'anna@example.com', paket: 'Premium' }, now);
  assert.equal(a.ny, true);
  const b = await skapaKundFranIntervju(db, { foretag: 'Testbageriet AB', kontaktNamn: 'Anna Test', epost: 'ANNA@example.com', paket: 'Premium' }, now);
  assert.equal(b.ny, false);
  assert.equal(b.id, a.id);
  const k = await db.prepare('SELECT * FROM kunder WHERE id = ?').bind(a.id).first();
  assert.equal(k.steg, 'intervju');
  assert.equal(k.auto, 1);
  assert.equal(k.paket, 'Premium');
  assert.equal(k.steg_sedan, now.toISOString());
  const c = await skapaKundFranIntervju(db, { foretag: 'X', kontaktNamn: 'X', epost: 'fel', paket: 'UF' }, now);
  assert.equal(c.ok, false);
});

test('automatik: läsa och ändra huvudbrytaren och testläget', async () => {
  const { call } = client();
  const a = await call('/api/admin/automatik');
  assert.deepEqual(a.data, { utskick: 'av', testlage: 'pa', resend: false, testadress: false });
  const b = await call('/api/admin/automatik', 'PATCH', { utskick: 'pa' });
  assert.equal(b.data.utskick, 'pa');
  assert.equal(b.data.testlage, 'pa');
  assert.equal((await call('/api/admin/automatik', 'PATCH', { utskick: 'ja' })).status, 400);
});

test('mejlloggen per kund, gav_upp på Idag och försök igen', async () => {
  const { call, db } = client();
  const id = (await call('/api/admin/kunder', 'POST', { namn: 'Testbageriet AB', epost: 'anna@example.com' })).data.kund.id;
  db.raw.exec(`INSERT INTO mejl (kund_id, nyckel, mall, status, forsok, fel_text, skapad) VALUES (${id}, 'tack-intervju', 'tack-intervju', 'gav_upp', 3, 'Resend 500: nere', '2027-01-12T09:00:00Z')`);
  const logg = await call(`/api/admin/kunder/${id}/mejl`);
  assert.equal(logg.data.mejl.length, 1);
  assert.equal(logg.data.mejl[0].status, 'gav_upp');
  const idag = await call('/api/admin/idag');
  assert.equal(idag.data.mejl_fel.length, 1);
  assert.equal(idag.data.mejl_fel[0].namn, 'Testbageriet AB');
  assert.deepEqual(idag.data.automatik, { utskick: 'av', testlage: 'pa' });
  const igen = await call(`/api/admin/mejl/${logg.data.mejl[0].id}/igen`, 'POST', {});
  assert.equal(igen.status, 200);
  const rad = await db.prepare('SELECT status, forsok FROM mejl').first();
  assert.deepEqual({ ...rad }, { status: 'fel', forsok: 0 });
  assert.equal((await call('/api/admin/mejl/999/igen', 'POST', {})).status, 404);
});

test('statuskollen: rött när utskicket är på men Resend saknas', async () => {
  const db = sqliteD1();
  db.raw.exec("UPDATE installningar SET varde = 'pa' WHERE nyckel = 'auto_utskick'");
  const env = { ADMIN_DB: db };
  await runStatusCheck(env, async () => new Response(JSON.stringify({ ai: true, claude: true, mail: true })));
  const rad = await db.prepare("SELECT ok, detalj FROM status_koll WHERE mal = 'Automatiska mejl'").first();
  assert.equal(rad.ok, 0);
  assert.match(rad.detalj, /RESEND_API_KEY/);
});
