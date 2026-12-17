// Tester för boendemodulen (Smoobu). Låtsas-fetch och påhittad nyckel, inget anrop till Smoobu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hamtaBoende, nyckelNamn } from '../src/boende.js';

const url = (q) => new URL(`https://exempel.nordvyuf.se/api/kund/boende?${q}`);
const SMOOBU = { data: { 123: { '2027-06-02': { price: 1450, min_length_of_stay: 2, available: 1 }, '2027-06-01': { price: 1450, min_length_of_stay: 2, available: 0 }, '2027-06-03': { price: null, available: 1 } } } };

function falsk(svar = SMOOBU, status = 200) {
  const anrop = [];
  const fetchImpl = async (u, init) => {
    anrop.push({ u: String(u), nyckel: init.headers['Api-Key'] });
    return new Response(JSON.stringify(svar), { status });
  };
  return { anrop, fetchImpl };
}

test('nyckelns namn: versaler och understreck', () => {
  assert.equal(nyckelNamn('gamla-mejeriet'), 'SMOOBU_API_KEY_GAMLA_MEJERIET');
});

test('hämtar lediga nätter och priser i datumordning, med kundens nyckel', async () => {
  const f = falsk();
  const res = await hamtaBoende({ SMOOBU_API_KEY_EXEMPEL: 'hemlig' }, url('sida=exempel&lagenhet=123&fran=2027-06-01&till=2027-06-30'), f.fetchImpl, null);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('cache-control'), /max-age=900/);
  const data = await res.json();
  assert.deepEqual(data.dagar, [
    { datum: '2027-06-01', ledig: false, pris: 1450, minNatter: 2 },
    { datum: '2027-06-02', ledig: true, pris: 1450, minNatter: 2 },
    { datum: '2027-06-03', ledig: true, pris: null, minNatter: 1 },
  ]);
  assert.equal(f.anrop[0].nyckel, 'hemlig');
  assert.match(f.anrop[0].u, /^https:\/\/login\.smoobu\.com\/api\/rates\?start_date=2027-06-01&end_date=2027-06-30&apartments%5B%5D=123$/);
  assert.doesNotMatch(JSON.stringify(data), /hemlig/);
});

test('fel indata, för lång period, saknad nyckel och fel från Smoobu', async () => {
  const env = { SMOOBU_API_KEY_EXEMPEL: 'hemlig' };
  const f = falsk();
  for (const q of ['sida=../x&lagenhet=1&fran=2027-06-01&till=2027-06-02', 'sida=exempel&lagenhet=abc&fran=2027-06-01&till=2027-06-02', 'sida=exempel&lagenhet=1&fran=juni&till=2027-06-02']) {
    assert.equal((await hamtaBoende(env, url(q), f.fetchImpl, null)).status, 400, q);
  }
  assert.equal((await hamtaBoende(env, url('sida=exempel&lagenhet=1&fran=2027-06-01&till=2027-12-01'), f.fetchImpl, null)).status, 400);
  assert.equal((await hamtaBoende(env, url('sida=exempel&lagenhet=1&fran=2027-06-02&till=2027-06-01'), f.fetchImpl, null)).status, 400);
  assert.equal((await hamtaBoende({}, url('sida=exempel&lagenhet=1&fran=2027-06-01&till=2027-06-02'), f.fetchImpl, null)).status, 404);
  assert.equal(f.anrop.length, 0);
  const trasig = falsk({ fel: true }, 401);
  assert.equal((await hamtaBoende(env, url('sida=exempel&lagenhet=1&fran=2027-06-01&till=2027-06-02'), trasig.fetchImpl, null)).status, 502);
});

test('svaret cachas, så att Smoobu bara frågas en gång', async () => {
  const lager = new Map();
  const cache = { match: async (r) => lager.get(r.url)?.clone(), put: async (r, s) => lager.set(r.url, s) };
  const f = falsk();
  const env = { SMOOBU_API_KEY_EXEMPEL: 'hemlig' };
  const q = url('sida=exempel&lagenhet=123&fran=2027-06-01&till=2027-06-30');
  await hamtaBoende(env, q, f.fetchImpl, cache);
  const andra = await hamtaBoende(env, q, f.fetchImpl, cache);
  assert.equal(f.anrop.length, 1);
  assert.equal((await andra.json()).dagar.length, 3);
});
