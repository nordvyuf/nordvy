// Tester för adminsidans leads: API, händelser, spärren och CSV-importen.
// Körs mot localhost med ADMIN_DEV=1 (inloggningen testas i admin-sakerhet.test.mjs). All data är påhittad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/worker.js';
import { sqliteD1 as testD1 } from '../scripts/sqlite-d1.mjs';
import { addWeekdays, normPhone, normName, todayStockholm } from '../src/admin/util.js';
import { parseCsv, suggestMapping } from '../src/admin/import.js';

const HOST = 'http://localhost:8787';
const CSV = readFileSync(new URL('./fixtures/leads-test.csv', import.meta.url), 'utf8');

function makeEnv() {
  const db = testD1();
  db.raw.exec("INSERT INTO team (email, namn) VALUES ('test@example.com', 'Testa'), ('test2@example.com', 'Tvåan')");
  return { ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com', ADMIN_DB: db, ASSETS: { fetch: async () => new Response('x') } };
}

function client(env = makeEnv()) {
  const call = async (path, method = 'GET', data) => {
    const headers = {};
    if (data !== undefined) {
      headers['content-type'] = 'application/json';
      headers.origin = HOST;
    }
    const res = await worker.fetch(new Request(HOST + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) }), env);
    return { status: res.status, data: await res.json() };
  };
  return { env, call, db: env.ADMIN_DB };
}

test('hjälpfunktioner: vardagar, telefon och företagsnamn', () => {
  assert.equal(addWeekdays('2026-12-04', 2), '2026-12-08'); // fredag → tisdag
  assert.equal(addWeekdays('2026-12-07', 2), '2026-12-09'); // måndag → onsdag
  assert.equal(normPhone('+46 70-000 00 02'), '0700000002');
  assert.equal(normPhone('0046700000002'), '0700000002');
  assert.equal(normPhone('070 000 00 02'), '0700000002');
  assert.equal(normName('Testfirman AB'), normName('testfirman'));
  assert.match(todayStockholm(new Date('2026-12-06T23:30:00Z')), /^2026-12-07$/); // redan måndag i Sverige
});

test('ny lead, lista, detaljer och historik', async () => {
  const { call } = client();
  const ny = await call('/api/admin/leads', 'POST', { foretag: 'Testfirman AB', ort: 'Ystad', telefon: '070-000 00 01', bolagsform: 'AB', kalla: 'tips', agare: 'Testa' });
  assert.equal(ny.status, 201);
  assert.equal(ny.data.lead.status, 'ej_kontaktad');
  const list = await call('/api/admin/leads');
  assert.equal(list.data.leads.length, 1);
  assert.deepEqual(list.data.orter, ['Ystad']);
  const one = await call(`/api/admin/leads/${ny.data.lead.id}`);
  assert.equal(one.data.lead.foretag, 'Testfirman AB');
  assert.equal(one.data.handelser.length, 1);
  assert.equal(one.data.handelser[0].vem, 'Testa');
});

test('dubbletter stoppas: samma telefon i annat format, eller samma företag och ort', async () => {
  const { call } = client();
  await call('/api/admin/leads', 'POST', { foretag: 'Testfirman AB', ort: 'Ystad', telefon: '070-000 00 01' });
  const tel = await call('/api/admin/leads', 'POST', { foretag: 'Annat namn', telefon: '+46700000001' });
  assert.equal(tel.status, 409);
  assert.match(tel.data.error, /Finns redan/);
  const namn = await call('/api/admin/leads', 'POST', { foretag: 'testfirman', ort: 'ystad' });
  assert.equal(namn.status, 409);
  const ok = await call('/api/admin/leads', 'POST', { foretag: 'Testfirman', ort: 'Lund' });
  assert.equal(ok.status, 201);
});

