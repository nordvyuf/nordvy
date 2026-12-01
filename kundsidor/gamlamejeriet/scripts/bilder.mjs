// Läser vilka bilder som finns i public/kund/gamlamejeriet/bilder/ och deras mått, och skriver src/bilder.json.
// Sidan visar bara bilder som finns. En bild som inte har laddats upp än blir en platshållare i rätt form.
// Körs före bygget: npm run build.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../../../public/kund/gamlamejeriet/bilder/', import.meta.url));
const out = fileURLToPath(new URL('../src/bilder.json', import.meta.url));

// Mått ur filhuvudet. WebP: VP8, VP8L eller VP8X. PNG: IHDR.
function size(buf) {
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 };
    }
  }
  if (buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  return null;
}

const found = {};
const smaa = {}; // namn -> mindre versioner (namn-800.webp), för srcset
if (existsSync(dir)) {
  for (const file of readdirSync(dir)) {
    const m = file.match(/^([a-z0-9-]+)\.(webp|png)$/);
    if (!m) continue;
    const s = size(readFileSync(dir + file));
    if (!s) continue;
    // namn-800.webp är en mindre version av namn.webp, inte en egen bild.
    const liten = m[1].match(/^(.+)-(\d{3,4})$/);
    if (liten) (smaa[liten[1]] ||= []).push({ fil: file, w: s.w });
    else found[m[1]] = { fil: file, ...s };
  }
}
// Bilder med mindre versioner får en srcset (minsta först), så att mobilen inte laddar den stora filen i onödan.
for (const [namn, lista] of Object.entries(smaa)) {
  if (found[namn]) found[namn].srcset = [...lista, { fil: found[namn].fil, w: found[namn].w }].sort((x, y) => x.w - y.w);
}
writeFileSync(out, JSON.stringify(found, null, 1) + '\n');
console.log(`Bilder: ${Object.keys(found).length} hittade.`);
