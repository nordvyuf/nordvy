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

// Lansera kunden: live i dag, som när teamet sätter steget Live på adminsidan.
function lansera(m, id, nar) {
  m.db.raw.prepare("UPDATE kunder SET steg = 'live', steg_sedan = ?, live_sedan = ? WHERE id = ?").run(nar.toISOString(), nar.toISOString(), id);
}

test('ingen startfaktura när avtalet godkänns, först 7 dagar efter lansering, och den mejlas som PDF en gång', async () => {
  const m = miljo('av');
  const id = m.nyKund();
  const senare = await godkantAvtal(m, id);
  await korRegler(m.env, senare, m.fetchImpl);
  assert.equal(m.fakturor().length, 0, 'kunden betalar inget före lansering');
  const kopia = m.anrop.find((a) => /Kopia på avtalet/.test(a.subject));
  assert.equal(kopia.attachments[0].filename, 'Avtal om hemsida.pdf');

  lansera(m, id, new Date('2027-01-14T09:00:00Z'));
  await korRegler(m.env, new Date('2027-01-20T09:00:00Z'), m.fetchImpl); // dag 6 av testveckan
  assert.equal(m.fakturor().filter((f) => f.typ === 'start').length, 0, 'ingen faktura under testveckan');

  await korRegler(m.env, new Date('2027-01-21T09:00:00Z'), m.fetchImpl); // dag 7
  assert.deepEqual(m.fakturor().filter((f) => f.typ === 'start').map((f) => [f.nummer, f.belopp, f.test]), [[1001, 2999, 0]]);
  const mejl = m.anrop.find((a) => /^Faktura NV-1001/.test(a.subject));
  assert.ok(mejl, 'fakturamejlet skickades');
  assert.deepEqual(mejl.to, ['anna@example.com']);
  assert.equal(mejl.attachments[0].filename, 'NV-1001.pdf');
  assert.ok(Buffer.from(mejl.attachments[0].content, 'base64').toString('latin1').startsWith('%PDF-1.4'));

  await korRegler(m.env, new Date('2027-01-21T09:30:00Z'), m.fetchImpl);
  assert.equal(m.fakturor().filter((f) => f.typ === 'start').length, 1, 'ingen startfaktura till');
  assert.equal(m.anrop.filter((a) => /Faktura NV-1001/.test(a.subject)).length, 1, 'inget mejl till');
});

test('ingen startfaktura om engångspriset redan är betalt', async () => {
  const m = miljo('av');
  const id = m.nyKund();
  await godkantAvtal(m, id);
  lansera(m, id, new Date('2027-01-14T09:00:00Z'));
  m.db.raw.prepare("UPDATE kunder SET betalt = 'ja' WHERE id = ?").run(id);
  await korRegler(m.env, new Date('2027-01-22T09:00:00Z'), m.fetchImpl);
  assert.equal(m.fakturor().filter((f) => f.typ === 'start').length, 0);
});

