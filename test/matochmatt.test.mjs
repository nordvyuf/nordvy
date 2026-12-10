// Tester för Mät & Mätt UF: konton, inloggning, adminsidan och den låsta online-kokboken.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { minnesKV } from '../src/matochmatt.js';

const BAS = 'https://kund-matochmatt-nordvy.nordvyuf.workers.dev';
const ADMIN = 'test-admin-losen';

function miljo(extra = {}) {
  return { ASSETS: { fetch: async () => new Response('x') }, MATOCHMATT: minnesKV(), MATOCHMATT_ADMIN: ADMIN, MATOCHMATT_SWISH: '123 456 78 90', ...extra };
}

// En liten webbläsare som kommer ihåg kakorna mellan anropen.
function besokare(env) {
  const kakor = {};
  return {
    kakor,
    async anrop(vag, data, { metod = data ? 'POST' : 'GET', origin = BAS } = {}) {
      const headers = { cookie: Object.entries(kakor).map(([k, v]) => `${k}=${v}`).join('; ') };
      if (metod === 'POST') { headers['content-type'] = 'application/json'; headers.origin = origin; }
      const svar = await worker.fetch(new Request(`${BAS}/api/matochmatt/${vag}`, { method: metod, headers, body: data ? JSON.stringify(data) : undefined }), env);
      for (const rad of svar.headers.getSetCookie?.() || []) {
        const [par] = rad.split(';');
        const [namn, varde] = par.split('=');
        if (/Max-Age=0/.test(rad)) delete kakor[namn]; else kakor[namn] = varde;
      }
      return { status: svar.status, data: await svar.json(), svar };
    },
  };
}

const ny = { namn: 'Anna Test', epost: 'Anna@Example.com', losen: 'langtlosen1', samtycke: true };

test('skapa konto, vänta på godkännande, och se boken när admin har godkänt', async () => {
  const env = miljo();
  const kund = besokare(env);
  const skapa = await kund.anrop('registrera', ny);
  assert.equal(skapa.status, 200);
  assert.deepEqual(skapa.data.konto, { namn: 'Anna Test', epost: 'anna@example.com', status: 'vantar' });
  const kaka = skapa.svar.headers.getSetCookie()[0];
  assert.match(kaka, /^mm_kund=/);
  assert.match(kaka, /HttpOnly/);
  assert.match(kaka, /Secure/);
  assert.match(kaka, /SameSite=Lax/);

  assert.equal((await kund.anrop('jag')).data.konto.status, 'vantar');
  const lasta = await kund.anrop('bok');
  assert.equal(lasta.status, 403);
  assert.equal(lasta.data.error, 'vantar_pa_betalning');

  const admin = besokare(env);
  assert.equal((await admin.anrop('admin/logga-in', { losen: ADMIN })).status, 200);
  const lista = await admin.anrop('admin/konton');
  assert.equal(lista.data.konton.length, 1);
  assert.equal(lista.data.konton[0].epost, 'anna@example.com');
  assert.equal(lista.data.konton[0].status, 'vantar');
  assert.equal((await admin.anrop('admin/godkann', { epost: 'anna@example.com', godkand: true })).status, 200);

  const bok = await kund.anrop('bok');
  assert.equal(bok.status, 200);
  assert.ok(bok.data.bok.recept.length >= 1);
  assert.equal(bok.data.bok.recept[0].namn, 'Saffranspasta med räkor');
  assert.equal(bok.svar.headers.get('cache-control'), 'no-store');

  // Godkännandet kan tas tillbaka.
  await admin.anrop('admin/godkann', { epost: 'anna@example.com', godkand: false });
  assert.equal((await kund.anrop('bok')).status, 403);
});

test('lösenordet sparas aldrig i klartext', async () => {
  const env = miljo();
  await besokare(env).anrop('registrera', ny);
  const sparat = JSON.stringify([...env.MATOCHMATT._data.values()]);
  assert.doesNotMatch(sparat, /langtlosen1/);
});

test('inloggning: rätt lösenord släpper in, fel lösenord och okänd e-post ger samma fel', async () => {
  const env = miljo();
  await besokare(env).anrop('registrera', ny);
  const kund = besokare(env);
  const fel = await kund.anrop('logga-in', { epost: 'anna@example.com', losen: 'fel-losen-1' });
  const okand = await kund.anrop('logga-in', { epost: 'ingen@example.com', losen: 'langtlosen1' });
  assert.equal(fel.status, 401);
  assert.equal(okand.status, 401);
  assert.equal(fel.data.error, okand.data.error);
  assert.equal((await kund.anrop('jag')).data.inloggad, false);
  const ratt = await kund.anrop('logga-in', { epost: ' ANNA@example.com ', losen: 'langtlosen1' });
  assert.equal(ratt.status, 200);
  assert.equal((await kund.anrop('jag')).data.inloggad, true);
  await kund.anrop('logga-ut', {});
  assert.equal((await kund.anrop('jag')).data.inloggad, false);
});

