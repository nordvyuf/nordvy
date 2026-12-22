// Fel som åtta nya testkunder hittade den 22 december.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTurn, questionFits, sameQuestion, swapOf } from '../src/interview.js';
import { profileOf, plan, questionFor, fallbackQuestion, altQuestion, isUnsure, siteOf, FIELD } from '../public/assets/shared/brief.js';

const tur = (field, message, ai = null, brief = {}, extra = {}) => applyTurn({ brief, asked: [field], askCount: 1, message, ...extra }, ai);
const texts = (r) => r.issues.map((i) => i.text).join(' | ');

test('en förening får egna frågor, utan ordet kunder', () => {
  const b = { foretagsnamn: 'Höörs Bollklubb', foretagstyp: 'Vi är en förening', bransch: 'Fotboll för barn' };
  assert.equal(profileOf(b), 'forening');
  assert.ok(FIELD.foretagstyp.chips.includes('Förening'));
  assert.ok(!plan(b).includes('omdomen'));
  for (const k of ['ort_omrade', 'tjanster_produkter', 'priser', 'malgrupp', 'bilder', 'om_oss']) assert.doesNotMatch(`${fallbackQuestion(k, 0, b)} ${altQuestion(k, b)}`, /kund|företag|länder|säljer/i);
});

test('nattklubbar och de som säljer till föreningar är inga föreningar', () => {
  assert.notEqual(profileOf({ foretagstyp: 'nattklubb' }), 'forening');
  assert.notEqual(profileOf({ foretagstyp: 'Annat', bransch: 'Vi säljer tröjor till föreningar' }), 'forening');
  assert.equal(profileOf({ foretagstyp: 'Säljer till andra företag' }), 'b2b');
});

test('ett val med knapp frågas aldrig om', () => {
  const ai = { saves: [], reply: 'Vilken av de tre passar bäst?', asked: 'foretagstyp' };
  const r = tur('foretagstyp', 'Butik, café eller salong', ai, { foretagsnamn: 'Calm Hands' });
  assert.equal(r.brief.foretagstyp, 'Butik, café eller salong');
  assert.notEqual(r.asked[0], 'foretagstyp');
});

test('"Vet inte, men …" med innehåll är ett svar', () => {
  assert.equal(isUnsure('Vet inte, de tycker väl att det är fint'), false);
  assert.equal(isUnsure('Vet inte, du får bestämma'), true);
  assert.equal(isUnsure('Vet inte'), true);
  assert.equal(isUnsure('Vet inte, vad brukar andra skriva?'), true);
  assert.equal(isUnsure('Det förstår jag inte'), true);
});

test('ett långt nej om sociala medier är ett nej', () => {
  const r = tur('sociala_lankar', 'Nej sånt håller jag inte på med', null, { foretagsnamn: 'A' });
  assert.equal(r.brief.sociala_lankar, 'saknas');
  assert.match(tur('sociala_lankar', 'Nej, bara Facebook: Birgittas Krukor', null, { foretagsnamn: 'A' }).brief.sociala_lankar, /Facebook/);
});

test('ett ord som kunden undrar över förklaras', () => {
  const r = tur('funktioner', 'Vad är ett kontaktformulär?', null, { foretagsnamn: 'A' });
  assert.match(r.reply, /rutor på sidan där besökaren skriver/);
  assert.equal(r.asked[0], 'funktioner');
});

test('en fråga om hemsidans adress blir aldrig kontaktfrågan', () => {
  const full = { foretagsnamn: 'A', foretagstyp: 'Butik, café eller salong', bransch: 'Blommor', ort_omrade: 'Lund', tjanster_produkter: 'Buketter', priser: '100', mal_med_sidan: 'Ringa', stil: 'Grönt', varfor_valja_oss: 'x', erfarenhet: '2 år', om_oss: 'Liv', funktioner: 'Karta' };
  const r = tur('befintlig_sida', 'Ja', { saves: [], reply: 'Vad är adressen till er hemsida?', asked: 'kontakt' }, full, { askCount: 2 });
  assert.equal(r.asked[0], 'kontakt');
  assert.doesNotMatch(r.reply, /hemsida/);
  assert.match(texts(r), /skrev inte adressen/);
});

test('hjälpen i checklistans fråga följer med, och stavfel försvinner', () => {
  assert.ok(sameQuestion('Hur långe har ni funnits eller hållit på?', FIELD.erfarenhet.question));
  assert.ok(!sameQuestion('Varför väljer föräldrar just er för barnens fotbollsträning?', FIELD.varfor_valja_oss.question));
  assert.ok(!sameQuestion('Var finns ni?', FIELD.ort_omrade.question));
});

