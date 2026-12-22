// Skapar branschsidorna i public/ (till exempel /hemsida-frisor).
// Ändra texten här och kör: node scripts/branschsidor.mjs
// Sidhuvud och sidfot hämtas från public/arbete.html, så att de alltid är lika. Skriptet lägger också in
// dem i de handskrivna sidorna (HAND). Ändra alltså menyn i arbete.html och kör skriptet.
// Testet test/branschsidor.test.mjs säger till om en sida inte stämmer med den här filen.

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PACKAGES } from '../public/assets/shared/brief.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

// Priserna är samma som på prissidan. Testet jämför dem med priser.html.
export const PRICES = {
  uf: { name: 'UF-paketet', once: '499', month: '', tail: 'Ingen månadsavgift. Online till 30 juni.' },
  bas: { name: 'Bas', once: '2 999', month: '149', tail: 'Introduktionspris till 31 januari 2027. Ordinarie 3 499 kr.' },
  premium: { name: 'Premium', once: '5 999', month: '299', tail: 'Introduktionspris till 31 januari 2027. Ordinarie 6 999 kr.' },
};

// Bilden som syns när länken delas i sms, DM och mejl.
export const OG = { 'hemsida-frisor': 'og-frisor', 'hemsida-hantverkare': 'og-hantverkare', 'hemsida-kafe': 'og-kafe', 'hemsida-boende': 'og-boende', 'hemsida-uf-foretag': 'og-uf' };

