// Listar alla gula todo-rutor (<mark class="todo">) i den byggda sidan, sida för sida, och ett totalantal.
// Körs med: npm run todo-lista (efter npm run build). Ingen ny beroende, bara Node och regex.
//
// OBS: bara det som finns i HTML-filerna efter förrenderingen räknas. Todos som bara visas i webbläsaren
// (till exempel i Bokning när man har valt rum eller datum: "Vad kostar varje rum och huset?" och
// "Exakt totalpris när priserna per rum är klara.") syns inte här. De står i src/components/Bokning.jsx.
// Utkastbannern ("Gult = vi väntar på svar") räknas inte, den försvinner när DRAFT = false.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const rot = fileURLToPath(new URL('../../../public/kund/gamlamejeriet/', import.meta.url));
const repoRot = fileURLToPath(new URL('../../../', import.meta.url));

function sidor(dir) {
  const ut = [];
  for (const namn of readdirSync(dir)) {
    const full = path.join(dir, namn);
    if (statSync(full).isDirectory()) {
      if (namn === 'bilder' || namn === 'filer') continue;
      ut.push(...sidor(full));
    } else if (namn === 'index.html') ut.push(full);
  }
  return ut.sort((a, b) => a.localeCompare(b, 'sv'));
}

const ENTITETER = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const avkoda = (s) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITETER[n.toLowerCase()] ?? m);
const text = (html) => avkoda(html.replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

let totalt = 0;
let sidorMed = 0;
const filer = sidor(rot);
for (const fil of filer) {
  const html = readFileSync(fil, 'utf8');
  const todos = [...html.matchAll(/<mark\s+class="todo"[^>]*>(.*?)<\/mark>/gs)].map((m) => text(m[1])).filter((t) => t && t !== 'Gult');
  const adress = '/' + path.relative(rot, path.dirname(fil)).split(path.sep).join('/');
  const visa = adress === '/.' || adress === '/' ? '/ (startsidan)' : adress + '/';
  console.log(`${visa}  ${path.relative(repoRot, fil).split(path.sep).join('/')}  (${todos.length})`);
  todos.forEach((t, i) => console.log(`  ${i + 1}. ${t}`));
  totalt += todos.length;
  if (todos.length) sidorMed++;
}
console.log(`\nTotalt: ${totalt} gula todos på ${sidorMed} av ${filer.length} sidor.`);
console.log('Obs: todos som bara visas i webbläsaren (Bokning: pris efter valt rum, totalpris) finns inte i HTML:en och räknas inte här. Se src/components/Bokning.jsx.');
process.exitCode = totalt === 0 ? 0 : 1;
