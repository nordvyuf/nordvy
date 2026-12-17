// Tester för kundsidornas Premium-moduler: statistik och formulär. Påhittade kunder, låtsas-fetch, inga riktiga mejl.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { raknaStatistik, skickaFormular } from '../src/kundsida-api.js';
import worker from '../src/worker.js';

const NU = new Date('2027-02-10T10:00:00Z');

function miljo(testlage = 'av') {
  const db = sqliteD1();
  db.raw.exec(`UPDATE installningar SET varde = '${testlage}' WHERE nyckel = 'auto_testlage'`);
  db.raw.exec("INSERT INTO kunder (namn, paket, steg, sida, formular_epost, uppdaterad) VALUES ('Salong Test', 'Premium', 'aktiv', 'salongtest', 'salong@example.com', '2027-01-01T00:00:00Z')");
  db.raw.exec("INSERT INTO kunder (namn, paket, steg, sida, uppdaterad) VALUES ('Utan formulär', 'Bas', 'aktiv', 'utanformular', '2027-01-01T00:00:00Z')");
  const anrop = [];
  const fetchImpl = async (url, init) => {
    anrop.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ id: 'r1' }));
  };
  const env = { ADMIN_DB: db, RESEND_API_KEY: 're_test', MAIL_FROM: 'Nordvy UF <hej@example.com>', MAIL_TEST_TO: 'test@example.com', MAIL_REPLY_TO: 'nordvy@example.com' };
  return { db, env, anrop, fetchImpl };
}
const req = (ua = 'Mozilla/5.0 (iPhone)', extra = {}) => new Request('https://salongtest.nordvyuf.se/api/kund/statistik', { method: 'POST', headers: { 'user-agent': ua, ...extra } });
const rader = (db) => db.raw.prepare('SELECT sida, datum, typ, namn, antal FROM statistik ORDER BY typ, namn').all().map((r) => ({ ...r }));

test('statistik: besök och klick räknas per dag, okända sidor och robotar räknas inte', async () => {
  const { db, env } = miljo();
  await raknaStatistik(req(), env, { sida: 'salongtest', sokvag: '/' }, NU);
  await raknaStatistik(req(), env, { sida: 'salongtest', sokvag: '/index.html' }, NU);
  await raknaStatistik(req(), env, { sida: 'salongtest', klick: 'boka' }, NU);
  await raknaStatistik(req(), env, { sida: 'finnsinte', sokvag: '/' }, NU);
  await raknaStatistik(req('Googlebot/2.1'), env, { sida: 'salongtest', sokvag: '/' }, NU);
  await raknaStatistik(req('Mozilla', { dnt: '1' }), env, { sida: 'salongtest', sokvag: '/' }, NU);
  assert.deepEqual(rader(db), [
    { sida: 'salongtest', datum: '2027-02-10', typ: 'besok', namn: '/', antal: 2 },
    { sida: 'salongtest', datum: '2027-02-10', typ: 'klick', namn: 'boka', antal: 1 },
  ]);
  assert.equal((await raknaStatistik(req(), env, { sida: 'salongtest', klick: 'Boka nu!' }, NU)).status, 400);
  assert.equal((await raknaStatistik(req(), env, null, NU)).status, 200);
});

test('formulär: mejlas till kunden med besökaren som svarsadress', async () => {
  const m = miljo('av');
  const res = await skickaFormular(m.env, { sida: 'salongtest', namn: 'Anna Test', epost: 'anna@example.com', telefon: '070-000 00 00', meddelande: 'Har ni tid på lördag?', startad: NU.getTime() - 20_000 }, NU, m.fetchImpl);
  assert.equal(res.status, 200);
  assert.equal(m.anrop.length, 1);
  assert.deepEqual(m.anrop[0].to, ['salong@example.com']);
  assert.equal(m.anrop[0].reply_to, 'anna@example.com');
  assert.match(m.anrop[0].subject, /Meddelande från hemsidan: Anna Test/);
  assert.match(m.anrop[0].text, /Har ni tid på lördag\?/);
  assert.match(m.anrop[0].text, /Telefon: 070-000 00 00/);
});

test('formulär i testläget går till vår egen testadress', async () => {
  const m = miljo('pa');
  await skickaFormular(m.env, { sida: 'salongtest', namn: 'Anna', epost: 'anna@example.com', meddelande: 'Hej', startad: NU.getTime() - 20_000 }, NU, m.fetchImpl);
  assert.deepEqual(m.anrop[0].to, ['test@example.com']);
  assert.match(m.anrop[0].subject, /^\[TEST till salong@example\.com\]/);
});

test('formulär: robotar, fel och kunder utan formulärsadress', async () => {
  const m = miljo('av');
  const bas = { sida: 'salongtest', namn: 'Anna', epost: 'anna@example.com', meddelande: 'Hej', startad: NU.getTime() - 20_000 };
  assert.equal((await skickaFormular(m.env, { ...bas, webbplats: 'x' }, NU, m.fetchImpl)).status, 200, 'dolt fält');
  assert.equal((await skickaFormular(m.env, { ...bas, startad: NU.getTime() - 500 }, NU, m.fetchImpl)).status, 200, 'för snabbt');
  assert.equal((await skickaFormular(m.env, { ...bas, meddelande: 'köp http://spam.example' }, NU, m.fetchImpl)).status, 200, 'länkspam');
  assert.equal(m.anrop.length, 0, 'robotarna fick inget skickat');
  assert.equal((await skickaFormular(m.env, { ...bas, epost: 'fel' }, NU, m.fetchImpl)).status, 400);
  assert.equal((await skickaFormular(m.env, { ...bas, namn: '' }, NU, m.fetchImpl)).status, 400);
  assert.equal((await skickaFormular(m.env, { ...bas, sida: 'utanformular' }, NU, m.fetchImpl)).status, 503);
  assert.equal((await skickaFormular(m.env, { ...bas, sida: '../admin' }, NU, m.fetchImpl)).status, 503);
});

test('vägarna i workern: POST från samma adress, även på en underadress', async () => {
  const { env, db } = miljo();
  const post = (host, origin, body) =>
    worker.fetch(new Request(`https://${host}/api/kund/statistik`, { method: 'POST', headers: { 'content-type': 'application/json', origin, 'user-agent': 'Mozilla/5.0' }, body: JSON.stringify(body) }), env);
  assert.equal((await post('nordvyuf.se', 'https://annan.example', { sida: 'salongtest', sokvag: '/' })).status, 403);
  assert.equal((await post('nordvyuf.se', 'https://nordvyuf.se', { sida: 'salongtest', sokvag: '/' })).status, 200);
  assert.equal(rader(db).length, 1);
});
