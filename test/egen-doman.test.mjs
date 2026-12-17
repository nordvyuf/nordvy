// Tester för kundens egen domän (Bas och Premium), till exempel gamlamejeriet.se.
// En påhittad kund läggs in i SUBDOMAINS under testet och tas bort efteråt.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { SUBDOMAINS } from '../src/worker.js';

function makeEnv() {
  const asked = [];
  const page = '<!doctype html><link rel="canonical" href="__ORIGIN__/kund/exempel/"><meta property="og:image" content="__ORIGIN__/kund/exempel/dela.png">Exempelbageriet';
  const env = {
    SITE_URL: 'https://nordvyuf.se',
    ASSETS: {
      fetch: async (req) => {
        const path = new URL(req.url).pathname;
        asked.push(path);
        if (path === '/kund/exempel/') return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } });
        if (path === '/kund/exempel/meny/') return new Response('<!doctype html>Meny', { headers: { 'content-type': 'text/html; charset=utf-8' } });
        if (path === '/assets/kund/rorelse.css') return new Response('a{}', { headers: { 'content-type': 'text/css' } });
        return new Response('<!doctype html>Sidan finns inte', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
      },
    },
  };
  return { env, asked };
}
const get = (url, env) => worker.fetch(new Request(url), env);

async function medKund(live, fn) {
  SUBDOMAINS.exempel = { dir: 'exempel', live, domain: 'exempelbageriet.se' };
  try {
    await fn();
  } finally {
    delete SUBDOMAINS.exempel;
  }
}

test('egen domän visar kundens sida utan att byta adress, med CSP, och filerna laddas', async () => {
  await medKund(false, async () => {
    const { env, asked } = makeEnv();
    const res = await get('https://exempelbageriet.se/', env);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /Exempelbageriet/);
    assert.match(res.headers.get('content-security-policy') || '', /script-src 'self'/);
    assert.equal((await get('https://exempelbageriet.se/meny/', env)).status, 200);
    assert.equal((await get('https://exempelbageriet.se/assets/kund/rorelse.css', env)).status, 200);
    assert.deepEqual(asked, ['/kund/exempel/', '/kund/exempel/meny/', '/assets/kund/rorelse.css']);
    const robots = await (await get('https://exempelbageriet.se/robots.txt', env)).text();
    assert.match(robots, /Sitemap: https:\/\/exempelbageriet\.se\/sitemap\.xml/);
  });
});

test('www på den egna domänen skickas till domänen utan www', async () => {
  await medKund(false, async () => {
    const res = await get('https://www.exempelbageriet.se/meny/?a=1', makeEnv().env);
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('location'), 'https://exempelbageriet.se/meny/?a=1');
  });
});

test('avtalssidan och andra kunders sidor finns inte på kundens domän', async () => {
  await medKund(false, async () => {
    const { env } = makeEnv();
    const avtal = await get('https://exempelbageriet.se/avtal/0123456789abcdef0123456789abcdef', env);
    assert.notEqual(avtal.status, 200);
    const annan = await get('https://exempelbageriet.se/kund/reboard/', env);
    assert.equal(annan.status, 302);
    assert.equal(annan.headers.get('location'), 'https://exempelbageriet.se/');
  });
});

test('innan live: underadressen fungerar och canonical är som förut', async () => {
  await medKund(false, async () => {
    const { env } = makeEnv();
    const res = await get('https://exempel.nordvyuf.se/', env);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /href="https:\/\/nordvyuf\.se\/kund\/exempel\/"/);
  });
});

test('när live: den egna domänen är huvudadressen, och underadressen och nordvyuf.se skickas dit', async () => {
  await medKund(true, async () => {
    const { env } = makeEnv();
    const html = await (await get('https://exempelbageriet.se/', env)).text();
    assert.match(html, /rel="canonical" href="https:\/\/exempelbageriet\.se\/"/);
    assert.match(html, /content="https:\/\/exempelbageriet\.se\/dela\.png"/);
    const sub = await get('https://exempel.nordvyuf.se/meny/', env);
    assert.equal(sub.status, 301);
    assert.equal(sub.headers.get('location'), 'https://exempelbageriet.se/meny/');
    const gammal = await get('https://nordvyuf.se/kund/exempel/', env);
    assert.equal(gammal.status, 301);
    assert.equal(gammal.headers.get('location'), 'https://exempelbageriet.se/');
  });
});

test('okända domäner påverkas inte', async () => {
  const res = await get('https://nordvyuf.se/', makeEnv().env);
  assert.notEqual(res.status, 301);
});
