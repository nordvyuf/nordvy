// Delad logik för självintervjun. Körs både i webbläsaren och i Workern.
// Inga beroenden och inget DOM här – bara rena funktioner som går att testa.
//
// Checklistan och reglerna kommer från dokumentet "Nordvy – intervjuchatten".
// Appen (inte AI:n) håller reda på vad som är ifyllt, räknar förloppet och
// avgör när intervjun får avslutas.

export const PACKAGES = {
  uf: { id: 'uf', name: 'UF-paket', oneTime: 499, monthly: 0 },
  bas: { id: 'bas', name: 'Bas', oneTime: 2999, ordinary: 3499, monthly: 149 },
  premium: { id: 'premium', name: 'Premium', oneTime: 5999, ordinary: 6999, monthly: 299 },
};

export const INDUSTRIES = {
  frisor: { label: 'Frisör & skönhet', short: 'Salong' },
  cafe: { label: 'Café & restaurang', short: 'Café' },
  hantverk: { label: 'Hantverk & bygg', short: 'Hantverkare' },
  butik: { label: 'Butik', short: 'Butik' },
  halsa: { label: 'Hälsa & träning', short: 'Hälsa' },
  tjanst: { label: 'Tjänsteföretag', short: 'Företag' },
};

// nivå 1 = obligatorisk, 2 = ska frågas (svar eller "saknas"), 0 = fylls i av appen.
// Ordningen är den vi frågar i. Vilka fält som frågas beror på typen av företag (se PLAN nedan).
// pick: svarsknapparna är själva valen, så frågan måste alltid vara checklistans (inte AI:ns ord).
export const FIELDS = [
  { key: 'foretagsnamn', label: 'Företagsnamn', level: 1, about: 'Företagets namn.', question: 'Vad heter ditt företag?' },
  { key: 'foretagstyp', label: 'Typ av företag', level: 1, about: 'Vilken sorts företag det är. Styr vilka frågor som ställs.', question: 'Vilket av de här passar bäst in på er?', chips: ['UF-företag', 'Butik, café eller salong', 'Hantverk eller tjänster hos kunden', 'Säljer på nätet', 'Säljer till andra företag', 'Förening', 'Annat'], pick: true },
  { key: 'bransch', label: 'Bransch', level: 1, about: 'Vad de gör, i en mening.', question: 'Vad gör ni? Beskriv det gärna i en mening.' },
  { key: 'ort_omrade', label: 'Ort / område', level: 1, about: 'Var de verkar och var de vill synas.', question: 'Var finns ni, och i vilket område vill ni synas?' },
  { key: 'tjanster_produkter', label: 'Tjänster / produkter', level: 1, about: 'Lista VARJE tjänst eller produkt separat: namn och kort beskrivning. Pris bara om kunden själv anger det.', question: 'Vilka tjänster eller produkter erbjuder ni? Skriv dem som en lista.' },
  { key: 'priser', label: 'Priser', level: 2, about: 'Priser som ska synas på sidan, exakt som kunden anger. Eller att de inte vill visa priser.', question: 'Vad kostar det hos er? Skriv de priser som ska synas, eller säg att ni inte vill visa priser.', chips: ['Vi visar inga priser'] },
  // Det här fick vi fråga ReBoard UF om i efterhand (mått, virke, skötsel). Bara för den som säljer produkter.
  { key: 'produktdetaljer', label: 'Om produkterna', level: 2, about: 'Det köparen vill veta om produkterna: storlek eller mått, vad de är gjorda av, vad de passar till och skötsel.', question: 'Berätta lite mer om produkterna: storlek eller mått, vad de är gjorda av, och om något är bra att veta, till exempel skötsel.' },
  { key: 'mal_med_sidan', label: 'Mål med sidan', level: 1, about: 'Boka tid, beställa, ringa, visa arbeten eller bara visa information.', question: 'Vad är det viktigaste en besökare ska kunna göra på sidan?', chips: ['Boka tid', 'Beställa eller köpa', 'Ringa eller mejla', 'Se våra arbeten', 'Hitta information'], multi: true, pick: true },
  { key: 'stil', label: 'Stil', level: 1, about: 'Känsla, färger och gärna sidor de gillar.', question: 'Vilken känsla ska sidan ha? Nämn gärna färger eller en sida du gillar.', chips: ['Varm och personlig', 'Ren och modern', 'Exklusiv', 'Lekfull', 'Naturnära'] },
  { key: 'varfor_valja_oss', label: 'Varför välja er', level: 2, about: 'Vad som gör dem bättre eller annorlunda, med kundens egna ord.', question: 'Varför väljer kunder just er?' },
  { key: 'erfarenhet', label: 'Erfarenhet', level: 2, about: 'Hur länge de funnits eller hållit på.', question: 'Hur länge har ni funnits eller hållit på?' },
  { key: 'om_oss', label: 'Vilka ni är', level: 2, about: 'Vilka som driver företaget och vem som gör vad. Förnamn räcker.', question: 'Vem eller vilka driver företaget, och vem gör vad? Förnamn räcker.' },
  { key: 'malgrupp', label: 'Målgrupp', level: 2, about: 'Vilka kunderna är, t.ex. privatpersoner eller företag, ålder, närområde.', question: 'Vilka är era kunder? Till exempel privatpersoner eller företag.' },
  { key: 'befintlig_sida', label: 'Hemsida i dag', level: 2, about: 'Adressen till en hemsida de redan har, eller att de inte har någon.', question: 'Har ni en hemsida i dag? Skriv adressen i så fall.', chips: ['Nej, ingen hemsida'] },
  { key: 'sprak', label: 'Språk', level: 2, about: 'Svenska, engelska eller båda.', question: 'Ska sidan vara på svenska, engelska eller båda?', chips: ['Svenska', 'Engelska', 'Båda'], pick: true },
  { key: 'funktioner', label: 'Funktioner', level: 1, about: 'Bokning, kontaktformulär, karta, webshop.', question: 'Vad ska gå att göra på sidan? Välj det som passar.', chips: ['Bokning', 'Beställning', 'Webshop', 'Betalning med Swish', 'Kontaktformulär', 'Karta'], multi: true, pick: true },
  { key: 'bestallning', label: 'Beställning och betalning', level: 2, about: 'Hur kunderna beställer och betalar.', question: 'Hur vill ni att kunderna beställer och betalar?', chips: ['Swish', 'Kort', 'Faktura', 'Kontant', 'Vet inte än'], multi: true, pick: true },
  { key: 'leverans', label: 'Leverans', level: 2, about: 'Hur köparen får varan: var man hämtar, eller att den skickas och vad frakten kostar, och hur snart den är klar.', question: 'Hur får kunden varan? Till exempel att man hämtar den, eller att ni skickar och vad frakten kostar.', chips: ['Kunden hämtar', 'Vi skickar', 'Båda delarna'] },
  // Numret skickas aldrig till AI:n (fältet är "enkelt" i interview.js och siffror döljs).
  { key: 'swish', label: 'Swish-nummer', level: 2, about: 'Företagets Swish-nummer, som kunderna betalar till på sidan.', question: 'Vilket Swish-nummer ska kunderna betala till? Det ska vara företagets nummer, inte någons privata.', chips: ['Vi har inget än'] },
  { key: 'kontakt', label: 'Kontakt', level: 1, about: 'Telefon, mejl och adress.', question: 'Vilka kontaktuppgifter ska stå på sidan? Telefon, mejl och adress.' },
  { key: 'oppettider', label: 'Öppettider', level: 2, about: 'Exakt som kunden anger. "saknas" om de inte har fasta tider.', question: 'Har ni öppettider? Säljer ni bara online räcker det att säga det.', chips: ['Vi har inga fasta tider', 'Vi säljer bara online'] },
  { key: 'sociala_lankar', label: 'Sociala länkar', level: 1, about: 'Instagram, Facebook, LinkedIn med mera.', question: 'Har ni Instagram, Facebook eller andra sociala medier? Skriv gärna namnen eller länkarna.', chips: ['Vi har inga'] },
  // "Ladda upp …" öppnar filväljaren i intervjun (se UPLOAD_CHIPS). Filerna följer med mejlet till Nordvy.
  { key: 'logga', label: 'Logga', level: 2, about: 'Har de en logga? Den laddas upp i intervjun med en knapp.', question: 'Har ni en logga?', chips: ['Ladda upp loggan', 'Nej, ingen logga', 'Jag mejlar den senare'] },
  { key: 'logga_status', label: 'Logga: status', level: 0, about: 'ej verifierad eller saknas.' },
  { key: 'bilder', label: 'Bilder', level: 2, about: 'Bilder på lokal, produkter, personal eller arbeten. De laddas upp i intervjun med en knapp.', question: 'Har ni bilder på lokalen, produkterna eller era arbeten?', chips: ['Ladda upp bilder', 'Inte än', 'Jag mejlar dem senare'] },
  { key: 'egna_texter', label: 'Egna texter', level: 2, about: 'Texter de redan har, t.ex. om oss eller tjänstebeskrivningar.', question: 'Har ni texter som redan är skrivna, till exempel en presentation av företaget?', chips: ['Ja, det har vi', 'Nej'] },
  { key: 'omdomen', label: 'Omdömen', level: 2, about: 'Bara riktiga omdömen som de har tillstånd att visa, med texten och förnamnet på den som skrev.', question: 'Har ni omdömen från riktiga kunder som ni får visa?', chips: ['Ja, det har vi', 'Nej, inga än'] },
  { key: 'doman_onskemal', label: 'Domän', level: 1, about: 'Önskat sidnamn eller webbadress.', question: 'Vilken webbadress skulle ni vilja ha? Till exempel dittforetag.se.', chips: ['Vet inte än'] },
  { key: 'undvik', label: 'Övriga önskemål', level: 2, about: 'Allt annat kunden vill ha med (färger, känsla, flera sidor, animationer) och det de inte vill ha.', question: 'Är det något mer ni vill ha med på sidan, eller något ni inte vill ha?', chips: ['Nej, inget mer'] },
  { key: 'referens_ok', label: 'Referens', level: 1, about: 'Får Nordvy visa sidan som exempel? Ja eller nej.', question: 'Får Nordvy visa er färdiga sida som exempel för andra kunder?', chips: ['Ja', 'Nej'] },
];

