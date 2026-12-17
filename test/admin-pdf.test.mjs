// Tester för den lilla PDF-skrivaren.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pdf, winAnsiHex, radbryt, textSidor, bredd } from '../src/admin/pdf.js';

test('winAnsiHex: å, ä, ö, tankstreck och okända tecken', () => {
  assert.equal(winAnsiHex('Åäö'), '<C5E4F6>');
  assert.equal(winAnsiHex('a–b'), '<619662>');
  assert.equal(winAnsiHex('x😀'), '<783F>');
  assert.equal(winAnsiHex('(a)'), '<286129>');
});

test('pdf: giltig struktur med rätt xref-adresser och strömlängder', () => {
  const s = pdf(
    [
      [{ t: 'text', x: 56, y: 780, text: 'Hej Åsa', storlek: 12 }, { t: 'linje', x1: 56, y1: 770, x2: 539, y2: 770 }],
      [{ t: 'text', x: 56, y: 780, text: 'Sida 2', fet: true }],
    ],
    { titel: 'Test' },
  );
  assert.ok(s.startsWith('%PDF-1.4\n'));
  assert.ok(s.endsWith('%%EOF\n'));
  assert.match(s, /\/Count 2/);
  assert.ok(s.includes('<48656A20C57361>'));
  assert.ok(/^[\x00-\x7f]*$/.test(s), 'bara ASCII');
  const xref = Number(/startxref\n(\d+)\n/.exec(s)[1]);
  assert.equal(s.slice(xref, xref + 4), 'xref');
  const poster = s.slice(xref).split('\n').slice(3).filter((r) => / n $/.test(r));
  assert.ok(poster.length >= 6);
  poster.forEach((p, i) => {
    const off = Number(p.slice(0, 10));
    assert.equal(s.slice(off, off + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`);
  });
  for (const [, len, kropp] of s.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)) assert.equal(kropp.length, Number(len));
});

test('radbryt och textSidor: långa rader bryts, många rader blir flera sidor', () => {
  assert.deepEqual(radbryt('ett två tre fyra fem sex', 10), ['ett två', 'tre fyra', 'fem sex']);
  assert.deepEqual(radbryt('a\n\nb', 10), ['a', '', 'b']);
  const sidor = textSidor(Array.from({ length: 120 }, (_, i) => `Rad ${i}`).join('\n'));
  assert.equal(sidor.length, 3);
  assert.ok(sidor.flat().every((o) => o.y >= 50));
  assert.equal(textSidor('AVTAL OM HEMSIDA\n1. Vad vi gör\ntext')[0].map((o) => !!o.fet).join(), 'true,true,false');
});

test('bredd: siffror är lika breda, W är bredare än i', () => {
  assert.equal(bredd('1000', 10), bredd('9999', 10));
  assert.ok(bredd('WWW', 10) > bredd('iii', 10));
  assert.ok(bredd('Belopp', 10, true) > bredd('Belopp', 10));
});