test('testläget: testfaktura utan nummer efter testveckan, och mejlet går till vår egen adress', async () => {
  const m = miljo('pa');
  const id = m.nyKund();
  await godkantAvtal(m, id);
  lansera(m, id, new Date('2027-01-14T09:00:00Z'));
  await korRegler(m.env, new Date('2027-01-21T09:00:00Z'), m.fetchImpl);
  const f = m.fakturor().find((x) => x.typ === 'start');
  assert.deepEqual([f.nummer, f.test], [null, 1]);
  const mejl = m.anrop.find((a) => a.subject === `Faktura T-${f.id} från Nordvy UF` || new RegExp(`Faktura T-${f.id}`).test(a.subject));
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
  assert.equal(m.anrop.find((a) => /Tack för betalningen/.test(a.subject)).attachments[0].filename, 'NV-1001.pdf');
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

import { dokument } from '../src/admin/dokument.js';
import { betaldForHand } from '../src/admin/fakturor.js';
import { kostnad, resultat } from '../src/admin/resultat.js';
import { todayStockholm } from '../src/admin/util.js';

test('direktbetalning: testläge, en PDF, inga dubbla intäkter eller utskick vid lägesbyte',async()=>{
  const m=miljo('pa');
  const id=m.nyKund({steg:'bygg'});
  const datum=todayStockholm();
  const r=await kostnad(m.db,{datum,ore:49900,kategori:'Försäljning',beskrivning:'Hemsida',kund_id:id,betalsatt:'Swish',
    test:true,kvitto_auto:true,epost:'anna@example.com'},{namn:'Test'},true);
  assert.equal(r.status,201);
  const post=(await r.json()).id;
  const now=new Date(datum+'T10:00:00Z');
  await korRegler(m.env,now,m.fetchImpl);
  await korRegler(m.env,now,m.fetchImpl);
  assert.equal(m.anrop.length,1);
  assert.deepEqual(m.anrop[0].to,['test@example.com']);
  assert.match(m.anrop[0].text,/Swish/);
  assert.equal(m.anrop[0].attachments[0].filename,'K-'+post+'.pdf');
  assert.equal((await resultat(m.db,datum)).historik.at(-1).intakt,49900);
  assert.equal(m.fakturor().length,0);
  m.db.raw.exec("UPDATE installningar SET varde='av' WHERE nyckel='auto_testlage'");
  await korRegler(m.env,now,m.fetchImpl);
  assert.equal(m.anrop.length,1);
});

test('betald för hand: en betalning, betald PDF och inget separat krav',async()=>{
  const m=miljo('av');
  const kundId=m.nyKund({steg:'bygg'});
  const f=await skapaFaktura(m.db,{kundId,typ:'ovrigt',rader:[{text:'Hemsida',belopp:499}]},NU);
  const pay=belopp=>betaldForHand(m.db,f.id,{datum:f.datum,belopp},{namn:'Test'},NU);
  assert.equal((await pay(400)).status,409);
  assert.equal((await pay(499)).status,200);
  assert.equal((await pay(499)).status,409);
  assert.equal(m.db.raw.prepare('SELECT count(*) n FROM betalningar').get().n,1);
  await korRegler(m.env,NU,m.fetchImpl);
  assert.deepEqual(m.mallar(),['kvitto']);
  const pdf=Buffer.from(m.anrop[0].attachments[0].content,'base64').toString();
  assert.ok(pdf.includes(Buffer.from('BETALD').toString('hex').toUpperCase()));
});

test('mejlknappen kräver samma mottagare, läge och dokument som granskades',async()=>{
  const m=miljo('pa');
  const kundId=m.nyKund({steg:'bygg'});
  const f=await skapaFaktura(m.db,{kundId,typ:'ovrigt',test:true,rader:[{text:'Hemsida',belopp:499}]},NU);
  const call=(action,input)=>dokument(m.env,'fakturor',f.id,action,input,m.fetchImpl);
  const draft=await (await call('utkast')).json();
  const eml=await (await call('eml')).text();
  assert.match(eml,/X-Unsent: 1/);
  assert.match(eml,/application\/pdf/);
  assert.doesNotMatch(eml,/anna@example.com/);
  assert.equal((await call('skicka',{...draft,till:'annan@example.com'})).status,409);
  assert.equal((await call('skicka',draft)).status,200);
  assert.equal((await call('skicka',draft)).status,409);
  assert.equal(m.anrop.length,1);
  assert.deepEqual(m.anrop[0].to,['test@example.com']);
});

test('månadsavgiften börjar efter testveckan: live 28/1 ger ingen februarifaktura, men en i mars', async () => {
  const m = miljo('av');
  m.nyKund({ paket: 'Premium', steg: 'aktiv', live_sedan: '2027-01-28T09:00:00Z' });
  await korRegler(m.env, new Date('2027-02-01T09:00:00Z'), m.fetchImpl);
  assert.equal(m.fakturor().filter((f) => f.typ === 'manad').length, 0, 'testveckan slutar 4/2, så februari är gratis');
  await korRegler(m.env, new Date('2027-03-01T09:00:00Z'), m.fetchImpl);
  assert.deepEqual(m.fakturor().filter((f) => f.typ === 'manad').map((f) => f.period), ['2027-03']);
});

test('avslutad under testveckan: ingen startfaktura och ingen månadsfaktura', async () => {
  const m = miljo('av');
  const id = m.nyKund();
  await godkantAvtal(m, id);
  lansera(m, id, new Date('2027-01-14T09:00:00Z'));
  m.db.raw.prepare("UPDATE kunder SET steg = 'avslutad' WHERE id = ?").run(id);
  await korRegler(m.env, new Date('2027-01-22T09:00:00Z'), m.fetchImpl);
  await korRegler(m.env, new Date('2027-02-01T09:00:00Z'), m.fetchImpl);
  assert.equal(m.fakturor().length, 0);
});
