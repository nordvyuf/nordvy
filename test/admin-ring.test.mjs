// Tester för sidan Ring: förslag, samtalsutfall, spärren, helgdagar och manuset. All data är påhittad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { addWeekdays, helgdag, todayStockholm } from '../src/admin/util.js';
import { byggprompt, manus, nastaText, SVAR, PRIS, smsText, smsHref, lasTider, tiderText, braTid, grupp, ordna, svenskTid } from '../public/admin/ring-data.js';

const HOST = 'http://localhost:8787';
function client() {
  const db = sqliteD1();
  db.raw.exec("INSERT INTO team (email, namn) VALUES ('test@example.com', 'Testa')");
  const env = { ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com', ADMIN_DB: db, ASSETS: { fetch: async () => new Response('x') } };
  const call = async (path, method = 'GET', data, som = 'Philip') => {
    const headers = { 'x-nordvy-som': encodeURIComponent(som) };
    if (data !== undefined) Object.assign(headers, { 'content-type': 'application/json', origin: HOST });
    const res = await worker.fetch(new Request(`${HOST}/api/admin/${path}`, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) }), env);
    return { status: res.status, data: await res.json() };
  };
  return { db, env, call };
}
const SALONG = { foretag: 'Påhittade Salongen', ort: 'Ystad', telefon: '070-000 00 21', url: 'https://example.com/utkast/', omdomen: '12 omdömen på Google', bild: 'data:image/webp;base64,AAAA' };
const ny = async (c, extra = {}) => (await c.call('utkast', 'POST', { ...SALONG, ...extra })).data.utkast;
const ring = (c, u, utfall, extra = {}) => c.call(`utkast/${u.id}/samtal`, 'POST', { utfall, version: u.version, ...extra });

test('nytt förslag skapar en lead, och samma telefon kopplas till den som finns', async () => {
  const c = client();
  const finns = (await c.call('leads', 'POST', { foretag: 'Salongen', telefon: '+46700000021' })).data.lead;
  const forsta = await c.call('utkast', 'POST', SALONG);
  assert.equal(forsta.status, 201);
  assert.equal(forsta.data.utkast.lead_id, finns.id);
  const igen = await c.call('utkast', 'POST', { ...SALONG, tips: 'Ring sent' });
  assert.equal(igen.data.nytt, false);
  assert.equal(igen.data.utkast.tips, 'Ring sent');
  await c.call('utkast', 'POST', { ...SALONG, foretag: 'En annan', telefon: '070-000 00 22' });
  const lista = (await c.call('utkast')).data;
  assert.equal(lista.utkast.length, 2);
  assert.equal(lista.utkast[0].har_bild, 1);
  assert.ok(!('bild' in lista.utkast[0]));
  assert.equal((await c.call(`utkast/${lista.utkast[0].id}/bild`)).data.bild, SALONG.bild);
});

test('ogiltiga fält stoppas', async () => {
  const c = client();
  for (const fel of [{ url: 'javascript:alert(1)' }, { url: '' }, { foretag: '' }, { tider: 'på morgonen' }, { bild: 'data:image/svg+xml;base64,AAAA' }]) {
    assert.equal((await c.call('utkast', 'POST', { ...SALONG, ...fel })).status, 400, JSON.stringify(fel));
  }
  assert.equal((await c.call('leads')).data.leads.length, 0);
});

test('vill se förslaget: status, datum, ägare, historik och Veckan', async () => {
  const c = client();
  const u = await ny(c);
  const r = await ring(c, u, 'lank', { anteckning: 'Trevlig' });
  assert.equal(r.status, 200);
  assert.equal(r.data.utkast.status, 'utkast');
  assert.equal(r.data.utkast.agare, 'Philip');
  assert.equal(r.data.utkast.nasta_datum, addWeekdays(todayStockholm(), 1));
  assert.equal(r.data.utkast.samtal, 1);
  assert.equal(r.data.utkast.notering, 'Trevlig');
  const v = (await c.call('veckan')).data;
  const vecka = JSON.stringify(v);
  assert.match(vecka, /"kontakter":1/);
  assert.match(vecka, /"svar":1/);
});