test('indata valideras: status, längd, datum och e-post', async () => {
  const { call } = client();
  assert.equal((await call('/api/admin/leads', 'POST', {})).status, 400);
  assert.equal((await call('/api/admin/leads', 'POST', { foretag: 'x'.repeat(121) })).status, 400);
  assert.equal((await call('/api/admin/leads', 'POST', { foretag: 'A', kalla: 'hemlig' })).status, 400);
  assert.equal((await call('/api/admin/leads', 'POST', { foretag: 'A', nasta_datum: '2026-13-01' })).status, 400);
  assert.equal((await call('/api/admin/leads', 'POST', { foretag: 'A', epost: 'inte-en-adress' })).status, 400);
  const id = (await call('/api/admin/leads', 'POST', { foretag: 'A' })).data.lead.id;
  assert.equal((await call(`/api/admin/leads/${id}`, 'PATCH', { status: 'påhittad' })).status, 400);
  const err = await call(`/api/admin/leads/${id}`, 'PATCH', { foretag: '' });
  assert.equal(err.status, 400);
  assert.ok(err.data.error);
});

test('snabbknappar: ringde (+2 vardagar), kontaktad, svarade och intervju loggas', async () => {
  const { call } = client();
  const id = (await call('/api/admin/leads', 'POST', { foretag: 'Testfirman AB', telefon: '0700000001' })).data.lead.id;
  const ring = await call(`/api/admin/leads/${id}/events`, 'POST', { handling: 'ringde' });
  assert.equal(ring.status, 200);
  assert.equal(ring.data.lead.nasta_datum, addWeekdays(todayStockholm(), 2));
  assert.equal(ring.data.lead.status, 'ej_kontaktad');
  assert.equal(ring.data.handelser[0].typ, 'kontakt');
  assert.equal(ring.data.handelser[0].kanal, 'ring');
  for (const h of ['kontaktad', 'svarat', 'intervju']) assert.equal((await call(`/api/admin/leads/${id}/events`, 'POST', { handling: h, kanal: 'besök' })).status, 200, h);
  const one = await call(`/api/admin/leads/${id}`);
  assert.equal(one.data.lead.status, 'intervju');
  const steg = one.data.handelser.filter((e) => e.typ === 'status').map((e) => `${e.fran}→${e.till}`).reverse();
  assert.deepEqual(steg, ['ej_kontaktad→kontaktad', 'kontaktad→svarat', 'svarat→intervju']);
  assert.equal((await call(`/api/admin/leads/${id}/events`, 'POST', { handling: 'intervju' })).status, 400); // redan där
  assert.equal((await call(`/api/admin/leads/${id}/events`, 'POST', { handling: 'kontaktad', kanal: 'brevduva' })).status, 400);
  const note = await call(`/api/admin/leads/${id}/events`, 'POST', { handling: 'anteckning', text: 'Vill ha bokning' });
  assert.equal(note.data.handelser[0].text, 'Vill ha bokning');
});

