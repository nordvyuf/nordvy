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

test('Kostnad i öre syns i resultat och CSV, strykning sparar spår', async () => {
  const {call,raw,db} = client();
  const post = {datum:'2025-12-10',kategori:'Programvara',beskrivning:'Verktyg',ore:12950};
  for (const extra of [{ore:-1},{ore:1.5},{datum:'2025-02-31'},{kategori:'Fel'},{datum:'2999-01-01'}])
    assert.equal((await call('/api/admin/kostnader','POST',{...post,...extra})).status,400);
  assert.equal((await call('/api/admin/kostnader','POST',post)).status,201);
  const { data } = await call('/api/admin/resultat');
  assert.equal(data.poster[0].ore,12950);
  const csv = async () => (await raw('/api/admin/ekonomi/export?manad=2025-12')).text();
  assert.match(await csv(),/Kostnad;2025-12-10;.*Verktyg;-129,50/);
  const path = '/api/admin/kostnader/'+data.poster[0].id+'/stryk';
  assert.equal((await call(path,'POST',{})).status,200);
  assert.equal((await call(path,'POST',{})).status,409);
  assert.doesNotMatch(await csv(),/Verktyg/);
  assert.equal(db.raw.prepare('SELECT struken_av FROM kostnader').get().struken_av,'Testa');
});

test('Resultat tar med kreditering på rätt månad, utesluter test och skiljer saknat underlag från noll', async () => {
  const { resultat } = await import('../src/admin/resultat.js');
  const db = sqliteD1();
  db.raw.exec("INSERT INTO kunder (namn,paket,steg,live_sedan,uppdaterad) VALUES ('Demo','Bas','aktiv','2026-07-01','x')");
  db.raw.exec("INSERT INTO avtal(kund_id,token,version,text,paket,belopp,manadsavgift,status,skapad) VALUES(1,'demo','1','x','Bas',2000,199,'godkänt','x')");
  const ny = (datum,belopp,typ='ovrigt',test=false) => skapaFaktura(db,{kundId:1,typ,test,rader:[{text:'X',belopp}]},new Date(datum));
  await ny('2026-11-30',125);
  db.raw.exec("UPDATE fakturor SET status='krediterad'");
  await ny('2026-12-01',-125,'kredit');
  await ny('2026-12-02',999,'ovrigt',true);
  const las = () => resultat(db,'2026-12-17');
  const r = await las();
  assert.equal(r.historik[4].intakt,12500);
  assert.equal(r.historik[5].vinst,-12500);
  assert.equal(r.prognos[0].vinst,null);
  assert.deepEqual(r.prognos.map(p=>p.m),['2027-01','2027-02','2027-03']);
  for (const [datum,ore] of [['2026-09-10',100],['2026-10-10',100],['2026-11-10',101],['2026-12-10',200]])
    db.raw.prepare("INSERT INTO kostnader(datum,kategori,beskrivning,ore,skapad_av,skapad) VALUES (?,'Material','Demo',?,'A','x')").run(datum,ore);
  const s = await las();
  assert.equal(s.historik[5].vinst,-12700);
  assert.equal(s.prognos.reduce((sum,p)=>sum+p.vinst,0),19900*3-301);
  db.raw.exec("UPDATE kunder SET steg='avslutad'");
  assert.equal((await las()).prognos[0].intakt,0);
});

test('Försäljning utan faktura visas en gång i resultat och export och kan strykas', async () => {
  const {call,db,raw}=client();
  const datum=(await call('/api/admin/resultat')).data.datum;
  const post={datum,beskrivning:'Logotyp',kategori:'Försäljning',ore:45055};
  const add=body=>call('/api/admin/intakter','POST',body);
  for(const ore of [0,-5,1.5]) assert.equal((await add({...post,ore})).status,400);
  assert.equal((await add({...post,datum:'2099-01-01'})).status,400);
  assert.equal((await add(post)).status,201);
  const read=async()=> (await call('/api/admin/resultat')).data;
  const data=await read();
  assert.equal(data.historik.at(-1).intakt,45055);
  assert.equal(data.historik.at(-1).vinst,45055);
  assert.equal(data.poster.length,0);
  assert.equal(db.raw.prepare('SELECT count(*) n FROM fakturor').get().n,0);
  const csv=async()=> (await raw('/api/admin/ekonomi/export?manad='+datum.slice(0,7))).text();
  assert.match(await csv(),/Logotyp;450,55/);
  const stryk=()=>call('/api/admin/intakter/'+data.intakter[0].id+'/stryk','POST',{});
  assert.equal((await stryk()).status,200);
  assert.equal((await stryk()).status,409);
  assert.equal((await read()).historik.at(-1).intakt,0);
  assert.doesNotMatch(await csv(),/Logotyp/);
});