test('ingen kan spara på en gammal version', async () => {
  const c = client();
  const u = await ny(c);
  assert.equal((await ring(c, u, 'ring_igen')).status, 200);
  const sen = await ring(c, { ...u, version: 'gammal' }, 'nej');
  assert.equal(sen.status, 409);
  assert.equal((await c.call('utkast')).data.utkast[0].status, 'kontaktad');
});

test('nej tack spärrar, och förslaget kan varken ringas eller läggas in igen', async () => {
  const c = client();
  const u = await ny(c);
  const nej = await ring(c, u, 'nej');
  assert.equal(nej.data.utkast.status, 'nej_tack');
  assert.equal(nej.data.utkast.nasta_datum, null);
  assert.ok(nej.data.utkast.sparr_datum);
  assert.equal((await ring(c, nej.data.utkast, 'lank')).status, 409);
  assert.equal((await c.call('utkast', 'POST', SALONG)).status, 409);
});

test('ja ger Måns en uppgift, bara en gång', async () => {
  const c = client();
  const u = await ny(c);
  const ja = await ring(c, u, 'ja');
  assert.equal(ja.data.utkast.nasta_steg, 'Skicka avtalet');
  assert.equal((await ring(c, ja.data.utkast, 'ja')).status, 200);
  const { uppgifter } = (await c.call('uppgifter?vy=alla')).data;
  assert.equal(uppgifter.length, 1);
  assert.equal(uppgifter[0].ansvarig, 'Måns');
});

test('översikten räknar förslagen och blandar inte in dem i den vanliga ringlistan', async () => {
  const c = client();
  const u = await ny(c);
  let d = (await c.call('idag')).data;
  assert.equal(d.forslag_att_ringa, 1);
  assert.equal(d.ringlista.length, 0);
  await ring(c, u, 'inget_svar');
  d = (await c.call('idag')).data;
  assert.equal(d.forslag_att_ringa, 0);
});

test('utan migrationen fungerar resten av adminsidan', async () => {
  const c = client();
  c.db.raw.exec('DROP TABLE utkast');
  assert.equal((await c.call('idag')).status, 200);
  const r = await c.call('utkast');
  assert.equal(r.status, 503);
  assert.match(r.data.error, /0013/);
});

test('ta bort förslaget lämnar leaden kvar', async () => {
  const c = client();
  const u = await ny(c);
  assert.equal((await c.call(`utkast/${u.id}`, 'DELETE', {})).status, 200);
  assert.equal((await c.call('utkast')).data.utkast.length, 0);
  assert.equal((await c.call('leads')).data.leads.length, 1);
});

test('svarade i ringlistan får ett datum så att leaden inte försvinner', async () => {
  const c = client();
  const { lead } = (await c.call('leads', 'POST', { foretag: 'Testfirman', telefon: '070-000 00 30' })).data;
  const r = await c.call(`leads/${lead.id}/events`, 'POST', { handling: 'svarat', kanal: 'ring' });
  assert.equal(r.data.lead.nasta_datum, addWeekdays(todayStockholm(), 2));
});

test('dagens siffror och kandidater att bygga till', async () => {
  const c = client();
  const u = await ny(c);
  await ring(c, u, 'lank');
  assert.deepEqual((await c.call('utkast')).data.dag, { ringda: 1, vill_se: 1, ja: 0 });
  const lead = (namn, tel, anteckning, poang = 9) => c.call('leads', 'POST', { foretag: namn, telefon: tel, anteckning, poang });
  await lead('Utan sida', '070-000 00 41', 'Webbkoll · Ingen egen sida hittad');
  await lead('Med sida', '070-000 00 42', 'Webbkoll · Egen hemsida hittad');
  await lead('Pausad', '070-000 00 43', 'Webbkoll · Pausa · kontrollera');
  await lead('Låg', '070-000 00 44', 'Webbkoll · Ingen egen sida hittad', 5);
  const k = (await c.call('utkast/kandidater')).data.kandidater;
  assert.deepEqual(k.map((x) => x.foretag), ['Utan sida']);
  assert.match(byggprompt(k[0]), /åt Utan sida/);
});

