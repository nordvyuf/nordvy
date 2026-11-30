// Personas för självintervjun: osäker, uttråkad, otrevlig, nonsens, engelska, långa svar och svar med flera fält.
// Testen kör applyTurn (appens regler) utan AI, alltså det sämsta läget: AI:n kan bara göra det bättre.
// Kör med: npm test
import test from 'node:test';
import assert from 'node:assert/strict';

import { applyTurn, kindOf, isNonsense, isVagueGoal } from '../src/interview.js';
import { recommendPackage, typeFromText, priceExample, questionFor, isUnsure } from '../public/assets/shared/brief.js';
import { sheetModel } from '../public/assets/projektblad.js';
import worker from '../src/worker.js';

// Ett steg som klienten gör det: askCount räknas upp när samma fält frågas igen.
function step(st, message, ai = null) {
  const r = applyTurn({ brief: st.brief, issues: st.issues, asked: st.asked, askCount: st.askCount, message }, ai);
  const same = r.asked[0] && r.asked[0] === st.asked[0] && !r.brief[st.asked[0]];
  return { brief: r.brief, issues: r.issues, asked: r.asked, askCount: same ? st.askCount + 1 : 1, r };
}
const start = (asked, brief = {}) => ({ brief, issues: [], asked: [asked], askCount: 1 });
const cafe = { foretagsnamn: 'Gerdas Fik', foretagstyp: 'Butik, café eller salong', bransch: 'Litet café med hembakat' };

test('osäker med tekniken: "vad menar du med orter?" får ett svar och samma fråga igen, och sparas inte', () => {
  let st = start('ort_omrade', cafe);
  st = step(st, 'Vad menar du med orter? Jag förstår inte datorer, kan du hjälpa mig?');
  assert.equal(st.brief.ort_omrade, undefined);
  assert.equal(st.r.reask, true);
  assert.match(st.r.reply, /Med ort menar jag/);
  assert.match(st.r.reply, /\?$/);
  assert.deepEqual(st.asked, ['ort_omrade']);
  st = step(st, 'Alingsås');
  assert.equal(st.brief.ort_omrade, 'Alingsås');
});

test('"vad ska en hemsida vara bra för?" får en förklaring, inte nästa fråga', () => {
  const st = step(start('mal_med_sidan', cafe), 'Jag förstår inte vad en hemsida ska vara bra för?');
  assert.equal(st.brief.mal_med_sidan, undefined);
  assert.match(st.r.reply, /hittar er när de söker på Google/);
});

test('nonsens sparas aldrig: "asdf" som ort, "ok" som erfarenhet', () => {
  let st = step(start('ort_omrade', cafe), 'asdf');
  assert.equal(st.brief.ort_omrade, undefined);
  assert.match(st.r.reply, /uppfattade inte/);
  st = step(start('erfarenhet', cafe), 'ok');
  assert.equal(st.brief.erfarenhet, undefined);
  // Men "ok" är ett riktigt svar på en ja/nej-fråga.
  assert.equal(isNonsense('ok', 'referens_ok'), false);
});

test('nonsens tre gånger: fältet blir "saknas", aldrig rå text, och intervjun går vidare', () => {
  let st = start('ort_omrade', cafe);
  for (const m of ['asdf', 'qwer', 'zxcv']) st = step(st, m);
  assert.equal(st.brief.ort_omrade, 'saknas');
  assert.notDeepEqual(st.asked, ['ort_omrade']);
});

test('uttråkad på engelska: "idk man, whatever…" blir inte ett pris', () => {
  assert.equal(isUnsure('idk man, whatever you think is best. this is boring lol'), true);
  let st = start('priser', cafe);
  st = step(st, 'idk man, whatever you think is best. this is boring lol');
  assert.ok(!/idk/.test(st.brief.priser || ''), st.brief.priser);
  st = step(st, 'idk');
  assert.equal(st.brief.priser, 'saknas');
});

test('otrevlig: kort kvittens, den kortare vägen nämns, och samma fråga med knappar igen', () => {
  const st = step(start('foretagstyp', { foretagsnamn: 'Gerdas Fik' }), 'Hallå din idiotiska robot, jag har ingen tid med det här skräpet');
  assert.equal(st.brief.foretagstyp, undefined);
  assert.match(st.r.reply, /^Förstått, vi gör det snabbt/);
  assert.match(st.r.reply, /skicka det jag har/);
  assert.equal(st.r.reask, true);
});

test('engelska: kunden får veta att svar på engelska går bra', () => {
  const st = step(start('bransch', { foretagsnamn: 'X' }), 'Please answer in English.');
  assert.equal(kindOf('Please answer in English.', 'bransch'), 'language');
  assert.match(st.r.reply, /answer in English/);
  assert.equal(st.brief.bransch, undefined);
});

test('flera fält i ett svar: ort och priser plockas ut även när frågan gällde något annat', () => {
  let st = step(start('tjanster_produkter', cafe), 'Kaffe, bullar och tårtor. Priserna är från 30 till 60 kronor.');
  assert.match(st.brief.tjanster_produkter, /tårtor/);
  assert.match(st.brief.priser, /30 till 60 kronor/);
  st = step(start('malgrupp', cafe), 'Jag bor i Alingsås, du kan ringa mig på [telefon] eller mejla [mejl]');
  assert.equal(st.brief.ort_omrade, 'Alingsås');
});

