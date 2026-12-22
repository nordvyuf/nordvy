// Mejlmallarna för kundflödets automatiska mejl. Platshållare: {fornamn}, {foretag}, {datum}, {saknas}, {lank},
// {avtal_lank}, {avtal_text} och {godkand} (avtalet, steg 2),
// {faktura_nr}, {faktura_belopp}, {forfallo}, {faktura_vad} och {krediterar} (fakturorna, steg 3),
// {rapport_manad}, {rapport_besok}, {rapport_sidor} och {rapport_klick} (månadsrapporten, steg 6).
// Teamet läser och godkänner varje mall i testläget innan riktiga utskick slås på. Inga personuppgifter här.
import { todayStockholm, addWeekdays } from './util.js';

const SIGNATUR = '\n\nHälsningar\nNordvy UF\nnordvyuf.se';

export const MALLAR = {
  'tack-intervju': {
    amne: 'Tack {fornamn}, vi har fått allt om {foretag}',
    text: `Hej {fornamn}!

Tack för att du gjorde intervjun. Vi har fått allt du skickade och börjar nu på ett första utkast till hemsidan för {foretag}.

Du får en länk till utkastet senast {datum}. Har du bilder, en logga eller något du glömde kan du svara på det här mejlet.`,
  },
  'paminn-material': {
    amne: 'Det fattas lite för att hemsidan ska bli klar',
    text: `Hej {fornamn}!

Vi vill gärna göra klart hemsidan för {foretag}. Det vi väntar på är:

{saknas}

Svara på det här mejlet med det du har, så fortsätter vi direkt. Det gör inget om allt inte är klart än.`,
  },
  'guide-konton': {
    amne: 'Så skapar du kontona för bokning och betalning',
    text: `Hej {fornamn}!

Tack för att du valde Premium. För att bokning och kortbetalning ska fungera på sidan för {foretag} behöver du skapa några konton i ditt eget namn. Det är du som äger dem, och vi loggar aldrig in åt dig.

1. Stripe (kortbetalning): skapa ett konto på stripe.com med ert organisationsnummer och bankkonto.
2. Bokning: vi hör av oss om vilket bokningssystem som passar er bäst.

När kontona är klara svarar du på det här mejlet, så hjälper vi dig att koppla dem till sidan.`,
  },
  live: {
    amne: 'Nu är hemsidan för {foretag} live',
    text: `Hej {fornamn}!

Nu är er nya hemsida ute: {lank}

Titta gärna igenom den i mobilen och på datorn. Ser du något som ska ändras svarar du bara på det här mejlet.`,
  },
  omdome: {
    amne: 'Hur blev det med hemsidan?',
    text: `Hej {fornamn}!

Det har gått två veckor sedan {foretag} fick sin nya hemsida. Vi skulle bli väldigt glada för ett kort omdöme. Två eller tre meningar räcker, och du kan svara direkt på det här mejlet.

Tack för att vi fick bygga den!`,
  },
  avtal: {
    amne: 'Avtalet för hemsidan till {foretag}',
    text: `Hej {fornamn}!

Här är avtalet för hemsidan till {foretag}. Läs igenom det och godkänn det med ditt namn på den här sidan:

{avtal_lank}

Det tar ungefär två minuter. Har du frågor om något i avtalet kan du svara på det här mejlet.`,
  },
  'paminn-avtal': {
    amne: 'Påminnelse: avtalet för hemsidan',
    text: `Hej {fornamn}!

Vi har inte sett att avtalet för {foretag} är godkänt än. Du hittar det här:

{avtal_lank}

När det är godkänt gör vi klart sidan. Du betalar först när du har testat den i en vecka.`,
  },
  'avtal-kopia': {
    amne: 'Kopia på avtalet för {foretag}',
    text: `Hej {fornamn}!

Tack! Avtalet är godkänt av {godkand}. Här är en kopia att spara.

----------

{avtal_text}`,
  },
  faktura: {
    amne: 'Faktura {faktura_nr} från Nordvy UF',
    text: `Hej {fornamn}!

Här kommer fakturan för {faktura_vad}. Den ligger som PDF i mejlet.

Att betala: {faktura_belopp}
Sista dag: {forfallo}

Betala till vårt bankkonto eller med Swish, och skriv {faktura_nr} som meddelande. Uppgifterna står på fakturan.`,
  },
  kreditfaktura: {
    amne: 'Kreditfaktura {faktura_nr} från Nordvy UF',
    text: `Hej {fornamn}!

Här är en kreditfaktura som tar bort faktura {krediterar}. Du behöver inte betala den. Har du redan betalat hör vi av oss om återbetalningen.

Kreditfakturan ligger som PDF i mejlet.`,
  },
  direkt: {
    amne: 'Kvitto {faktura_nr} från Nordvy UF – {faktura_vad}',
    text: `Hej!

Tack för betalningen! Vi tog emot {faktura_belopp} via {betalsatt} den {betald_datum}. Betalningen gäller {faktura_vad}.

Här kommer kvittot som PDF till er bokföring. Hela beloppet är betalt och ni behöver inte betala något mer.

Hör gärna av er om ni behöver komplettera underlaget.`,
  },
  kvitto: {
    amne: 'Tack för betalningen ({faktura_nr})',
    text: `Hej {fornamn}!

Vi har fått din betalning på {faktura_belopp} för faktura {faktura_nr}. Tack! Den betalda fakturan bifogas som PDF till er bokföring.`,
  },
  'kvitto-start': {
    amne: 'Tack för betalningen för hemsidan',
    text: `Hej {fornamn}!

Vi har fått din betalning på {faktura_belopp} för faktura {faktura_nr}. Tack! Den betalda fakturan bifogas som PDF till er bokföring.

Vill du ändra något på sidan till {foretag} svarar du bara på det här mejlet.`,
  },
  'paminn-faktura': {
    amne: 'Påminnelse: faktura {faktura_nr}',
    text: `Hej {fornamn}!

Vi har inte sett någon betalning för faktura {faktura_nr} på {faktura_belopp}, som skulle betalas senast {forfallo}. Fakturan ligger som PDF i mejlet igen.

Har du redan betalat kan du bortse från det här mejlet. Det kan ta några dagar innan vi ser betalningen.`,
  },
  manadsrapport: {
    amne: 'Er hemsida i {rapport_manad}',
    text: `Hej {fornamn}!

Så här gick det för hemsidan till {foretag} i {rapport_manad}.

Sidvisningar: {rapport_besok}

Mest besökta sidor:
{rapport_sidor}

Klick på knapparna:
{rapport_klick}

Siffrorna räknas utan kakor, så besökarna behöver inte godkänna något. Besökare som har blockerat spårning eller kör en robot räknas inte, så de verkliga siffrorna är lite högre.

Vill ni ändra något på sidan? Svara på det här mejlet.`,
  },
};

