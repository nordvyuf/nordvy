// Tester för omdömen om Nordvy: kön i D1, godkännandet på adminsidan, /api/omdomen och Google-hämtningen.
// All data är påhittad, utom de tre riktiga omdömena som läses från public/kund/nordvy/omdomen.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/worker.js';
import { hamtaGoogle, publicReviews } from '../src/omdomen.js';
import { reviewMail } from '../src/reviews.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';

const FIL = readFileSync(new URL('../public/kund/nordvy/omdomen.json', import.meta.url), 'utf8');
const HOST = 'http://localhost:8787';

// Filerna i public/ som testerna behöver: bara Nordvys omdomen.json.
const ASSETS = {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/kund/nordvy/omdomen.json') return new Response(FIL, { headers: { 'content-type': 'application/json' } });
    return new Response('<html>404</html>', { status: 404, headers: { 'content-type': 'text/html' } });
  },
};

function db() {
  const d = sqliteD1();
  d.raw.exec("INSERT INTO team (email, namn) VALUES ('test@example.com', 'Testa')");
  return d;
}

async function withMail(fn, ok = true) {
  const real = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    if (url.startsWith('https://script.google.com/')) {
      sent.push(JSON.parse(init.body));
      return ok ? Response.json({ ok: true }) : Response.json({ ok: false, error: 'quota' }, { status: 500 });
    }
    return real(input, init);
  };
  try {
    return await fn(sent);
  } finally {
    globalThis.fetch = real;
  }
}

const good = { site: 'nordvy', name: 'Testa', rating: 4, text: 'Snabba och trevliga, sidan blev bra.', consent: true, elapsed: 8000 };
const post = (body, origin = 'https://nordvy.test') =>
  new Request('https://nordvy.test/api/review', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) });
const getApi = (env, q = '?site=nordvy') => worker.fetch(new Request(`https://nordvy.test/api/omdomen${q}`), env);

test('omdomen.json har de tre riktiga omdömena, ordagrant och i formatet som omdomen.js läser', () => {
  const { reviews } = JSON.parse(FIL);
  assert.equal(reviews.length, 3);
  assert.deepEqual(reviews.map((r) => r.namn), ['Reboard UF', 'Mät o Mätt', 'Viktor']);
  assert.ok(reviews.every((r) => r.betyg === 5 && r.datum === '2026-12-04'));
  assert.equal(reviews[2].text, 'Fantastikst');
  assert.equal(reviews[2].kalla, 'google');
  assert.match(reviews[1].text, /proffesionellt/); // stavningen ändras inte
  assert.match(reviews[0].text, /^Är verkligen supernöjd.*Rekommenderar starkt Nordvy UF!$/);
});

test('/api/omdomen utan D1: bara JSON-filens rader, med kort cache', async () => {
  const res = await getApi({ ASSETS });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'public, max-age=300');
  const data = await res.json();
  assert.equal(data.reviews.length, 3);
  assert.deepEqual(Object.keys(data.reviews[2]).sort(), ['betyg', 'datum', 'kalla', 'namn', 'text']);
  assert.equal(data.notis, undefined);
});

test('/api/omdomen med D1: godkända omdömen plus filen, nyast först, och bara synliga fält', async () => {
  const d = db();
  const ins = d.raw.prepare("INSERT INTO omdomen (site, namn, betyg, text, datum, kalla, status, skapad) VALUES (?, ?, ?, ?, ?, 'formular', ?, '2026-12-10T10:00:00Z')");
  ins.run('nordvy', 'Anna', 4, 'Godkänt omdöme från formuläret.', '2026-12-10', 'godkand');
  ins.run('nordvy', 'Bertil', 1, 'Väntar fortfarande på svar.', '2026-12-11', 'vantar');
  ins.run('nordvy', 'Cilla', 1, 'Nekat skräp som inte ska synas.', '2026-12-12', 'nekad');
  ins.run('nordvy', 'Viktor', 5, 'Fantastikst', '2026-12-04', 'godkand'); // samma som i filen: visas en gång
  const data = await (await getApi({ ASSETS, ADMIN_DB: d })).json();
  assert.deepEqual(data.reviews.map((r) => r.namn), ['Anna', 'Reboard UF', 'Mät o Mätt', 'Viktor']);
  assert.ok(data.reviews.every((r) => !('id' in r) && !('status' in r) && !('site' in r)));
});

test('/api/omdomen: okänd sajt ger 404, och en D1 utan tabellen ger bara filen', async () => {
  assert.equal((await getApi({ ASSETS }, '?site=matochmatt')).status, 404);
  assert.equal((await getApi({ ASSETS }, '')).status, 404);
  const tom = { prepare: () => ({ bind: () => ({ all: async () => { throw new Error('no such table: omdomen'); } }) }) };
  const { status, data } = await publicReviews({ ASSETS, ADMIN_DB: tom }, 'https://nordvy.test', 'nordvy');
  assert.equal(status, 200);
  assert.equal(data.reviews.length, 3);
});