test('registreringen kontrollerar uppgifterna', async () => {
  const env = miljo();
  const kund = besokare(env);
  const fall = [
    [{ namn: '' }, 'ogiltigt_namn'],
    [{ epost: 'inte-en-adress' }, 'ogiltig_epost'],
    [{ losen: 'kort' }, 'for_kort_losen'],
    [{ samtycke: false }, 'samtycke_kravs'],
    [{ samtycke: 'true' }, 'samtycke_kravs'],
  ];
  for (const [andring, fel] of fall) {
    const r = await kund.anrop('registrera', { ...ny, ...andring });
    assert.equal(r.status, 400, JSON.stringify(andring));
    assert.equal(r.data.error, fel, JSON.stringify(andring));
  }
  assert.equal((await kund.anrop('registrera', ny)).status, 200);
  const igen = await besokare(env).anrop('registrera', { ...ny, epost: 'anna@EXAMPLE.com' });
  assert.equal(igen.status, 409);
  assert.equal(igen.data.error, 'finns_redan');
});

test('adminsidan kräver lösenordet, och utan hemlighet går den inte att använda', async () => {
  const env = miljo();
  const gast = besokare(env);
  assert.equal((await gast.anrop('admin/konton')).status, 401);
  assert.equal((await gast.anrop('admin/logga-in', { losen: 'gissning' })).status, 401);
  assert.equal((await gast.anrop('admin/godkann', { epost: 'a@b.se', godkand: true })).status, 401);
  // En kund som är inloggad är inte admin.
  const kund = besokare(env);
  await kund.anrop('registrera', ny);
  assert.equal((await kund.anrop('admin/konton')).status, 401);

  const utan = besokare(miljo({ MATOCHMATT_ADMIN: undefined }));
  const r = await utan.anrop('admin/logga-in', { losen: '' });
  assert.equal(r.status, 503);
  assert.equal(r.data.error, 'admin_saknas');
});

test('nytt lösenord via en länk från adminsidan', async () => {
  const env = miljo();
  await besokare(env).anrop('registrera', ny);
  const admin = besokare(env);
  await admin.anrop('admin/logga-in', { losen: ADMIN });
  const { data } = await admin.anrop('admin/aterstall', { epost: 'anna@example.com' });
  const kod = new URL(data.lank, BAS).searchParams.get('aterstall');
  assert.ok(kod && kod.length > 20);
  const kund = besokare(env);
  assert.equal((await kund.anrop('aterstall', { kod, losen: 'nyttlosen22' })).status, 200);
  assert.equal((await kund.anrop('aterstall', { kod, losen: 'nyttlosen33' })).status, 400, 'länken går bara att använda en gång');
  assert.equal((await besokare(env).anrop('logga-in', { epost: 'anna@example.com', losen: 'nyttlosen22' })).status, 200);
  assert.equal((await besokare(env).anrop('logga-in', { epost: 'anna@example.com', losen: 'langtlosen1' })).status, 401);
});

test('admin kan ta bort ett konto, och då slutar inloggningen fungera', async () => {
  const env = miljo();
  const kund = besokare(env);
  await kund.anrop('registrera', ny);
  const admin = besokare(env);
  await admin.anrop('admin/logga-in', { losen: ADMIN });
  assert.equal((await admin.anrop('admin/ta-bort', { epost: 'anna@example.com' })).status, 200);
  assert.equal((await admin.anrop('admin/konton')).data.konton.length, 0);
  assert.equal((await kund.anrop('jag')).data.inloggad, false);
});

test('utan Swish-nummer går det ändå att köpa (Swish-koden på mässan)', async () => {
  const env = miljo({ MATOCHMATT_SWISH: '' });
  const r = await besokare(env).anrop('registrera', ny);
  assert.equal(r.status, 200);
  const jag = await besokare(env).anrop('jag');
  assert.equal(jag.data.kop, true);
  assert.equal(jag.data.swish, '');
});

test('med MATOCHMATT_KOP = pausat är köpet pausat, men inloggningen fungerar', async () => {
  const env = miljo();
  await besokare(env).anrop('registrera', ny);
  const pausad = { ...env, MATOCHMATT_KOP: 'pausat' };
  const r = await besokare(pausad).anrop('registrera', { ...ny, epost: 'ny@example.com' });
  assert.equal(r.status, 503);
  assert.equal(r.data.error, 'kop_pausat');
  const jag = await besokare(pausad).anrop('jag');
  assert.equal(jag.data.kop, false);
  assert.equal((await besokare(pausad).anrop('logga-in', { epost: 'anna@example.com', losen: 'langtlosen1' })).status, 200);
  assert.equal((await besokare(env).anrop('jag')).data.swish, '123 456 78 90');
});

test('anrop från en annan sajt nekas, och utan lagring säger API:et att det inte är kopplat', async () => {
  const env = miljo();
  const r = await besokare(env).anrop('registrera', ny, { origin: 'https://ond.example' });
  assert.equal(r.status, 403);
  const utan = await besokare(miljo({ MATOCHMATT: undefined })).anrop('jag');
  assert.equal(utan.status, 503);
  assert.equal(utan.data.error, 'inte_kopplad');
});