export const PAGES = [
  {
    slug: 'hemsida-frisor', short: 'Frisörer och salonger',
    title: 'Hemsida för frisör och salong med bokning | Nordvy',
    description: 'Hemsida för frisörer och salonger i Skåne, med prislista och bokning på nätet. Fast pris. Se ett gratis utkast innan du bestämmer dig.',
    h1: ['Hemsida för frisörer', 'och salonger.'],
    lead: 'Kunden ser pris, tid och frisör, och bokar själv. Även när du har händerna fulla.',
    demo: 'svallrum', demoName: 'Svallrum', demoText: 'Svallrum är en påhittad salong. Dra i håret, byt färg och testa att boka, inget skickas. Håranimationen är specialbyggd och ingår inte i paketen.',
    asks: 'Fyra frågor du slipper svara på mitt i en klippning',
    needs: [
      ['Vad kostar en klippning?', 'En prislista med behandling, tid och pris, i stället för en bild på en skylt.'],
      ['Finns det en tid på torsdag?', 'Kunden väljer behandling och frisör och ser de tider som är lediga.'],
      ['Är de bra på lockigt hår?', 'Dina egna bilder på klippningar och färger, och vad varje frisör är bäst på.'],
      ['Var ligger salongen?', 'Karta, öppettider och en knapp som ringer direkt från mobilen.'],
    ],
    pkg: 'premium', pkgWhy: 'Bokningen ingår i Premium och går via Cal.com. Du skapar ett eget konto där, det är gratis, och vi kopplar in det. Har du redan ett bokningssystem du trivs med räcker ofta Bas, med en tydlig knapp dit.',
    bring: ['Prislistan', 'Några egna bilder från salongen', 'Öppettider och adress', 'Loggan, om du har en'],
    faq: [
      ['Kan jag behålla det bokningssystem jag har?', 'Ja. Då lägger vi en tydlig knapp till din bokning på sidan. Berätta i intervjun vilket system du använder.'],
      ['Kan jag ändra priserna själv?', 'Skicka ändringen till oss så gör vi den. I Bas ingår en liten ändring per månad och i Premium tre.'],
      ['Jag har bara Instagram. Räcker inte det?', 'Instagram är bra för den som redan följer dig. En hemsida kan hittas av den som söker på Google, och där syns pris, tider och adress på en gång.'],
    ],
    end: ['Se hur din salong', 'kan se ut.'],
  },
  {
    slug: 'hemsida-hantverkare', short: 'Hantverkare',
    title: 'Hemsida för hantverkare i Skåne | Nordvy',
    description: 'Hemsida för målare, snickare och andra hantverkare i Skåne. Visa dina jobb och få förfrågningar till mejlen. Fast pris och gratis utkast.',
    h1: ['Hemsida för', 'hantverkare.'],
    lead: 'Visa jobben du är stolt över och få förfrågningar direkt till mejlen.',
    demo: 'fogstreck', demoName: 'Fogstreck', demoText: 'Fogstreck är ett påhittat snickeri. Dra hyveln över plankan och skicka en låtsasförfrågan. Hyveln och bilderna man drar i är specialbyggda och ingår inte i Bas.',
    asks: 'Det kunden vill veta innan hen ringer',
    needs: [
      ['Har de gjort sådant här förut?', 'Dina egna jobb, gärna med en bild före och en bild efter.'],
      ['Tar de jobb där jag bor?', 'Orterna du åker till står tydligt, så att du slipper samtal om jobb som ligger för långt bort.'],
      ['Vad kommer det att kosta?', 'Kunden skriver vad som ska göras och lämnar sitt nummer. Sedan ringer du upp och ger ett pris.'],
      ['Går de att lita på?', 'Uppgifter om F-skatt och försäkring, om du har det, och omdömen som du redan har fått.'],
    ],
    pkg: 'bas', pkgWhy: 'I Bas ingår ett enkelt kontaktformulär. Vill du ha en offertförfrågan i steg där kunden skickar bilder, säg till så får du ett pris först. Vill du att kunden ska boka hembesök direkt på sidan passar Premium.',
    bring: ['Bilder från jobb du är nöjd med', 'Vilka tjänster du gör, och vilka du inte tar', 'Orterna du åker till', 'Telefonnummer och mejl'],
    faq: [
      ['Mina bilder är tagna med mobilen. Går det?', 'Ja, riktiga bilder från dina jobb är bättre än köpta bilder. Ta dem i dagsljus och torka av linsen först.'],
      ['Kan ni visa priser med ROT-avdrag?', 'Vi kan visa hur ROT fungerar för kunden. En räknare som i vår demosida ingår inte i Bas. Säg till i intervjun om du vill ha en, så får du ett pris.'],
      ['Jag hinner inte skriva några texter.', 'Det behöver du inte. Du pratar in dina svar i intervjun, till exempel i bilen när du har parkerat, och vi skriver texterna.'],
    ],
    end: ['Se hur din firma', 'kan se ut.'],
  },
  {
    slug: 'hemsida-kafe', short: 'Kaféer och restauranger',
    title: 'Hemsida för kafé, bageri och restaurang | Nordvy',
    description: 'Hemsida för kaféer, bagerier och restauranger i Skåne. Meny, öppettider, bordsbokning och förbeställning. Fast pris och gratis utkast.',
    h1: ['Hemsida för kaféer', 'och restauranger.'],
    lead: 'Meny, öppettider och bord på samma ställe, så att gästen hittar rätt innan hen har gått hemifrån.',
    demo: 'korn', demoName: 'KORN', demoText: 'KORN är ett påhittat hamburgerställe. Plocka isär burgaren och fyll påsen, inget skickas. Animationen är specialbyggd och ingår inte i paketen.',
    asks: 'Fyra frågor du slipper ta mitt i lunchen',
    needs: [
      ['Har ni öppet nu?', 'Öppettiderna överst, och sidan säger själv om det är öppet just nu.'],
      ['Vad finns det att äta?', 'Menyn som text i stället för en pdf, så att den går att läsa i mobilen.'],
      ['Kan jag boka bord för sex?', 'Gästen väljer dag, tid och antal, och du får ett mejl om bokningen.'],
      ['Kan jag beställa en tårta?', 'En beställning med datum för hämtning. Betalningen sker med Swish eller på plats.'],
    ],
    pkg: 'premium', pkgWhy: 'Bordsbokning och beställning ingår i Premium. Bokningen går via Cal.com. Du skapar ett eget konto där, det är gratis, och vi kopplar in det. Vill du bara visa meny, öppettider och karta räcker Bas.',
    bring: ['Menyn med priser', 'Öppettiderna, även röda dagar', 'Bilder på maten och lokalen', 'Allergiinformation'],
    faq: [
      ['Menyn ändras ofta. Hur gör vi då?', 'Skicka den nya menyn till oss. I Bas ingår en liten ändring per månad och i Premium tre. Byter du meny varje vecka, säg det i intervjun så hittar vi ett sätt som fungerar.'],
      ['Kan gästerna betala på sidan?', 'I Premium kan gästen betala med Swish till ditt nummer, eller på plats. Pengarna går direkt till dig.'],
      ['Jag finns redan på Google. Behövs en hemsida?', 'Google-profilen är viktig och vi hjälper dig med den. Men där kan du inte bestämma hur menyn, bilderna och bokningen ser ut. Det kan du på hemsidan.'],
    ],
    end: ['Se hur ditt ställe', 'kan se ut.'],
  },
  {
    slug: 'hemsida-boende', short: 'Boenden och upplevelser',
    title: 'Hemsida för B&B, stuga och boende | Nordvy',
    description: 'Hemsida för B&B, stugor, gårdar och upplevelser i Skåne. Bilder på rummen, priser och bokning. Fast pris och gratis utkast.',
    h1: ['Hemsida för boenden', 'och upplevelser.'],
    lead: 'Visa rummen och priserna, och ta emot bokningen själv.',
    demo: 'morgonapplet', demoName: 'Morgonäpplet', demoText: 'Morgonäpplet är ett påhittat gårdsboende med AI-gjorda bilder. Din sida får dina egna foton. Rullgardinen är specialbyggd och ingår inte i paketen.',
    asks: 'Det gästen vill veta före bokningen',
    needs: [
      ['Hur ser rummet ut på riktigt?', 'Dina egna bilder, stora, med ett rum i taget och vad som ingår.'],
      ['Vad kostar det i juli?', 'Priser per säsong som gästen förstår utan att räkna.'],
      ['Är det ledigt den helgen?', 'Gästen skickar en förfrågan för sina datum. Med Smoobu kan sidan också visa lediga nätter.'],
      ['Vad finns det att göra i närheten?', 'Dina egna tips: badet, gårdsbutiken och vägen dit.'],
    ],
    pkg: 'premium', pkgWhy: 'Bokning och upp till fem sidor ingår i Premium. För att visa och boka lediga nätter behöver du ett eget konto hos Smoobu, som kan kosta extra hos dem. Räcker det med bilder, karta och kontakt passar Bas.',
    bring: ['Så stora originalbilder du har', 'Priser per säsong', 'Regler för avbokning', 'Tider för in- och utcheckning'],
    faq: [
      ['Kan jag ha kvar Booking.com eller Airbnb?', 'Ja. Hemsidan är ett ställe till att boka på. Ska kalendrarna stämma av varandra automatiskt beror det på vilket system du har, så det går vi igenom innan vi lovar något.'],
      ['Kan sidan finnas på engelska eller tyska också?', 'En engelsk version finns som tillägg för 695 kr. Behöver du ett annat språk, fråga oss.'],
      ['Använder ni AI-bilder av rummen?', 'Nej. Gästen ska få det som syns på bilden, så vi använder dina egna foton av boendet.'],
    ],
    end: ['Se hur ditt boende', 'kan se ut.'],
  },
  {
    slug: 'hemsida-uf-foretag', short: 'UF-företag',
    title: 'Hemsida för UF-företag, 499 kr | Nordvy',
    description: 'Hemsida för UF-företag med produkter, priser och beställning. 499 kr en gång, ingen månadsavgift, online till 30 juni. Byggd av ett UF-företag.',
    h1: ['Hemsida för', 'UF-företag.'],
    lead: 'Vi driver själva ett UF-företag. Därför kostar sidan 499 kr en gång, utan månadsavgift, och är online till 30 juni.',
    demo: 'blinkflock-uf', demoName: 'Blinkflock UF', demoText: 'Blinkflock UF är påhittat. Produkter, priser och beställningsförfrågan ingår i UF-paketet. Ficklampan är specialbyggd och ingår inte.',
    asks: 'Det kunder och jury frågar er',
    needs: [
      ['Vad säljer ni?', 'Upp till tio produkter med bild, pris och en kort beskrivning.'],
      ['Hur köper jag?', 'En beställningsknapp som skickar förfrågan direkt till er mejl.'],
      ['Vilka är ni?', 'Er berättelse: idén, namnen ni vill visa och skolan om ni vill.'],
      ['Var hittar jag er på mässan?', 'En adress som går att skriva på montern och kortet: ert-namn.nordvyuf.se.'],
    ],
    pkg: 'uf', pkgWhy: 'Bokning och betalning på sidan ingår inte. Egen domän finns som tillägg, och ni får priset av oss innan ni bestämmer er.',
    bring: ['Produktbilder, mobilen räcker', 'Priserna', 'Loggan', 'En mejladress som ni alla läser'],
    faq: [
      ['Vad händer efter 30 juni?', 'Sidan är online till 30 juni, när UF-året är slut. Vill ni fortsätta driva företaget, hör av er innan dess så pratar vi om hur sidan kan vara kvar.'],
      ['Hinner sidan bli klar till mässan?', 'Vi levererar inom 7 dagar från att vi har fått ert material. Har ni mer bråttom finns snabbleverans på 3 dagar för 995 kr extra.'],
      ['Kan vi se sidor ni har gjort åt andra UF-företag?', 'Ja, vi har byggt sidorna för ReBoard UF och Mät & Mätt UF. Mät & Mätt har också inloggning och köp med Swish, som inte ingår i paketet.', ['/arbete', 'Se sidorna och vad de tyckte']],
    ],
    end: ['Se hur ert UF-företag', 'kan se ut.'],
  },
];

