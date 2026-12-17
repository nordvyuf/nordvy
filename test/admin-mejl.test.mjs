// Tester för utskicket via Resend, med en låtsas-fetch. Inga riktiga mejl skickas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { skickaResend } from '../src/admin/mejl.js';

const env = { RESEND_API_KEY: 're_test', MAIL_FROM: 'Nordvy UF <hej@example.com>', MAIL_REPLY_TO: 'svar@example.com' };
const msg = { till: 'kund@example.com', amne: 'Hej', text: 'Text', nyckel: 'nordvy-1-tack-intervju' };

test('skickar rätt anrop till Resend', async () => {
  const anrop = [];
  const fake = async (url, init) => {
    anrop.push({ url, init });
    return new Response(JSON.stringify({ id: 'abc123' }), { status: 200 });
  };
  const r = await skickaResend(env, msg, fake);
  assert.deepEqual(r, { ok: true, id: 'abc123' });
  assert.equal(anrop[0].url, 'https://api.resend.com/emails');
  assert.equal(anrop[0].init.headers.authorization, 'Bearer re_test');
  assert.equal(anrop[0].init.headers['idempotency-key'], 'nordvy-1-tack-intervju');
  const body = JSON.parse(anrop[0].init.body);
  assert.deepEqual(body, { from: 'Nordvy UF <hej@example.com>', to: ['kund@example.com'], reply_to: 'svar@example.com', subject: 'Hej', text: 'Text' });
});

test('utan nyckel skickas inget', async () => {
  let anropad = false;
  const r = await skickaResend({ MAIL_FROM: 'x' }, msg, async () => {
    anropad = true;
    return new Response('{}');
  });
  assert.deepEqual(r, { ok: false, error: 'not_configured' });
  assert.equal(anropad, false);
});

test('fel från Resend och nätfel blir ok: false', async () => {
  const r1 = await skickaResend(env, msg, async () => new Response(JSON.stringify({ message: 'Domain not verified' }), { status: 403 }));
  assert.equal(r1.ok, false);
  assert.match(r1.error, /403.*Domain not verified/);
  const r2 = await skickaResend(env, msg, async () => {
    throw new Error('nätet är nere');
  });
  assert.equal(r2.ok, false);
  assert.match(r2.error, /nätet är nere/);
});

test('skickaResend: bilagor skickas som attachments', async () => {
  let skickat;
  const fetchImpl = async (url, init) => {
    skickat = JSON.parse(init.body);
    return new Response(JSON.stringify({ id: 'r1' }));
  };
  const env = { RESEND_API_KEY: 're_test', MAIL_FROM: 'Nordvy UF <hej@example.com>' };
  const r = await skickaResend(env, { till: 'anna@example.com', amne: 'Faktura', text: 'Hej', nyckel: 'k1', bilagor: [{ filnamn: 'NV-1001.pdf', innehall: 'JVBERi0=' }] }, fetchImpl);
  assert.equal(r.ok, true);
  assert.deepEqual(skickat.attachments, [{ filename: 'NV-1001.pdf', content: 'JVBERi0=' }]);
  await skickaResend(env, { till: 'anna@example.com', amne: 'Hej', text: 'Hej', nyckel: 'k2' }, fetchImpl);
  assert.equal(skickat.attachments, undefined, 'inga bilagor, ingen attachments-nyckel');
});
