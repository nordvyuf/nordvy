// Allt som är fakta om Gamla Mejeriet samlas här. Källor: intervjun, Booking-annonsen och den gamla Wix-sidan
// (sammanfattade i uppdraget 1/12). null = vi vet inte än. Sidan visar då en gul todo-markering i stället för att gissa.

// Utkast: utkastrad överst, noindex (förrenderingen tar bort den när DRAFT är false), och inget skickas.
export const DRAFT = true;

export const BASE = '/kund/gamlamejeriet/';
export const href = (path = '') => BASE + path;

export const FAKTA = {
  namn: 'Gamla Mejeriet i Västra Värlinge',
  bolag: 'Kylls AB',
  orgnr: null,
  gata: 'Värlingevägen 273',
  postnr: '231 94',
  ort: 'Trelleborg',
  region: 'Söderslätt',
  mejl: 'info@gamlamejerietbnb.com',
  telefon: '+46 763 17 15 92',
  telefonLank: '+46763171592',
  byggt: 1873,
  oppnade: 'sommaren 2024',
  // Familjens egen kartnål från Booking-annonsen.
  lat: 55.4245994,
  lon: 13.0835464,
  incheckning: '16.00–23.30',
  utcheckning: 'senast 10.00',
  prisPerNatt: { fran: 1200, till: 1800, bekraftat: false },
  // Deras egen mening om att boka direkt.
  direktbokning: 'För bästa pris så boka direkt genom oss!',
};

export const AVSTAND = [
  { till: 'Trelleborg och färjeläget', hur: 'ca 10 min med bil' },
  { till: 'Malmö', hur: 'ca 20 min med bil' },
  { till: 'Köpenhamn', hur: 'ca 40 min med bil' },
  // Booking.com, offentliga sidan, avsnittet "I närområdet" → "Närmaste flygplatserna": Malmö flygplats 25 km. Läst 2026-12-01.
  // (Boendebeskrivningen högre upp på samma sida säger 26 km. Vi använder listan över närmaste flygplatser.)
  { till: 'Malmö flygplats', hur: '25 km' },
];

export const UTFLYKTER = [
  { namn: 'Slättarpsgården', vad: 'Restaurang, ateljé, butik och träning.' },
  { namn: 'Hallongården', vad: null },
  { namn: 'Stränderna på Näset', vad: null },
  { namn: 'Falsterbo', vad: null },
  { namn: 'Promenader mellan fälten', vad: 'Direkt utanför dörren.' },
];

export const HUSREGLER = [
  'Incheckning 16.00–23.30, utcheckning senast 10.00.',
  // Booking.com, offentliga sidan (Husregler: "Barn i alla åldrar är välkomna"), läst 2026-12-01.
  'Barn i alla åldrar är välkomna.',
  'Inga husdjur.',
  'Ingen rökning.',
  'Inga fester.',
  'Inga extrasängar eller babysängar.',
];

// Badrummen, med familjens egna ord från deras sida. Gemensamt för alla rum tills vi vet vilket badrum som hör till vilket rum.
export const BADRUM = 'Eget badrum med schackrutigt golv och engelskt porslin.';

export const BEKVAMLIGHETER = ['Gratis parkering', 'Wifi', 'AC', 'Vattenkokare med te och kaffe', 'Eget badrum', 'Egen ingång utifrån', 'Egen liten uteplats med möbler'];

// Det gästerna har saknat. Står ärligt på rumssidorna och under Hitta hit.
// kolla: omdömena är från sommaren 2026, så det ska bekräftas att det fortfarande stämmer.
export const ARLIGT = [
  { text: 'Det finns ingen tv och inget kylskåp i rummen.', kolla: true },
  { text: 'Parkeringen har djup singel. Kommer ni på motorcykel, säg gärna till i förväg.', kolla: false },
  // Gästerna har nämnt det i omdömena, men inte vilket rum. Fotot rum-dorr-med-fonster kan vara det.
  { text: 'Ett av rummen har fönster bara ovanför dörren.', kolla: false, todo: 'Vilket rum?' },
];

// Booking: 8,8 av 10 från 149 omdömen (Booking.com, offentliga sidan, läst 2026-12-01).
// Linda har sagt ja till omdömena: i självintervjun (mejlet "Ny webbplatsförfrågan — linda kyllsen", 2026-11-27) frågade boten
// "Har ni omdömen från riktiga kunder som ni får visa?" och hon svarade "ja". Betyget är omdömenas samlade betyg.
// Hon har inte godkänt några foton (på uppmaningen att klistra in omdömen svarade hon "kommer sen").
export const BETYG = { varde: '8,8', av: 10, antal: 149, kalla: 'Booking.com', bekraftat: true };
// Allt från Booking (betyg, omdömen, foton) syns bara i utkastet eller när familjen har sagt ja.
// När DRAFT blir false och BETYG.bekraftat fortfarande är false döljs det automatiskt (se Start i pages.jsx).
export const BOOKING_OK = DRAFT || BETYG.bekraftat;

