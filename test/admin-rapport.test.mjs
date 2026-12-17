// Tester för månadsrapporten (kundflödet steg 6). Påhittade kunder och siffror, låtsas-fetch, inga riktiga mejl.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { korRegler } from '../src/admin/regler.js';
import { forraManaden } from '../src/admin/rapport.js';

function miljo() {
  const db = sqliteD1();
  db.raw.exec("UPDATE installningar SET varde = 'pa' WHERE nyckel = 'auto_utskick'; UPDATE installningar SET varde = 'av' WHERE nyckel = 'auto_testlage';");
  const anrop = [];
  const fetchImpl = async (url, init) => {
    anrop.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ id: `r${anrop.length}` }));
  };
  const env = {
    ADMIN_DB: db, RESEND_API_KEY: 're_test', MAIL_FROM: 'Nordvy UF <hej@example.com>', MAIL_TEST_TO: 'test@example.com',
    FAKTURA_ADRESS: 'Testgatan 1|123 45 Teststad', FAKTURA_KONTO: '1234-5, 000 000 000-0', FAKTURA_SWISH: '123 000 00 00',
  };
  const kund = (namn, paket, sida, live) =>
    db.raw
      .prepare("INSERT INTO kunder (namn, paket, steg, steg_sedan, live_sedan, sida, kontakt_namn, epost, auto, uppdaterad) VALUES (?, ?, 'aktiv', ?, ?, ?, 'Anna Test', 'anna@example.com', 1, ?)")
      .run(namn, paket, live, live, sida, live);
  const stat = (sida, datum, typ, namn, antal) => db.raw.prepare('INSERT INTO statistik (sida, datum, typ, namn, antal) VALUES (?, ?, ?, ?, ?)').run(sida, datum, typ, namn, antal);
  const rapporter = () => anrop.filter((a) => /^Er hemsida i/.test(a.subject));
  return { db, env, fetchImpl, kund, stat, rapporter };
}

test('forraManaden räknar över årsskiftet', () => {
  assert.equal(forraManaden(new Date('2027-01-01T09:00:00Z')), '2026-12');
  assert.equal(forraManaden(new Date('2027-03-02T09:00:00Z')), '2027-02');
});

test('rapporten skickas den 1:a med förra månadens siffror, en gång', async () => {
  const m = miljo();
  m.kund('Salong Test', 'Premium', 'salongtest', '2027-01-10T09:00:00Z');
  m.stat('salongtest', '2027-02-03', 'besok', '/', 1200);
  m.stat('salongtest', '2027-02-20', 'besok', '/', 34);
  m.stat('salongtest', '2027-02-20', 'besok', '/priser/', 80);
  m.stat('salongtest', '2027-02-20', 'klick', 'boka', 41);
  m.stat('salongtest', '2027-01-20', 'besok', '/', 999); // januari räknas inte
  await korRegler(m.env, new Date('2027-03-01T09:00:00Z'), m.fetchImpl);
  await korRegler(m.env, new Date('2027-03-02T09:00:00Z'), m.fetchImpl);
  const r = m.rapporter();
  assert.equal(r.length, 1);
  assert.equal(r[0].subject, 'Er hemsida i februari 2027');
  assert.match(r[0].text, /Sidvisningar: 1\s314/);
  assert.match(r[0].text, /- Startsidan: 1\s234\n- \/priser\/: 80/);
  assert.match(r[0].text, /- Boka: 41/);
});

test('ingen rapport efter den 3:e, för UF, utan kundsida eller för den som gick live samma månad', async () => {
  const m = miljo();
  m.kund('Sen', 'Bas', 'sen', '2027-01-10T09:00:00Z');
  await korRegler(m.env, new Date('2027-03-04T09:00:00Z'), m.fetchImpl);
  const n = miljo();
  n.kund('UF-kund', 'UF', 'ufkund', '2027-01-10T09:00:00Z');
  n.kund('Utan sida', 'Bas', null, '2027-01-10T09:00:00Z');
  n.kund('Ny', 'Premium', 'ny', '2027-03-01T08:00:00Z');
  await korRegler(n.env, new Date('2027-03-01T09:00:00Z'), n.fetchImpl);
  assert.equal(m.rapporter().length + n.rapporter().length, 0);
});

test('en månad utan besök ger en rapport som säger det', async () => {
  const m = miljo();
  m.kund('Tyst', 'Bas', 'tyst', '2027-01-10T09:00:00Z');
  await korRegler(m.env, new Date('2027-03-01T09:00:00Z'), m.fetchImpl);
  const [r] = m.rapporter();
  assert.match(r.text, /Sidvisningar: 0/);
  assert.match(r.text, /Inga sidvisningar räknades/);
  assert.match(r.text, /Inga klick räknades/);
});
