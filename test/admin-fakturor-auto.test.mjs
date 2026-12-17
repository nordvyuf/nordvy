// Tester för fakturaautomatiken: startfaktura, testfakturor, Aktiv, månadsfaktura, påminnelse och kvitto.
// Låtsas-fetch, påhittade kunder och påhittade kontouppgifter. Inga riktiga mejl.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { korRegler } from '../src/admin/regler.js';
import { skapaAvtal, godkannAvtal } from '../src/admin/avtal.js';
import { skapaFaktura, markeraBetald } from '../src/admin/fakturor.js';

const NU = new Date('2027-01-12T09:00:00Z'); // tisdag kl. 10.00 i Sverige

function miljo(testlage = 'av') {
  const db = sqliteD1();
  db.raw.exec(`UPDATE installningar SET varde = 'pa' WHERE nyckel = 'auto_utskick'; UPDATE installningar SET varde = '${testlage}' WHERE nyckel = 'auto_testlage';`);
  const anrop = [];
  const fetchImpl = async (url, init) => {
    anrop.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ id: `r${anrop.length}` }));
  };
  const env = {
    ADMIN_DB: db, RESEND_API_KEY: 're_test', MAIL_FROM: 'Nordvy UF <hej@example.com>', MAIL_TEST_TO: 'test@example.com',
    FAKTURA_ADRESS: 'Testgatan 1|123 45 Teststad', FAKTURA_KONTO: '1234-5, 000 000 000-0', FAKTURA_SWISH: '123 000 00 00',
  };
  const nyKund = (extra = {}) => {
    const k = { namn: 'Testbageriet AB', paket: 'Bas', steg: 'intervju', steg_sedan: '2026-12-01T09:00:00Z', live_sedan: null, ...extra };
    return Number(
      db.raw
        .prepare("INSERT INTO kunder (namn, paket, steg, steg_sedan, live_sedan, kontakt_namn, epost, auto, uppdaterad) VALUES (?, ?, ?, ?, ?, 'Anna Test', 'anna@example.com', 1, '2026-12-01T09:00:00Z')")
        .run(k.namn, k.paket, k.steg, k.steg_sedan, k.live_sedan).lastInsertRowid,
    );
  };
  const mallar = () => db.raw.prepare("SELECT mall FROM mejl WHERE status = 'skickad' ORDER BY id").all().map((r) => r.mall);
  const fakturor = () => db.raw.prepare('SELECT id, nummer, typ, period, belopp, test, rader FROM fakturor ORDER BY id').all().map((r) => ({ ...r }));
  return { db, env, anrop, fetchImpl, nyKund, mallar, fakturor };
}

async function godkantAvtal(m, kundId) {
  const token = (await (await skapaAvtal(m.db, kundId, {}, null, NU)).json()).avtal.url.split('/').pop();
  const senare = new Date(NU.getTime() + 60 * 60_000);
  await godkannAvtal(m.db, token, { namn: 'Anna Test', ip: '192.0.2.1' }, senare);
  return senare;
}

test('startfakturan skapas när avtalet är godkänt och mejlas som PDF, en gång', async () => {
  const m = miljo('av');
  const id = m.nyKund();
  const senare = await godkantAvtal(m, id);
  await korRegler(m.env, senare, m.fetchImpl);
  assert.deepEqual(m.fakturor().map((f) => [f.nummer, f.typ, f.belopp, f.test]), [[1001, 'start', 2999, 0]]);
  const mejl = m.anrop.find((a) => /^Faktura NV-1001/.test(a.subject));
  assert.ok(mejl, 'fakturamejlet skickades');
  assert.deepEqual(mejl.to, ['anna@example.com']);
  assert.equal(mejl.attachments[0].filename, 'NV-1001.pdf');
  assert.ok(Buffer.from(mejl.attachments[0].content, 'base64').toString('latin1').startsWith('%PDF-1.4'));
  const kopia = m.anrop.find((a) => /Kopia på avtalet/.test(a.subject));
  assert.equal(kopia.attachments[0].filename, 'Avtal om hemsida.pdf');
  await korRegler(m.env, new Date(senare.getTime() + 30 * 60_000), m.fetchImpl);
  assert.equal(m.fakturor().length, 1, 'ingen faktura till');
  assert.equal(m.anrop.filter((a) => /Faktura NV-1001/.test(a.subject)).length, 1, 'inget mejl till');
});

test('testläget: testfaktura utan nummer, och mejlet går till vår egen adress', async () => {
  const m = miljo('pa');
  const id = m.nyKund();
  await korRegler(m.env, await godkantAvtal(m, id), m.fetchImpl);
  const [f] = m.fakturor();
  assert.deepEqual([f.nummer, f.test], [null, 1]);
  const mejl = m.anrop.find((a) => /Faktura T-/.test(a.subject));
  assert.deepEqual(mejl.to, ['test@example.com']);
  assert.equal(mejl.attachments[0].filename, `T-${f.id}.pdf`);
});

