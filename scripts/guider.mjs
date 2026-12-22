// Skapar sidorna som svarar på det folk söker på: /hemsida-malmo, /vad-kostar-en-hemsida och /hjalp-med-hemsida.
// Lägger också in frågorna från /fragor som strukturerad data, så att sökmotorer och AI-tjänster kan läsa dem.
// Ändra texten här och kör: node scripts/guider.mjs
// Testet test/guider.test.mjs säger till om en sida inte stämmer med den här filen.

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PRICES, QUOTES, frame } from './branschsidor.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const plain = (html) => html.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').replaceAll('&nbsp;', ' ').replace(/\s+/g, ' ').trim();
const arrow = '<svg class="arrow" aria-hidden="true"><use href="#i-arrow"/></svg>';
const kr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
const num = (s) => Number(s.replace(' ', '') || 0);
// Vad paketet kostar första året: engångspriset och tolv månadsavgifter.
export const firstYear = (key) => num(PRICES[key].once) + 12 * num(PRICES[key].month);

const tel = '<a class="btn btn-g btn-lg" href="tel:+46763156835">Ring 076-315 68 35</a>';

export const GUIDES = [
  {
    slug: 'hemsida-malmo', og: 'og-start', crumb: 'Hemsida i Malmö',
    title: 'Hemsida för företag i Malmö, webbdesign till fast pris',
    description: 'Vi bygger hemsidor åt småföretag i Malmö. Gratis utkast inom 2 vardagar, klar inom 7 dagar och fast pris från 2 999 kr. Betala efter 7 dagars test.',
    h1: ['Hemsida för företag', 'i Malmö.'],
    lead: 'Vi är fyra gymnasieelever i Malmö som bygger hemsidor åt frisörer, kaféer, hantverkare och andra småföretag här.',
    body: () => `
<section class="b-who">
  <div class="wrap b-two">
    <div>
      <h2>Bra att veta om oss.</h2>
      <p>Nordvy UF är ett UF-företag som drivs av fyra gymnasieelever i Malmö. I december 2026 vann vi pitchtävlingen Draknästet. Du pratar alltid direkt med någon av oss.</p>
      <a class="link" href="/om-oss">Läs om oss <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>
    </div>
    <figure>
      <blockquote>”${esc(QUOTES.reboard.text)}”</blockquote>
      <figcaption>ReBoard UF i Malmö, kund hos oss. <a href="${QUOTES.reboard.url}" target="_blank" rel="noopener">Se deras sida</a></figcaption>
    </figure>
  </div>
</section>

<section class="b-asks">
  <div class="wrap">
    <h2>Det här får du.</h2>
    <dl>
      <div><dt>Ett gratis utkast först</dt><dd>Berätta om företaget på ungefär 10 minuter. Inom 2 vardagar får du en länk till ett utkast, utan köpkrav.</dd></div>
      <div><dt>En sida som syns i Malmö</dt><dd>Vi skriver vad du gör och var du finns så att Google förstår det, och hjälper dig att komma igång med en Google-profil. Ingen kan lova en viss plats i sökresultatet, och det gör inte vi heller.</dd></div>
      <div><dt>Bokning och betalning, om du behöver</dt><dd>I Premium kan kunden boka en tid och betala med Swish direkt på sidan.</dd></div>
      <div><dt>Klar inom 7 dagar</dt><dd>Räknat från att vi har fått ditt material. Du testar sidan i 7 dagar innan du betalar.</dd></div>
    </dl>
  </div>
</section>

<section class="b-price">
  <div class="wrap">
    <h2>Vad det kostar.</h2>
    ${table()}
    <a class="link" href="/vad-kostar-en-hemsida">Jämför med andra sätt att skaffa hemsida <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>
  </div>
</section>`,
    faq: [
      ['Är ni en webbyrå i Malmö?', 'Vi är ett UF-företag, inte en vanlig webbyrå. Vi hjälper dig med samma grunder: webbdesign, texter, domän och teknik, fast bara för småföretag och till fast pris.'],
      ['Kan vi träffas?', 'Ja, vi finns i Malmö. Oftast räcker ett kort möte online eller ett samtal, och du väljer det som passar dig.'],
      ['Bygger ni åt företag utanför Malmö?', 'Ja, i hela Skåne, till exempel Lund, Helsingborg, Kristianstad, Ystad och Trelleborg.'],
      ['Hur snabbt syns sidan på Google?', 'Det brukar ta från några dagar till några veckor innan en ny sida syns. Vi anmäler den till Google när den går live.'],
      ['Kan ni göra om en sida jag redan har?', 'Ja. Skicka adressen, så visar vi i utkastet hur den kan se ut. Du kan behålla din domän.'],
    ],
    end: ['Se hur din sida', 'kan se ut.'],
  },
  {
    slug: 'vad-kostar-en-hemsida', og: 'og-start', crumb: 'Vad kostar en hemsida?',
    title: 'Vad kostar en hemsida för småföretag? | Nordvy',
    description: 'En enkel hemsida för ett småföretag kostar ofta 2 500 till 8 000 kr första året. Se vad som ingår, vad som kostar extra och vad du ska fråga innan du köper.',
    h1: ['Vad kostar', 'en hemsida?'],
    lead: 'En enkel hemsida för ett småföretag kostar ofta mellan 2 500 och 8 000 kr första året. Större sidor från en byrå kostar mer.',
    body: () => `
<section class="b-price">
  <div class="wrap">
    <h2>Fyra sätt att skaffa hemsida.</h2>
    <div class="g-scroll">
    <table class="g-table">
      <thead><tr><th scope="col">Sätt</th><th scope="col">Kostar</th><th scope="col">Passar dig som</th></tr></thead>
      <tbody>
        <tr><th scope="row">Bygga själv i ett verktyg</th><td data-l="Kostar">En avgift varje månad, och din egen tid</td><td data-l="Passar dig som">har tid och tycker att det är roligt</td></tr>
        <tr><th scope="row">Köpa en färdig sida till fast pris</th><td data-l="Kostar">2 495 till 3 995 kr, plus webbhotell och domän</td><td data-l="Passar dig som">vill sköta sidan själv efteråt</td></tr>
        <tr><th scope="row">Paket med månadsavgift</th><td data-l="Kostar">4 700 till 7 600 kr första året</td><td data-l="Passar dig som">vill att någon annan sköter tekniken</td></tr>
        <tr><th scope="row">Större sida från en byrå</th><td data-l="Kostar">Offert, oftast mer än paketen</td><td data-l="Passar dig som">har många sidor eller egna system</td></tr>
      </tbody>
    </table>
    </div>
    <p class="g-note">Priserna kommer från sju leverantörers öppna prislistor som vi läste i november 2026. De är utan moms och kan ha ändrats sedan dess. Vi säljer själva hemsidor, så jämför gärna på egen hand också.</p>
  </div>
</section>

<section class="b-asks">
  <div class="wrap">
    <h2>Fråga det här innan du köper.</h2>
    <dl>
      <div><dt>Vad kostar första året totalt?</dt><dd>Lägg ihop engångspriset, tolv månadsavgifter, domän och webbhotell. Då går det att jämföra.</dd></div>
      <div><dt>Hur länge binder jag mig?</dt><dd>Bindningstiden kan vara 12 eller 24 månader. Räkna då ut vad hela tiden kostar.</dd></div>
      <div><dt>Vem äger domänen?</dt><dd>Domänen ska stå i ditt företags namn. Annars kan det bli svårt att byta leverantör.</dd></div>
      <div><dt>Vad kostar en ändring?</dt><dd>Öppettider och priser ändras. Fråga hur många ändringar som ingår och vad nästa kostar.</dd></div>
      <div><dt>Får jag se sidan innan jag betalar?</dt><dd>Be om ett utkast, eller om att få prata med en tidigare kund.</dd></div>
    </dl>
  </div>
</section>

<section class="b-price">
  <div class="wrap">
    <h2>Så mycket kostar det hos oss.</h2>
    ${table()}
    <a class="link" href="/priser">Se allt som ingår <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>
  </div>
</section>`,
    faq: [
      ['Vad kostar en hemsida i månaden?', 'Hos oss 149 kr i Bas och 299 kr i Premium. Då ingår hosting, domän, support och små ändringar. UF-paketet har ingen månadsavgift.'],
      ['Varför skiljer sig priserna så mycket?', 'Det beror mest på hur många sidor du behöver, om kunderna ska kunna boka eller betala, och vem som skriver texterna och sköter sidan efteråt.'],
      ['Vad kostar en hemsida med bokning?', 'Hos oss 5 999 kr en gång och 299 kr i månaden, i introduktionspris till 31 januari 2027. Ordinarie engångspris är 6 999 kr.'],
      ['Kan jag få en hemsida gratis?', 'Utkastet är gratis hos oss, men inte den färdiga sidan. Gratisverktyg finns, men ofta med verktygets reklam och utan egen domän.'],
    ],
    end: ['Se din sida', 'innan du betalar.'],
  },
  {
    slug: 'hjalp-med-hemsida', og: 'og-start', crumb: 'Hjälp med hemsida',
    title: 'Hjälp med hemsida till fast pris, från 2 999 kr | Nordvy',
    description: 'Behöver du någon som fixar hemsidan åt ditt företag? Vi gör design, texter och teknik till fast pris. Se ett gratis utkast innan du bestämmer dig.',
    h1: ['Hjälp med', 'hemsidan.'],
    lead: 'Letar du efter en hemsidefixare? Du berättar om ditt företag, och vi fixar hemsidan åt dig till ett fast pris.',
    body: () => `
<section class="b-asks">
  <div class="wrap">
    <h2>Vad behöver du hjälp med?</h2>
    <dl>
      <div><dt>Jag har ingen hemsida</dt><dd>Vi gör en från början: design, texter, domän och teknik. Du behöver inte kunna något om hemsidor.</dd></div>
      <div><dt>Min hemsida är gammal</dt><dd>Skicka adressen, så visar vi i ett gratis utkast hur en ny kan se ut. Du kan behålla din domän.</dd></div>
      <div><dt>Kunder ska kunna boka eller betala</dt><dd>I Premium kan de boka en tid och betala med Swish direkt på sidan.</dd></div>
      <div><dt>Jag vill synas på Google</dt><dd>Vi skriver vad du gör och var du finns så att Google förstår det, och hjälper dig att komma igång med en Google-profil. Ingen kan lova en viss plats i sökresultatet.</dd></div>
      <div><dt>Någon behöver sköta sidan</dt><dd>Hosting, domän, support och små ändringar ingår i månadsavgiften.</dd></div>
    </dl>
  </div>
</section>

<section class="b-price">
  <div class="wrap">
    <h2>Vad hjälpen kostar.</h2>
    ${table()}
    <a class="link" href="/priser">Se allt som ingår <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>
  </div>
</section>

<section class="b-who">
  <div class="wrap b-two">
    <div>
      <h2>Vilka som hjälper dig.</h2>
      <p>Nordvy UF drivs av fyra gymnasieelever i Malmö. Vi bygger hemsidor åt småföretag i hela Skåne, och du pratar alltid direkt med någon av oss.</p>
      <a class="link" href="/arbete">Se sidor vi har byggt <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>
    </div>
    <figure>
      <blockquote>”${esc(QUOTES.reboard.text)}”</blockquote>
      <figcaption>ReBoard UF i Malmö, kund hos oss. <a href="${QUOTES.reboard.url}" target="_blank" rel="noopener">Se deras sida</a></figcaption>
    </figure>
  </div>
</section>`,
    faq: [
      ['Vad kostar det att få hjälp med en hemsida?', 'Bas kostar 2 999 kr och 149 kr i månaden. Premium med bokning och betalning kostar 5 999 kr och 299 kr i månaden. Det är introduktionspriser till 31 januari 2027.'],
      ['Kan jag få en billig hemsida till mitt företag?', 'Bas är vårt billigaste paket för företag. Priset är fast, så du vet hela kostnaden innan du bestämmer dig. UF-företag betalar 499 kr.'],
      ['Måste jag skriva texterna själv?', 'Nej. Du svarar på frågor om företaget i ungefär 10 minuter, och sedan skriver vi texterna. Du läser och ändrar innan sidan går live.'],
      ['Hur snabbt kan ni hjälpa mig?', 'Du får ett gratis utkast inom 2 vardagar. Sidan är klar inom 7 dagar från att vi har fått ditt material.'],
    ],
    end: ['Se din sida', 'innan du bestämmer dig.'],
  },
];