test('vill ha utkast ger en bygguppgift', async () => {
  const c = client();
  const { lead } = (await c.call('leads', 'POST', { foretag: 'Testfirman', telefon: '070-000 00 30' })).data;
  const r = await c.call(`leads/${lead.id}/events`, 'POST', { handling: 'vill_ha', kanal: 'ring' });
  assert.equal(r.data.lead.status, 'svarat');
  assert.equal(r.data.lead.agare, 'Philip');
  assert.equal(r.data.lead.nasta_steg, 'Bygg utkastet och skicka länken');
  const { uppgifter } = (await c.call('uppgifter?vy=alla')).data;
  assert.deepEqual([uppgifter[0].titel, uppgifter[0].ansvarig], ['Bygg utkast till Testfirman', 'Måns']);
});

test('uppgifter utan en person i teamet syns för alla och kan tas', async () => {
  const c = client();
  const { uppgift } = (await c.call('uppgifter', 'POST', { titel: 'Gemensam', ansvarig: 'Nordvy' })).data;
  await c.call('uppgifter', 'POST', { titel: 'Noahs', ansvarig: 'Noah' });
  let d = (await c.call('uppgifter?vy=mina')).data;
  assert.deepEqual(d.gemensamma.map((x) => x.titel), ['Gemensam']);
  await c.call(`uppgifter/${uppgift.id}`, 'PATCH', { ansvarig: 'Philip' });
  d = (await c.call('uppgifter?vy=mina')).data;
  assert.equal(d.gemensamma.length, 0);
  assert.equal(d.uppgifter.length, 1);
});

test('från ja till avtal: kunden skapas från leaden och uppgiften bockas av', async () => {
  const c = client();
  const u = await ny(c);
  await ring(c, u, 'ja');
  const kund = { namn: 'Påhittade Salongen', paket: 'Premium', steg: 'utkast_skickat', epost: 'test@example.com', faktura_adress: 'Gatan 1', sida: 'pahittad', formular_epost: 'form@example.com', lead_id: u.lead_id };
  const r = await c.call('kunder', 'POST', kund);
  assert.equal(r.status, 201);
  for (const f of ['faktura_adress', 'sida', 'formular_epost']) assert.equal(r.data.kund[f], kund[f], f);
  const { lead, handelser } = (await c.call(`leads/${u.lead_id}`)).data;
  assert.deepEqual([lead.status, lead.nasta_steg, lead.nasta_datum], ['kund', null, null]);
  assert.equal(handelser.filter((e) => e.till === 'kund').length, 1);
  assert.equal((await c.call('kunder', 'POST', kund)).status, 409);
  assert.equal((await c.call('kunder')).data.kunder.length, 1);
  assert.equal((await c.call('uppgifter?vy=alla')).data.uppgifter.length, 1);
  // Mejlen är av: avtalet skapas, texten visas och uppgiften står kvar.
  const av = await c.call(`kunder/${r.data.kund.id}/avtal`, 'POST', {});
  assert.equal(av.status, 201);
  assert.equal(av.data.mejlas, false);
  assert.equal(av.data.mejl.till, 'test@example.com');
  assert.ok(av.data.mejl.text.includes(av.data.avtal.url));
  assert.equal((await c.call('uppgifter?vy=alla')).data.uppgifter.length, 1);
  // Allt påslaget: mejlet går av sig självt och uppgiften bockas av.
  Object.assign(c.env, { RESEND_API_KEY: 'test', MAIL_FROM: 'test@example.com' });
  await c.call('automatik', 'PATCH', { utskick: 'pa', testlage: 'av' });
  await c.call(`kunder/${r.data.kund.id}`, 'PATCH', { auto: 1 });
  const pa = await c.call(`kunder/${r.data.kund.id}/avtal`, 'POST', {});
  assert.deepEqual([pa.data.mejlas, pa.data.mejl], [true, null]);
  assert.equal((await c.call('uppgifter?vy=alla')).data.uppgifter.length, 0);
});

test('den som sagt nej tack kan inte läggas in som kund', async () => {
  const c = client();
  const u = await ny(c);
  await ring(c, u, 'nej');
  assert.equal((await c.call('kunder', 'POST', { namn: 'X', lead_id: u.lead_id })).status, 409);
  assert.equal((await c.call('kunder')).data.kunder.length, 0);
});