test('live blir aktiv dagen efter, och månadsfakturan kommer den 1:a, en gång', async () => {
  const m = miljo('av');
  const id = m.nyKund({ paket: 'Premium', steg: 'live', steg_sedan: '2027-01-20T09:00:00Z', live_sedan: '2027-01-20T09:00:00Z' });
  await korRegler(m.env, new Date('2027-01-20T15:00:00Z'), m.fetchImpl);
  assert.equal(m.db.raw.prepare('SELECT steg FROM kunder WHERE id = ?').get(id).steg, 'live', 'samma dag: fortfarande live');
  await korRegler(m.env, new Date('2027-01-21T09:00:00Z'), m.fetchImpl);
  assert.equal(m.db.raw.prepare('SELECT steg FROM kunder WHERE id = ?').get(id).steg, 'aktiv');
  await korRegler(m.env, new Date('2027-02-01T09:00:00Z'), m.fetchImpl);
  await korRegler(m.env, new Date('2027-02-02T09:00:00Z'), m.fetchImpl);
  const f = m.fakturor();
  assert.equal(f.length, 1);
  assert.deepEqual([f[0].typ, f[0].period, f[0].belopp], ['manad', '2027-02', 299]);
  assert.match(f[0].rader, /Månadsavgift februari 2027, paketet Premium/);
});

test('ingen månadsfaktura för den som gick live samma månad, för UF, men den 4:e går bra', async () => {
  const m = miljo('av');
  m.nyKund({ paket: 'Premium', steg: 'aktiv', live_sedan: '2027-02-01T07:00:00Z' });
  m.nyKund({ namn: 'Testglass UF', paket: 'UF', steg: 'aktiv', live_sedan: '2027-01-01T09:00:00Z' });
  await korRegler(m.env, new Date('2027-02-01T09:00:00Z'), m.fetchImpl);
  const sen = miljo('av');
  sen.nyKund({ paket: 'Bas', steg: 'aktiv', live_sedan: '2027-01-01T09:00:00Z' });
  await korRegler(sen.env, new Date('2027-02-04T09:00:00Z'), sen.fetchImpl);
  await korRegler(sen.env, new Date('2027-02-25T09:00:00Z'), sen.fetchImpl);
  assert.equal(m.fakturor().length, 0);
  assert.deepEqual(sen.fakturor().map(f => f.period), ['2027-02']);
});

test('påminnelse tre dagar efter förfallodagen, och kvitto när fakturan är betald', async () => {
  const m = miljo('av');
  const id = m.nyKund({ steg: 'bygg' });
  const f = await skapaFaktura(m.db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'Extra ändring', belopp: 195 }] }, NU);
  await korRegler(m.env, NU, m.fetchImpl);
  await korRegler(m.env, new Date('2027-01-24T09:00:00Z'), m.fetchImpl); // 2 dagar efter förfallodagen: inget
  await korRegler(m.env, new Date('2027-01-25T09:00:00Z'), m.fetchImpl); // 3 dagar efter: påminnelse
  await markeraBetald(m.db, f.id, '2027-01-25', new Date('2027-01-25T10:00:00Z'));
  await korRegler(m.env, new Date('2027-01-25T10:30:00Z'), m.fetchImpl);
  assert.deepEqual(m.mallar(), ['faktura', 'paminn-faktura', 'kvitto']);
  const paminn = m.anrop.find((a) => /Påminnelse: faktura NV-1001/.test(a.subject));
  assert.equal(paminn.attachments[0].filename, 'NV-1001.pdf');
  assert.equal(m.anrop.find((a) => /Tack för betalningen/.test(a.subject)).attachments, undefined, 'kvittot har ingen bilaga');
});

test('testfakturor får inga mejl när testläget har stängts av', async () => {
  const m = miljo('pa');
  const id = m.nyKund({ steg: 'bygg' });
  await skapaFaktura(m.db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'Prov', belopp: 100 }], test: true }, NU);
  m.db.raw.exec("UPDATE installningar SET varde = 'av' WHERE nyckel = 'auto_testlage'");
  await korRegler(m.env, new Date('2027-01-25T09:00:00Z'), m.fetchImpl);
  assert.deepEqual(m.mallar(), []);
});

test('saknas Nordvys kontouppgifter blir fakturamejlet ett fel, inte ett mejl utan faktura', async () => {
  const m = miljo('av');
  delete m.env.FAKTURA_KONTO;
  const id = m.nyKund({ steg: 'bygg' });
  await skapaFaktura(m.db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'Extra ändring', belopp: 195 }] }, NU);
  await korRegler(m.env, NU, m.fetchImpl);
  assert.equal(m.anrop.length, 0);
  const rad = m.db.raw.prepare("SELECT status, fel_text FROM mejl WHERE nyckel LIKE 'faktura-%'").get();
  assert.equal(rad.status, 'fel');
  assert.match(rad.fel_text, /FAKTURA_KONTO/);
});

test('Testkörning lämnar live orört och tillåter en riktig månadsfaktura efter byte', async () => {
  const m = miljo('pa');
  m.nyKund({ steg:'live', live_sedan:'2026-12-01T10:00:00Z' });
  await korRegler(m.env, NU, m.fetchImpl);
  assert.equal(m.db.raw.prepare('SELECT steg FROM kunder').get().steg, 'live');
  assert.deepEqual(m.fakturor().map(f => f.test), [1]);
  m.db.raw.exec("UPDATE installningar SET varde='av' WHERE nyckel='auto_testlage'");
  await korRegler(m.env, NU, m.fetchImpl);
  assert.deepEqual(m.fakturor().map(f => f.test), [1,0]);
  assert.equal(m.db.raw.prepare('SELECT steg FROM kunder').get().steg, 'aktiv');
});