export const FIELD = Object.fromEntries(FIELDS.map((f) => [f.key, f]));
export const KEYS = FIELDS.map((f) => f.key);
// Alla fält som någon typ av företag får frågor om. Vilka som frågas just nu ger plan(brief).
export const NEED = FIELDS.filter((f) => f.level > 0).map((f) => f.key);
// Räcker för ett första utkast av sidan.
export const CORE = ['foretagsnamn', 'bransch', 'ort_omrade', 'tjanster_produkter', 'mal_med_sidan', 'stil'];

/* -------------------------------------------------- typer av företag */

// Typen styr vilka frågor som ställs, hur de formuleras och vad som krävs innan intervjun är klar.
// "hint" går till AI:n, så att frågorna passar den som svarar.
export const PROFILES = {
  uf: {
    label: 'UF-företag',
    hint: 'Gymnasieelever som driver ett UF-företag under ett läsår. Ställ korta, enkla frågor och ge gärna ett exempel i frågan. Inga facktermer. Fråga inte om domäner, funktioner, öppettider eller hur länge de funnits.',
  },
  lokal: {
    label: 'Butik, café eller salong',
    hint: 'Har en lokal som kunderna besöker. Adress, öppettider, priser och hur man bokar eller beställer är det viktigaste på sidan.',
  },
  hantverk: {
    label: 'Hantverk eller tjänster hos kunden',
    hint: 'Jobbar hemma hos kunden eller på plats. Vilka orter de tar jobb i, vilka tjänster, offert och bilder på tidigare jobb är det viktigaste.',
  },
  webshop: {
    label: 'Säljer på nätet',
    hint: 'Säljer produkter online utan lokal. Produkter, priser, betalning och leverans är det viktigaste.',
  },
  b2b: {
    label: 'Säljer till andra företag',
    hint: 'Kunderna är företag eller organisationer. Vad besökaren ska göra (boka demo, begära offert), språk och en befintlig hemsida är det viktigaste.',
  },
  forening: {
    label: 'Förening',
    hint: 'En förening eller klubb, inget företag. Säg "föreningen", aldrig "företaget", och "medlemmar" eller "de som är med" i stället för "kunder". Vad man kan vara med på, vad det kostar, hur man anmäler sig och vem man kontaktar är det viktigaste.',
  },
  tjanst: { label: 'Annat', hint: '' },
};

// Fält som en typ av företag inte får frågor om.
const SKIP = {
  uf: ['erfarenhet', 'befintlig_sida', 'sprak', 'funktioner', 'oppettider', 'egna_texter', 'doman_onskemal'],
  lokal: ['sprak', 'bestallning', 'malgrupp'],
  hantverk: ['sprak', 'bestallning'],
  webshop: ['sprak', 'oppettider'],
  b2b: ['oppettider', 'bestallning', 'priser'],
  forening: ['sprak', 'bestallning', 'omdomen'],
  tjanst: ['sprak', 'bestallning'],
};

// Fält som bara frågas när de behövs. Produktfrågorna gäller den som säljer varor, och
// Swish-numret bara den som vill ta betalt med Swish.
const SELLS_GOODS = (b) => ['uf', 'webshop'].includes(profileOf(b));
const ONLY_IF = {
  produktdetaljer: SELLS_GOODS,
  leverans: SELLS_GOODS,
  swish: (b) => /swish/i.test(`${b.bestallning || ''} ${b.funktioner || ''}`) && !isNegative(b.bestallning),
};

// Svarsknappar som öppnar filväljaren i stället för att skickas som svar.
export const UPLOAD_CHIPS = { 'Ladda upp loggan': 'logo', 'Ladda upp bilder': 'photo' };

// Frågor och svarsknappar som skiljer sig per typ. Allt annat är checklistans.
const VIEW = {
  om_oss: {
    uf: { question: 'Vilka är ni i UF-företaget, och vem gör vad? Förnamn räcker.' },
    forening: { question: 'Vilka leder föreningen, och vem gör vad? Förnamn räcker.' },
  },
  bransch: {
    // fixed: frågan ställs exakt så här. Exemplet hjälper gymnasieelever, och AI:n kortade bort det.
    uf: { question: 'Vad säljer eller gör ni? En mening räcker, till exempel "Vi gör doftljus av gamla glasburkar".', fixed: true },
    forening: { question: 'Vad gör er förening? Beskriv det gärna i en mening.' },
  },
  ort_omrade: {
    uf: { question: 'I vilken stad finns ni?', fixed: true },
    hantverk: { question: 'I vilka orter eller områden tar ni jobb?' },
    webshop: { question: 'Var finns ni, och skickar ni till hela Sverige?' },
    // En städfirma i Malmö fick frågan "i vilka länder har ni kunder?" (testkund 22 december).
    b2b: { question: 'Var finns ni, och var har ni era kunder? Till exempel i Skåne, i hela Sverige eller i flera länder.' },
    forening: { question: 'Var håller föreningen till?' },
  },
  tjanster_produkter: {
    uf: { question: 'Vilka produkter säljer ni? Skriv dem som en lista.' },
    webshop: { question: 'Vilka produkter säljer ni? Skriv dem som en lista.' },
    lokal: { question: 'Vilka tjänster eller varor ska synas på sidan? Skriv dem som en lista.' },
    forening: { question: 'Vad kan man vara med på hos er? Skriv det som en lista, till exempel träningar, kurser och evenemang.' },
  },
  priser: {
    uf: { question: 'Vad kostar produkterna? Till exempel "Doftljus 149 kr".', fixed: true },
    webshop: { question: 'Vad kostar produkterna? Skriv priset efter varje produkt.' },
    hantverk: { question: 'Vill ni visa priser, till exempel timpris, eller ska kunderna begära offert?', chips: ['Kunderna begär offert'] },
    forening: { question: 'Vad kostar det att vara med? Till exempel medlemsavgift eller träningsavgift.', chips: ['Det är gratis', 'Vi visar inga priser'] },
  },
  mal_med_sidan: {
    uf: { question: 'Vad vill ni helst att folk gör när de kommer in på sidan?', chips: ['Beställa något', 'Hitta vår Instagram', 'Se vad vi gör', 'Kontakta oss'] },
    hantverk: { chips: ['Begära offert', 'Ringa eller mejla', 'Se våra arbeten', 'Boka tid'] },
    webshop: { chips: ['Köpa direkt på sidan', 'Se sortimentet', 'Kontakta oss'] },
    b2b: { chips: ['Boka en demo', 'Begära offert', 'Kontakta oss', 'Läsa om produkterna'] },
    forening: { chips: ['Bli medlem', 'Anmäla sig', 'Se kalendern', 'Läsa nyheter', 'Kontakta oss'] },
  },
  varfor_valja_oss: {
    uf: { question: 'Vad är det bästa med er produkt?' },
    forening: { question: 'Vad är det bästa med er förening?' },
  },
  erfarenhet: {
    forening: { question: 'När startade föreningen?' },
  },
  egna_texter: {
    forening: { question: 'Har ni texter som redan är skrivna, till exempel en presentation av föreningen?' },
  },
  malgrupp: {
    uf: { question: 'Vilka tror ni köper mest av er?', chips: ['Elever och lärare', 'Familj och vänner', 'Alla i stan'], multi: true },
    forening: { question: 'Vilka vänder ni er till? Till exempel barn, vuxna eller alla i kommunen.' },
  },
  funktioner: {
    lokal: { chips: ['Bokning', 'Meny eller prislista', 'Karta', 'Kontaktformulär', 'Betalning med Swish'] },
    hantverk: { chips: ['Offertformulär', 'Bilder på jobb', 'Kontaktformulär', 'Bokning'] },
    webshop: { chips: ['Webshop', 'Betalning med Swish', 'Kontaktformulär'] },
    b2b: { chips: ['Boka demo', 'Offertformulär', 'Kontaktformulär', 'Nyhetsbrev'] },
    forening: { chips: ['Anmälan', 'Kalender', 'Nyheter', 'Kontaktformulär', 'Karta', 'Bilder'] },
  },
  bestallning: {
    uf: { chips: ['Swish', 'Kontant', 'Via Instagram', 'Vet inte än'] },
    // Leveransen har en egen fråga direkt efter. Förut frågade vi om den två gånger.
    webshop: { question: 'Hur ska kunderna kunna betala?', chips: ['Kort', 'Swish', 'Faktura', 'Vet inte än'] },
  },
  kontakt: {
    uf: { question: 'Vilken mejl eller vilket nummer ska kunderna kontakta er på?' },
    lokal: { question: 'Vilken adress, telefon och mejl ska stå på sidan?' },
  },
  sociala_lankar: {
    uf: { question: 'Vad heter ert konto på Instagram? Har ni TikTok också?' },
  },
  bilder: {
    uf: { question: 'Har ni bilder på produkterna? Bra mobilbilder räcker.' },
    hantverk: { question: 'Har ni bilder på jobb ni har gjort?' },
    b2b: { question: 'Har ni bilder på det ni gör eller på teamet? Skärmbilder och filmer går också bra.' },
    forening: { question: 'Har ni bilder från föreningen? Tänk på att de som syns ska ha sagt ja.' },
  },
  oppettider: {
    lokal: { question: 'Vilka öppettider har ni? Till exempel "tis–fre 10–18, lör 10–14".', chips: ['Bara tidsbokning'] },
    hantverk: { question: 'När går det att nå er? Till exempel "vardagar 7–16".', chips: ['Vi har inga fasta tider'] },
    tjanst: { question: 'Har ni fasta tider då kunderna kan nå er? Till exempel "vardagar 9–17".', chips: ['Vi har inga fasta tider'] },
    forening: { question: 'Har ni fasta tider, till exempel för träningar eller ett kansli?', chips: ['Vi har inga fasta tider'] },
  },
};