test('ett omdöme om Nordvy sparas som väntande och mejlas, och syns inte förrän det godkänts', async () => {
  const d = db();
  await withMail(async (sent) => {
    const res = await worker.fetch(post(good), { ASSETS, ADMIN_DB: d, CONTACT_ENDPOINT: 'https://script.google.com/test' });
    assert.equal(res.status, 200);
    assert.equal(sent.length, 1);
    assert.match(sent[0].message, /nordvyuf\.se\/admin\/omdomen/);
    assert.doesNotMatch(sent[0].message, /omdomen\.json/); // ska inte också läggas i filen
  });
  const row = d.raw.prepare('SELECT * FROM omdomen').get();
  assert.equal(row.status, 'vantar');
  assert.equal(row.kalla, 'formular');
  assert.equal(row.namn, 'Testa');
  const data = await (await getApi({ ASSETS, ADMIN_DB: d })).json();
  assert.ok(!data.reviews.some((r) => r.namn === 'Testa'));
});

test('utan D1 mejlas omdömet som förut, och om mejlet inte går men kön finns får besökaren inget fel', async () => {
  await withMail(async (sent) => {
    const res = await worker.fetch(post(good), { ASSETS, CONTACT_ENDPOINT: 'https://script.google.com/test' });
    assert.equal(res.status, 200);
    assert.match(sent[0].message, /omdomen\.json/);
  });
  await withMail(async () => {
    const d = db();
    const res = await worker.fetch(post(good), { ASSETS, ADMIN_DB: d, CONTACT_ENDPOINT: 'https://script.google.com/test' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.equal(d.raw.prepare('SELECT COUNT(*) AS n FROM omdomen').get().n, 1);
  }, false);
});

test('kundsidornas omdömen hamnar inte i Nordvys kö', async () => {
  const d = db();
  const env = {
    ADMIN_DB: d,
    CONTACT_ENDPOINT: 'https://script.google.com/test',
    ASSETS: { fetch: async () => new Response('{"reviews":[]}', { headers: { 'content-type': 'application/json' } }) },
  };
  await withMail(async (sent) => {
    assert.equal((await worker.fetch(post({ ...good, site: 'matochmatt' }), env)).status, 200);
    assert.match(sent[0].message, /public\/kund\/matochmatt\/omdomen\.json/);
  });
  assert.equal(d.raw.prepare('SELECT COUNT(*) AS n FROM omdomen').get().n, 0);
});

test('mejlet för kundsidor är oförändrat', () => {
  const mail = reviewMail({ site: 'matochmatt', name: 'Anna', rating: 5, text: 'Bra bok med tydliga recept.' }, '2026-11-18');
  assert.match(mail.message, /Fråga kunden \(matochmatt\)/);
  assert.deepEqual(JSON.parse(mail.message.split('\n').at(-1)).namn, 'Anna');
});

/* ------------------------------------------------------------- godkännandet */

function admin(d, env = {}) {
  const e = { ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com', ADMIN_DB: d, ASSETS, ...env };
  return async (path, method = 'GET', data, url = HOST) => {
    const headers = data === undefined ? {} : { 'content-type': 'application/json', origin: url };
    const res = await worker.fetch(new Request(url + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) }), e);
    return { status: res.status, data: await res.json().catch(() => null) };
  };
}

test('adminsidan: listar kön och Godkänn visar omdömet på startsidan', async () => {
  const d = db();
  d.raw.exec("INSERT INTO omdomen (site, namn, betyg, text, datum, status, skapad) VALUES ('nordvy', 'Dora', 5, 'Väldigt bra jobbat av er.', '2026-12-14', 'vantar', '2026-12-14T09:00:00Z')");
  const call = admin(d);
  const list = await call('/api/admin/omdomen');
  assert.equal(list.status, 200);
  assert.equal(list.data.omdomen.length, 1);
  const id = list.data.omdomen[0].id;
  const ok = await call(`/api/admin/omdomen/${id}`, 'PATCH', { status: 'godkand' });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.omdome.status, 'godkand');
  assert.equal(ok.data.omdome.beslut_av, 'Testa');
  const data = await (await getApi({ ASSETS, ADMIN_DB: d })).json();
  assert.equal(data.reviews[0].namn, 'Dora');
  assert.equal((await call(`/api/admin/omdomen/${id}`, 'PATCH', { status: 'publicerad' })).status, 400);
  assert.equal((await call('/api/admin/omdomen/999', 'PATCH', { status: 'nekad' })).status, 404);
});

