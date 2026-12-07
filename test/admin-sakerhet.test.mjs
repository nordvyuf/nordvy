// Säkerhetstester för adminsidan: värdkontroll, JWT från Cloudflare Access och team-uppslag.
// Nycklarna skapas här i testet. Inga riktiga nycklar, adresser eller AUD-värden.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { resetCertCache, isAdminPath } from '../src/admin/auth.js';
import { sqliteD1 as testD1 } from '../scripts/sqlite-d1.mjs';

const TEAM = 'testteam.cloudflareaccess.com';
const AUD = 'test-aud-0000';
const INGEST_ID = 'test-client-id.access';
const KID = 'test-kid-1';

const algo = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
const good = await crypto.subtle.generateKey(algo, true, ['sign', 'verify']);
const evil = await crypto.subtle.generateKey(algo, true, ['sign', 'verify']);
const jwk = await crypto.subtle.exportKey('jwk', good.publicKey);

const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
async function sign(claims, { key = good.privateKey, kid = KID, alg = 'RS256' } = {}) {
  const head = b64url(Buffer.from(JSON.stringify({ alg, kid, typ: 'JWT' })));
  const body = b64url(Buffer.from(JSON.stringify(claims)));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, Buffer.from(`${head}.${body}`));
  return `${head}.${body}.${b64url(new Uint8Array(sig))}`;
}
const now = () => Math.floor(Date.now() / 1000);
const userClaims = (extra = {}) => ({ aud: [AUD], iss: `https://${TEAM}`, email: 'test@example.com', iat: now(), nbf: now(), exp: now() + 600, ...extra });
const serviceClaims = (extra = {}) => ({ aud: [AUD], iss: `https://${TEAM}`, common_name: INGEST_ID, sub: '', iat: now(), nbf: now(), exp: now() + 600, ...extra });

// Låtsas-Access: svarar med testnyckeln på certs-adressen och räknar anropen.
let certCalls = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = async (input) => {
  const url = String(input?.url || input);
  if (url === `https://${TEAM}/cdn-cgi/access/certs`) {
    certCalls += 1;
    return new Response(JSON.stringify({ keys: [{ ...jwk, kid: KID, alg: 'RS256', use: 'sig' }] }), { headers: { 'content-type': 'application/json' } });
  }
  return realFetch(input);
};
test.after(() => {
  globalThis.fetch = realFetch;
});

function makeEnv(extra = {}) {
  const db = testD1();
  db.raw.exec("INSERT INTO team (email, namn, aktiv) VALUES ('test@example.com', 'Testa', 1), ('slutat@example.com', 'Gammal', 0)");
  return {
    ACCESS_TEAM_DOMAIN: TEAM,
    ACCESS_AUD: AUD,
    INGEST_CLIENT_ID: INGEST_ID,
    ADMIN_DB: db,
    ASSETS: {
      fetch: async (req) => {
        const path = new URL(req.url).pathname;
        if (path === '/admin/' || path === '/admin/index.html') return new Response('<!doctype html><title>Admin</title>Idag', { headers: { 'content-type': 'text/html; charset=utf-8' } });
        return new Response('<!doctype html>Sidan finns inte', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
      },
    },
    ...extra,
  };
}

async function call(path, { token, host = 'https://nordvyuf.se', method = 'GET', headers = {}, body, env = makeEnv() } = {}) {
  const h = { ...headers };
  if (token) h['cf-access-jwt-assertion'] = token;
  return worker.fetch(new Request(host + path, { method, headers: h, body }), env);
}

test('rätt JWT och e-post i team → 200, med no-store, noindex och CSP', async () => {
  const res = await call('/api/admin/me', { token: await sign(userClaims()) });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { email: 'test@example.com', namn: 'Testa' });
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.match(res.headers.get('x-robots-tag'), /noindex/);
  assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
});

test('rätt JWT → adminsidan (HTML) visas', async () => {
  const res = await call('/admin/', { token: await sign(userClaims()) });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Idag/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
});

test('e-posten jämförs utan hänsyn till stora bokstäver', async () => {
  const res = await call('/api/admin/me', { token: await sign(userClaims({ email: 'Test@Example.com' })) });
  assert.equal(res.status, 200);
});

