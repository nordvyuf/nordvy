// Tester för "Kunder att följa upp" och vad kunden lovas på avtalssidan. Påhittade kunder.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { kundLage, kunderAttGora } from '../src/admin/kundkoll.js';
import { godkannAvtal } from '../src/admin/avtal.js';
import { skapaFaktura } from '../src/admin/fakturor.js';

const HOST = 'http://localhost:8787';
const NU = new Date('2027-01-20T10:00:00Z');
const sedan = (n) => new Date(NU.getTime() - n * 86_400_000).toISOString();
const bas = { namn: 'Testbageriet AB', paket: 'Premium', epost: 'anna@example.com', betalt: 'nej' };

function client() {
  const db = sqliteD1();
  db.raw.exec("INSERT INTO team (email, namn) VALUES ('test@example.com', 'Testa')");
  const env = { ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com', ADMIN_DB: db, ASSETS: { fetch: async () => new Response('x') } };
  const call = async (path, method = 'GET', data) => {
    const headers = data === undefined ? {} : { 'content-type': 'application/json', origin: HOST };
    const res = await worker.fetch(new Request(HOST + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) }), env);
    return { status: res.status, data: await res.json() };
  };
  return { call, db, env };
}

test('material: tyst i sex dagar, sedan en rad med färdig påminnelse', () => {
  assert.equal(kundLage({ ...bas, steg: 'väntar_material', steg_sedan: sedan(6) }, NU), null);
  const r = kundLage({ ...bas, steg: 'väntar_material', steg_sedan: sedan(7), saknas: 'Loggan' }, NU);
  assert.equal(r.typ, 'material');
  assert.match(r.text, /7 dagar.*Loggan/);
  assert.match(r.mejl.text, /Loggan/);
  assert.equal(kundLage({ ...bas, epost: null, steg: 'väntar_material', steg_sedan: sedan(9) }, NU).mejl, null);
});

test('avtal: påminn efter fyra dagar, och ett godkänt avtal syns även om kunden är framflyttad', () => {
  const k = { ...bas, steg: 'avtal_skickat', avtal_token: 'a'.repeat(32) };
  assert.equal(kundLage({ ...k, steg_sedan: sedan(3) }, NU), null);
  assert.match(kundLage({ ...k, steg_sedan: sedan(4) }, NU).mejl.text, /avtal\/a{32}/);
  assert.equal(kundLage({ ...k, steg_sedan: sedan(9), nasta_datum: '2027-01-27' }, NU), null);
  assert.equal(kundLage({ ...bas, steg: 'avtal_godkänt', steg_sedan: sedan(0), nasta_datum: '2027-01-27', godkand_namn: 'Anna Test' }, NU).typ, 'godkant');
});

test('faktura: först när testveckan är slut, och inte om den är betald eller fakturerad', () => {
  const k = { ...bas, steg: 'live', live_sedan: sedan(7), engangsfakturor: 0, fakturor_manad: 0 };
  assert.equal(kundLage({ ...k, live_sedan: sedan(6) }, NU), null);
  assert.match(kundLage(k, NU).text, /Skapa fakturan på 5\s999 kr/);
  assert.equal(kundLage({ ...k, betalt: 'ja' }, NU), null);
  assert.equal(kundLage({ ...k, engangsfakturor: 1 }, NU), null);
});

test('månadsavgift: från månaden efter testveckan, och aldrig för UF-paketet', () => {
  const k = { ...bas, steg: 'aktiv', live_sedan: sedan(40), betalt: 'ja', engangsfakturor: 0, fakturor_manad: 0 };
  assert.match(kundLage(k, NU).text, /299 kr/);
  assert.equal(kundLage({ ...k, fakturor_manad: 1 }, NU), null);
  assert.equal(kundLage({ ...k, paket: 'UF' }, NU), null);
});

test('planerat steg: visas på dagen, inte innan', () => {
  const k = { ...bas, steg: 'bygg', steg_sedan: sedan(1), nasta_steg: 'Ring om bilder' };
  assert.equal(kundLage({ ...k, nasta_datum: '2027-01-21' }, NU), null);
  assert.equal(kundLage({ ...k, nasta_datum: '2027-01-20' }, NU).text, 'Ring om bilder');
  assert.equal(kundLage({ ...k, steg: 'avslutad', nasta_datum: '2027-01-20' }, NU), null);
});

