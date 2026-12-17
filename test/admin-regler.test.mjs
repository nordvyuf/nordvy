// Tester för regelmotorn. Låtsas-fetch, påhittade kunder, inga riktiga mejl.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { forfallnaRegler, iSandfonster, korRegler } from '../src/admin/regler.js';
import { skapaAvtal, godkannAvtal } from '../src/admin/avtal.js';

const NU = new Date('2027-01-12T09:00:00Z'); // tisdag kl. 10.00 i Sverige
const dagarSedan = (n) => new Date(NU.getTime() - n * 86_400_000).toISOString();
const kund = (extra) => ({ id: 1, namn: 'Testbageriet AB', paket: 'Bas', steg: 'intervju', steg_sedan: NU.toISOString(), live_sedan: null, kontakt_namn: 'Anna Test', epost: 'anna@example.com', saknas: null, adress_sida: 'https://testbageriet.nordvyuf.se/', auto: 1, ...extra });

test('forfallnaRegler: rätt regel på rätt dag, och bara i två dagar', () => {
  assert.deepEqual(forfallnaRegler(kund(), NU).map((r) => r.id), ['tack-intervju']);
  assert.deepEqual(forfallnaRegler(kund({ steg: 'väntar_material', steg_sedan: dagarSedan(3) }), NU).map((r) => r.id), ['paminn-material-1']);
  assert.deepEqual(forfallnaRegler(kund({ steg: 'väntar_material', steg_sedan: dagarSedan(7) }), NU).map((r) => r.id), ['paminn-material-2']);
  assert.deepEqual(forfallnaRegler(kund({ steg: 'väntar_material', steg_sedan: dagarSedan(6) }), NU), []);
  assert.deepEqual(forfallnaRegler(kund({ steg: 'live', steg_sedan: dagarSedan(30), live_sedan: dagarSedan(30) }), NU), [], 'gamla kunder får inte gamla mejl');
  assert.deepEqual(forfallnaRegler(kund({ steg: 'aktiv', steg_sedan: dagarSedan(1), live_sedan: dagarSedan(14) }), NU).map((r) => r.id), ['omdome']);
  assert.deepEqual(forfallnaRegler(kund({ steg: 'avtal_godkänt' }), NU), [], 'guiden bara för Premium');
  assert.deepEqual(forfallnaRegler(kund({ steg: 'avtal_godkänt', paket: 'Premium' }), NU).map((r) => r.id), ['guide-konton']);
});

test('iSandfonster: 08–20 svensk tid', () => {
  assert.equal(iSandfonster(new Date('2027-01-12T06:59:00Z')), false); // 07.59
  assert.equal(iSandfonster(new Date('2027-01-12T07:00:00Z')), true); // 08.00
  assert.equal(iSandfonster(new Date('2027-01-12T19:30:00Z')), false); // 20.30
});