test('Veckan räknar ett företag som svarar direkt som en kontakt', async () => {
  const c = client();
  const nyLead = async (n) => (await c.call('leads', 'POST', { foretag: `Firma ${n}`, telefon: `070-000 00 7${n}` })).data.lead.id;
  await c.call(`leads/${await nyLead(1)}/events`, 'POST', { handling: 'svarat', kanal: 'ring' });
  await c.call(`leads/${await nyLead(2)}/events`, 'POST', { handling: 'nej_tack', kanal: 'ring' });
  await c.call(`leads/${await nyLead(3)}/events`, 'POST', { handling: 'inte_aktuell', kanal: 'ring' });
  const { denna } = (await c.call('veckan')).data;
  assert.deepEqual([denna.totalt.kontakter, denna.totalt.svar], [2, 2]);
  await c.call('uppgifter', 'POST', { titel: 'Gemensam', ansvarig: 'Nordvy' });
  assert.equal((await c.call('idag')).data.utan_person, 1);
});

test('helgdagar hoppas över', () => {
  assert.equal(addWeekdays('2026-12-23', 1), '2026-12-28');
  assert.equal(addWeekdays('2026-12-30', 1), '2027-01-04');
  assert.equal(addWeekdays('2027-03-25', 1), '2027-03-30'); // påsken 2027
  assert.ok(helgdag('2027-06-25') && helgdag('2027-05-06'));
  assert.ok(!helgdag('2026-12-23'));
});

test('ringtider', () => {
  const nu = (dag, kl) => ({ dag, kl });
  assert.equal(tiderText('2-5 08:30-10:00 14:00-15:00'), 'tis–fre 8.30–10 och 14–15');
  assert.ok(braTid('2-5 10:00-11:00', nu(2, '10:00')));
  assert.ok(!braTid('2-5 10:00-11:00', nu(1, '10:30')));
  assert.ok(!braTid('2-5 10:00-11:00', nu(2, '11:00')));
  assert.ok(!braTid(null, nu(2, '10:00')));
  assert.equal(lasTider('nonsens'), null);
  assert.deepEqual(svenskTid(new Date('2026-12-22T09:05:00Z')), { dag: 2, kl: '10:05' });
});

test('manus, sms och ordning', () => {
  const u = { ...SALONG, id: 1, status: 'ej_kontaktad' };
  assert.match(manus(u, 'Noah')[0].sag, /Jag heter Noah .*12 omdömen på Google/);
  assert.match(manus({ ...u, status: 'utkast', hej: 'Kim' }, 'Noah')[0].sag, /^Hej Kim! .*Hann du titta/);
  assert.match(smsText({ ...u, sms: 'Hej /[namn]' }, 'Noah'), /\/Noah$/);
  assert.match(smsHref(u, 'Noah'), /^sms:0700000021\?&body=/);
  assert.equal(smsHref({ ...u, telefon: '040-00 00 00' }, 'Noah'), null);
  assert.equal(grupp({ ...u, nasta_datum: '2026-12-28' }, '2026-12-22'), 'vantar');
  assert.equal(grupp({ ...u, nasta_steg: 'Skicka avtalet' }, '2026-12-22'), 'klar');
  const g = ordna([u, { ...u, id: 2, status: 'utkast' }, { ...u, id: 3, tider: '2-2 10:00-11:00' }], '2026-12-22', { dag: 2, kl: '10:30' });
  assert.deepEqual(g.ring.map((x) => x.id), [2, 3, 1]);
});

test('manuset säger rätt dag före helg och jul', () => {
  assert.equal(nastaText('2026-12-22', '2026-12-23'), 'i morgon');
  assert.equal(nastaText('2026-12-23', '2026-12-28'), 'på måndag');
  assert.equal(nastaText('2026-12-23', '2027-01-04'), 'måndag den 4 januari');
  assert.match(manus({ status: 'ej_kontaktad' }, 'Noah', 'på måndag')[2].sag, /ringer på måndag/);
});

test('priserna i manuset är samma som på nordvyuf.se', () => {
  const sida = ['priser', 'fragor'].map((s) => readFileSync(new URL(`../public/${s}.html`, import.meta.url), 'utf8')).join('').replace(/&nbsp;|\u00a0/g, ' ');
  for (const pris of ['5 999 kr', '299 kr/mån', '2 999 kr', '149 kr/mån']) {
    assert.ok(sida.replaceAll(' per månad', '/mån').replaceAll('</b>', '').includes(pris), pris);
    assert.ok(PRIS.replaceAll(' i månaden', '/mån').includes(pris), pris);
  }
  assert.ok(SVAR.length > 8);
});