test('bara inloggade i teamet får ändra status: annan värd, okänd e-post, fel ursprung och POST utifrån stoppas', async () => {
  const d = db();
  d.raw.exec("INSERT INTO omdomen (site, namn, betyg, text, datum, status, skapad) VALUES ('nordvy', 'Erik', 1, 'Skräp som ska nekas.', '2026-12-14', 'vantar', '2026-12-14T09:00:00Z')");
  const status = () => d.raw.prepare('SELECT status FROM omdomen').get().status;
  // Förhandsvisning/workers.dev: adminsidan finns inte där.
  assert.equal((await admin(d)('/api/admin/omdomen/1', 'PATCH', { status: 'godkand' }, 'https://kund-x-nordvy.nordvyuf.workers.dev')).status, 404);
  // nordvyuf.se utan Access-JWT.
  assert.equal((await admin(d)('/api/admin/omdomen/1', 'PATCH', { status: 'godkand' }, 'https://nordvyuf.se')).status, 403);
  // Inloggad men inte i teamet.
  assert.equal((await admin(d, { ADMIN_DEV_EMAIL: 'okand@example.com' })('/api/admin/omdomen/1', 'PATCH', { status: 'godkand' })).status, 403);
  // Fel ursprung.
  const res = await worker.fetch(new Request(`${HOST}/api/admin/omdomen/1`, { method: 'PATCH', headers: { 'content-type': 'application/json', origin: 'https://evil.example' }, body: '{"status":"godkand"}' }), { ADMIN_DEV: '1', ADMIN_DB: d, ASSETS });
  assert.equal(res.status, 403);
  // Det publika API:t tar inte emot ändringar.
  assert.equal((await worker.fetch(new Request('https://nordvy.test/api/omdomen?site=nordvy', { method: 'POST', headers: { origin: 'https://nordvy.test' } }), { ASSETS, ADMIN_DB: d })).status, 404);
  assert.equal(status(), 'vantar');
});

test('adminsidan har menypunkten Omdömen och sidan finns', () => {
  const js = readFileSync(new URL('../public/admin/admin.js', import.meta.url), 'utf8');
  assert.match(js, /\['\/admin\/omdomen', 'Omdömen', 'omdomen'\]/);
  const html = readFileSync(new URL('../public/admin/omdomen.html', import.meta.url), 'utf8');
  assert.match(html, /<script type="module" src="\/admin\/omdomen\.js"><\/script>/);
  assert.doesNotMatch(html, /<script>(?!<\/script>)/);
});

/* ------------------------------------------------------------- Google */

const googleSvar = {
  rating: 5,
  userRatingCount: 2,
  reviews: [
    { name: 'places/TESTPLATS/reviews/aaa', rating: 5, text: { text: 'Great job (translated)' }, originalText: { text: 'Riktigt bra jobbat!' }, authorAttribution: { displayName: 'Test Testsson', uri: 'https://www.google.com/maps/contrib/1' }, publishTime: '2026-12-01T10:00:00Z', googleMapsUri: 'https://www.google.com/maps/reviews/test' },
    { name: 'places/TESTPLATS/reviews/bbb', rating: 4, authorAttribution: { displayName: 'Utan Text' }, publishTime: '2026-12-02T10:00:00Z' },
  ],
};

test('Google: utan nyckel händer ingenting och inget loggas', async () => {
  const logs = [];
  const warn = console.warn;
  console.warn = (...a) => logs.push(a);
  try {
    let called = false;
    const f = async () => ((called = true), Response.json({}));
    assert.deepEqual(await hamtaGoogle({ ADMIN_DB: db() }, new Date(), f), { ok: false, av: true });
    assert.deepEqual(await hamtaGoogle({ ADMIN_DB: db(), GOOGLE_PLACES_KEY: 'k' }, new Date(), f), { ok: false, av: true });
    assert.equal(called, false);
  } finally {
    console.warn = warn;
  }
  assert.equal(logs.length, 0);
});