test('inget JWT → 403, både sida och API', async () => {
  assert.equal((await call('/api/admin/me')).status, 403);
  assert.equal((await call('/admin/')).status, 403);
  const res = await call('/api/admin/me');
  assert.ok((await res.json()).error);
});

test('fel aud → 403', async () => {
  assert.equal((await call('/api/admin/me', { token: await sign(userClaims({ aud: ['nagon-annan-aud'] })) })).status, 403);
});

test('fel iss → 403', async () => {
  assert.equal((await call('/api/admin/me', { token: await sign(userClaims({ iss: 'https://annat.cloudflareaccess.com' })) })).status, 403);
});

test('utgånget JWT → 403', async () => {
  assert.equal((await call('/api/admin/me', { token: await sign(userClaims({ exp: now() - 5 })) })).status, 403);
});

test('JWT som inte gäller än (nbf) → 403', async () => {
  assert.equal((await call('/api/admin/me', { token: await sign(userClaims({ nbf: now() + 3600 })) })).status, 403);
});

test('JWT utan exp → 403', async () => {
  const claims = userClaims();
  delete claims.exp;
  assert.equal((await call('/api/admin/me', { token: await sign(claims) })).status, 403);
});

test('fel signatur (annan nyckel, samma kid) → 403', async () => {
  assert.equal((await call('/api/admin/me', { token: await sign(userClaims(), { key: evil.privateKey }) })).status, 403);
});

test('ändrad payload efter signering → 403', async () => {
  const token = await sign(userClaims({ email: 'okand@example.com' }));
  const [h, , s] = token.split('.');
  const forged = `${h}.${b64url(Buffer.from(JSON.stringify(userClaims())))}.${s}`;
  assert.equal((await call('/api/admin/me', { token: forged })).status, 403);
});

test('alg none eller HS256 → 403', async () => {
  const head = b64url(Buffer.from(JSON.stringify({ alg: 'none', kid: KID })));
  const body = b64url(Buffer.from(JSON.stringify(userClaims())));
  assert.equal((await call('/api/admin/me', { token: `${head}.${body}.` })).status, 403);
  assert.equal((await call('/api/admin/me', { token: await sign(userClaims(), { alg: 'HS256' }) })).status, 403);
});

test('okänt kid → 403', async () => {
  assert.equal((await call('/api/admin/me', { token: await sign(userClaims(), { kid: 'okand' }) })).status, 403);
});

test('okänd e-post → 403', async () => {
  assert.equal((await call('/api/admin/me', { token: await sign(userClaims({ email: 'okand@example.com' })) })).status, 403);
});

test('inaktiv teammedlem → 403', async () => {
  assert.equal((await call('/api/admin/me', { token: await sign(userClaims({ email: 'slutat@example.com' })) })).status, 403);
});

test('cookies och andra rubriker ger ingen identitet', async () => {
  const token = await sign(userClaims());
  const res = await call('/api/admin/me', { headers: { cookie: `CF_Authorization=${token}`, 'cf-access-authenticated-user-email': 'test@example.com' } });
  assert.equal(res.status, 403);
});

test('saknade hemligheter → 403 (stängt, inte öppet)', async () => {
  const token = await sign(userClaims());
  assert.equal((await call('/api/admin/me', { token, env: makeEnv({ ACCESS_AUD: '' }) })).status, 403);
  assert.equal((await call('/api/admin/me', { token, env: makeEnv({ ACCESS_TEAM_DOMAIN: undefined }) })).status, 403);
});

test('workers.dev-värden → 404, även med rätt JWT', async () => {
  const token = await sign(userClaims());
  for (const path of ['/admin/', '/admin', '/api/admin/me']) {
    const res = await call(path, { token, host: 'https://nordvy.nordvyuf.workers.dev' });
    assert.equal(res.status, 404, path);
    assert.equal(res.headers.get('cache-control'), 'no-store');
  }
});

test('förhandsvisningens värd → 404', async () => {
  const token = await sign(userClaims());
  for (const path of ['/admin/', '/api/admin/me', '/api/admin/ingest/morning']) {
    assert.equal((await call(path, { token, host: 'https://admin-dashboard-nordvy.nordvyuf.workers.dev' })).status, 404, path);
  }
});

