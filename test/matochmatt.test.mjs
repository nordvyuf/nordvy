// Tester för Mät & Mätt UF: konton, inloggning, adminsidan och den låsta online-kokboken.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { minnesKV } from '../src/matochmatt.js';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';

const BAS = 'https://kund-matochmatt-nordvy.nordvyuf.workers.dev';
const ADMIN = 'test-admin-losen';

function miljo(extra = {}) {
  return { ASSETS: { fetch: async () => new Response('x') }, MATOCHMATT: minnesKV(), MATOCHMATT_DB: sqliteD1(), MATOCHMATT_ADMIN: ADMIN, MATOCHMATT_SWISH: '123 456 78 90', ...extra };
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
  const godkann = await admin.anrop('admin/godkann', { epost: 'anna@example.com', godkand: true });
  assert.equal(godkann.status, 200);
  assert.equal(godkann.data.konto.status, 'godkand');
  // Listan visar godkännandet direkt, utan att sidan behöver laddas om.
  assert.equal((await admin.anrop('admin/konton')).data.konton[0].status, 'godkand');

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
  const sparat = JSON.stringify([...env.MATOCHMATT._data.values(), env.MATOCHMATT_DB.raw.prepare('SELECT * FROM mm_konton').all()]);
  assert.match(sparat, /anna@example\.com/);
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
  const utan = await besokare(miljo({ MATOCHMATT_DB: undefined })).anrop('jag');
  assert.equal(utan.status, 503);
  assert.equal(utan.data.error, 'inte_kopplad');
});

test('konton och inloggningar från tiden före D1 (i KV) flyttas över, och ingen loggas ut', async () => {
  // Bygg ett konto och en inloggning i KV så som den gamla versionen sparade dem.
  const gammal = miljo();
  await besokare(gammal).anrop('registrera', ny);
  const rad = gammal.MATOCHMATT_DB.raw.prepare('SELECT * FROM mm_konton').get();
  const kv = minnesKV();
  await kv.put('konto:anna@example.com', JSON.stringify({ ...rad, status: 'godkand' }), { metadata: { namn: rad.namn, status: 'godkand', skapad: rad.skapad } });
  await kv.put('konto:sen@example.com', JSON.stringify({ ...rad, epost: 'sen@example.com', namn: 'Sen' }));
  const token = 'g'.repeat(43);
  await kv.put(`session:${token}`, JSON.stringify({ epost: 'anna@example.com' }));
  await kv.put('bok', JSON.stringify({ recept: [{ id: 'x', namn: 'Från KV' }] }));

  const env = miljo({ MATOCHMATT: kv });
  const kund = besokare(env);
  kund.kakor.mm_kund = token;
  const bok = await kund.anrop('bok');
  assert.equal(bok.status, 200, 'den gamla inloggningen fungerar och kontot är fortfarande godkänt');
  assert.equal(bok.data.bok.recept[0].namn, 'Från KV');

  const admin = besokare(env);
  await admin.anrop('admin/logga-in', { losen: ADMIN });
  const lista = (await admin.anrop('admin/konton')).data.konton;
  assert.deepEqual(lista.map((k) => [k.epost, k.status]), [['sen@example.com', 'vantar'], ['anna@example.com', 'godkand']]);
  assert.equal((await besokare(env).anrop('logga-in', { epost: 'anna@example.com', losen: 'langtlosen1' })).status, 200);

  // Ett konto som bara hann sparas i KV efter flytten hämtas in när personen loggar in.
  await kv.put('konto:efter@example.com', JSON.stringify({ ...rad, epost: 'efter@example.com', namn: 'Efter' }));
  assert.equal((await besokare(env).anrop('logga-in', { epost: 'efter@example.com', losen: 'langtlosen1' })).status, 200);
  assert.equal((await admin.anrop('admin/konton')).data.konton.length, 3);

  // Ett borttaget konto kommer inte tillbaka från KV.
  await admin.anrop('admin/ta-bort', { epost: 'sen@example.com' });
  assert.equal((await besokare(env).anrop('logga-in', { epost: 'sen@example.com', losen: 'langtlosen1' })).status, 401);
});

test('inloggad admin stoppas inte av spärren, även när köparna på samma nät har använt upp den', async () => {
  const env = miljo();
  await besokare(env).anrop('registrera', ny);
  const admin = besokare(env);
  await admin.anrop('admin/logga-in', { losen: ADMIN });
  env.RATE_LIMITER = { limit: async () => ({ success: false }) }; // spärren är full för den här IP:n
  assert.equal((await besokare(env).anrop('registrera', { ...ny, epost: 'b@example.com' })).status, 429);
  assert.equal((await admin.anrop('admin/godkann', { epost: 'anna@example.com', godkand: true })).status, 200);
  assert.equal((await besokare(env).anrop('admin/logga-in', { losen: ADMIN })).status, 429, 'lösenordsförsöken är fortfarande spärrade');
});

test('nytt lösenord loggar ut andra inloggningar på kontot', async () => {
  const env = miljo();
  const forsta = besokare(env);
  await forsta.anrop('registrera', ny);
  const admin = besokare(env);
  await admin.anrop('admin/logga-in', { losen: ADMIN });
  const { data } = await admin.anrop('admin/aterstall', { epost: 'anna@example.com' });
  const kod = new URL(data.lank, BAS).searchParams.get('aterstall');
  const andra = besokare(env);
  assert.equal((await andra.anrop('aterstall', { kod, losen: 'nyttlosen22' })).status, 200);
  assert.equal((await andra.anrop('jag')).data.inloggad, true);
  assert.equal((await forsta.anrop('jag')).data.inloggad, false);
});