test('Google: hämtar högst en gång per dygn, lägger nya som väntande och skapar inga dubbletter', async () => {
  const d = db();
  const anrop = [];
  const f = async (url, init) => (anrop.push({ url, init }), Response.json(googleSvar));
  const env = { ADMIN_DB: d, GOOGLE_PLACES_KEY: 'testnyckel', GOOGLE_PLACE_ID: 'ChIJ_testplats_123' };
  const dag1 = new Date('2026-12-15T08:00:00Z');
  assert.equal((await hamtaGoogle(env, dag1, f)).ok, true);
  assert.deepEqual(await hamtaGoogle(env, new Date('2026-12-15T20:00:00Z'), f), { ok: true, redan: true });
  assert.equal(anrop.length, 1);
  assert.match(anrop[0].url, /^https:\/\/places\.googleapis\.com\/v1\/places\/ChIJ_testplats_123/);
  assert.equal(anrop[0].init.headers['X-Goog-FieldMask'], 'reviews,rating,userRatingCount');
  const rows = d.raw.prepare('SELECT * FROM omdomen').all();
  assert.equal(rows.length, 1); // omdömet utan text hoppas över
  assert.equal(rows[0].kalla, 'google');
  assert.equal(rows[0].status, 'vantar');
  assert.equal(rows[0].text, 'Riktigt bra jobbat!');
  // Godkänt, sedan en ny dag: samma omdöme igen blir ingen dubblett och behåller sin status.
  d.raw.exec("UPDATE omdomen SET status = 'godkand'");
  await hamtaGoogle(env, new Date('2026-12-16T08:00:00Z'), f);
  assert.equal(anrop.length, 2);
  assert.equal(d.raw.prepare('SELECT COUNT(*) AS n FROM omdomen').get().n, 1);
  assert.equal(d.raw.prepare('SELECT status FROM omdomen').get().status, 'godkand');
  // Ändrad text på Google: tillbaka i kön.
  const andrat = { reviews: [{ ...googleSvar.reviews[0], originalText: { text: 'Ändrad text, nu sämre.' }, rating: 2 }] };
  await hamtaGoogle(env, new Date('2026-12-17T08:00:00Z'), async () => Response.json(andrat));
  assert.equal(d.raw.prepare('SELECT status FROM omdomen').get().status, 'vantar');
});

test('Google: ett godkänt Google-omdöme visas med länk till Google Maps och en notis om ordningen', async () => {
  const d = db();
  await hamtaGoogle({ ADMIN_DB: d, GOOGLE_PLACES_KEY: 'k', GOOGLE_PLACE_ID: 'ChIJ_testplats_123' }, new Date('2026-12-15T08:00:00Z'), async () => Response.json(googleSvar));
  d.raw.exec("UPDATE omdomen SET status = 'godkand'");
  const data = await (await getApi({ ASSETS, ADMIN_DB: d })).json();
  const g = data.reviews.find((r) => r.namn === 'Test Testsson');
  assert.equal(g.kalla, 'google');
  assert.equal(g.lank, 'https://www.google.com/maps/reviews/test');
  assert.match(data.notis, /Nyast först/);
});

test('Google: fel från Google eller trasig D1 kastar aldrig', async () => {
  const d = db();
  const warn = console.warn;
  console.warn = () => {};
  try {
    const env = { ADMIN_DB: d, GOOGLE_PLACES_KEY: 'k', GOOGLE_PLACE_ID: 'ChIJ_testplats_123' };
    assert.equal((await hamtaGoogle(env, new Date(), async () => new Response('nej', { status: 403 }))).ok, false);
    assert.equal((await hamtaGoogle({ ...env, ADMIN_DB: { prepare: () => { throw new Error('no such table'); } } }, new Date(), async () => Response.json({}))).ok, false);
  } finally {
    console.warn = warn;
  }
});

/* ------------------------------------------------------------- omdomen.js */

test('omdomen.js läser fortfarande det gamla formatet, och källan Google bara när den är satt', async () => {
  const { cleanReviews } = await import('../public/assets/omdomen.js');
  const gamla = [
    { namn: 'Anna', betyg: 5, text: 'Gammalt format utan källa.', datum: '2026-11-18' },
    { namn: 'Bo', betyg: 4, text: 'Äldre omdöme.', datum: '2026-11-01' },
    { namn: 'Fel', betyg: 9, text: 'Ogiltigt betyg visas inte.', datum: '2026-11-20' },
  ];
  const out = cleanReviews(gamla);
  assert.deepEqual(out.map((r) => r.namn), ['Anna', 'Bo']);
  assert.deepEqual(out[0], { namn: 'Anna', text: 'Gammalt format utan källa.', betyg: 5, datum: '2026-11-18', kalla: '', lank: '' });
  const g = cleanReviews([
    { namn: 'Viktor', betyg: 5, text: 'Fantastikst', datum: '2026-12-04', kalla: 'google' },
    { namn: 'Lur', betyg: 5, text: 'Länk till fel ställe.', datum: '2026-12-03', kalla: 'google', lank: 'https://evil.example/google.com' },
    { namn: 'Rätt', betyg: 5, text: 'Länk till Google Maps.', datum: '2026-12-02', kalla: 'google', lank: 'https://www.google.com/maps/reviews/x' },
    { namn: 'Ingen', betyg: 5, text: 'Okänd källa ignoreras.', datum: '2026-12-01', kalla: 'trustpilot' },
  ]);
  assert.deepEqual(g.map((r) => [r.kalla, r.lank]), [['google', ''], ['google', ''], ['google', 'https://www.google.com/maps/reviews/x'], ['', '']]);
  assert.equal(cleanReviews(JSON.parse(FIL).reviews).length, 3);
});
