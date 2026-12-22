// Tester för statuskollen (cron): egen hälsa, kundsidor, timeout, rensning efter 7 dagar. Påhittade data.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { runStatusCheck, isOwnHost } from '../src/admin/statuskoll.js';

const page = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });

function makeEnv(extra = {}) {
  const db = sqliteD1();
  return {
    ADMIN_DB: db,
    AI: {},
    ANTHROPIC_API_KEY: 'test-nyckel',
    CLAUDE_CLIENT: { messages: { create: async () => ({}) } }, // annars ringer kontrollen av nyckeln ut på nätet
    CONTACT_ENDPOINT: 'https://script.google.com/test',
    SITE_URL: 'https://nordvyuf.se',
    ASSETS: {
      fetch: async (req) => {
        const path = new URL(req.url).pathname;
        if (path === '/kund/reboard/' || path === '/kund/testkund/') return page('<!doctype html>Kundsida');
        return page('<!doctype html>Sidan finns inte', 404);
      },
    },
    ...extra,
  };
}

// Låtsas-nätet för externa adresser. Allt som inte står här ger ett fel, så att vi ser om något går ut på nätet i onödan.
const realFetch = globalThis.fetch;
let external = [];
globalThis.fetch = async (input) => {
  const url = String(input?.url || input);
  external.push(url);
  if (url.startsWith('https://ok.example.com')) return page('ok');
  if (url.startsWith('https://nere.example.com')) return page('fel', 503);
  if (url.startsWith('https://seg.example.com')) throw Object.assign(new Error('timeout'), { name: 'TimeoutError' });
  throw new Error(`oväntat anrop till ${url}`);
};
test.after(() => {
  globalThis.fetch = realFetch;
});

const self = (env) => (req) => worker.fetch(req, env);
const rows = (db) => db.raw.prepare('SELECT mal, ok, http, detalj FROM status_koll ORDER BY id').all().map((r) => ({ ...r }));

test('egna adresser känns igen', () => {
  for (const h of ['nordvyuf.se', 'reboard.nordvyuf.se', 'nordvy.nordvyuf.workers.dev']) assert.ok(isOwnHost(h), h);
  for (const h of ['example.com', 'nordvyuf.se.example.com', 'evilnordvyuf.se']) assert.ok(!isOwnHost(h), h);
});

test('hälsan och våra egna kundsidor kontrolleras i koden, utan att gå ut på nätet', async () => {
  external = [];
  const env = makeEnv();
  env.ADMIN_DB.raw.exec(`INSERT INTO kunder (namn, status, adress_sida, uppdaterad) VALUES
    ('ReBoard UF', 'live', 'https://reboard.nordvyuf.se/', 'x'),
    ('Testkund', 'utkast', 'https://nordvyuf.se/kund/testkund/', 'x'),
    ('Saknas', 'live', 'https://nordvyuf.se/kund/finns-inte/', 'x')`);
  const res = await runStatusCheck(env, self(env));
  assert.deepEqual(res, { ok: true, kontroller: 5, fel: 1 });
  assert.deepEqual(external, []);
  assert.deepEqual(rows(env.ADMIN_DB), [
    { mal: 'nordvyuf.se/api/health', ok: 1, http: 200, detalj: null },
    { mal: 'Claude i intervjun', ok: 1, http: 200, detalj: null },
    { mal: 'ReBoard UF', ok: 1, http: 200, detalj: null },
    { mal: 'Testkund', ok: 1, http: 200, detalj: null },
    { mal: 'Saknas', ok: 0, http: 404, detalj: 'Svarade 404' },
  ]);
});

test('hälsan är röd när Claude-nyckeln eller mejlskriptet saknas', async () => {
  const env = makeEnv({ ANTHROPIC_API_KEY: undefined, CONTACT_ENDPOINT: '' });
  await runStatusCheck(env, self(env));
  const [health] = rows(env.ADMIN_DB);
  assert.equal(health.ok, 0);
  assert.equal(health.detalj, 'Claude-nyckeln saknas, mejlskriptet saknas');
});

test('externa sidor: 200 är grönt, 503 och timeout är rött, pausade hoppas över', async () => {
  external = [];
  const env = makeEnv();
  env.ADMIN_DB.raw.exec(`INSERT INTO kunder (namn, status, adress_sida, uppdaterad) VALUES
    ('Okej', 'live', 'https://ok.example.com/', 'x'),
    ('Nere', 'live', 'https://nere.example.com/', 'x'),
    ('Seg', 'live', 'https://seg.example.com/', 'x'),
    ('Pausad', 'pausad', 'https://nere.example.com/pausad', 'x'),
    ('Utan adress', 'utkast', NULL, 'x')`);
  await runStatusCheck(env, self(env));
  assert.deepEqual(rows(env.ADMIN_DB).slice(2), [
    { mal: 'Okej', ok: 1, http: 200, detalj: null },
    { mal: 'Nere', ok: 0, http: 503, detalj: 'Svarade 503' },
    { mal: 'Seg', ok: 0, http: null, detalj: 'Svarade inte på 10 sekunder' },
  ]);
  assert.equal(external.length, 3);
});

test('rader äldre än 7 dagar rensas', async () => {
  const env = makeEnv();
  const now = new Date('2026-12-07T12:00:00Z');
  env.ADMIN_DB.raw.exec(`INSERT INTO status_koll (mal, ok, tid) VALUES ('gammal', 1, '2026-11-29T12:00:00.000Z'), ('ny nog', 1, '2026-12-01T12:00:00.000Z')`);
  await runStatusCheck(env, self(env), now);
  const kvar = env.ADMIN_DB.raw.prepare('SELECT mal FROM status_koll ORDER BY id').all().map((r) => r.mal);
  assert.deepEqual(kvar, ['ny nog', 'nordvyuf.se/api/health', 'Claude i intervjun']);
});

test('scheduled() kör kollen med waitUntil, och utan databas gör den ingenting', async () => {
  const env = makeEnv();
  const waits = [];
  await worker.scheduled({ cron: '*/30 * * * *' }, env, { waitUntil: (p) => waits.push(p) });
  assert.equal(waits.length, 1);
  await waits[0];
  assert.equal(rows(env.ADMIN_DB).length, 2);
  assert.deepEqual(await runStatusCheck({}, () => {}), { ok: false, reason: 'no_db' });
});

test('Idag visar bara senaste körningen', async () => {
  const env = makeEnv({ ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com' });
  env.ADMIN_DB.raw.exec("INSERT INTO team (email, namn) VALUES ('test@example.com', 'Testa')");
  const t1 = new Date(Date.now() - 30 * 60_000).toISOString();
  const t2 = new Date().toISOString();
  env.ADMIN_DB.raw.exec(`INSERT INTO status_koll (mal, ok, http, detalj, tid) VALUES ('Borttagen kund', 0, 503, 'Svarade 503', '${t1}'), ('nordvyuf.se/api/health', 1, 200, NULL, '${t1}'), ('nordvyuf.se/api/health', 1, 200, NULL, '${t2}')`);
  const res = await worker.fetch(new Request('http://localhost:8787/api/admin/idag'), env);
  const { system } = await res.json();
  assert.equal(system.ok, true);
  assert.equal(system.text, 'Allt fungerar');
});