// "torsdag 14 januari" för ett datum YYYY-MM-DD.
export function svDatum(date) {
  return new Intl.DateTimeFormat('sv-SE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}

// Värdena till platshållarna, från en rad i tabellen kunder.
export function mallVarden(kund) {
  const start = kund.steg_sedan ? todayStockholm(new Date(kund.steg_sedan)) : todayStockholm();
  return {
    fornamn: String(kund.kontakt_namn || '').trim().split(/\s+/)[0] || 'där',
    foretag: kund.namn,
    datum: svDatum(addWeekdays(start, 2)),
    saknas: kund.saknas || 'de bilder och svar vi frågade efter i vårt förra mejl',
    lank: kund.adress_sida || '',
    avtal_lank: kund.avtal_token ? `https://nordvyuf.se/avtal/${kund.avtal_token}` : '',
    avtal_text: kund.avtal_text_godkand || '',
    godkand: kund.godkand_namn && kund.godkand_tid ? `${kund.godkand_namn}, ${svDatum(todayStockholm(new Date(kund.godkand_tid)))}` : '',
  };
}

// Fyller i en mall. Kastar fel om mallen inte finns eller om en platshållare saknar värde, så att inget halvfärdigt mejl skickas.
export function renderMall(id, varden) {
  const mall = Object.hasOwn(MALLAR, id) ? MALLAR[id] : null;
  if (!mall) throw new Error(`Mallen ${id} finns inte`);
  const fyll = (s) =>
    s.replace(/\{([a-z_]+)\}/g, (_, k) => {
      const v = varden[k];
      if (v === undefined || v === null || String(v).trim() === '') throw new Error(`Mallen ${id} saknar värde för {${k}}`);
      return String(v);
    });
  return { amne: fyll(mall.amne), text: fyll(mall.text) + SIGNATUR };
}