test('nej tack: hamnar i spärren, tömmer nästa datum, och nya leads som matchar blir spärrade', async () => {
  const { call, db } = client();
  const id = (await call('/api/admin/leads', 'POST', { foretag: 'Nejtack Bygg HB', ort: 'Lund', telefon: '0700000003', epost: 'nej@example.com', nasta_datum: '2026-12-10' })).data.lead.id;
  const nej = await call(`/api/admin/leads/${id}/events`, 'POST', { handling: 'nej_tack', kanal: 'ring' });
  assert.equal(nej.data.lead.status, 'nej_tack');
  assert.equal(nej.data.lead.nasta_datum, null);
  assert.ok(nej.data.lead.sparr_datum);
  const sparr = await db.prepare('SELECT * FROM sparr').all();
  assert.equal(sparr.results.length, 1);
  // Avslutade syns inte i standardlistan.
  assert.equal((await call('/api/admin/leads')).data.leads.length, 0);
  assert.equal((await call('/api/admin/leads?avslutade=1')).data.leads.length, 1);

  // Samma e-post igen medan leaden finns kvar: dubblett, och felet säger att de sa nej tack.
  const igen = await call('/api/admin/leads', 'POST', { foretag: 'Helt Annat AB', epost: 'NEJ@example.com' });
  assert.equal(igen.status, 409);
  assert.match(igen.data.error, /Sa nej tack/);
  // Spärren ligger kvar när leaden raderas (gallringen efter 12 månader).
  db.raw.exec(`DELETE FROM leads WHERE id = ${id}`);
  assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM sparr').first('n'), 1);
  const ev = await db.prepare('SELECT COUNT(*) AS n FROM lead_events WHERE lead_id IS NULL').first('n');
  assert.ok(ev > 0, 'händelserna finns kvar utan koppling');

  // En ny lead med samma e-post: skapas, men är spärrad och kan inte kontaktas.
  const ny = await call('/api/admin/leads', 'POST', { foretag: 'Helt Annat AB', epost: 'NEJ@example.com' });
  assert.equal(ny.status, 201);
  assert.ok(ny.data.lead.sparr_datum);
  const stopp = await call(`/api/admin/leads/${ny.data.lead.id}/events`, 'POST', { handling: 'kontaktad' });
  assert.equal(stopp.status, 409);
  assert.match(stopp.data.error, /Sa nej tack \d{4}-\d{2}-\d{2} – kontakta inte/);
  assert.equal((await call(`/api/admin/leads/${ny.data.lead.id}/events`, 'POST', { handling: 'ringde' })).status, 409);
  assert.equal((await call(`/api/admin/leads/${ny.data.lead.id}`, 'PATCH', { status: 'kontaktad' })).status, 409);
});

test('förslag ligger under egen flik och blir ej kontaktad när de godkänns', async () => {
  const { call } = client();
  const id = (await call('/api/admin/leads', 'POST', { foretag: 'Förslaget AB', status: 'förslag', kalla: 'agent' })).data.lead.id;
  assert.equal((await call('/api/admin/leads')).data.leads.length, 0);
  const flik = await call('/api/admin/leads?flik=forslag');
  assert.equal(flik.data.leads.length, 1);
  assert.equal(flik.data.antal_forslag, 1);
  const ok = await call(`/api/admin/leads/${id}`, 'PATCH', { status: 'ej_kontaktad' });
  assert.equal(ok.data.lead.status, 'ej_kontaktad');
});

test('filter och sök', async () => {
  const { call } = client();
  await call('/api/admin/leads', 'POST', { foretag: 'Ett AB', ort: 'Ystad', agare: 'Testa', kalla: 'lista1' });
  await call('/api/admin/leads', 'POST', { foretag: 'Två Café', ort: 'Lund', agare: 'Tvåan', kalla: 'lista2', bransch: 'Café' });
  await call('/api/admin/leads', 'POST', { foretag: 'Tre 100%_rabatt', ort: 'Lund' });
  assert.equal((await call('/api/admin/leads?agare=Testa')).data.leads.length, 1);
  assert.equal((await call('/api/admin/leads?agare=-')).data.leads.length, 1);
  assert.equal((await call('/api/admin/leads?ort=Lund')).data.leads.length, 2);
  assert.equal((await call('/api/admin/leads?kalla=lista2')).data.leads.length, 1);
  assert.equal((await call('/api/admin/leads?q=caf')).data.leads.length, 1);
  assert.equal((await call(`/api/admin/leads?q=${encodeURIComponent('%_')}`)).data.leads.length, 1);
  assert.equal((await call('/api/admin/leads?status=ej_kontaktad')).data.leads.length, 3);
});