// Företaget verkar utanför Sverige. Då frågas det om språk även om typen annars inte gör det.
export const INTERNATIONAL = /(hela världen|världen över|internationell|globalt|global\b|europa|norden|utomlands|worldwide|international)/i;

const WORKSHOP = /bilverkstad|cykelverkstad|däckverkstad|^(en |vi är en |vi har en )?(liten )?verkstad/;
// En nattklubb är ingen förening, och en konsult som hjälper föreningar är ett företag.
const IS_CLUB = /(?<!natt)(förening|klubb|ideell)/;

// Vilken typ av företag det är: först kundens eget val, sedan det de berättat.
export function profileOf(brief) {
  const b = brief || {};
  const t = lower(b.foretagstyp);
  if (t && !isSaknas(t)) {
    if (/(^|[^a-zåäö])uf([^a-zåäö]|$)|ung företagsamhet/.test(t)) return 'uf';
    if (/andra företag|b2b/.test(t)) return 'b2b';
    if (IS_CLUB.test(t)) return 'forening';
    if (/organisation/.test(t)) return 'b2b';
    // "Både butik och webshop": lokalen avgör, annars frågas det aldrig om adress och öppettider.
    if (/(butik|affär|lokal|café|kafé|salong)/.test(t.replace(/nätbutik|webbutik|webbbutik/g, '')) && /(både|och|\+|&)/.test(t) && /nätet|online|webb?shop/.test(t)) return 'lokal';
    if (/nätet|online|webshop|webbshop|e-handel/.test(t)) return 'webshop';
    // Till en verkstad kommer kunden med bilen: adress och öppettider behövs, inte "vilka orter tar ni jobb i".
    if (WORKSHOP.test(t)) return 'lokal';
    if (/hantverk|hos kunden|bygg|städ|flytt/.test(t)) return 'hantverk';
    if (/butik|café|kafé|cafe|kafe|fik(?![a-zåäö])|bageri|kondit|salong|frisör|restaurang|pizzeria|lokal|klinik|gym|hotell|vandrarhem|pensionat|bed (and|&) breakfast|b&b|camping|hundtrim|hunddagis/.test(t)) return 'lokal';
  }
  if (isUF(b)) return 'uf';
  if (!hasAnswer(b, 'bransch')) return 'tjanst';
  if (/^(vi är |det är |är )?(en |ett )?(liten |lokal )?(ideell|[a-zåäö]*(?<!natt)(förening|klubb)(?![a-zåäö]))/.test(lower(b.bransch))) return 'forening';
  // En snickare med "villaägare och bostadsrättsföreningar" som kunder är fortfarande hantverkare. Annars bytte
  // intervjun spår mitt i och frågade efter "skärmbilder som visar produkterna" (riktiga Claude, 22 december).
  if (WORKSHOP.test(lower(b.bransch))) return 'lokal';
  if (detectIndustry(b.bransch) === 'hantverk' && !isB2B({ ...b, malgrupp: '' })) return 'hantverk';
  if (isB2B(b)) return 'b2b';
  const industry = detectIndustry(`${b.bransch} ${hasAnswer(b, 'tjanster_produkter') ? b.tjanster_produkter : ''}`);
  if (industry === 'hantverk') return 'hantverk';
  if (industry === 'butik' && sellsOnlineOnly(b)) return 'webshop';
  if (['frisor', 'cafe', 'halsa', 'butik'].includes(industry)) return 'lokal';
  return 'tjanst';
}

// Fälten som ska frågas för just det här företaget, i ordning.
export function plan(brief) {
  const b = brief || {};
  const profile = profileOf(b);
  const skip = new Set(SKIP[profile] || []);
  if (INTERNATIONAL.test(String(b.ort_omrade || ''))) skip.delete('sprak');
  // Står "UF" redan i namnet behövs ingen fråga om typen.
  if (!hasValue(b, 'foretagstyp') && isUF(b)) skip.add('foretagstyp');
  return NEED.filter((k) => (!skip.has(k) && (!ONLY_IF[k] || ONLY_IF[k](b))) || hasValue(b, k));
}

/* ------------------------------------- faser, reservfrågor och slut */

// Förloppet visas som fyra delar i stället för "0 av 23 punkter", som kändes som ett formulär.
export const PHASES = [
  { label: 'Om företaget', keys: ['foretagsnamn', 'foretagstyp', 'bransch', 'ort_omrade', 'tjanster_produkter', 'priser', 'produktdetaljer'] },
  { label: 'Hur sidan ska bli', keys: ['mal_med_sidan', 'stil', 'varfor_valja_oss', 'erfarenhet', 'om_oss', 'malgrupp', 'befintlig_sida', 'sprak', 'funktioner', 'bestallning', 'leverans', 'swish'] },
  { label: 'Kontakt', keys: ['kontakt', 'oppettider', 'sociala_lankar'] },
  { label: 'Bilder och sista frågorna', keys: ['logga', 'bilder', 'egna_texter', 'omdomen', 'doman_onskemal', 'undvik', 'referens_ok'] },
];

// Var i intervjun kunden är: delen med den första frågan som återstår, och hur stor andel som är klar.
export function progressOf(brief) {
  const asks = plan(brief);
  const left = missing(brief);
  const next = left[0];
  const at = next ? Math.max(0, PHASES.findIndex((p) => p.keys.includes(next))) : PHASES.length - 1;
  return { part: at + 1, parts: PHASES.length, label: PHASES[at].label, share: asks.length ? (asks.length - left.length) / asks.length : 0 };
}