// Kundernas egna meningar, ord för ord från /arbete. Testet kollar att de finns där.
export const QUOTES = {
  reboard: { text: 'Den blev mycket bättre än jag hade förväntat mig och de fick verkligen till det precis som jag ville ha det.', who: 'ReBoard UF', url: 'https://reboard.nordvyuf.se/' },
  matt: { text: 'Intervjun var också ett bra möte och hemsidan blev exakt som vi ville!', who: 'Mät & Mätt UF', url: 'https://matochmatt.nordvyuf.se/' },
};

const arrow = '<svg class="arrow" aria-hidden="true"><use href="#i-arrow"/></svg>';

// De handskrivna sidorna som delar sidhuvud och sidfot med /arbete.
export const HAND = ['index', 'exempel', 'priser', 'sa-funkar-det', 'om-oss', 'fragor', 'kontakt'];
const between = (html, from, to) => html.slice(html.indexOf(from), html.indexOf(to) + to.length);
export function frame(slug, arbete = read('../public/arbete.html')) {
  const header = between(arbete, '<header class="head"', '</header>').replace(' aria-current="page" class="on"', '')
    .replace(`<a href="/${slug}">`, `<a href="/${slug}" aria-current="page" class="on">`);
  return { header, footer: between(arbete, '<footer class="foot">', '</footer>') };
}
export function withFrame(slug, html) {
  const { header, footer } = frame(slug);
  return html.replace(between(html, '<header class="head"', '</header>'), () => header).replace(between(html, '<footer class="foot">', '</footer>'), () => footer);
}

