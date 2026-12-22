// Fel som hittades 22 december 2026: 200 påhittade svar utan AI och sex hela intervjuer på livesidan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTurn, companyName, editContact, redact, interviewTurn, resetPauses, checkClaudeKey } from '../src/interview.js';
import { checkClaude } from '../src/admin/statuskoll.js';
import { isNegative, isUnsure, priceExample, profileOf, fallbackQuestion } from '../public/assets/shared/brief.js';

const cafe = { foretagsnamn: 'Gerdas Fik', foretagstyp: 'Butik, café eller salong', bransch: 'Litet café med hembakat' };
const say = (field, message, extra = {}, ai = null) => applyTurn({ brief: { ...cafe, ...extra.brief }, issues: [], asked: [field], askCount: extra.askCount || 1, message, carry: extra.carry || '', carryField: extra.carry ? field : '' }, ai);

test('svar som börjar med "inga" eller "inget" men säger något sparas med kundens ord', () => {
  for (const [field, text] of [
    ['varfor_valja_oss', 'Inga tillsatser, allt bakas här'],
    ['varfor_valja_oss', 'Ingen annan gör det vi gör'],
    ['tjanster_produkter', 'Inga varma rätter men kaffe, bullar och smörgåsar'],
    ['kontakt', 'Inget telefonnummer, bara mejl: info@fik.se, Storgatan 4'],
    ['oppettider', 'Inget på söndagar, annars 8-17'],
    ['ort_omrade', 'Ingen fast plats, men mest i Lund'],
    ['stil', 'Inga starka färger'],
    ['om_oss', 'Ingen anställd, bara jag'],
  ]) assert.equal(say(field, text).brief[field], text);
});

test('ett rent nej är fortfarande ett nej', () => {
  for (const t of ['nej', 'Nej, ingen hemsida', 'nej tack', 'Inte än', 'Vi har inga', 'nej inga än', 'Nej, inte vad jag vet', 'Nej det är bra så', 'vet inte', 'Vi har inga fasta tider', 'no']) assert.equal(isNegative(t), true, t);
});

test('"nej, men vi vill ha en" på loggan: saknas, och teamet får veta', () => {
  const r = say('logga', 'nej men vi vill ha en');
  assert.equal(r.brief.logga, 'saknas');
  assert.ok(r.issues.some((i) => i.topic === 'logga'));
});

test('ett osäkert svar med innehåll är ett svar', () => {
  for (const t of ['Vet inte riktigt, men kanske mörkblått', 'hmm, beige och brunt', 'Beige och brunt?', 'ingen aning men typ 100 kr']) assert.equal(isUnsure(t), false, t);
  for (const t of ['vet inte', 'hmm', 'Har du inga förslag?', 'jag vet inte, kanske', 'du får bestämma', 'bestäm ni', 'ingen aning, vad brukar andra ha?']) assert.equal(isUnsure(t), true, t);
  assert.match(say('stil', 'Vet inte riktigt, men kanske mörkblått').brief.stil, /mörkblått/);
});

test('företagsnamnet plockas ur en mening', () => {
  assert.equal(companyName('Vi heter Salong Vera'), 'Salong Vera');
  assert.equal(companyName('Det heter Annas Blommor och ligger i Lund'), 'Annas Blommor');
  assert.equal(companyName('Hej! Vårt företag heter Berg Bygg AB.'), 'Berg Bygg AB');
  assert.equal(companyName('Bygg & Trä i Kristianstad AB'), 'Bygg & Trä i Kristianstad AB');
  assert.equal(companyName('Vi på Hörnet'), 'Vi på Hörnet');
  const first = (m) => applyTurn({ brief: {}, issues: [], asked: ['foretagsnamn'], askCount: 1, message: m }, null);
  assert.equal(first('Hej!').brief.foretagsnamn, undefined);
  assert.equal(first('Jag har inget namn än').brief.foretagsnamn, 'saknas');
  assert.equal(first('Inga Lindgrens Keramik').brief.foretagsnamn, 'Inga Lindgrens Keramik');
  assert.equal(first('Ingen Aning AB').brief.foretagsnamn, 'Ingen Aning AB');
  const r = first('Vi är en frisörsalong i Lund');
  assert.deepEqual(r.asked, ['foretagsnamn']);
  assert.equal(r.brief.bransch, 'Vi är en frisörsalong i Lund');
});

test('frågor om intervjun får ett svar och sparas aldrig', () => {
  for (const [q, re] of [['Är du en robot?', /AI-assistent/], ['Hur många frågor är det kvar?', /ungefär \d+ korta/], ['Vad händer med mina svar?', /mejlas till Nordvy/], ['Kan jag ändra det jag skrev?', /Ändra förra svaret/]]) {
    const r = say('varfor_valja_oss', q);
    assert.equal(r.brief.varfor_valja_oss, undefined, q);
    assert.match(r.reply, re);
    assert.deepEqual(r.asked, ['varfor_valja_oss']);
  }
});

