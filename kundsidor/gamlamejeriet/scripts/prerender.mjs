// Gör en egen förrenderad HTML-fil för varje sida i src/pages.jsx, med egen titel, beskrivning och canonical.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../../public/kund/gamlamejeriet/', import.meta.url));
const { render, PAGES, DRAFT } = await import(new URL('../.ssr/entry-server.js', import.meta.url));
const bilder = JSON.parse(await readFile(new URL('../src/bilder.json', import.meta.url), 'utf8'));
const mall = await readFile(path.join(root, 'index.html'), 'utf8');
if (!mall.includes('<!--app-->')) throw new Error('Hittar inte <!--app--> i index.html');

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
for (const page of PAGES) {
  // Delningsbilden: sidans foto om det är uppladdat, annars den gemensamma delningsbilden.
  const og = bilder[page.bild] ? `bilder/${bilder[page.bild].fil}` : 'dela.png';
  // Första bilden på startsidan (dörren) hämtas direkt, så att den syns snabbt.
  const preload = page.path === '' && bilder['dorr-rod-pardorr']
    ? `<link rel="preload" as="image" href="/kund/gamlamejeriet/bilder/${bilder['dorr-rod-pardorr'].fil}" fetchpriority="high">`
    : '';
  let html = mall
    .replaceAll('__TITLE__', esc(page.titel))
    .replaceAll('__DESC__', esc(page.beskrivning))
    .replaceAll('__PATH__', page.path)
    .replaceAll('__OGIMAGE__', og)
    .replaceAll('__PAGE__', page.path)
    .replace('__PRELOAD__', preload)
    .replace('<!--app-->', render(page.path));
  // Skarp sida (DRAFT = false i src/data.js): ta bort noindex, så att sidorna syns i Google.
  if (!DRAFT) html = html.replace(/\s*<!-- Utkast:[^>]*-->\s*<meta name="robots" content="noindex">/, '');
  const dir = path.join(root, page.path);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'index.html'), html);
}
console.log(`Förrenderade ${PAGES.length} sidor. ${DRAFT ? 'Utkast: noindex är kvar.' : 'Skarp: noindex är borttagen.'}`);