test('CSV: semikolon, BOM, citattecken och å/ä/ö', () => {
  const p = parseCsv(CSV);
  assert.equal(p.delim, ';');
  assert.equal(p.headers[0], 'Företag');
  assert.equal(p.rows[0][6], 'Öppet "året runt"; fråga Åsa');
  assert.equal(p.rows.length, 5);
  assert.deepEqual(suggestMapping(p.headers), ['foretag', 'ort', 'telefon', 'epost', 'bransch', 'bolagsform', 'anteckning']);
  // Komma, CRLF och utan BOM ger samma sak.
  const comma = parseCsv('Företag,Ort\r\n"Ågrens Fisk, Ystad",Ystad\r\n');
  assert.equal(comma.delim, ',');
  assert.deepEqual(comma.rows, [['Ågrens Fisk, Ystad', 'Ystad']]);
  assert.deepEqual(parseCsv(CSV.replace(/\n/g, '\r\n')).rows, p.rows);
});

test('import: förhandsvisning delar upp i nya, dubbletter, spärrade och ogiltiga, och bekräftelsen sparar', async () => {
  const { call, db } = client();
  // En som redan sagt nej tack.
  const id = (await call('/api/admin/leads', 'POST', { foretag: 'Gammal', telefon: '070 000 00 03' })).data.lead.id;
  await call(`/api/admin/leads/${id}/events`, 'POST', { handling: 'nej_tack' });

  const pre = await call('/api/admin/import/preview', 'POST', { csv: CSV, kalla: 'lista2', agare: 'Tvåan' });
  assert.equal(pre.status, 200);
  assert.deepEqual(pre.data.summa, { ny: 2, dublett: 1, sparr: 1, ogiltig: 1 });
  const byRad = Object.fromEntries(pre.data.rader.map((r) => [r.rad, r]));
  assert.equal(byRad[3].lead.foretag, 'Ängens Blommor');
  assert.equal(byRad[3].lead.bolagsform, 'EF');
  assert.equal(byRad[4].typ, 'dublett');
  assert.match(byRad[4].info, /rad 2/);
  assert.equal(byRad[5].typ, 'sparr');
  assert.match(byRad[5].info, /Sa nej tack/);
  assert.equal(byRad[6].typ, 'ogiltig');

  const commit = await call('/api/admin/import/commit', 'POST', { csv: CSV, mapping: pre.data.mapping, kalla: 'lista2', agare: 'Tvåan' });
  assert.equal(commit.status, 200);
  assert.equal(commit.data.sparade, 2);
  const all = await call('/api/admin/leads?avslutade=1');
  const blommor = all.data.leads.find((l) => l.foretag === 'Ängens Blommor');
  assert.equal(blommor.kalla, 'lista2');
  assert.equal(blommor.agare, 'Tvåan');
  assert.equal(all.data.leads.find((l) => l.foretag === 'Testfirman AB').anteckning, 'Öppet "året runt"; fråga Åsa');
  assert.equal(all.data.leads.find((l) => l.foretag === 'Nejtack Bygg HB'), undefined);
  const imp = await db.prepare("SELECT COUNT(*) AS n FROM lead_events WHERE text = 'Importerad'").first('n');
  assert.equal(imp, 2);
  // Samma fil igen: allt är dubbletter.
  const again = await call('/api/admin/import/preview', 'POST', { csv: CSV });
  assert.equal(again.data.summa.ny, 0);
});

test('import: fel kolumnval och för stora filer nekas', async () => {
  const { call } = client();
  const bad = await call('/api/admin/import/preview', 'POST', { csv: 'A;B\n1;2\n' });
  assert.equal(bad.status, 400);
  assert.match(bad.data.error, /företaget/);
  assert.equal((await call('/api/admin/import/preview', 'POST', { csv: CSV, mapping: ['foretag', 'foretag', '', '', '', '', ''] })).status, 400);
  assert.equal((await call('/api/admin/import/preview', 'POST', { csv: CSV, mapping: ['foretag'] })).status, 400);
  assert.equal((await call('/api/admin/import/preview', 'POST', { csv: CSV, mapping: ['foretag', 'hemligt', '', '', '', '', ''] })).status, 400);
  assert.equal((await call('/api/admin/import/preview', 'POST', { csv: '' })).status, 400);
});