test('en rättelse görs även när AI:n missar den', () => {
  assert.deepEqual(swapOf('Förresten, jag menade Helsingborg, inte Landskrona'), { to: 'Helsingborg', from: 'Landskrona' });
  const r = tur('priser', 'Förresten, jag menade Helsingborg, inte Landskrona', { saves: [], reply: '', asked: '' }, { foretagsnamn: 'A', ort_omrade: 'Landskrona, skickar i hela Sverige' });
  assert.equal(r.brief.ort_omrade, 'Helsingborg, skickar i hela Sverige');
  assert.match(r.reply, /ändrat det \(ort/);
  assert.equal(r.asked[0], r.missing[0]);
});

test('leveransen frågas en gång, och laget.se är ingen egen adress', () => {
  assert.doesNotMatch(questionFor('bestallning', { foretagstyp: 'Säljer på nätet' }).question, /får de varorna/);
  assert.equal(siteOf({ befintlig_sida: 'Vi ligger på laget.se' }), '');
  assert.equal(siteOf({ befintlig_sida: 'hoorsbk.se och facebook.com/hoorsbk' }), 'hoorsbk.se');
});

test('prisfrågan har ett exempel som passar', () => {
  assert.match(fallbackQuestion('priser', 0, { foretagstyp: 'Butik, café eller salong', bransch: 'Jag drejar', tjanster_produkter: 'Krukor, skålar' }), /Krukor från 200 kr/);
  assert.match(fallbackQuestion('priser', 0, { foretagstyp: 'Butik, café eller salong', bransch: 'Frisör' }), /Klippning 450 kr/);
});

test('en enda vara ger en följdfråga om tre exempel, och varan följer med', () => {
  const r = tur('tjanster_produkter', 'fika', null, { foretagsnamn: 'A', bransch: 'kafé' });
  assert.match(r.reply, /tre exempel/);
  const två = tur('tjanster_produkter', 'kaffe, bullar och tårtor', null, { foretagsnamn: 'A', bransch: 'kafé' }, { askCount: 2, carry: 'fika', carryField: 'tjanster_produkter' });
  assert.match(två.brief.tjanster_produkter, /fika.*tårtor/);
  assert.equal(tur('tjanster_produkter', 'vet inte', null, { foretagsnamn: 'A', bransch: 'kafé' }, { askCount: 2, carry: 'fika', carryField: 'tjanster_produkter' }).brief.tjanster_produkter, 'fika');
});

test('frågan om lärare är ingen fråga om målgruppen', () => {
  const b = { foretagsnamn: 'Lumen UF' };
  const r = tur('bransch', 'Vi gör doftljus', { saves: [], reply: 'Vem är er lärare eller handledare?', asked: 'malgrupp' }, b);
  assert.doesNotMatch(r.reply, /lärare/);
});

test('en fråga om "den" byts, och prisfrågan behåller att priser är frivilliga', () => {
  const b = { foretagsnamn: 'A', foretagstyp: 'Butik, café eller salong', bransch: 'kafé', ort_omrade: 'Ystad', tjanster_produkter: 'kaffe', priser: '35 kr' };
  assert.equal(tur('mal_med_sidan', 'Ringa', { saves: [], reply: 'Hur vill ni att den ska kännas? Nämn gärna färger.', asked: 'stil' }, b).reply, FIELD.stil.question);
  const { tjanster_produkter: _, priser: __, ...c } = b;
  assert.match(tur('tjanster_produkter', 'kaffe, bullar', { saves: [], reply: 'Vad kostar ett kaffe och en bulle hos er? Vill ni inte visa priser går det också bra.', asked: 'priser' }, c).reply, /hos er\? Vill ni inte visa priser går det också bra\.$/);
});

test('frågan måste passa fältet som svaret sparas på', () => {
  assert.equal(questionFits('ort_omrade', 'Vad gör ni i verkstaden?'), false);
  assert.equal(questionFits('ort_omrade', 'I vilken stad finns ni?'), true);
  assert.equal(questionFits('tjanster_produkter', 'Har ni en försäljningsplats i ladan där kunderna kan komma förbi?'), false);
  assert.equal(questionFits('tjanster_produkter', 'Vilka tjänster ska synas på sidan?'), true);
  assert.equal(questionFits('stil', 'Vad känns bäst?'), false);
  const b = { foretagsnamn: 'A', foretagstyp: 'verkstad', bransch: 'lagar bilar', ort_omrade: 'Eslöv', tjanster_produkter: 'däck', priser: 'nej', mal_med_sidan: 'ringa', stil: 'rött', varfor_valja_oss: 'x', erfarenhet: '2', om_oss: 'x', befintlig_sida: 'nej' };
  const r = tur('funktioner', 'Karta', { saves: [], reply: 'Ska kunderna kunna boka tid hos er, eller räcker det med telefon och adress?', asked: 'kontakt' }, b);
  assert.equal(r.reply, fallbackQuestion('kontakt', 0, b));
});

test('ett villkorat ja till att visas som exempel följs upp', () => {
  assert.match(texts(tur('referens_ok', 'Måste ta det med styrelsen', null, { foretagsnamn: 'A' })), /innan det är ett klart ja/);
  assert.doesNotMatch(texts(tur('referens_ok', 'Ja', null, { foretagsnamn: 'A' })), /som exempel/);
});

test('en verkstad är en lokal, och ett helt område får stå kvar', () => {
  assert.equal(profileOf({ foretagstyp: 'verkstad' }), 'lokal');
  assert.equal(profileOf({ foretagstyp: 'Hantverk eller tjänster hos kunden' }), 'hantverk');
  const r = tur('ort_omrade', 'Jag bor i Lund men åker gärna i hela Skåne', null, { foretagsnamn: 'A' });
  assert.match(r.brief.ort_omrade, /hela Skåne/);
  assert.equal(isUnsure('skitsamma'), true);
});
