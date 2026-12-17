// En liten PDF-skrivare för fakturor och avtal: text och linjer på A4, typsnittet Helvetica (finns i alla PDF-läsare,
// inget att bädda in). Texten skrivs som hexsträngar i WinAnsi, så å, ä och ö fungerar och inget behöver escapas.
// Hela filen blir ASCII. Inget datum i filen, så samma faktura ger alltid samma PDF.

export const A4 = [595.28, 841.89];
const MARGINAL = 56;

// Tecken utanför Latin-1 som finns i WinAnsi (tankstreck, citattecken och så vidare). Allt annat okänt blir "?".
const WIN = { 0x2013: 0x96, 0x2014: 0x97, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2026: 0x85, 0x20ac: 0x80 };

export function winAnsiHex(text) {
  let ut = '';
  for (const tecken of String(text ?? '')) {
    const c = tecken.codePointAt(0);
    let b = WIN[c];
    if (b === undefined) b = (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) ? c : 0x3f;
    ut += b.toString(16).toUpperCase().padStart(2, '0');
  }
  return `<${ut}>`;
}

// Helveticas teckenbredder (tusendelar av storleken) för tecknen 32–126. Andra tecken räknas som 556 (som "a").
const BREDD = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

// Ungefärlig bredd i punkter. Fet stil räknas som 6 % bredare, vilket räcker för att högerjustera belopp.
export function bredd(text, storlek = 10, fet = false) {
  let summa = 0;
  for (const tecken of String(text ?? '')) {
    const c = tecken.codePointAt(0);
    summa += c >= 32 && c <= 126 ? BREDD[c - 32] : 556;
  }
  return (summa * storlek * (fet ? 1.06 : 1)) / 1000;
}

export function radbryt(text, maxTecken = 90) {
  const ut = [];
  for (const stycke of String(text ?? '').split(/\r?\n/)) {
    let rad = '';
    for (const ord of stycke.split(/\s+/).filter(Boolean)) {
      if (rad && rad.length + 1 + ord.length > maxTecken) {
        ut.push(rad);
        rad = ord;
      } else rad = rad ? `${rad} ${ord}` : ord;
    }
    ut.push(rad);
  }
  return ut;
}

// Löpande text på så många sidor som behövs. Rubriker (AVTAL OM …, "1. …", Bilaga) blir feta.
export function textSidor(text, { storlek = 10, radavstand = 14, maxTecken = 90 } = {}) {
  const topp = A4[1] - 60;
  const sidor = [];
  let sida = [];
  let y = topp;
  for (const rad of radbryt(text, maxTecken)) {
    if (y < 60) {
      sidor.push(sida);
      sida = [];
      y = topp;
    }
    if (rad) sida.push({ t: 'text', x: MARGINAL, y, text: rad, storlek, fet: /^(\d+\. |AVTAL OM |Bilaga)/.test(rad) });
    y -= radavstand;
  }
  sidor.push(sida);
  return sidor;
}

const tal = (n) => String(Math.round(n * 100) / 100);

function innehall(sida) {
  return sida
    .map((o) =>
      o.t === 'linje'
        ? `${tal(o.bredd ?? 0.5)} w ${tal(o.x1)} ${tal(o.y1)} m ${tal(o.x2)} ${tal(o.y2)} l S`
        : `BT /${o.fet ? 'F2' : 'F1'} ${tal(o.storlek ?? 10)} Tf ${tal(o.x)} ${tal(o.y)} Td ${winAnsiHex(o.text)} Tj ET`,
    )
    .join('\n');
}

export function pdf(sidor, { titel = '' } = {}) {
  const obj = [];
  const lagg = (s) => obj.push(s); // ger objektets nummer (1, 2, 3 …)
  const katalog = lagg(null);
  const sidorNr = lagg(null);
  const f1 = lagg('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = lagg('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const barn = [];
  for (const sida of sidor) {
    const strom = innehall(sida);
    const inn = lagg(`<< /Length ${strom.length} >>\nstream\n${strom}\nendstream`);
    barn.push(
      lagg(`<< /Type /Page /Parent ${sidorNr} 0 R /MediaBox [0 0 ${A4.map(tal).join(' ')}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${inn} 0 R >>`),
    );
  }
  obj[katalog - 1] = `<< /Type /Catalog /Pages ${sidorNr} 0 R >>`;
  obj[sidorNr - 1] = `<< /Type /Pages /Kids [${barn.map((b) => `${b} 0 R`).join(' ')}] /Count ${barn.length} >>`;
  const info = lagg(`<< /Title ${winAnsiHex(titel)} /Producer (Nordvy UF) >>`);

  let ut = '%PDF-1.4\n';
  const adresser = [];
  obj.forEach((o, i) => {
    adresser.push(ut.length);
    ut += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = ut.length;
  ut += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${adresser.map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}`;
  ut += `trailer\n<< /Size ${obj.length + 1} /Root ${katalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return ut;
}