test('samtycket: "inga problem" är ja, och ett ja med villkor sparas ordagrant', () => {
  for (const t of ['inga problem', 'Jadå', 'det går bra', 'yes', 'Ja']) assert.equal(say('referens_ok', t).brief.referens_ok, 'Ja', t);
  for (const t of ['nej', 'helst inte', 'nej tack', 'vet inte']) assert.equal(say('referens_ok', t).brief.referens_ok, 'Nej', t);
  assert.equal(say('referens_ok', 'ja men bara om vi får se den först').brief.referens_ok, 'ja men bara om vi får se den först');
});

test('kontakt: ofullständig mejl eller telefon frågas om, och den rätta ersätter den gamla', () => {
  assert.match(say('kontakt', 'info@fik, 0411-556677, Storgatan 4').reply, /Mejladressen ser inte komplett ut/);
  assert.match(say('kontakt', '070 123, Storgatan 4').reply, /Telefonnumret ser inte komplett ut/);
  const r = say('kontakt', 'info@fik.se', { askCount: 2, carry: 'info@fik, 0411-556677, Storgatan 4' });
  assert.doesNotMatch(r.brief.kontakt, /info@fik(?!\.se)/);
  assert.match(r.brief.kontakt, /0411-556677/);
  assert.match(say('kontakt', 'info(at)fik.se, Storgatan 4').brief.kontakt, /info@fik\.se/);
});

test('adressen frågas inte igen när den redan står i orten', () => {
  const brief = { ort_omrade: 'Storgatan 4 i Eslöv' };
  assert.match(fallbackQuestion('kontakt', 0, { ...cafe, ...brief }), /Adressen har jag redan/);
  assert.match(say('kontakt', '0411-556677', { brief }).brief.kontakt, /Storgatan 4/);
});

test('"det sa jag ju nyss" ger aldrig samma fråga igen', () => {
  assert.equal(say('tjanster_produkter', 'det sa jag ju nyss').brief.tjanster_produkter, cafe.bransch);
  const r = say('varfor_valja_oss', 'det har jag redan sagt');
  assert.equal(r.brief.varfor_valja_oss, 'saknas');
  assert.notDeepEqual(r.asked, ['varfor_valja_oss']);
});

