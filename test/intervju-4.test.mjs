// Det riktiga Claude och Chrome visade 22 december, efter att nya intervjun blev live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTurn, noteUnknown, questionFits, tidyReply } from '../src/interview.js';
import { fitted, PHOTO_CHARS, LOGO_CHARS, MAX_PHOTOS } from '../public/assets/uploads.js';
import { altQuestion, profileOf, siteOf } from '../public/assets/shared/brief.js';
import { FILE_RULES } from '../src/worker.js';

const tur = (asked, message, ai, brief = { foretagsnamn: 'Lumen UF' }, extra = {}) =>
  applyTurn({ brief, issues: [], asked: [asked], askCount: 2, message, carry: '', carryField: '', ...extra }, ai);

test('teamet får veta vad kunden inte visste även när AI:n själv sparar "saknas"', () => {
  const r = tur('priser', 'vet inte', { saves: [{ field: 'priser', value: 'saknas' }], reply: '', asked: '' });
  assert.equal(r.brief.priser, 'saknas');
  assert.match(r.issues.map((i) => i.text).join(' '), /visste inte: priser/i);
});

test('det kunden inte visste samlas på en rad utan dubbletter', () => {
  let issues = noteUnknown([], 'priser');
  issues = noteUnknown(noteUnknown(issues, 'leverans'), 'priser');
  assert.deepEqual(issues.map((i) => i.text), ['Kunden visste inte: priser, leverans. Ta det i samtalet.']);
});

test('ett riktigt svar som AI:n tolkar som "saknas" följer med till teamet', () => {
  const r = tur('erfarenhet', 'Min farmor startade med det på torget', { saves: [{ field: 'erfarenhet', value: 'saknas' }], reply: '', asked: '' });
  assert.match(JSON.stringify([r.brief.erfarenhet, r.issues]), /farmor/);
});

test('"Hur säljer ni era doftljus?" är ingen fråga om vilka produkter det är', () => {
  assert.equal(questionFits('tjanster_produkter', 'Hur säljer ni era doftljus?'), false);
  assert.equal(questionFits('tjanster_produkter', 'Vilka produkter säljer ni?'), true);
});

test('stavfel med dubbel första bokstav rättas, men inte namn', () => {
  assert.equal(tidyReply('Kan kunderna hämta ddem hos er?'), 'Kan kunderna hämta dem hos er?');
  assert.equal(tidyReply('Vad gör ni på Lloyd i Lund?'), 'Vad gör ni på Lloyd i Lund?');
});

test('tio bilder och en logga ryms alltid i det servern tar emot', () => {
  assert.ok(MAX_PHOTOS * PHOTO_CHARS + LOGO_CHARS <= FILE_RULES.total);
  assert.ok(Math.max(PHOTO_CHARS, LOGO_CHARS) <= FILE_RULES.each);
});

test('en för stor bild görs mindre i steg', () => {
  const out = fitted((px, q) => 'x'.repeat(Math.round(px * px * q)), 1600, 650_000, [0.82, 0.7]);
  assert.ok(out.length <= 650_000 && out.length > 300_000);
  assert.throws(() => fitted(() => 'x'.repeat(10), 1600, 5, [1]));
});

test('en snickare med föreningar som kunder är kvar i hantverksspåret', () => {
  const b = { foretagstyp: 'saknas', bransch: 'Snickeri, vi bygger om kök', malgrupp: 'Villaägare och bostadsrättsföreningar' };
  assert.equal(profileOf(b), 'hantverk');
  assert.equal(profileOf({ foretagstyp: 'saknas', bransch: 'Vi utvecklar system', malgrupp: 'Företag' }), 'b2b');
});

test('webbadresser med å, ä och ö blir hela', () => {
  const r = tur('doman_onskemal', 'mätomätt.se', null, { foretagsnamn: 'mätochmätt', befintlig_sida: 'saknas' });
  assert.match(r.issues.map((i) => i.text).join(' '), /adressen mätomätt\.se\./);
  assert.equal(siteOf({ befintlig_sida: 'Vi har www.blåbär.se i dag' }), 'www.blåbär.se');
});

test('en kokbok får ingen fråga om offert', () => {
  assert.doesNotMatch(altQuestion('priser', { foretagstyp: 'saknas', bransch: 'en kockbok' }), /offert|jobb/);
  assert.match(altQuestion('priser', { bransch: 'Snickeri' }), /offert/);
});

test('en fråga börjar inte med "Och"', () => {
  assert.equal(tidyReply('Och vilka är ni som driver företaget?'), 'Vilka är ni som driver företaget?');
});