// Omdömen från Booking.com, offentliga sidan, ordagrant i originalspråket (sprak: 'sv' eller 'en', inget översatt) och högst ca 15 ord. Där ett omdöme är kortat står "…".
// Booking.com, offentliga sidan (gästrecensioner, "Se vad gästerna gillade mest" och hela listan "Läs alla recensioner", filtrerad på svenska och engelska),
// läst 2026-12-01. Sidan visade 149 omdömen: 59 på svenska (ca 35 med text) och 13 på engelska (11 med text). De övriga är på andra språk eller utan text.
// Urval: frukosten, renheten, tystnaden, rummen och sängarna, värdarna, läget och uteplatsen. Inget omdöme är omskrivet.
export const CITAT = [
  { namn: 'Anette', text: 'Mysigt, lantligt och fräscht! Mycket god frukost!', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Zhaoli', text: 'Very comfortable country side home. Clean and great beds.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'en' },
  { namn: 'Charlotta', text: 'Skön säng, härliga lakan, underbara kuddar. Fina färger och trevligt inrett.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Mikael', text: 'Helt underbar miljö och än mer underbar personal.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Karin', text: 'Rent och stort rum med bekväm säng. Trevlig utegård där man kunde sitta…', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Jessi', text: 'The beds are next level and the breakfast was just phenomenal. Self made jam, bread…', kalla: 'Booking.com', last: '2026-12-01', sprak: 'en' },
  { namn: 'Anette', text: 'Fantastiskt fint renoverat rum i gammal stil, vackert gjort.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Lisbet', text: 'Sköna sängar och underbar frukost med hembakat bröd, yoghurt, hemmagjord granola och jordgubbsmarmelad…', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Lovisa', text: 'Mycket bekväm säng, lätt att reglera AC:n och mycket fint möblerat…', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Susan', text: 'Owners were very nice, live on site and clearly care about the property…', kalla: 'Booking.com', last: '2026-12-01', sprak: 'en' },
  { namn: 'Astrid', text: 'Det var väldigt fräscht och fina rum. Supermysigt område och trevliga uthyrare!', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Jenny', text: 'Jättemysigt ställe med trevliga rum och gemytlig känsla. Jättetrevligt värdpar och fin frukost!', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Louise', text: 'Mysig ombonad smakfull inredning. Väldigt skön säng.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Stefan', text: 'Great location. Very close to the city but still out in farmland area.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'en' },
  { namn: 'Jacek', text: 'Väldigt ren och fräsch. Riktigt bekväm säng.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Annika', text: 'Charmigt, vänligt, industrihistorisk miljö, vackra omgivningar. Skön säng…', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Stefan', text: 'Mysigt på landsbygden. Trevlig kontakt med ägaren. Sköna sängar. Fint rum, trevligt inrett.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Sandra', text: 'A small but lovely accommodation with a very nice hostess.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'en' },
  { namn: 'Johan', text: 'Fräscht, härligt rymligt rum… Egenbakade surdegsfrallor.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Catharina', text: 'Väldigt smakfullt inrett rum. Trevligt att välkomnas med blombukett på bordet.', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Anna', text: 'Jättefint dubbelrum till mig o dottern, som hade 2 nätter här…', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Maria', text: 'Väldigt fräscha o fina rum Sköna sängar och mycket trevlig o välkomnande personal…', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Lisbeth', text: 'Vackert rum och sköna sängar. Inrett med vackra gamla möbler', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
  { namn: 'Stefan', text: 'Allt var bra. Tyst och bra!', kalla: 'Booking.com', last: '2026-12-01', sprak: 'sv' },
];

// Rummen. Vilka bilder som hör till vilket rum vet vi inte (todo). Booking-fotona kom i två omgångar:
// den äldre serien ligger i Rum 1 och 2 (kanske rummen från öppningen 2024), den nyare i Rum 3 och 4.
// Ingen bild finns i två rum.
export const RUM = [
  {
    slug: 'rum-1',
    // Vad fotona visar. Hör fotona till ett annat rum flyttar raden med dem.
    kort: 'Sittgrupp med fåtöljer och tunga gardiner mot fönstret.',
    namn: 'Rum 1',
    bilder: ['rum-sang-och-sittgrupp', 'rum-soffa-fatolj', 'rum-sang-lampa', 'rum-fatolj-oppen-dorr', 'rum-dorr-till-badrum'],
  },
  {
    slug: 'rum-2',
    // Vad fotona visar. Hör fotona till ett annat rum flyttar raden med dem.
    kort: 'Sänggavel i tyg och ljuset genom ytterdörren.',
    namn: 'Rum 2',
    bilder: ['rum-sang-sanggavel', 'rum-entre-vaxt', 'rum-hall-mot-ytterdorr', 'badrum-dorr-handfat', 'badrum-schack-svart'],
  },
  {
    slug: 'rum-3',
    // Vad fotona visar. Hör fotona till ett annat rum flyttar raden med dem.
    kort: 'Gröna väggar och tavlor ovanför sängen.',
    namn: 'Rum 3',
    bilder: ['rum-gron-vagg-ljus', 'rum-gron-sanggavel', 'rum-tavlor-sang', 'rum-element-skrivbord', 'badrum-schack-gron'],
  },
  {
    slug: 'rum-4',
    // Vad fotona visar. Hör fotona till ett annat rum flyttar raden med dem.
    kort: 'Ljusblå säng och jutematta.',
    namn: 'Rum 4',
    bilder: ['rum-ljusbla-sang', 'rum-dorr-med-fonster', 'rum-jutematta', 'badrum-schack-rod', 'badrum-bla-dorr'],
  },
];

// Alla bilder med alt-text och om de är stående (s) eller liggande (l). När filen finns används dess riktiga mått
// (scripts/bilder.mjs → bilder.json), så formen här gäller bara platshållaren innan fotot är uppladdat.
export const BILDER = {
  'dorr-rod-pardorr': ['Gamla Mejeriets röda pardörr i den vita putsfasaden', 's'],
  'hus-fasad': ['Det röda tegelhuset under blå himmel', 's'],
  'hus-entre': ['Entrén med rött glasparti och tegel', 's'],
  'gard-grasmatta': ['Gräsmattan på gården', 's'],
  'uteplats-grus': ['Uteplats på grus vid rummen', 's'],
  'uteplats-grind-trappa': ['Vita plank, grind och trappa till en uteplats', 's'],
  veranda: ['Verandan vid tegelväggen med lampor och sittgrupp', 's'],
  rapsfalt: ['Rapsfält på Söderslätt', 's'],
  'rum-sang-och-sittgrupp': ['Dubbelsäng och sittgrupp i ett av rummen', 'l'],
  'rum-soffa-fatolj': ['Soffa och fåtölj i ett rum', 'l'],
  'rum-sang-lampa': ['Bäddad säng med sänglampa', 'l'],
  'rum-fatolj-oppen-dorr': ['Fåtölj vid en öppen dörr', 'l'],
  'rum-dorr-till-badrum': ['Dörren från rummet till badrummet', 'l'],
  'rum-hall-mot-ytterdorr': ['Ljuset genom ytterdörren in i hallen', 'l'],
  'rum-sang-sanggavel': ['Säng med sänggavel', 'l'],
  'rum-entre-vaxt': ['Rummets entré med en växt', 'l'],
  'rum-gron-vagg-ljus': ['Grön vägg i dagsljus', 's'],
  'rum-tavlor-sang': ['Tavlor ovanför sängen', 's'],
  'rum-jutematta': ['Rum med jutematta', 's'],
  'rum-dorr-med-fonster': ['Dörr med fönster ovanför', 's'],
  'rum-element-skrivbord': ['Skrivbord vid elementet', 's'],
  'rum-gron-sanggavel': ['Grön sänggavel', 's'],
  'rum-ljusbla-sang': ['Säng i ett ljusblått rum', 's'],
  'badrum-dorr-handfat': ['Badrum med handfat', 'l'],
  'badrum-schack-svart': ['Badrum med svartvitt schackrutigt golv', 'l'],
  'badrum-schack-rod': ['Badrum med rött schackrutigt golv', 's'],
  'badrum-schack-gron': ['Badrum med grönt schackrutigt golv', 's'],
  'badrum-bla-dorr': ['Badrum med blå dörr', 's'],
  'frukost-korg': ['Frukostkorg med bröd, jordgubbar och yoghurt', 's'],
  'frukost-brod': ['Hembakat bröd till frukosten', 's'],
  'frukost-tavla': ['Griffeltavla med dagens frukost', 's'],
  'matsal-biljard': ['Biljardbordet i matsalen', 's'],
  'matsal-soffa': ['Soffa och orientalisk matta i matsalen', 's'],
  'matsal-bord': ['Matbord på tegelgolv i fiskbensmönster', 's'],
  'uterum-kvall': ['Uterummet en kväll med glasväggar och ljusslinga', 's'],
  'detalj-blommor': ['Vas med rosor på ett bord', 'l'],
};

export const GOLF = {
  namn: 'Gamla Mejeriet Golf',
  text: 'I samma hus finns en obemannad Trackman-simulator där ni har rummet för er själva. Öppen 06–24.',
  instagram: 'https://www.instagram.com/gamlamejerietgolf/',
};

export const kr = (n) => `${n.toLocaleString('sv-SE').replace(/\s/g, ' ')} kr`;