test('en rättelse skriver över det gamla svaret och frågan ställs igen', () => {
  const r = say('stil', 'Oj, jag menade Lund', { brief: { ort_omrade: 'Malmö', tjanster_produkter: 'Kaffe', priser: '35 kr', mal_med_sidan: 'Hitta hit' } }, { saves: [{ field: 'ort_omrade', value: 'Lund' }], reply: '', asked: '' });
  assert.equal(r.brief.ort_omrade, 'Lund');
  assert.equal(r.brief.stil, undefined);
  assert.match(r.reply, /jag har ändrat det \(ort/);
  assert.deepEqual(r.asked, ['stil']);
});

test('caféer får cafépriser som exempel, och butik med webshop räknas som lokal', () => {
  assert.match(priceExample(cafe), /Kaffe 35 kr/);
  assert.equal(profileOf({ foretagstyp: 'både butik och webshop' }), 'lokal');
  assert.equal(profileOf({ foretagstyp: 'Säljer på nätet' }), 'webshop');
});

test('frågorna kommer i ordning, och två frågor blir en', () => {
  const brief = { ort_omrade: 'Ystad', tjanster_produkter: 'Kaffe', priser: '35 kr' };
  const jump = say('mal_med_sidan', 'att folk hittar hit', { brief }, { saves: [], reply: 'Vilka öppettider har ni?', asked: 'oppettider' });
  assert.deepEqual(jump.asked, ['stil']);
  const uf = { foretagsnamn: 'Lumen UF', bransch: 'Doftljus', ort_omrade: 'Helsingborg', tjanster_produkter: 'Ljus', priser: '99 kr', produktdetaljer: '8 cm', mal_med_sidan: 'Beställa', stil: 'Grönt', varfor_valja_oss: 'Doften' };
  const two = applyTurn({ brief: uf, issues: [], asked: ['om_oss'], askCount: 1, message: 'Lisa och Omar' }, { saves: [], reply: 'Vem tar hand om kontakten med kunder? Vilka tror ni köper mest av er?', asked: 'malgrupp' });
  assert.equal(two.reply, 'Vilka tror ni köper mest av er?');
  assert.deepEqual(two.asked, ['malgrupp']);
});

test('"säljer ni bara online?" blir inte frågan om produkter', () => {
  const r = applyTurn({ brief: { foretagsnamn: 'Lumen UF', bransch: 'Doftljus' }, issues: [], asked: ['ort_omrade'], askCount: 1, message: 'Helsingborg' }, { saves: [], reply: 'Säljer ni bara online, eller kan kunderna också hämta ljusen?', asked: 'leverans' });
  assert.equal(r.reply, 'Vilka produkter säljer ni? Skriv dem som en lista.');
});

test('"det räcker" på sista frågan avslutar inte före samtycket', () => {
  const r = say('undvik', 'det räcker');
  assert.equal(r.brief.undvik, 'Inget särskilt');
  assert.notEqual(r.stopped, true);
});

test('svordomar i ett riktigt svar räknas inte som otrevliga', () => {
  assert.equal(say('varfor_valja_oss', 'Vi har jävla bra kaffe helt enkelt').brief.varfor_valja_oss, 'Vi har jävla bra kaffe helt enkelt');
  assert.equal(say('tjanster_produkter', 'Vi hämtar skräp och tömmer dödsbon').brief.tjanster_produkter, 'Vi hämtar skräp och tömmer dödsbon');
  assert.equal(say('stil', 'jävla frågor').brief.stil, undefined);
});

test('fler sätt att skriva telefon och mejl döljs för AI:n, men inte öppettider', () => {
  for (const t of ['+46 (0)70-123 45 67', '070/123 45 67', '070.123.45.67', '0046 70 123 45 67', 'info@fik', 'info(at)fik.se', '900101-1234']) assert.doesNotMatch(redact(t), /\d{3}|fik/, t);
  assert.equal(redact('Öppet 08.00-17.00, lör 10-14'), 'Öppet 08.00-17.00, lör 10-14');
});

test('ett långsamt svar pausar inte Claude, två i rad gör det', async () => {
  resetPauses();
  let calls = 0;
  const env = { ANTHROPIC_API_KEY: 'test', CLAUDE_CLIENT: { messages: { create: async () => { calls++; throw new Error('Request timed out.'); } } } };
  const go = () => interviewTurn(env, { brief: cafe, asked: ['ort_omrade'], askCount: 1, message: 'Lund', history: [] });
  await go(); await go(); await go();
  assert.equal(calls, 2);
  resetPauses();
});

test('statuskollen ser en nyckel som gått ut, men larmar inte för ett tillfälligt fel', async () => {
  const env = (status, message = 'x') => ({ ANTHROPIC_API_KEY: 'test', CLAUDE_CLIENT: { messages: { create: async () => { if (status) throw Object.assign(new Error(message), { status }); return {}; } } } });
  assert.equal((await checkClaude(env(0))).ok, 1);
  assert.match((await checkClaude(env(401))).detalj, /fungerar inte/);
  assert.match((await checkClaudeKey(env(400, 'Your credit balance is too low'))).text, /Krediterna/);
  assert.equal(await checkClaude(env(529)), null);
  assert.equal(await checkClaude({}), null);
});

test('ett nytt nummer eller en ny mejl på slutet byts ut, även när AI:n är borta', () => {
  assert.equal(editContact('046-12 34 56 / vera@salong.se', 'Numret ska vara 046-99 88 77'), '046-99 88 77 / vera@salong.se');
  assert.equal(editContact('046-12 34 56 / vera@salong.se', 'byt mejlen till hej@salong.se'), '046-12 34 56 / hej@salong.se');
  assert.equal(editContact('saknas', '046-99 88 77'), '046-99 88 77');
  assert.equal(editContact('046-12 34 56', 'Swishnumret är 123 456 78 90'), '');
  assert.equal(editContact('046-12 34 56', 'Öppet 10-18 på lördagar'), '');
  const r = applyTurn({ brief: { ...cafe, kontakt: '046-12 34 56' }, issues: [], edit: true, message: 'Numret ska vara 046-99 88 77' }, null);
  assert.equal(r.brief.kontakt, '046-99 88 77');
});

test('har de redan en hemsida gäller adressfrågan den, med egna svar', () => {
  const brief = { befintlig_sida: 'gerdasfik.se' };
  assert.match(fallbackQuestion('doman_onskemal', 0, { ...cafe, ...brief }), /ligga på gerdasfik\.se/);
  assert.equal(say('doman_onskemal', 'Samma adress som i dag', { brief }).brief.doman_onskemal, 'gerdasfik.se (samma som i dag)');
  const r = say('doman_onskemal', 'En ny adress', { brief });
  assert.equal(r.brief.doman_onskemal, undefined);
  assert.match(r.reply, /Vilken adress vill ni ha/);
});

test('AI:n får inte spara "vet inte" på en annan fråga än den vi ställde', () => {
  const r = say('stil', 'vet inte', {}, { saves: [{ field: 'priser', value: 'vet inte' }], reply: '', asked: '' });
  assert.equal(r.brief.priser, undefined);
});

test('"vet inte" ger en anteckning till teamet, inte två', () => {
  const r = say('om_oss', 'vet inte', {}, { saves: [], reply: '', asked: '', issue: { topic: 'annat', text: 'Kunden vet inte vilka som driver företaget' } });
  assert.equal(r.issues.length, 1);
});