test('www och kundernas underadresser → 404', async () => {
  const token = await sign(userClaims());
  for (const host of ['https://www.nordvyuf.se', 'https://reboard.nordvyuf.se', 'https://nordvyuf.se.example.com']) {
    assert.equal((await call('/api/admin/me', { token, host })).status, 404, host);
    assert.equal((await call('/admin/', { token, host })).status, 404, host);
  }
});

test('localhost utan ADMIN_DEV → 404, med ADMIN_DEV=1 → inloggad som utvecklaren', async () => {
  assert.equal((await call('/api/admin/me', { host: 'http://localhost:8787' })).status, 404);
  const env = makeEnv({ ADMIN_DEV: '1', ADMIN_DEV_EMAIL: 'test@example.com' });
  const res = await call('/api/admin/me', { host: 'http://localhost:8787', env });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).namn, 'Testa');
  // ADMIN_DEV hjälper inte på andra värdar.
  assert.equal((await call('/api/admin/me', { host: 'https://nordvy.nordvyuf.workers.dev', env })).status, 404);
});

test('kodade och konstiga sökvägar fångas också', async () => {
  for (const p of ['/%61dmin/', '/ADMIN/', '//admin/', '/api/%61dmin/me', '/admin.html', '/api//admin/me']) assert.ok(isAdminPath(p), p);
  for (const p of ['/', '/administration-av-hemsida', '/kund/admin', '/api/contact']) assert.ok(!isAdminPath(p), p);
  assert.equal((await call('/%61dmin/', { host: 'https://nordvy.nordvyuf.workers.dev' })).status, 404);
  assert.equal((await call('/%61dmin/')).status, 403);
});

test('service token mot vanliga API:t → 403', async () => {
  const token = await sign(serviceClaims());
  assert.equal((await call('/api/admin/me', { token })).status, 403);
  assert.equal((await call('/admin/', { token })).status, 403);
});

test('service token med fel client id → 403 även på ingest', async () => {
  const token = await sign(serviceClaims({ common_name: 'nagon-annan.access' }));
  const res = await call('/api/admin/ingest/morning', { token, method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(res.status, 403);
});

test('service token med rätt client id kommer förbi inloggningen på ingest', async () => {
  const token = await sign(serviceClaims());
  const res = await call('/api/admin/ingest/morning', { token, method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.notEqual(res.status, 403);
  assert.notEqual(res.status, 404);
});

test('teammedlem får inte anropa ingest → 403', async () => {
  const token = await sign(userClaims());
  const res = await call('/api/admin/ingest/morning', { token, method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://nordvyuf.se' }, body: '{}' });
  assert.equal(res.status, 403);
});

test('ändringar kräver Origin https://nordvyuf.se och JSON', async () => {
  const token = await sign(userClaims());
  const post = (headers) => call('/api/admin/me', { token, method: 'POST', headers, body: '{}' });
  assert.equal((await post({ 'content-type': 'application/json' })).status, 403);
  assert.equal((await post({ 'content-type': 'application/json', origin: 'https://evil.example.com' })).status, 403);
  assert.equal((await post({ 'content-type': 'text/plain', origin: 'https://nordvyuf.se' })).status, 415);
  assert.equal((await post({ 'content-type': 'application/json', origin: 'https://nordvyuf.se' })).status, 404); // rätt, men /me tar inte POST
});

test('rate limiting nycklas på e-posten', async () => {
  const keys = [];
  const env = makeEnv({ RATE_LIMITER: { limit: async ({ key }) => (keys.push(key), { success: false }) } });
  const res = await call('/api/admin/me', { token: await sign(userClaims()), env });
  assert.equal(res.status, 429);
  assert.deepEqual(keys, ['admin:test@example.com']);
});

test('nycklarna hämtas en gång och cachas', async () => {
  resetCertCache();
  certCalls = 0;
  const token = await sign(userClaims());
  await call('/api/admin/me', { token });
  await call('/api/admin/me', { token });
  await call('/api/admin/me', { token });
  assert.equal(certCalls, 1);
});

test('robots.txt stänger /admin/ och sitemap nämner inte admin', async () => {
  const env = makeEnv({ SITE_URL: 'https://nordvyuf.se' });
  const robots = await (await call('/robots.txt', { env })).text();
  assert.match(robots, /Disallow: \/admin\//);
  const map = await (await call('/sitemap.xml', { env })).text();
  assert.doesNotMatch(map, /admin/);
});