test('databasen: riktiga fakturor räknas, testfakturor och krediterade gör det inte', async () => {
  const { call, db } = client();
  const id = (await call('/api/admin/kunder', 'POST', { ...bas, paket: 'UF', steg: 'live' })).data.kund.id;
  await db.prepare('UPDATE kunder SET live_sedan = ? WHERE id = ?').bind(sedan(8), id).run();
  const antal = async () => (await kunderAttGora(db, { namn: 'Testa' }, NU)).length;
  const ny = (test) => skapaFaktura(db, { kundId: id, typ: 'ovrigt', rader: [{ text: 'Hemsida', belopp: 499 }], test }, NU);
  assert.equal(await antal(), 1);
  await ny(true);
  assert.equal(await antal(), 1, 'en testfaktura räknas inte');
  const f = await ny(false);
  assert.equal(await antal(), 0);
  await db.prepare("UPDATE fakturor SET status = 'krediterad' WHERE id = ?").bind(f.id).run();
  assert.equal(await antal(), 1);
});

test('hela vägen: vänta en vecka tystar raden och Klar tömmer det planerade steget', async () => {
  const { call, db } = client();
  const id = (await call('/api/admin/kunder', 'POST', { ...bas, steg: 'väntar_material' })).data.kund.id;
  await db.prepare('UPDATE kunder SET steg_sedan = ? WHERE id = ?').bind(new Date(Date.now() - 10 * 86_400_000).toISOString(), id).run();
  const lista = async () => (await call('/api/admin/idag')).data.kunder_att_gora;
  assert.deepEqual((await lista()).map((k) => [k.id, k.typ]), [[id, 'material']]);
  await call(`/api/admin/kunder/${id}`, 'PATCH', { nasta_datum: '2099-01-01' });
  assert.equal((await lista()).length, 0);
  await call(`/api/admin/kunder/${id}`, 'PATCH', { steg: 'bygg', nasta_steg: 'Ring', nasta_datum: '2026-01-01' });
  assert.equal((await lista())[0].typ, 'planerat');
  assert.equal((await call(`/api/admin/kunder/${id}`, 'PATCH', { nasta_steg: '', nasta_datum: '' })).status, 200);
  assert.equal((await lista()).length, 0);
});

test('godkänt avtal: uppgiften bockas av, och en kopia lovas bara när mejlen går', async () => {
  const { call, db, env } = client();
  const id = (await call('/api/admin/kunder', 'POST', { ...bas, auto: 1 })).data.kund.id;
  const url = new URL((await call(`/api/admin/kunder/${id}/avtal`, 'POST', {})).data.avtal.url);
  db.raw.exec(`INSERT INTO uppgifter (titel, status, kund_id, skapad) VALUES ('Skicka avtal till Testbageriet AB', 'öppen', ${id}, 'x'), ('Annat', 'öppen', ${id}, 'x')`);
  const token = url.pathname.split('/').pop();
  assert.equal((await godkannAvtal(db, token, { namn: ' ' })).ok, false);
  assert.equal(db.raw.prepare("SELECT COUNT(*) AS n FROM uppgifter WHERE status = 'öppen'").get().n, 2);
  assert.equal((await godkannAvtal(db, token, { namn: 'Anna Test' })).ok, true);
  assert.deepEqual(db.raw.prepare("SELECT titel FROM uppgifter WHERE status = 'öppen'").all().map((u) => u.titel), ['Annat']);
  const html = async (extra = {}) => (await worker.fetch(new Request(url), { ...env, ...extra })).text();
  assert.doesNotMatch(await html(), /kommer till din e-post/);
  assert.match(await html(), /skriv ut den här sidan/);
  await call('/api/admin/automatik', 'PATCH', { utskick: 'pa', testlage: 'av' });
  assert.match(await html({ RESEND_API_KEY: 'test', MAIL_FROM: 'test@example.com' }), /kommer till din e-post/);
});