export function render(page, arbete = read('../public/arbete.html')) {
  const cut = (from, to) => between(arbete, from, to);
  const { header, footer } = frame(page.slug, arbete);
  const symbols = cut('<svg width="0" height="0"', '</symbol>\n</svg>');
  const price = PRICES[page.pkg];
  const quote = QUOTES[['hemsida-kafe', 'hemsida-uf-foretag'].includes(page.slug) ? 'matt' : 'reboard'];
  const ni = page.pkg === 'uf';
  const others = PAGES.filter((p) => p !== page);
  const ld = {
    '@context': 'https://schema.org', '@type': 'Service', name: page.h1.join(' ').replace(/\.$/, ''), description: page.description,
    url: `__ORIGIN__/${page.slug}`, areaServed: { '@type': 'AdministrativeArea', name: 'Skåne' },
    provider: { '@type': 'ProfessionalService', name: 'Nordvy UF', url: '__ORIGIN__/' },
    offers: { '@type': 'Offer', name: price.name, price: price.once.replace(' ', ''), priceCurrency: 'SEK' },
  };
  return `<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<!-- Skapad av scripts/branschsidor.mjs. Ändra texten där, inte här. -->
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
<meta property="og:image" content="__ORIGIN__/assets/img/${OG[page.slug]}.jpg">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<link rel="stylesheet" href="/assets/undersida.css">
<script src="/assets/boot.js"></script>
<script type="module" src="/assets/sida.js"></script>
<script type="application/ld+json">
${JSON.stringify(ld).replaceAll('<', '\\u003c')}
</script>
</head>
<body class="under">
<a class="skip" href="#main">Hoppa till innehållet</a>

${symbols}

${header}

<main id="main">
<section class="b-top">
  <div class="wrap">
    <h1>${esc(page.h1[0])} <em>${esc(page.h1[1])}</em></h1>
    <p class="lead">${esc(page.lead)}</p>
    <div class="b-cta">
      <a class="btn btn-p btn-lg" href="/intervju">Få ett gratis utkast ${arrow}</a>
      <a class="btn btn-g btn-lg" href="https://cal.com/nordvy-zovyfw" data-cal="nordvy-zovyfw" target="_blank" rel="noopener">Boka möte</a>
    </div>
    <p class="b-quiet">Gratis utkast inom 2 vardagar. ${price.once} kr${price.month ? ` + ${price.month} kr i månaden` : ' en gång'}, och ${ni ? 'ni' : 'du'} betalar först efter 7 dagars test.</p>
    <a class="b-demo" href="/demo/${page.demo}/" aria-label="Prova demosidan ${esc(page.demoName)}">
      <img src="/assets/img/demo/${page.demo}.webp" alt="Demosidan ${esc(page.demoName)} på en dator" width="1040" height="650" decoding="async">
      <span class="btn btn-p">Prova ${esc(page.demoName)}</span>
    </a>
    <p class="b-quiet">${esc(page.demoText)}</p>
  </div>
</section>

<section class="b-who">
  <div class="wrap b-two">
    <div>
      <h2>Vilka är vi?</h2>
      <p>Fyra gymnasieelever i Malmö som driver Nordvy UF. Vi bygger sidan för hand, och ${ni ? 'ni' : 'du'} pratar alltid direkt med någon av oss.</p>
      <a class="btn btn-g" href="tel:+46763156835">Ring 076-315 68 35</a>
    </div>
    <figure>
      <blockquote>”${esc(quote.text)}”</blockquote>
      <figcaption>${esc(quote.who)}, kund hos oss. <a href="${quote.url}" target="_blank" rel="noopener">Se deras sida</a></figcaption>
    </figure>
  </div>
</section>

<section class="b-asks">
  <div class="wrap">
    <h2>${esc(page.asks)}.</h2>
    <dl>
${page.needs.map(([q, a]) => `      <div><dt>${esc(q)}</dt><dd>${esc(a)}</dd></div>`).join('\n')}
    </dl>
  </div>
</section>

<section class="b-price">
  <div class="wrap b-two">
    <div>
      <h2>Vad det kostar.</h2>
      <p class="b-sum"><b>${price.once} kr</b> en gång${price.month ? `, sedan ${price.month} kr i månaden` : ''}</p>
      <p>${esc(price.name)}. ${esc(price.tail)}</p>
      <p>${esc(page.pkgWhy)}</p>
      <p>${ni ? 'Ni betalar först när sidan har varit live i 7 dagar. Vill ni inte behålla den tar vi ner den, och ni betalar ingenting.' : 'Du betalar först när sidan har varit live i 7 dagar. Vill du inte behålla den tar vi ner den, och du betalar ingenting.'}</p>
      <a class="link" href="/priser">Jämför paketen <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>
    </div>
    <div class="b-bring">
      <h3>Bra att ha framme</h3>
      <ul>
${page.bring.map((x) => `        <li>${esc(x)}</li>`).join('\n')}
      </ul>
      <p>Saknar ${ni ? 'ni' : 'du'} något? Börja ändå. Vi löser resten tillsammans.</p>
    </div>
  </div>
</section>

<section class="b-faq">
  <div class="wrap">
    <h2>Vanliga frågor.</h2>
    <div class="faq">
${page.faq.map(([q, a, link]) => `      <details><summary>${esc(q)}<span class="plus" aria-hidden="true"></span></summary><p>${esc(a)}${link ? ` <a href="${link[0]}">${esc(link[1])}</a>` : ''}</p></details>`).join('\n')}
    </div>
  </div>
</section>

<section class="b-end">
  <div class="wrap">
    <h2>${esc(page.end[0])} <em>${esc(page.end[1])}</em></h2>
    <p class="lead">Svara på frågorna på ungefär 10 minuter. ${ni ? 'Ni' : 'Du'} kan skriva eller prata.</p>
    <a class="btn btn-p btn-lg" href="/intervju">Starta intervjun ${arrow}</a>
    <nav class="b-others" aria-label="Fler branscher">
      <p>Driver ${ni ? 'ni' : 'du'} något annat?</p>
      <ul>
${others.map((p) => `        <li><a href="/${p.slug}">${esc(p.short)}</a></li>`).join('\n')}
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const page of PAGES) writeFileSync(new URL(`../public/${page.slug}.html`, import.meta.url), render(page));
  for (const slug of HAND) {
    const file = new URL(`../public/${slug}.html`, import.meta.url);
    writeFileSync(file, withFrame(slug, read(file)));
  }
  console.log(`${PAGES.length} sidor skapade. Paket i brief.js: ${Object.keys(PACKAGES).join(', ')}`);
}