test('prisexemplet följer branschen', () => {
  assert.match(priceExample({ bransch: 'litet kafe' }), /Kaffe/);
  assert.match(priceExample({ bransch: 'frisörsalong' }), /Klippning/);
  assert.match(priceExample({ bransch: 'snickeri' }), /Timpris/);
  assert.doesNotMatch(priceExample({ bransch: 'café' }), /Doftljus/);
});

test('fria svar tolkas: typen blir en kategori, långa svar kortas med AI:ns tolkning', () => {
  assert.equal(typeFromText('Jag har ett litet kafe, min dotter sa att jag behöver en hemsida'), 'lokal');
  let st = step(start('foretagstyp', { foretagsnamn: 'Gerdas Fik' }), 'Jag har ett litet kafe, min dotter sa att jag behöver en hemsida');
  assert.equal(st.brief.foretagstyp, 'Butik, café eller salong');
  const long = 'Ja alltså vi har ett café här i stan där vi bakar allt själva, mest bullar och tårtor, och folk kommer in på morgonen för kaffe, det har vi haft länge';
  st = step(start('bransch', { foretagsnamn: 'Gerdas Fik' }), long, { saves: [{ field: 'bransch', value: 'Café som bakar bullar och tårtor själva' }], reply: '', asked: '' });
  assert.equal(st.brief.bransch, 'Café som bakar bullar och tårtor själva');
});

test('mycket långt svar sparas (kortat) och kraschar inte', () => {
  const st = step(start('varfor_valja_oss', cafe), 'Vi bakar allt själva. '.repeat(80));
  assert.ok(st.brief.varfor_valja_oss.length <= 600);
});

test('paketet: tårtbeställning ger Premium, ett vanligt café utan beställning ger Bas', () => {
  assert.equal(recommendPackage({ ...cafe, mal_med_sidan: 'Kunderna ska kunna beställa tårtor' }).id, 'premium');
  assert.equal(recommendPackage({ ...cafe, tjanster_produkter: 'Tårtor på beställning' }).id, 'premium');
  assert.equal(recommendPackage({ ...cafe, mal_med_sidan: 'Ringa eller mejla' }).id, 'bas');
});

test('branscher: knapparna på öppettider passar (inget "Bara tidsbokning" för ett café)', () => {
  assert.ok(!questionFor('oppettider', cafe).chips.includes('Bara tidsbokning'));
  assert.ok(questionFor('oppettider', { foretagstyp: 'Butik, café eller salong', bransch: 'Frisörsalong' }).chips.includes('Bara tidsbokning'));
});

test('branscher: UF, salong, hantverkare och webshop får rätt typ', () => {
  assert.equal(typeFromText('UF-företag'), 'uf');
  assert.equal(typeFromText('Vi är en frisörsalong'), 'lokal');
  assert.equal(typeFromText('Snickare, jobbar hemma hos kunden'), 'hantverk');
  assert.equal(typeFromText('Säljer på nätet'), 'webshop');
  // Engelska svar (test med riktig AI): "Salon" ska bli en kategori, inte rå text.
  assert.equal(typeFromText('Salon'), 'lokal');
  assert.equal(typeFromText('Online shop'), 'webshop');
  assert.equal(typeFromText('Plumber'), 'hantverk');
});

test('"vet inte" blir "saknas" även på fält utan alternativ fråga (sociala länkar, öppettider, kontakt)', () => {
  for (const f of ['sociala_lankar', 'oppettider', 'kontakt', 'logga', 'om_oss']) {
    for (const n of [1, 2]) {
      const st = step({ brief: { ...cafe }, issues: [], asked: [f], askCount: n }, 'idk, whatever you think is best');
      assert.ok(!/idk/.test(st.brief[f] || ''), `${f}#${n}: ${st.brief[f]}`);
    }
  }
});

test('"Sälja direkt på sidan" är ett tydligt mål och får ingen följdfråga', () => {
  assert.equal(isVagueGoal('Sälja direkt på sidan'), false);
  assert.equal(isVagueGoal('Sälja mer'), true);
});

test('kundens egna färger: "rosa och brunt" blir rosa och brunt i projektbladet', () => {
  const s = sheetModel({ ...cafe, stil: 'Rosa och brunt' });
  assert.equal(s.swatches[0].hex, '#b0406a');
  assert.equal(s.swatches[1].role, 'Er färg');
  assert.match(s.colorNote, /rosa och brun/);
});

test('sändningen: saknade fält nekas inte, och ett serverfel provas igen och sedan utan bilagor', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body.attachments?.length || 0);
    // De två första försöken misslyckas (till exempel för stora bilagor), det tredje utan bilder går igenom.
    return Response.json(calls.length < 3 ? { ok: false, error: 'too_big' } : { ok: true });
  };
  try {
    const env = { CONTACT_ENDPOINT: 'https://script.google.com/x', ASSETS: { fetch: async () => new Response('') } };
    const req = new Request('https://nordvyuf.se/api/interview/finish', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://nordvyuf.se' },
      body: JSON.stringify({ brief: { foretagsnamn: 'Gerdas Fik' }, contact: { name: 'Gerda', email: 'gerda@example.se' } }),
    });
    const res = await worker.fetch(req, env);
    assert.equal(res.status, 200);
    assert.equal(calls.length, 3);
  } finally {
    globalThis.fetch = realFetch;
  }
});
