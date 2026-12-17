// Tester för adminsidans version 2: "Vem är du?" (delat konto), prioriterad leadlista,
// "Ringde – inget svar" med eget datum och "Ring nästa" på Idag. All data är påhittad.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { todayStockholm, addDays } from '../src/admin/util.js';

const HOST = 'http://localhost:8787';
const today = todayStockholm();

function client() {
  const db = sqliteD1();
  db.raw.exec("INSERT INTO team (email, namn) VALUES ('test@example.com', 'Kontot')");
  const env = { ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com', ADMIN_DB: db, ASSETS: { fetch: async () => new Response('x') } };
  const call = async (path, { method = 'GET', data, som } = {}) => {
    const headers = {};
    if (data !== undefined) {
      headers['content-type'] = 'application/json';
      headers.origin = HOST;
    }
    if (som !== undefined) headers['x-nordvy-som'] = encodeURIComponent(som);
    const res = await worker.fetch(new Request(HOST + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) }), env);
    return { status: res.status, data: await res.json() };
  };
  return { db, call };
}

const lead = (db, cols) => {
  const keys = Object.keys(cols);
  db.raw.prepare(`INSERT INTO leads (${keys.join(', ')}, skapad, uppdaterad) VALUES (${keys.map(() => '?').join(', ')}, 'x', 'x')`).run(...keys.map((k) => cols[k]));
  return Number(db.raw.prepare('SELECT MAX(id) AS id FROM leads').get().id);
};

test('Vem är du: utan val är man kontot, med giltigt namn blir man den personen', async () => {
  const { call } = client();
  const utan = await call('/api/admin/team');
  assert.deepEqual(utan.data, { team: ['Måns', 'Wille', 'Philip', 'Noah'], jag: 'Kontot', valt: false });
  const med = await call('/api/admin/team', { som: 'Måns' });
  assert.deepEqual(med.data, { team: ['Måns', 'Wille', 'Philip', 'Noah'], jag: 'Måns', valt: true });
  const okand = await call('/api/admin/team', { som: 'Hackaren' });
  assert.equal(okand.data.jag, 'Kontot');
  assert.equal(okand.data.valt, false);
});

test('Vem är du: händelser och nya uppgifter får personens namn', async () => {
  const { db, call } = client();
  const id = (await call('/api/admin/leads', { method: 'POST', data: { foretag: 'Testfirman AB' }, som: 'Wille' })).data.lead.id;
  await call(`/api/admin/leads/${id}/events`, { method: 'POST', data: { handling: 'kontaktad' }, som: 'Wille' });
  const vem = db.raw.prepare('SELECT DISTINCT vem FROM lead_events').all().map((r) => r.vem);
  assert.deepEqual(vem, ['Wille']);
  const u = await call('/api/admin/uppgifter', { method: 'POST', data: { titel: 'Ring tillbaka' }, som: 'Noah' });
  assert.equal(u.data.uppgift.ansvarig, 'Noah');
  assert.equal((await call('/api/admin/uppgifter?vy=mina', { som: 'Noah' })).data.uppgifter.length, 1);
  assert.equal((await call('/api/admin/uppgifter?vy=mina', { som: 'Måns' })).data.uppgifter.length, 0);
});

test('Vem är du: listan kan ändras i installningar', async () => {
  const { db, call } = client();
  db.raw.exec(`INSERT INTO installningar (nyckel, varde) VALUES ('team_namn', '["Testa","Tvåan"]')`);
  const r = await call('/api/admin/team', { som: 'Tvåan' });
  assert.deepEqual(r.data, { team: ['Testa', 'Tvåan'], jag: 'Tvåan', valt: true });
  db.raw.exec(`UPDATE installningar SET varde = 'inte json' WHERE nyckel = 'team_namn'`);
  assert.deepEqual((await call('/api/admin/team')).data.team, ['Måns', 'Wille', 'Philip', 'Noah']);
});