function table() {
  const row = (key, what) => `        <tr><th scope="row">${PRICES[key].name}</th><td data-l="En gång">${PRICES[key].once} kr</td><td data-l="Per månad">${PRICES[key].month ? `${PRICES[key].month} kr` : 'Ingen'}</td><td data-l="Första året">${kr(firstYear(key))} kr</td><td data-l="För dig som">${what}</td></tr>`;
  return `<div class="g-scroll">
    <table class="g-table">
      <thead><tr><th scope="col">Paket</th><th scope="col">En gång</th><th scope="col">Per månad</th><th scope="col">Första året</th><th scope="col">För dig som</th></tr></thead>
      <tbody>
${row('bas', 'vill synas och få förfrågningar')}
${row('premium', 'vill ta emot bokningar och betalningar')}
${row('uf', 'driver ett UF-företag, sidan är online till 30 juni')}
      </tbody>
    </table>
    </div>
    <p class="g-note">Introduktionspris till 31 januari 2027. Ordinarie engångspris är 3 499 kr för Bas och 6 999 kr för Premium. Ingen bindningstid, och du betalar först när sidan har varit live i 7 dagar.</p>`;
}

export const faqLd = (items) => ({ '@type': 'FAQPage', mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const script = (graph) => `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c')}\n</script>`;
const crumbs = (name, slug) => ({ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Nordvy', item: '__ORIGIN__/' }, { '@type': 'ListItem', position: 2, name, item: `__ORIGIN__/${slug}` }] });

export function render(page, arbete = read('../public/arbete.html')) {
  const { header, footer } = frame(page.slug, arbete);
  const a = arbete.indexOf('<svg width="0" height="0"');
  const symbols = arbete.slice(a, arbete.indexOf('</symbol>\n</svg>') + '</symbol>\n</svg>'.length);
  const others = GUIDES.filter((p) => p !== page);
  return `<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<!-- Skapad av scripts/guider.mjs. Ändra texten där, inte här. -->
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
<meta name="theme-color" content="#faf9f5">
<link rel="canonical" href="__ORIGIN__/${page.slug}">
<meta property="og:type" content="website">
<meta property="og:locale" content="sv_SE">
<meta property="og:site_name" content="Nordvy">
<meta property="og:url" content="__ORIGIN__/${page.slug}">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:image" content="__ORIGIN__/assets/img/${page.og}.jpg">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/undersida.css">
<script src="/assets/boot.js"></script>
<script type="module" src="/assets/sida.js"></script>
${script([crumbs(page.crumb, page.slug), faqLd(page.faq)])}
</head>
<body class="under">
<a class="skip" href="#main">Hoppa till innehållet</a>

${symbols}

${header}

<main id="main">
<section class="b-top g-top">
  <div class="wrap">
    <h1>${esc(page.h1[0])} <em>${esc(page.h1[1])}</em></h1>
    <p class="lead">${esc(page.lead)}</p>
    <div class="b-cta">
      <a class="btn btn-p btn-lg" href="/intervju">Få ett gratis utkast ${arrow}</a>
      ${tel}
    </div>
  </div>
</section>
${page.body()}

<section class="b-faq">
  <div class="wrap">
    <h2>Vanliga frågor.</h2>
    <div class="faq">
${page.faq.map(([q, x]) => `      <details><summary>${esc(q)}<span class="plus" aria-hidden="true"></span></summary><p>${esc(x)}</p></details>`).join('\n')}
    </div>
  </div>
</section>

<section class="b-end">
  <div class="wrap">
    <h2>${esc(page.end[0])} <em>${esc(page.end[1])}</em></h2>
    <p class="lead">Svara på frågorna på ungefär 10 minuter. Du kan skriva eller prata.</p>
    <a class="btn btn-p btn-lg" href="/intervju">Starta intervjun ${arrow}</a>
    <nav class="b-others" aria-label="Läs mer">
      <ul>
${others.map((o) => `        <li><a href="/${o.slug}">${esc(o.crumb)}</a></li>`).join('\n')}
        <li><a href="/exempel">Exempel att prova</a></li>
        <li><a href="/arbete">Arbete vi gjort</a></li>
      </ul>
    </nav>
  </div>
</section>
</main>

${footer}
</body>
</html>
`;
}

// Frågorna på /fragor som strukturerad data, hämtade ur sidan så att de alltid är lika.
export function questions(html) {
  return [...html.matchAll(/<details[^>]*><summary>([\s\S]*?)<span class="plus"[\s\S]*?<\/summary>([\s\S]*?)<\/details>/g)].map((m) => [plain(m[1]), plain(m[2])]);
}
export function withFaq(html) {
  const clean = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n/, '');
  return clean.replace('</head>', () => `${script([crumbs('Vanliga frågor', 'fragor'), faqLd(questions(clean))])}\n</head>`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const page of GUIDES) writeFileSync(new URL(`../public/${page.slug}.html`, import.meta.url), render(page));
  const fragor = new URL('../public/fragor.html', import.meta.url);
  writeFileSync(fragor, withFaq(read(fragor)));
  console.log(`${GUIDES.length} guider skapade`);
}