// Svar som betyder "jag vet inte" (inte "nej, vi har inget").
// Engelska och "du bestämmer" räknas också: "idk man, whatever you think is best" sparades annars ordagrant som priser.
const UNSURE = /(vet (inte|ej)|vet (jag|vi) (inte|ej)|(förstår|fattar|begriper) (jag|vi) (inte|ej)|ingen aning|osäker|kommer inte på|har inte bestämt|inte bestämt|svår(t)? fråga|förstår inte|vad menas|hmm+|\?\s*$|(?<![a-zåäö])idk(?![a-zåäö])|i don'?t know|dunno|no idea|not sure|whatever|(du|ni) (får |kan )?bestämm|bestäm (du|ni)|gör som (du|ni) (vill|tycker)|spelar ingen roll|(skit|strunt) ?samma|vad som helst)/i;
const ASKING = /^(och |men |så |jaha,? |okej,? )?(vad|hur|varför|när|var|vart|vilk|vem|kan|ska|är|har|finns|får|måste|behöver|går|menar|what|how|why|can|do|is)(?![a-zåäö])|^vilk/i;
export function isUnsure(text) {
  const t = String(text || '').trim();
  // "Hmm, beige och brunt": betänketiden är inget svar i sig, men resten är det.
  const said = t.replace(/^(hmm+|öh+|eh+|äh+|jo|alltså|ja)[\s,.…]+/i, '');
  if (!UNSURE.test(said || t)) return false;
  // "Vet inte riktigt, men kanske mörkblått" är ett svar. Det som står efter "kanske" räknas.
  const tail = said.match(/(?<![a-zåäö])(?:men|kanske|typ|gissar(?: på)?|tror|troligen|ungefär|eventuellt)(?![a-zåäö])\s+(.+)$/i);
  if (tail && !/\?\s*$/.test(tail[1]) && !UNSURE.test(tail[1]) && contentWords(tail[1]).length) return false;
  // "Vet inte, de tycker väl att det är fint": det som står efter kommat är svaret (testkund 22 december).
  const after = said.match(/^(?:nej[, ]+)?(?:det )?(?:vet (?:jag |vi )?(?:inte|ej)(?: riktigt| säkert)?|ingen aning)\s*[,.–-]+\s*(.+)$/i);
  if (after && !UNSURE.test(after[1]) && !ASKING.test(after[1]) && !NEGATIVE.test(after[1]) && contentWords(after[1]).length >= 2) return false;
  // "Beige och brunt?" är ett försiktigt svar, inte en fråga till oss.
  const bare = said.replace(/[\s?]+$/, '');
  if (/\?\s*$/.test(said) && bare && !ASKING.test(said) && !UNSURE.test(bare) && !said.includes('? ') && contentWords(bare).length && bare.split(/\s+/).length <= 8 && !/(förslag|menar|exempel)/i.test(bare)) return false;
  return true;
}

// En enklare fråga när kunden inte vet. Ställs en gång, så att intervjun ändå får något att bygga på.
const ALT = {
  bransch: 'Om en kompis frågar vad ni håller på med, vad svarar ni då?',
  ort_omrade: 'Var bor de flesta av era kunder, ungefär?',
  tjanster_produkter: 'Vad är det kunderna köper eller bokar oftast hos er?',
  priser: 'Ungefär vad kostar det billigaste ni säljer? En ungefärlig siffra räcker.',
  mal_med_sidan: 'Hur gör kunderna i dag när de vill köpa av er? Ringer de, skriver på Instagram eller kommer förbi?',
  stil: 'Vilka färger har ni i loggan, på skylten eller på Instagram?',
  varfor_valja_oss: 'Vad brukar kunderna säga att de gillar hos er?',
  erfarenhet: 'Vilket år började ni ungefär?',
  malgrupp: 'Vem var er senaste kund, ungefär? Till exempel en student, en familj eller ett företag.',
};
// En hantverkare säljer inget "billigaste": där gäller frågan vad ett vanligt jobb kostar.
const ALT_PRICE_JOB = 'Vad brukar ett vanligt jobb kosta, ungefär? Vill ni hellre ge en offert varje gång går det också bra.';
// Vet vi inte vad det är för företag får frågan passa både varor och tjänster. En kokbok fick annars frågan om offert.
const ALT_PRICE_ANY = 'Ungefär vad kostar det ni säljer mest av? En ungefärlig siffra räcker.';
// En förening har inga kunder som köper något.
const ALT_CLUB = {
  tjanster_produkter: 'Vad brukar ni göra tillsammans i föreningen?',
  priser: 'Ungefär vad kostar det att vara med ett år? En ungefärlig siffra räcker.',
  mal_med_sidan: 'Hur gör den som vill vara med i dag? Mejlar den, ringer eller kommer förbi?',
  varfor_valja_oss: 'Vad brukar de som är med säga att de gillar?',
  erfarenhet: 'Vilket år startade föreningen, ungefär?',
  malgrupp: 'Vem gick med senast, ungefär? Till exempel ett barn, en student eller en pensionär.',
  ort_omrade: 'Var bor de flesta som är med, ungefär?',
};
export const altQuestion = (key, brief) => (brief && profileOf(brief) === 'forening' && ALT_CLUB[key]) || (key === 'priser' && brief ? { hantverk: ALT_PRICE_JOB, tjanst: ALT_PRICE_ANY }[profileOf(brief)] : '') || ALT[key] || '';

// Knappar på en följdfråga om samma fält. Fältets vanliga knappar passar inte där: på färgfrågan
// efter stilen låg stilknapparna kvar, och kunden tryckte "Varm och personlig" i stället för en färg
// (ReBoard UF 23 november). Fält som inte står här får inga knappar på följdfrågan.
const REPEAT_CHIPS = {
  stil: ['Beige och brunt', 'Grönt', 'Blått', 'Svart och vitt', 'Samma färger som loggan'],
};
export const repeatChips = (key) => REPEAT_CHIPS[key] || null;

// Kunden vill sluta. Då avslutas intervjun direkt med det som finns, och teamet tar resten.
const STOP = /^(jag )?(vill (sluta|avsluta|inte svara på fler)|orkar inte( mer)?|kan vi (sluta|avsluta)|inga fler frågor|det räcker( nu)?|skicka det (jag|vi) har)(?![a-zåäö])|^(sluta|avsluta|klar nu)[\s.!]*$/i;
export const wantsToStop = (text) => STOP.test(String(text || '').trim());

// Hur många svar intervjun tar emot innan den avslutas, även om allt inte är besvarat.
// Varje fält får högst en följdfråga, så en normal intervju är 17–30 svar.
export const MAX_ANSWERS = 36;

// Adressen till hemsidan de redan har, till exempel "gerdasfik.se".
// Laget.se, Etsy och Instagram är inte kundens egen adress, så "Ska sidan ligga på laget.se?" är ingen vettig fråga.
const PLATFORM = /(?:www\.)?(?:[a-z0-9-]+\.)?(?:laget|svenskalag|sportadmin|facebook|instagram|etsy|tradera|blocket|linktr|bokadirekt|tiktok|youtube|linkedin|google|hitta|eniro|gmail|hotmail|outlook)\.(?:se|com|nu|ee)/gi;
export const siteOf = (brief) => String(brief?.befintlig_sida || '').replace(PLATFORM, ' ').match(/(?:www\.)?[a-zåäöéü0-9-]{2,}\.(?:se|com|nu|net|org|io|eu)(?![a-zåäö0-9-])/i)?.[0] || '';

// Frågan och svarsknapparna för ett fält, anpassade efter typen av företag.
export function questionFor(key, brief) {
  const f = FIELD[key];
  if (!f) return null;
  const own = { ...(VIEW[key]?.[profileOf(brief)] || {}) };
  if (key === 'priser' && ['lokal', 'tjanst'].includes(profileOf(brief))) own.question = priceQuestion(brief);
  let chips = own.chips || f.chips || null;
  // "Bara tidsbokning" passar en salong, inte ett café (test november). Knapparna följer branschen.
  if (key === 'oppettider' && chips) {
    const industry = detectIndustry(`${brief?.bransch || ''} ${brief?.tjanster_produkter || ''}`);
    if (!['frisor', 'halsa'].includes(industry)) chips = chips.filter((c) => c !== 'Bara tidsbokning');
    if (!chips.length) chips = ['Vi har inga fasta tider'];
  }
  // Har de redan en hemsida är frågan om den ska ligga kvar (se fallbackQuestion). Då passar andra knappar.
  if (key === 'doman_onskemal' && siteOf(brief)) chips = ['Samma adress som i dag', 'En ny adress', 'Vet inte än'];
  return {
    key,
    question: own.question || f.question,
    chips,
    multi: own.multi ?? f.multi ?? false,
    pick: f.pick || false,
    fixed: Boolean(own.fixed),
  };
}
export const TOPICS = ['bilder', 'logga', 'kontakt', 'innehall', 'funktioner', 'annat'];
export const LIMITS = { value: 600, message: 800, log: 60 };
export const MAIL_TO = 'Nordvyuf@gmail.com';

/* ---------------------------------------------------------------- text */

export function cleanText(value, max = LIMITS.value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

const oneLine = (s, max) => cleanText(s, max).replace(/\s+/g, ' ');
const lower = (s) => String(s || '').toLocaleLowerCase('sv-SE');

export function capitalize(s) {
  const t = String(s || '').trim();
  return t ? t.charAt(0).toLocaleUpperCase('sv-SE') + t.slice(1) : '';
}

export function slugify(name) {
  const s = lower(name)
    .replace(/[åä]/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[éè]/g, 'e')
    .replace(/&/g, 'och')
    .replace(/[^a-z0-9]+/g, '');
  return s.slice(0, 28) || 'dittforetag';
}

// Helt ord, även med å/ä/ö (\b fungerar inte för dem i JavaScript).
function hasWord(text, word) {
  return new RegExp(`(?<![a-zåäöé])${word}(?![a-zåäöé])`, 'i').test(text);
}
const hasStem = (text, stems) => stems.some((s) => text.includes(s));

/* ------------------------------------------------------------ briefen */

export const isSaknas = (v) => /^saknas\b/i.test(String(v || '').trim());
export const hasValue = (brief, key) => Boolean(String(brief?.[key] || '').trim());
export const hasAnswer = (brief, key) => hasValue(brief, key) && !isSaknas(brief[key]);
export const missing = (brief) => plan(brief).filter((k) => !hasValue(brief, k));
export const coreDone = (brief) => CORE.every((k) => hasValue(brief, k));

// Svar som betyder "nej / har inget / vet inte".
const NEGATIVE = /^(nej|nä|nix|nope|no|none|not yet|inga|inget|ingen|ingenting|inte än|vi har inga|vi har inget|har inga|har inget|har ingen|vet inte|vet ej|det vet jag inte|ingen aning|ingen koll|hellre inte|helst inte|inte direkt|saknas|finns inte|finns inga|-+)(?![a-zåäö])/i;
// Ord som bara fyller ut ett nej ("nej, vi har tyvärr ingen hemsida än"). Allt annat är ett riktigt svar.
const NO_FILLER = new Set(
  'nej nä nix inga inget ingen ingenting inte ej än ännu tyvärr just nu direkt alls särskilt särskilda speciellt speciella tack har vi jag det den de som är var finns något några någon mer annat på av i sidan sida hemsida hemsidan webbsida logga logotyp bilder bild foton foto priser pris texter text omdömen recensioner tider fasta öppettider färger färg önskemål namn konton konto sociala medier idag dag bra så räcker här gång att visa vill ha kan för till ett en och men om då väl länge tror riktigt egentligen vad vet får ni du bestämma bestämmer bestäm tänkt faktiskt nog kanske'.split(' '),
);
const contentWords = (text) => lower(text).split(/[^a-zåäöéü0-9@.]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter((w) => w.length >= 2 && !NO_FILLER.has(w));

// "Inga tillsatser, allt bakas här" och "Inget telefonnummer, bara mejl: info@fik.se" börjar som ett nej men är
// riktiga svar. Förut sparades de som "saknas" och kundens ord försvann (test 22 december).
export function saysMore(text, min = 2) {
  const t = String(text || '').trim();
  const m = t.match(NEGATIVE);
  if (!m) return false;
  if (UNSURE.test(m[0])) return !isUnsure(t);
  const rest = t.slice(m[0].length);
  if (/@|\d{2}|\.(se|com|nu)\b/i.test(rest)) return true;
  return new Set(contentWords(rest)).size >= min;
}
export const startsWithNo = (text) => NEGATIVE.test(String(text || '').trim());
export const isNegative = (text) => startsWithNo(text) && !saysMore(text);

// Tar emot vad som helst från webbläsaren och ger tillbaka en säker, begränsad brief.
export function cleanBrief(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const key of KEYS) {
    const v = cleanText(raw[key]);
    if (v) out[key] = v;
  }
  return out;
}

export function cleanIssues(raw) {
  const out = [];
  if (!Array.isArray(raw)) return out;
  for (const item of raw.slice(0, 20)) {
    const topic = TOPICS.includes(item?.topic) ? item.topic : 'annat';
    const text = oneLine(item?.text, 240);
    if (!text) continue;
    const at = out.findIndex((x) => x.topic === topic && topic !== 'annat');
    if (at >= 0) out[at] = { topic, text };
    else if (!out.some((x) => x.text === text)) out.push({ topic, text });
  }
  return out;
}

export function cleanLog(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && typeof m.text === 'string' && m.text.trim())
    .slice(-LIMITS.log)
    .map((m) => ({ who: m.who === 'me' ? 'me' : 'guide', text: cleanText(m.text, LIMITS.message) }));
}

/* ----------------------------------------------------------- tolkning */

const INDUSTRY_STEMS = {
  frisor: ['fris', 'salong', 'barber', 'skönhet', 'nagel', 'naglar', 'fransar', 'hudvård', 'massage', 'makeup', 'smink', 'bryn', 'hårvård', 'klippning'],
  cafe: ['café', 'cafe', 'kafé', 'kafe', 'restaurang', 'bageri', 'kondit', 'pizz', 'bistro', 'lunch', 'sushi', 'krog', 'catering', 'foodtruck', 'glass', 'fika'],
  hantverk: ['snick', 'bygg', 'målar', 'måleri', 'elektr', 'elinstall', 'rörmok', 'vvs', 'städ', 'flytt', 'trädgård', 'takläg', 'golv', 'murar', 'plåt', 'hantverk', 'renover', 'bilverk', 'verkstad', 'däck', 'låssm', 'kakel', 'fönsterputs'],
  butik: ['butik', 'affär', 'kläd', 'blomster', 'blommor', 'second hand', 'inredning', 'smycken', 'present', 'leksak', 'cykel', 'webshop', 'keramik', 'krukor', 'krukmak', 'drejar', 'bokhandel', 'säljer'],
  halsa: ['gym', 'träning', 'tränare', 'yoga', 'fysio', 'naprapat', 'kiroprakt', 'tandläk', 'tandvård', 'klinik', 'terapi', 'terapeut', 'hälsa', 'pilates', 'kostråd', 'psykolog', 'friskvård'],
};

export function detectIndustry(text) {
  const t = lower(text);
  if (!t) return 'tjanst';
  let best = 'tjanst';
  let bestScore = 0;
  for (const [id, stems] of Object.entries(INDUSTRY_STEMS)) {
    let score = stems.filter((s) => t.includes(s)).length;
    if (id === 'frisor' && (hasWord(t, 'hår') || hasWord(t, 'spa'))) score += 1;
    if (id === 'cafe' && (hasWord(t, 'mat') || hasWord(t, 'bar') || hasWord(t, 'kaffe'))) score += 1;
    if (id === 'hantverk' && (hasWord(t, 'el') || hasWord(t, 'tak') || hasWord(t, 'bil'))) score += 1;
    if (id === 'halsa' && hasWord(t, 'pt')) score += 1;
    if (score > bestScore) {
      best = id;
      bestScore = score;
    }
  }
  return best;
}

const NOT_A_CITY = new Set(['Sverige', 'Hela', 'Vi', 'Vår', 'Vårt', 'Våra', 'Här', 'Runt', 'Online', 'Centrum', 'Stan', 'Staden', 'Främst', 'Mest', 'Ingen', 'Inget', 'Saknas', 'Både', 'Och', 'Samt', 'Nära', 'Utanför', 'Hemma', 'Alla', 'Över']);

// Plockar ut orten ur svaret om var företaget finns, t.ex. "Vi finns i Malmö" -> "Malmö".
export function detectCity(text) {
  const t = String(text || '').replace(/\b(sverige|sweden)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  if (!t || isSaknas(t)) return '';
  const words = t.split(/[\s,.;:/()]+/).filter(Boolean);
  if (words.length <= 2 && t.length <= 26 && /^[A-Za-zÅÄÖåäöé -]+$/.test(t)) {
    return words.map((w) => capitalize(lower(w))).join(' ');
  }
  // "Lund, på Bangatan nära stationen": orten står först, gatan efter.
  const lead = t.match(/^([A-ZÅÄÖ][a-zåäöé]{2,})\s*,/);
  if (lead && !NOT_A_CITY.has(lead[1])) return lead[1];
  const after = t.match(/(?:^|[\s,(])(?:i|på|utanför|nära|runt|från)\s+([A-ZÅÄÖ][a-zåäöé]+(?:[ -][A-ZÅÄÖ][a-zåäöé]+)?)/);
  if (after && !NOT_A_CITY.has(after[1].split(/[ -]/)[0])) return after[1];
  const cap = words.find((w, i) => /^[A-ZÅÄÖ][a-zåäöé]{2,}$/.test(w) && !NOT_A_CITY.has(w));
  return cap || '';
}

export function detectVibe(text) {
  // "Mörkgrönt" är en färg, inte en mörk och exklusiv stil (Kaffebaren Flora, test 24 november).
  const t = lower(text).replace(/mörk(?=\s*-?\s*(grön|blå|brun|röd|lila|grå|rosa|gul|orange))/g, '');
  if (hasStem(t, ['energi', 'sportig', 'kraftfull', 'peppig'])) return 'modern';
  if (hasStem(t, ['exklusiv', 'lyx', 'premium', 'elegant', 'mörk', 'svart', 'guld'])) return 'exklusiv';
  if (hasStem(t, ['lekfull', 'färgglad', 'rolig', 'glad', 'busig', 'rosa', 'gul'])) return 'lekfull';
  if (hasStem(t, ['natur', 'grön', 'ekolog', 'jordnära', 'lugn', 'hållbar'])) return 'natur';
  if (hasStem(t, ['modern', 'stilren', 'minimal', 'enkel', 'proffsig', 'professionell', 'tydlig', 'ren och', 'blå', 'vit'])) return 'modern';
  if (hasStem(t, ['varm', 'personlig', 'hemtrev', 'mysig', 'familj', 'välkomn', 'beige', 'brun'])) return 'varm';
  return '';
}

// Färger som kunden själv nämner i svaret om stil. Den första färgen som inte är neutral blir accent.
const COLORS = [
  { stems: ['neongrön', 'neon'], acc: '#1fbf6b', ink: '#0d1f14' },
  { stems: ['mörkblå', 'marinblå', 'navy'], acc: '#1f3a68' },
  { stems: ['ljusblå'], acc: '#2f6fb3' },
  { stems: ['blå'], acc: '#2346c9' },
  { stems: ['mörkgrön', 'skogsgrön'], acc: '#2f5a3c' },
  { stems: ['grön'], acc: '#3f6e4a' },
  { stems: ['turkos', 'petrol'], acc: '#126b6b' },
  { stems: ['terrakotta', 'terracotta', 'tegel', 'rost'], acc: '#b4532f' },
  { stems: ['vinröd', 'röd'], acc: '#a8322a' },
  { stems: ['rosa'], acc: '#b0406a' },
  { stems: ['lila'], acc: '#6236c4' },
  { stems: ['orange'], acc: '#c2531a' },
  { stems: ['gul'], acc: '#e3b400', ink: '#1f1a05' },
  { stems: ['guld'], acc: '#9c7a2e' },
  { stems: ['brun', 'beige'], acc: '#7a5233', neutral: true },
  { stems: ['svart'], acc: '#151515', neutral: true },
];

// Alla färger kunden nämner, i den ordning de nämns. "Rosa och brunt" ger [rosa, brun].
const COLOR_NAMES = { '#1fbf6b': 'neongrön', '#1f3a68': 'mörkblå', '#2f6fb3': 'ljusblå', '#2346c9': 'blå', '#2f5a3c': 'mörkgrön', '#3f6e4a': 'grön', '#126b6b': 'turkos', '#b4532f': 'terrakotta', '#a8322a': 'röd', '#b0406a': 'rosa', '#6236c4': 'lila', '#c2531a': 'orange', '#e3b400': 'gul', '#9c7a2e': 'guld', '#7a5233': 'brun', '#151515': 'svart' };
export function detectColors(text) {
  const t = lower(text).replace(/ljusblå|mörkblå|marinblå|mörkgrön|skogsgrön|vinröd|neongrön/g, (m) => `${m}#`);
  const found = [];
  for (const c of COLORS) {
    let at = Infinity;
    for (const s of c.stems) {
      const i = t.indexOf(s);
      // "blå" ska inte hittas inuti "mörkblå", som redan räknats.
      if (i >= 0 && !(c.stems.length === 1 && /^(blå|grön|röd)$/.test(s) && /(ljus|mörk|marin|skogs|vin|neon)$/.test(t.slice(Math.max(0, i - 6), i)))) at = Math.min(at, i);
    }
    if (at < Infinity) found.push({ acc: c.acc, name: COLOR_NAMES[c.acc] || '', at, neutral: Boolean(c.neutral) });
  }
  // Neutrala färger (brunt, beige, svart) passar som yta, så de kommer efter: "beige och grönt" får grön accent.
  return found.sort((a, b) => (a.neutral === b.neutral ? a.at - b.at : a.neutral ? 1 : -1)).map(({ acc, name }) => ({ acc, name }));
}

export function detectAccent(text) {
  const t = lower(text);
  const found = [];
  for (const c of COLORS) {
    const at = Math.min(...c.stems.map((s) => (t.includes(s) ? t.indexOf(s) : Infinity)));
    if (at < Infinity) found.push({ ...c, at });
  }
  if (!found.length) return null;
  found.sort((a, b) => (a.neutral === b.neutral ? a.at - b.at : a.neutral ? 1 : -1));
  return { acc: found[0].acc, ink: found[0].ink || '#ffffff' };
}

const DEFAULT_VIBE = { frisor: 'varm', cafe: 'varm', hantverk: 'modern', butik: 'lekfull', halsa: 'natur', tjanst: 'modern' };

export function parseServices(text) {
  if (isSaknas(text)) return [];
  const listed = String(text || '').replace(/\b\d+[.)]\s*/g, '\n');
  // Finns det kommatecken eller radbrytningar är det de som skiljer tjänsterna åt.
  // Då får "färg och slingor" vara kvar som en tjänst.
  // " / " skiljer två svar på samma fråga ("Perform, Play / Media streaming").
  const strong = listed.split(/\n|,|;|•|·|\s\/\s/).filter((x) => x.trim());
  const raw = (strong.length >= 2 ? strong : listed.split(/\n|,|;|•|·|\/|\s+och\s+|\s+samt\s+|\s+&\s+/i))
    .map((s) => s.replace(/\s*[:(–—-]\s+.*$/, '').replace(/\(.*$/, ''))
    .map((s) => s.replace(/^[\s\-–—*]+|[\s.!]+$/g, ''))
    .map((s) => s.replace(/^(vi (erbjuder|gör|säljer|har|jobbar med)|bland annat|t\.?ex\.?|till exempel)\s+/i, ''))
    .filter((s) => s.length >= 2 && s.length <= 44);
  const seen = new Set();
  const out = [];
  for (const s of raw) {
    const key = lower(s);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(capitalize(s));
    if (out.length === 3) break;
  }
  return out;
}

const wishText = (b) => lower(`${b.mal_med_sidan || ''} ${b.funktioner || ''}`);
export const wantsBooking = (b) => hasStem(wishText(b), ['boka', 'bokning', 'tidsbok']);
export const wantsPayments = (b) => hasStem(wishText(b), ['betal', 'swish', 'webshop', 'webbshop', 'köpa', 'sälj', 'beställ', 'presentkort']);
// UF-företag syns ofta bara i mejladressen eller på Instagram ("njoy.uf@gmail.com", "@njoy.uf").
export const isUF = (b) =>
  hasWord(lower(`${b.foretagsnamn || ''} ${b.foretagstyp || ''} ${b.bransch || ''} ${b.kontakt || ''} ${b.sociala_lankar || ''} ${b.doman_onskemal || ''}`), 'uf') ||
  lower(b.bransch).includes('ung företagsamhet');

// Typen av företag ur ett fritt svar: "Jag har ett litet kafe, min dotter sa att…" blir "Butik, café eller salong".
export function typeFromText(text) {
  const t = String(text || '');
  if (!t.trim() || isSaknas(t)) return '';
  const p = profileOf({ foretagstyp: t });
  if (p !== 'tjanst') return p;
  const industry = detectIndustry(t);
  if (['frisor', 'cafe', 'halsa', 'butik'].includes(industry)) return 'lokal';
  if (industry === 'hantverk') return 'hantverk';
  // Svar på engelska, till exempel "Salon" (test med riktig AI, november).
  const en = t.toLowerCase();
  if (/\b(online|web ?shop|e-?commerce|internet)\b/.test(en)) return 'webshop';
  if (/\b(salon|cafe|coffee|bakery|restaurant|shop|store|barber|hairdresser|nails?|beauty)\b/.test(en)) return 'lokal';
  if (/\b(craftsman|carpenter|plumber|electrician|painter|builder|cleaning|handyman)\b/.test(en)) return 'hantverk';
  return '';
}

// Ett exempel på priser som passar branschen. "Doftljus 149 kr" passade inte ett café (test november).
export function priceExample(b = {}) {
  if (profileOf(b) === 'uf') return '"Doftljus 149 kr"';
  const industry = detectIndustry(`${b.bransch || ''} ${hasAnswer(b, 'tjanster_produkter') ? b.tjanster_produkter : ''} ${Object.values(PROFILES).some((p) => p.label === b.foretagstyp) ? b.foretagsnamn || '' : b.foretagstyp || ''}`);
  return { cafe: '"Kaffe 35 kr, kanelbulle 30 kr"', frisor: '"Klippning 450 kr"', hantverk: '"Timpris 650 kr"', halsa: '"Massage 60 min 650 kr"', butik: ownPrice(b) || '"Litet 150 kr, stort 300 kr"' }[industry] || ownPrice(b) || (['lokal', 'webshop'].includes(profileOf(b)) ? '"Litet 150 kr, stort 300 kr"' : '"Konsultation 500 kr"');
}
// Känner vi inte igen branschen används kundens egen vara. En keramiker fick annars "Konsultation 500 kr".
function ownPrice(b) {
  const first = hasAnswer(b, 'tjanster_produkter') ? parseServices(b.tjanster_produkter)[0] : '';
  return first && first.length <= 24 && first.split(/\s+/).length <= 2 && !/\d/.test(first) ? `"${first} från 200 kr"` : '';
}
const priceQuestion = (b) => `Vilka priser ska stå på sidan? Till exempel ${priceExample(b)}. Vill ni inte visa priser går det också bra.`;

// Rekommendationen läser alla svar där kunden kan ha sagt att något ska beställas, bokas eller betalas,
// inte bara målet och funktionerna. Ett café som vill ta emot tårtbeställningar fick annars Bas.
const allWishes = (b) => lower(`${wishText(b)} ${b.bestallning || ''} ${b.undvik || ''} ${hasAnswer(b, 'tjanster_produkter') ? b.tjanster_produkter : ''}`);

export function recommendPackage(brief) {
  const b = brief || {};
  if (isUF(b)) return { id: 'uf', reason: 'Ni är ett UF-företag. UF-paketet ger er en sida med produkter och beställningsförfrågan.' };
  const wishes = allWishes(b);
  const booking = wantsBooking(b) || hasStem(wishes, ['bokning', 'boka tid', 'tidsbok']);
  const pay = wantsPayments(b) || hasStem(wishes, ['beställ', 'webshop', 'webbshop', 'betala på sidan', 'swish']);
  if (booking && pay) return { id: 'premium', reason: 'Ni vill ta emot både bokningar och beställningar på sidan. Det ingår i Premium.' };
  if (booking) return { id: 'premium', reason: 'Ni vill att kunderna ska kunna boka direkt på sidan. Bokningssystem ingår i Premium.' };
  if (pay) return { id: 'premium', reason: 'Ni vill kunna ta emot beställningar eller betalning på sidan. Det ingår i Premium.' };
  return { id: 'bas', reason: 'Ni behöver synas, visa vad ni gör och bli kontaktade. Det klarar Bas, och ni kan uppgradera senare.' };
}

const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n).replace(/[  ]/g, ' ')} kr`;

export function packageLine(id) {
  const p = PACKAGES[id] || PACKAGES.bas;
  return p.monthly ? `${p.name}: ${kr(p.oneTime)} + ${kr(p.monthly)}/mån` : `${p.name}: ${kr(p.oneTime)}`;
}

/* ------------------------------------------------------------ utkastet */

const PRESET = {
  frisor: { headline: 'Hår du trivs i varje dag', sub: (n, c) => `Boka tid hos ${n}${c} när det passar dig. Enkelt och direkt i mobilen.`, cta: 'Boka tid', text: 'Boka en tid som passar dig.' },
  cafe: { headline: 'Nybakat, nära och gjort med omsorg', sub: (n, c) => `${n}${c}. Se menyn, öppettiderna och hitta hit på några sekunder.`, cta: 'Se menyn', text: 'Gjort på riktiga råvaror.' },
  hantverk: { headline: 'Rätt gjort från början', sub: (n, c) => `${n} hjälper dig${c}, från första samtal till färdigt resultat. Begär offert direkt på sidan.`, cta: 'Begär offert', text: 'Tydlig offert och tidsplan.' },
  butik: { headline: 'Det du letar efter, nära dig', sub: (n, c) => `Välkommen till ${n}${c}. Se sortimentet, öppettiderna och vägen hit.`, cta: 'Se sortimentet', text: 'Finns hos oss just nu.' },
  halsa: { headline: 'Må bättre, ett steg i taget', sub: (n, c) => `${n}${c} hjälper dig att komma igång. Boka första besöket direkt på sidan.`, cta: 'Boka besök', text: 'Anpassat efter dig.' },
  tjanst: { headline: 'Tydlig hjälp när du behöver den', sub: (n, c) => `${n}${c} gör det enkelt att komma igång. Hör av dig så berättar vi mer.`, cta: 'Kontakta oss', text: 'Vi hjälper dig hela vägen.' },
};

// Företag utan butik eller lokal: inga "hitta hit", "nära dig" eller öppettider i utkastet.
const ONLINE_PRESET = {
  headline: 'Utvalt och lätt att beställa',
  sub: (n, from) => `${n}${from} säljer online. Se sortimentet och beställ direkt på sidan.`,
};

// En tjänst eller produkt som duger i en rubrik: kort, ett namn och inte en hel mening eller vardagsprat.
function headlineItem(titles) {
  for (const t of (titles || []).slice(0, 3)) {
    const words = t.split(/\s+/);
    if (t.length > 26 || words.length > 4) continue;
    if (/^(den|det|vi|jag|man|fokus|att)\b/i.test(t)) continue;
    if (/\b(sånt|grejer|saker|osv|etc|m\.?m\.?)\b/i.test(t)) continue;
    return t;
  }
  return '';
}

// Rubriken när AI:n inte svarar. Byggs av kundens egna uppgifter (första tjänsten och orten),
// så att två kunder inte får samma rubrik. Finns inget att bygga av blir det branschens reservrubrik.
function fallbackHeadline({ industry, online, titles, city, audience }) {
  const item = headlineItem(titles);
  if (item && city) return online ? `${item} från ${city}` : `${item} i ${city}`;
  if (item && online) return `${item}, beställ direkt på sidan`;
  // Utan ort: säg vem det är till. "Perform när det passar dig" lät som en frisörs rubrik.
  if (item && audience) return `${item} för ${audience}`;
  if (item && industry !== 'tjanst') return `${item} när det passar dig`;
  return online ? ONLINE_PRESET.headline : PRESET[industry || 'tjanst'].headline;
}

// Målgruppen som den kan stå i en rubrik: kort och utan "vi riktar oss till".
function audienceOf(b) {
  if (!hasAnswer(b, 'malgrupp') || isNegative(b.malgrupp)) return '';
  const t = oneLine(b.malgrupp, 60)
    .replace(/^(vi riktar oss (till|mot)|våra kunder är|det är|främst|mest|till exempel)\s+/i, '')
    .replace(/[.!]+$/, '');
  return t.length >= 4 && t.length <= 40 ? lower(t) : '';
}

// Kunderna är organisationer, inte privatpersoner. Då bokar man ett möte, inte en tid.
const B2B = /(företag|klubb|förening|förbund|federation|liga|ligor|kommun|organisation|skolor|myndighet|b2b|bolag)/i;
const isB2B = (b) =>
  /andra företag|b2b/i.test(String(b.foretagstyp || '')) ||
  /(åt|för|till) (andra )?(företag|bolag|organisationer|klubbar|föreningar)|\bb2b\b/i.test(String(b.bransch || '')) ||
  (B2B.test(String(b.malgrupp || '')) && !/privat|familj|alla\b/i.test(String(b.malgrupp || '')));


// Pekar ut företagsnamnet och vanliga fyllnadsord så att en rubrik inte bara upprepar dem.
const BARE_HEADLINE = /^(välkommen( till)?|hem|startsida|hemsida|vår hemsida|om oss|hej)\b/i;

function ctaFor(b, industry) {
  const wish = wishText(b);
  if (wantsBooking(b)) return industry === 'cafe' ? 'Boka bord' : isB2B(b) ? 'Boka ett möte' : 'Boka tid';
  if (hasStem(wish, ['köpa', 'beställ', 'webshop', 'sälj'])) return 'Beställ nu';
  if (hasStem(wish, ['arbeten', 'portfolio', 'galleri'])) return 'Se våra arbeten';
  if (hasStem(wish, ['ring', 'mejl', 'kontakt', 'offert'])) return industry === 'hantverk' ? 'Begär offert' : 'Kontakta oss';
  return PRESET[industry].cta;
}

function aiString(v, max) {
  if (typeof v !== 'string') return '';
  const s = v
    .replace(/<[^>]*>/g, ' ')
    .replace(/[*_#`>|\[\]{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > max ? '' : s;
}

// Rensar AI:ns textförslag. Bara fält som klarar kontrollen släpps igenom.
export function cleanCopy(ai, company = '') {
  if (!ai || typeof ai !== 'object') return null;
  const out = {};
  const name = lower(company).trim();
  const echoes = (t) => {
    const x = lower(t).replace(/[^a-zåäö0-9 ]/g, '').trim();
    return !x || (name && (x === name || (x.includes(name) && x.length < name.length + 14)));
  };
  let headline = aiString(ai.headline, 70).replace(/[.!]+$/, '');
  // En rubrik som bara är företagsnamnet eller ett fyllnadsord säger ingenting. Då behålls färdig rubrik.
  if (headline.split(' ').length < 3 || BARE_HEADLINE.test(headline) || echoes(headline)) headline = '';
  let sub = aiString(ai.sub ?? ai.subheadline, 190);
  if (sub.length < 40 || echoes(sub)) sub = '';
  const tagline = aiString(ai.tagline, 48).replace(/[.!]+$/, '');
  const cta = aiString(ai.cta, 22).replace(/[.!]+$/, '');
  const about = aiString(ai.about, 260);
  if (headline) out.headline = headline;
  if (sub) out.sub = sub;
  if (tagline.length >= 3) out.tagline = tagline;
  if (cta.length >= 3) out.cta = cta;
  if (about.length >= 20) out.about = about;
  if (Array.isArray(ai.services)) {
    const services = ai.services
      .map((s) => ({ title: capitalize(aiString(s?.title, 34)), text: ((t) => (t.length >= 16 && !echoes(t) ? t : ''))(aiString(s?.text, 110)) }))
      .filter((s) => s.title.length >= 2)
      .slice(0, 3);
    if (services.length >= 2) out.services = services;
  }
  return Object.keys(out).length ? out : null;
}

// Plockar telefon, e-post och adress ur kundens fria svar om kontaktuppgifter.
export function parseContact(text) {
  const t = String(text || '');
  if (!t.trim() || isSaknas(t)) return {};
  const email = (t.match(/[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+/) || [''])[0];
  const phone = (t.match(/(?:\+46|0)[\d\s-]{6,14}\d/) || [''])[0].replace(/\s+/g, ' ').trim();
  const rest = t
    .replace(email, ' ')
    .replace(phone, ' ')
    .replace(/\b(tel(?:efon)?|mobil|mejl|mail|e-?post|adress|besöksadress)\b\s*:?/gi, ' ')
    .split(/[,;\n]/)
    .map((x) => x.replace(/^[\s\-–:]+|[\s\-–:]+$/g, ''))
    // "Ring … eller mejla …" lämnar bara instruktionsord kvar. De är ingen adress.
    .filter((x) => x.length > 2 && !(!/\d/.test(x) && /^(ring|ringa|mejla|maila|skriv|kontakta|nummer|numret|eller|och|oss|till|på|via)\b/i.test(x)));
  return { email: email.slice(0, 60), phone: phone.slice(0, 20), address: rest.join(', ').slice(0, 80) };
}

// "Tis-fre 10-18, lör 10-15" blir två rader. Bara det kunden skrev, aldrig påhittat.
export function parseHours(text) {
  const t = String(text || '').trim();
  if (!t || isSaknas(t)) return [];
  // "Vi säljer bara online" är ett svar, men inga öppettider att visa.
  if (!/\d/.test(t) || /online|ingen (fysisk|butik|lokal)|inga fasta/i.test(t)) return [];
  return t
    .split(/[,;\n]|\s+och\s+(?=[a-zåäö]{3,}\b.*\d)/i)
    .map((x) => x.replace(/\s+/g, ' ').trim())
    .filter((x) => x.length > 2)
    .slice(0, 6)
    .map((x) => x.slice(0, 40));
}

export function parseInstagram(text) {
  const t = String(text || '');
  if (!t || isSaknas(t)) return '';
  const m = t.match(/instagram\.com\/([\w.]{2,30})/i) || t.match(/@([\w.]{2,30})/);
  return m ? `@${m[1]}` : '';
}

/**
 * Bygger utkastet (den lilla hemsidan) av det som hittills finns i briefen.
 * Fält som inte är besvarade lämnas tomma och ritas som grå väntrader.
 * `copy` är AI:ns textförslag och läggs ovanpå när det finns.
 */
// Kundens svar som en mening: stor bokstav först och punkt sist.
const asSentence = (text) => {
  const t = String(text || '').trim();
  if (!t) return '';
  const c = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?…]$/.test(c) ? c : `${c}.`;
};

// "5 years" blir "5 år" och "vi startade i september" blir "Startade i september".
function tidySince(text) {
  const t = String(text || '')
    .trim()
    .replace(/^(\d+)\s*years?\b/i, '$1 år')
    .replace(/^vi\s+(startade|började)\b/i, (_, v) => v);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function draftModel(brief, copy) {
  const b = brief || {};
  const m = {};
  const hasBusiness = hasAnswer(b, 'bransch');
  const industry = hasBusiness ? detectIndustry(`${b.bransch} ${hasAnswer(b, 'tjanster_produkter') ? b.tjanster_produkter : ''}`) : null;
  const preset = PRESET[industry || 'tjanst'];
  const company = hasAnswer(b, 'foretagsnamn') ? oneLine(b.foretagsnamn, 60) : '';
  const city = hasAnswer(b, 'ort_omrade') ? detectCity(b.ort_omrade) : '';
  const inCity = city ? ` i ${city}` : '';

  // Säljer bara online, utan lokal att besöka.
  const online = sellsOnlineOnly(b) && (industry === 'butik' || SELLS.test(`${b.bransch || ''} ${b.tjanster_produkter || ''}`));

  m.vibe = (hasAnswer(b, 'stil') && detectVibe(b.stil)) || (industry ? DEFAULT_VIBE[industry] : 'modern');
  if (company) m.company = company;
  if (online) m.online = true;
  const titles = hasAnswer(b, 'tjanster_produkter') ? parseServices(b.tjanster_produkter) : [];
  if (industry) {
    m.industry = industry;
    m.headline = fallbackHeadline({ industry, online, titles, city, audience: audienceOf(b) });
    m.sub = online ? ONLINE_PRESET.sub(company || 'Vi', city ? ` från ${city}` : '') : preset.sub(company || 'Vi', inCity);
    m.tagline = online ? `${INDUSTRIES[industry].short}${city ? ` från ${city}` : ''} · online` : `${INDUSTRIES[industry].short}${inCity}`;
    // Ett UF-företag har ingen butik med öppettider att hitta till.
    if (profileOf(b) === 'uf') {
      m.sub = `${company || 'Vi'} är ett UF-företag${inCity}. Se vad vi gör och beställ direkt på sidan.`;
      m.tagline = `UF-företag${inCity}`;
    }
  }
  if (city) m.city = city;
  // Inga påhittade beskrivningar i utkastet. AI:ns text läggs på nedan när den finns.
  if (titles.length) m.services = titles.map((title) => ({ title, text: '' }));
  if (hasValue(b, 'mal_med_sidan')) {
    const wish = wishText(b);
    const booking = wantsBooking(b);
    // I utkastet visas betalning bara om kunden faktiskt nämnt det. "Beställa" räcker inte.
    const payments = hasStem(wish, ['betal', 'swish', 'webshop', 'webbshop', 'kort']);
    m.cta = ctaFor(b, industry || 'tjanst');
    m.features = {
      booking,
      payments,
      shop: hasStem(wish, ['köpa', 'beställ', 'webshop', 'sälj']),
      menu: industry === 'cafe' || hasStem(wish, ['meny', 'pris']),
      // "Hitta information" är ingen vägbeskrivning. Och den som bara finns online har ingen adress att visa.
      map: (hasStem(wish, ['karta']) || /hitta (hit|till oss|vägen)/.test(wish)) && !sellsOnlineOnly(b),
      contact: !booking && !payments,
    };
  }
  if (hasAnswer(b, 'varfor_valja_oss') && !isNegative(b.varfor_valja_oss)) m.about = asSentence(oneLine(b.varfor_valja_oss, 220));
  if (hasAnswer(b, 'erfarenhet') && !isNegative(b.erfarenhet)) m.since = tidySince(oneLine(b.erfarenhet, 32));
  if (hasAnswer(b, 'stil')) {
    const accent = detectAccent(b.stil);
    if (accent) m.accent = accent;
  }
  if (hasAnswer(b, 'kontakt')) {
    const c = parseContact(b.kontakt);
    if (c.email || c.phone || c.address) m.contact = c;
  }
  if (hasAnswer(b, 'oppettider')) {
    const hours = parseHours(b.oppettider);
    if (hours.length) m.hours = hours;
  }
  if (hasAnswer(b, 'sociala_lankar')) {
    const insta = parseInstagram(b.sociala_lankar);
    if (insta) m.instagram = insta;
  }

  if (copy) {
    for (const key of ['headline', 'sub', 'tagline', 'cta', 'about']) if (copy[key] && (key !== 'about' || m.about)) m[key] = copy[key];
    if (copy.services && m.services) m.services = m.services.map((s, i) => ({ title: s.title, text: copy.services[i]?.text || s.text }));
  }
  return m;
}

/* ----------------------------------------------------- reservläge (utan AI) */

// Ingen kvittens före frågan: fyllnad som "Toppen." gör intervjun stel.

// Nästa fråga när AI:n inte svarar: checklistans fråga för första fältet som saknas.
// Säljer företaget saker (snarare än tjänster eller tider)? Då passar frågorna om produkter bättre.
const SELLS = /(säljer|sälja|produkt|webshop|bok\b|böcker|kokbok|kockbok|ljus|smycke|kläder|tröj|väsk|tavl|kort\b|uf\b)/i;
const ONLINE = /(online|på nätet|internet|webshop|bara digitalt)/i;

// Kunden har sagt att de bara säljer online och inte har några tider då man kan komma förbi.
export function sellsOnlineOnly(b = {}) {
  const hours = String(b.oppettider || '');
  if (hours && !isSaknas(hours) && /\d/.test(hours)) return false;
  return /bara online|endast online|bara på nätet|ingen (butik|lokal|fysisk)/i.test(hours) || (ONLINE.test(`${b.ort_omrade || ''} ${b.bransch || ''}`) && !/\d/.test(hours));
}

// Checklistans fråga, anpassad lite efter det kunden redan sagt. Används när AI:n inte svarar.
// Gatuadress: ett ord följt av ett nummer, till exempel "Bangatan 4".
export const hasStreet = (t) => /[a-zåäö]{3,}\s+\d{1,4}\s?[a-z]?\b/i.test(String(t || '').replace(/(öppet|sedan|år|kl|klockan|från|till|cirka|ungefär)\s+\d+/gi, ' '));

export function fallbackQuestion(key, seed = 0, brief = {}) {
  // Har kunden redan en hemsida frågar vi om den ska ligga kvar på samma adress.
  const site = key === 'doman_onskemal' && siteOf(brief);
  if (site) return `Ska den nya sidan ligga på ${site}, eller vill ni ha en ny adress?`;
  // Står gatuadressen redan i svaret om orten frågar vi inte om den igen.
  if (key === 'kontakt' && profileOf(brief) === 'lokal' && hasStreet(brief?.ort_omrade)) return 'Adressen har jag redan. Vilket telefonnummer och vilken mejladress ska stå på sidan?';
  // Har typen av företag en egen fråga för fältet används den.
  const own = key === 'priser' && ['lokal', 'tjanst'].includes(profileOf(brief)) ? priceQuestion(brief) : VIEW[key]?.[profileOf(brief)]?.question;
  const said = ['foretagsnamn', 'bransch', 'ort_omrade', 'tjanster_produkter', 'mal_med_sidan'].map((k) => brief?.[k] || '').join(' ');
  const onlineOnly = key === 'oppettider' && profileOf(brief) === 'tjanst' && ONLINE.test(said);
  if (own && !onlineOnly) return own;
  if (key === 'tjanster_produkter' && SELLS.test(said)) return 'Vilka produkter säljer ni? Skriv dem som en lista, gärna med pris om ni vill att det syns.';
  if (key === 'oppettider' && ONLINE.test(said)) return 'Säljer ni bara online, eller finns det också tider då man kan komma förbi?';
  if (key === 'bilder' && SELLS.test(said)) return 'Har ni bilder på produkterna?';
  return FIELD[key]?.question || FIELDS[0].question;
}

/* ------------------------------------------------------------ underlag */

// Texten som mejlas till Nordvy och följer med i bokningen.
export function briefToText(brief, issues = [], contact = null, choice = '') {
  const b = brief || {};
  const pkg = recommendPackage(b);
  const lines = ['SJÄLVINTERVJU – UNDERLAG', ''];
  if (contact?.name) lines.push(`Kontaktperson: ${contact.name}, ${contact.email}${contact.phone ? `, ${contact.phone}` : ''}`, '');
  for (const f of FIELDS) {
    if (!hasValue(b, f.key)) continue;
    // "Logga: saknas" räcker. Statusraden behövs bara när kunden har en logga.
    if (f.key === 'logga_status' && isSaknas(b.logga)) continue;
    lines.push(`${f.label}: ${b[f.key]}`);
  }
  const left = missing(b);
  lines.push('', `Saknar svar: ${left.length ? left.map((k) => FIELD[k].label).join(', ') : 'inget'}`);
  lines.push(`Att följa upp: ${issues.length ? issues.map((i) => `[${i.topic}] ${i.text}`).join(' | ') : 'inget'}`);
  lines.push(`Rekommenderat paket: ${packageLine(pkg.id)}`);
  // Kunden väljer själv paket i slutet av intervjun.
  if (PACKAGES[choice]) lines.push(`Kundens val: ${packageLine(choice)}`);
  else if (choice === 'osaker') lines.push('Kundens val: vet inte än, vill gå igenom paketen tillsammans');
  return lines.join('\n');
}

export function logToText(log = []) {
  return log.map((m) => `[${m.who === 'me' ? 'KUND' : 'BOT'}] ${m.text}`).join('\n');
}

// Delar upp en lång text i mejl som ryms i formulärets gräns.
export function mailParts(text, size = 1850, max = 4) {
  const parts = [];
  let rest = String(text || '');
  while (rest && parts.length < max) {
    if (rest.length <= size) {
      parts.push(rest);
      rest = '';
      break;
    }
    let cut = rest.lastIndexOf('\n', size);
    if (cut < size * 0.5) cut = size;
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^\n+/, '');
  }
  if (rest && parts.length) parts[parts.length - 1] += '\n[…avkortat]';
  return parts.map((p, i) => (parts.length > 1 ? `(${i + 1}/${parts.length})\n${p}` : p));
}
