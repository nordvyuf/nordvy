// Tester för faktura- och avtals-PDF:en. Påhittade uppgifter, inget riktigt kontonummer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakturaPdf, avtalPdf } from '../src/admin/faktura-pdf.js';
import { winAnsiHex } from '../src/admin/pdf.js';
import { avtalText } from '../src/admin/avtal-text.js';

const ENV = { FAKTURA_ADRESS: 'Testgatan 1|123 45 Teststad', FAKTURA_KONTO: '1234-5, 000 000 000-0', FAKTURA_SWISH: '123 000 00 00' };
const kr = (n) => `${n < 0 ? '-' : ''}${new Intl.NumberFormat('sv-SE').format(Math.abs(n))} kr`;
const F = {
  id: 7, nummer: 1001, test: 0, typ: 'start', rader: [{ text: 'Hemsida, paketet Bas', belopp: 2999 }], belopp: 2999,
  datum: '2027-01-12', forfallo: '2027-01-22', kund_namn: 'Testbageriet AB', kund_kontakt: 'Anna Test',
  kund_adress: 'Bagargatan 2\n123 45 Teststad', kund_epost: 'anna@example.com', krediterar_nr: null,
};
const har = (s, t) => assert.ok(s.includes(winAnsiHex(t)), `saknar: ${t}`);

test('fakturan: nummer, datum, kund, belopp, betalsätt och momsraden', () => {
  const s = fakturaPdf(F, ENV);
  for (const t of ['FAKTURA', 'NV-1001', '2027-01-12', '2027-01-22', 'Testbageriet AB', 'Bagargatan 2', 'Testgatan 1', 'Hemsida, paketet Bas', kr(2999),
    'Bankkonto: 1234-5, 000 000 000-0', 'Swish: 123 000 00 00', 'Ange NV-1001 som meddelande när du betalar.',
    'Ej momsregistrerat (UF-företag). Nordvy UF är ett UF-företag inom Ung Företagsamhet.']) har(s, t);
  assert.ok(!s.includes(winAnsiHex('TESTFAKTURA – ska inte betalas')));
});

test('testfaktura och kreditfaktura', () => {
  const t = fakturaPdf({ ...F, nummer: null, test: 1 }, ENV);
  har(t, 'T-7');
  har(t, 'TESTFAKTURA – ska inte betalas');
  const k = fakturaPdf({ ...F, nummer: 1002, typ: 'kredit', belopp: -2999, rader: [{ text: 'Kredit: Hemsida', belopp: -2999 }], krediterar_nr: 'NV-1001' }, ENV);
  har(k, 'KREDITFAKTURA');
  har(k, 'Krediterar faktura NV-1001. Du behöver inte betala något.');
  har(k, kr(-2999));
  assert.ok(!k.includes(winAnsiHex('Bankkonto: 1234-5, 000 000 000-0')));
});

test('fakturan kräver Nordvys uppgifter', () => {
  assert.throws(() => fakturaPdf(F, { ...ENV, FAKTURA_KONTO: '' }), /FAKTURA_KONTO/);
});

test('avtalet som PDF: hela texten och vem som godkände', () => {
  const text = avtalText({ foretag: 'Testbageriet AB', paket: 'Premium', belopp: 5999, manadsavgift: 299, datum: '2027-01-12' });
  const s = avtalPdf({ text, godkand_namn: 'Anna Test', godkand_tid: '2027-01-12T09:00:00.000Z', foretag: 'Testbageriet AB' });
  har(s, 'AVTAL OM HEMSIDA');
  har(s, 'Godkänt digitalt av Anna Test den 12 januari 2027 kl. 10:00.');
  assert.match(s, /\/Count [2-9]/, 'avtalet blir flera sidor');
});