test('leadlistan: försenade och dagens först, sedan högst poäng', async () => {
  const { db, call } = client();
  lead(db, { foretag: 'Låg poäng', poang: 3, status: 'ej_kontaktad' });
  lead(db, { foretag: 'Hög poäng', poang: 9, status: 'ej_kontaktad' });
  lead(db, { foretag: 'Utan poäng', status: 'ej_kontaktad' });
  lead(db, { foretag: 'Försenad', poang: 2, status: 'kontaktad', nasta_datum: addDays(today, -2) });
  lead(db, { foretag: 'I dag', poang: 1, status: 'kontaktad', nasta_datum: today });
  lead(db, { foretag: 'Framtid', poang: 5, status: 'kontaktad', nasta_datum: addDays(today, 3) });
  const prio = (await call('/api/admin/leads')).data.leads.map((l) => l.foretag);
  assert.deepEqual(prio, ['Försenad', 'I dag', 'Hög poäng', 'Framtid', 'Låg poäng', 'Utan poäng']);
  const namn = (await call('/api/admin/leads?sort=namn')).data.leads.map((l) => l.foretag);
  assert.deepEqual(namn, ['Framtid', 'Försenad', 'Hög poäng', 'I dag', 'Låg poäng', 'Utan poäng']);
  // Svensk ordning: Å före Ä före Ö, och stora och små bokstäver lika.
  for (const f of ['Övik AB', 'ängens', 'Åkeriet']) lead(db, { foretag: f, status: 'ej_kontaktad' });
  assert.deepEqual((await call('/api/admin/leads?sort=namn')).data.leads.map((l) => l.foretag).slice(-3), ['Åkeriet', 'ängens', 'Övik AB']);
  const nasta = (await call('/api/admin/leads?sort=nasta')).data.leads.map((l) => l.foretag);
  assert.deepEqual(nasta.slice(0, 3), ['Försenad', 'I dag', 'Framtid']);
  // Filter och sortering tillsammans.
  const filtrerad = (await call('/api/admin/leads?status=ej_kontaktad')).data.leads.map((l) => l.foretag);
  assert.deepEqual(filtrerad, ['Hög poäng', 'Låg poäng', 'Utan poäng', 'Åkeriet', 'ängens', 'Övik AB']);
});

test('Ringde – inget svar: eget datum fungerar, fel datum nekas', async () => {
  const { db, call } = client();
  const id = lead(db, { foretag: 'Testfirman', status: 'ej_kontaktad' });
  const r = await call(`/api/admin/leads/${id}/events`, { method: 'POST', data: { handling: 'ringde', nasta_datum: addDays(today, 7) } });
  assert.equal(r.data.lead.nasta_datum, addDays(today, 7));
  assert.equal((await call(`/api/admin/leads/${id}/events`, { method: 'POST', data: { handling: 'ringde', nasta_datum: 'nästa vecka' } })).status, 400);
});

test('Ring nästa på Idag: högst poäng, inte spärrade, inte daterade, inte andras', async () => {
  const { db, call } = client();
  lead(db, { foretag: 'Sju', poang: 7, status: 'ej_kontaktad', anteckning: 'Vad vi säger: hej' });
  lead(db, { foretag: 'Nio', poang: 9, status: 'ej_kontaktad' });
  lead(db, { foretag: 'Spärrad', poang: 10, status: 'ej_kontaktad', tel_norm: '0700000099' });
  db.raw.exec("INSERT INTO sparr (foretag, tel_norm, datum) VALUES ('Spärrad', '0700000099', '2026-11-01T00:00:00Z')");
  lead(db, { foretag: 'Har datum', poang: 10, status: 'ej_kontaktad', nasta_datum: addDays(today, 1) });
  lead(db, { foretag: 'Philips', poang: 10, status: 'ej_kontaktad', agare: 'Philip' });
  lead(db, { foretag: 'Mins', poang: 4, status: 'ej_kontaktad', agare: 'Måns' });
  lead(db, { foretag: 'Redan kontaktad', poang: 10, status: 'kontaktad' });
  const r = await call('/api/admin/idag', { som: 'Måns' });
  assert.deepEqual(r.data.ring_nasta.map((l) => l.foretag), ['Mins', 'Nio', 'Sju']);
  assert.equal(r.data.ring_nasta[2].anteckning, 'Vad vi säger: hej');
  assert.equal(r.data.antal.att_ringa, 4); // Sju, Nio, Philips, Mins
  assert.deepEqual(Object.keys(r.data.antal), ['att_ringa', 'folj_upp', 'uppgifter']);
});

test('Ringlistan visar egna nummer först, sedan gemensamma. Spärrade uppföljningar döljs', async () => {
  const {db,call}=client();
  const id=lead(db,{foretag:'Eget',agare:'Måns',telefon:'040000001'});
  lead(db,{foretag:'Delat',telefon:'040000002'});
  lead(db,{foretag:'Saknas',agare:'Måns'});
  lead(db,{foretag:'Annans',agare:'Wille',telefon:'040000003'});
  lead(db,{foretag:'Spärr',nasta_datum:today,tel_norm:'040000004'});
  db.raw.exec("INSERT INTO sparr(foretag,tel_norm,datum) VALUES('Spärr','040000004','2026-01-01')");
  const read=async()=> (await call('/api/admin/idag',{som:'Måns'})).data;
  assert.deepEqual((await read()).ringlista.map(l=>l.foretag),['Eget']);
  await call('/api/admin/leads/'+id+'/events',{method:'POST',som:'Måns',data:{handling:'ringde',kanal:'ring'}});
  const d=await read();
  assert.equal(d.ringt,1);
  assert.deepEqual(d.ringlista.map(l=>l.foretag),['Delat']);
  assert.deepEqual(d.folj_upp,[]);
});