function miljo({ utskick = 'pa', testlage = 'pa', svar = () => new Response(JSON.stringify({ id: 'r1' })) } = {}) {
  const db = sqliteD1();
  db.raw.exec(`UPDATE installningar SET varde = '${utskick}' WHERE nyckel = 'auto_utskick'; UPDATE installningar SET varde = '${testlage}' WHERE nyckel = 'auto_testlage';`);
  const anrop = [];
  const fetchImpl = async (url, init) => {
    anrop.push(JSON.parse(init.body));
    return svar(anrop.length);
  };
  const env = { ADMIN_DB: db, RESEND_API_KEY: 're_test', MAIL_FROM: 'Nordvy UF <hej@example.com>', MAIL_TEST_TO: 'test@example.com' };
  const nyKund = (extra = {}) => {
    const k = kund(extra);
    db.raw
      .prepare('INSERT INTO kunder (namn, paket, steg, steg_sedan, live_sedan, kontakt_namn, epost, saknas, adress_sida, auto, uppdaterad) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(k.namn, k.paket, k.steg, k.steg_sedan, k.live_sedan, k.kontakt_namn, k.epost, k.saknas, k.adress_sida, k.auto, NU.toISOString());
  };
  return { db, env, anrop, fetchImpl, nyKund };
}

test('huvudbrytaren av: inget skickas', async () => {
  const m = miljo({ utskick: 'av' });
  m.nyKund();
  const r = await korRegler(m.env, NU, m.fetchImpl);
  assert.equal(r.av, true);
  assert.equal(m.anrop.length, 0);
});

test('testläget: mejlet går till testadressen, märkt med kundens adress, och bara en gång', async () => {
  const m = miljo();
  m.nyKund();
  assert.equal((await korRegler(m.env, NU, m.fetchImpl)).skickade, 1);
  assert.deepEqual(m.anrop[0].to, ['test@example.com']);
  assert.match(m.anrop[0].subject, /^\[TEST till anna@example\.com\] Tack Anna/);
  await korRegler(m.env, new Date(NU.getTime() + 30 * 60_000), m.fetchImpl);
  assert.equal(m.anrop.length, 1, 'samma mejl skickas aldrig två gånger');
  const rad = await m.db.prepare('SELECT status, testlage, nyckel FROM mejl').first();
  assert.deepEqual({ ...rad }, { status: 'skickad', testlage: 1, nyckel: 'tack-intervju' });
});

test('riktigt läge: mejlet går till kunden', async () => {
  const m = miljo({ testlage: 'av' });
  m.nyKund();
  await korRegler(m.env, NU, m.fetchImpl);
  assert.deepEqual(m.anrop[0].to, ['anna@example.com']);
  assert.doesNotMatch(m.anrop[0].subject, /TEST/);
});

test('pausad kund och natt: inget skickas', async () => {
  const m = miljo();
  m.nyKund({ auto: 0 });
  await korRegler(m.env, NU, m.fetchImpl);
  assert.equal(m.anrop.length, 0);
  m.nyKund({ epost: 'bo@example.com' });
  const natt = new Date('2027-01-12T22:00:00Z');
  assert.equal((await korRegler(m.env, natt, m.fetchImpl)).utanfor, true);
  assert.equal(m.anrop.length, 0);
});

test('fel från Resend: tre försök, sedan gav_upp', async () => {
  const m = miljo({ svar: () => new Response(JSON.stringify({ message: 'nere' }), { status: 500 }) });
  m.nyKund();
  for (let i = 0; i < 5; i += 1) await korRegler(m.env, new Date(NU.getTime() + i * 30 * 60_000), m.fetchImpl);
  assert.equal(m.anrop.length, 3);
  const rad = await m.db.prepare('SELECT status, forsok, fel_text FROM mejl').first();
  assert.equal(rad.status, 'gav_upp');
  assert.equal(rad.forsok, 3);
  assert.match(rad.fel_text, /500/);
});

test('mall som saknar värde: fel loggas, inget skickas', async () => {
  const m = miljo();
  m.nyKund({ steg: 'live', adress_sida: null, live_sedan: NU.toISOString() });
  await korRegler(m.env, NU, m.fetchImpl);
  assert.equal(m.anrop.length, 0);
  const rad = await m.db.prepare('SELECT status, fel_text FROM mejl').first();
  assert.equal(rad.status, 'fel');
  assert.match(rad.fel_text, /lank/);
});

test('forfallnaRegler: avtalsmejlen kräver ett avtal och har en nyckel per version', () => {
  const k = kund({ steg: 'avtal_skickat', avtal_id: 7, avtal_token: 'a'.repeat(32) });
  const r = forfallnaRegler(k, NU);
  assert.deepEqual(r.map((x) => x.id), ['avtal']);
  assert.equal(r[0].nyckel(k), 'avtal-7');
  assert.deepEqual(forfallnaRegler(kund({ steg: 'avtal_skickat' }), NU), [], 'inget avtal, inget mejl');
  assert.deepEqual(forfallnaRegler({ ...k, steg_sedan: dagarSedan(3) }, NU).map((x) => x.id), ['paminn-avtal']);
});

test('hela avtalsflödet: länk i mejlet, godkännande och kopia', async () => {
  const m = miljo({ testlage: 'av' });
  m.nyKund({ steg: 'intervju', paket: 'Premium', steg_sedan: dagarSedan(30) });
  const id = await m.db.prepare('SELECT id FROM kunder').first('id');
  const skapat = await skapaAvtal(m.db, id, {}, { namn: 'Testa' }, NU);
  const url = (await skapat.json()).avtal.url;
  await korRegler(m.env, NU, m.fetchImpl);
  assert.equal(m.anrop.length, 1);
  assert.ok(m.anrop[0].text.includes(url), 'länken står i mejlet');
  assert.match(m.anrop[0].subject, /Avtalet för hemsidan till Testbageriet AB/);

  const senare = new Date(NU.getTime() + 60 * 60_000);
  await godkannAvtal(m.db, url.split('/').pop(), { namn: 'Anna Test', ip: '192.0.2.1' }, senare);
  await korRegler(m.env, senare, m.fetchImpl);
  const amnen = m.anrop.map((a) => a.subject);
  assert.ok(amnen.some((s) => /Kopia på avtalet/.test(s)));
  assert.ok(amnen.some((s) => /Så skapar du kontona/.test(s)), 'Premium får kontoguiden');
  const kopia = m.anrop.find((a) => /Kopia på avtalet/.test(a.subject));
  assert.match(kopia.text, /AVTAL OM HEMSIDA/);
  assert.match(kopia.text, /Anna Test/);
});

test('nytt avtal: nytt mejl, inte samma som förut', async () => {
  const m = miljo({ testlage: 'av' });
  m.nyKund({ steg: 'intervju', steg_sedan: dagarSedan(30) });
  const id = await m.db.prepare('SELECT id FROM kunder').first('id');
  await skapaAvtal(m.db, id, {}, null, NU);
  await korRegler(m.env, NU, m.fetchImpl);
  await skapaAvtal(m.db, id, { belopp: 1999 }, null, NU);
  await korRegler(m.env, new Date(NU.getTime() + 30 * 60_000), m.fetchImpl);
  assert.equal(m.anrop.length, 2);
  assert.notEqual(m.anrop[0].text, m.anrop[1].text);
});

test('Testmejl blockerar inte riktiga utskick och fel från testläget följer inte med', async () => {
  const m = miljo();
  m.nyKund();
  await korRegler(m.env, NU, m.fetchImpl);
  m.db.raw.exec("UPDATE installningar SET varde='av' WHERE nyckel='auto_testlage'; INSERT INTO mejl(kund_id,nyckel,mall,status,testlage,skapad) SELECT kund_id,'testfel',mall,'fel',1,skapad FROM mejl");
  await korRegler(m.env, NU, m.fetchImpl);
  await korRegler(m.env, NU, m.fetchImpl);
  assert.deepEqual(m.anrop.map(a => a.to[0]), ['test@example.com','anna@example.com']);
});
