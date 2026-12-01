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
  // Ungefärlig punkt från OpenStreetMap (Nominatim hittar vägen i Västra Värlinge, inte husnumret).
  lat: 55.4241456,
  lon: 13.0986118,
  incheckning: '16.00–23.30',
  utcheckning: 'senast 10.00',
  prisPerNatt: { fran: 1200, till: 1800, bekraftat: false },
  // Deras egen mening om att boka direkt.
  direktbokning: 'För bästa pris så boka direkt genom oss!',
};

export const AVSTAND = [
  { till: 'Trelleborg och färjeläget', hur: 'ca 10 min med bil' },
  { till: 'Malmö', hur: 'ca 20 min med bil' },
  { till: 'Malmö Airport', hur: '26 km' },
  { till: 'Köpenhamn', hur: 'ca 40 min med bil' },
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
  'Barn är välkomna.',
  'Inga husdjur.',
  'Ingen rökning.',
  'Inga fester.',
  'Inga extrasängar eller babysängar.',
];

export const BEKVAMLIGHETER = ['Gratis parkering', 'Wifi', 'AC', 'Vattenkokare med te och kaffe', 'Eget badrum', 'Egen ingång utifrån', 'Egen liten uteplats med möbler'];

// Det gästerna har saknat. Står ärligt på rumssidorna och under Praktiskt.
export const ARLIGT = [
  'Det finns ingen tv och inget kylskåp i rummen.',
  'Parkeringen har djup singel, så välj gärna skor därefter.',
];

// Booking: 8,8 av 10 från 149 omdömen. Visas först när familjen har sagt ja (bekraftat: true).
export const BETYG = { varde: '8,8', av: 10, antal: 149, kalla: 'Booking.com', bekraftat: false };
export const CITAT = [
  { namn: 'Anette', text: 'Mysigt, lantligt och fräscht! Mycket god frukost!' },
  { namn: 'Charlotta', text: 'Skön säng, härliga lakan, underbara kuddar. Fina färger och trevligt inrett.' },
  { namn: 'Karin', text: 'Rent och stort rum med bekväm säng. Trevlig utegård där man kunde sitta. Tyst och fint.' },
];

// Rummen. Vilka bilder som hör till vilket rum vet vi inte, så de är fördelade efter väggfärg (todo).
export const RUM = [
  {
    slug: 'rum-1',
    namn: 'Rum 1',
    bilder: ['rum-sang-och-sittgrupp', 'rum-soffa-fatolj', 'rum-sang-lampa', 'badrum-schack-gron'],
    lage: null,
    badrum: 'Schackrutigt golv och engelskt porslin.',
  },
  {
    slug: 'rum-2',
    namn: 'Rum 2',
    bilder: ['rum-gron-vagg-ljus', 'rum-gron-sanggavel', 'rum-tavlor-sang', 'badrum-schack-svart'],
    lage: null,
    badrum: 'Schackrutigt golv och engelskt porslin.',
  },
  {
    slug: 'rum-3',
    namn: 'Rum 3',
    bilder: ['rum-ljusbla-sang', 'rum-jutematta', 'rum-element-skrivbord', 'badrum-bla-dorr'],
    lage: null,
    badrum: 'Eget badrum med engelskt porslin.',
  },
  {
    slug: 'rum-4',
    namn: 'Rum 4',
    bilder: ['rum-dorr-med-fonster', 'rum-sang-sanggavel', 'rum-entre-vaxt', 'rum-fatolj-oppen-dorr', 'badrum-schack-rod'],
    lage: null,
    badrum: 'Schackrutigt golv och engelskt porslin.',
    // Gästerna har nämnt att ett rum bara har fönster ovanför dörren. Bilden rum-dorr-med-fonster visar det.
    fonster: 'Rummet har fönster ovanför dörren, inte i väggarna.',
  },
];

// Alla bilder med alt-text och om de är stående (s) eller liggande (l). Måtten läses från filerna vid bygget
// (scripts/bilder.mjs). En bild som inte finns än blir en platshållare i rätt form.
export const BILDER = {
  'dorr-rod-pardorr': ['Gamla Mejeriets röda pardörr i tegelfasaden', 's'],
  'hus-fasad': ['Det röda tegelhuset under blå himmel', 'l'],
  'hus-entre': ['Entrén med rött glasparti och tegel', 's'],
  'gard-grasmatta': ['Gräsmattan på gården', 'l'],
  'uteplats-grus': ['Uteplats på grus vid rummen', 's'],
  'uteplats-grind-trappa': ['Vita plank, grind och trappa till en uteplats', 's'],
  veranda: ['Verandan vid tegelväggen med lampor och sittgrupp', 'l'],
  rapsfalt: ['Rapsfält på Söderslätt', 'l'],
  'rum-sang-och-sittgrupp': ['Dubbelsäng och sittgrupp i ett av rummen', 'l'],
  'rum-soffa-fatolj': ['Soffa och fåtölj i ett rum', 's'],
  'rum-sang-lampa': ['Bäddad säng med sänglampa', 's'],
  'rum-fatolj-oppen-dorr': ['Fåtölj vid en öppen dörr', 's'],
  'rum-dorr-till-badrum': ['Dörren från rummet till badrummet', 's'],
  'rum-hall-mot-ytterdorr': ['Ljuset genom ytterdörren in i hallen', 's'],
  'rum-sang-sanggavel': ['Säng med sänggavel', 's'],
  'rum-entre-vaxt': ['Rummets entré med en växt', 's'],
  'rum-gron-vagg-ljus': ['Grön vägg i dagsljus', 's'],
  'rum-tavlor-sang': ['Tavlor ovanför sängen', 's'],
  'rum-jutematta': ['Rum med jutematta', 's'],
  'rum-dorr-med-fonster': ['Rummet med fönster ovanför dörren', 's'],
  'rum-element-skrivbord': ['Skrivbord vid elementet', 's'],
  'rum-gron-sanggavel': ['Grön sänggavel', 's'],
  'rum-ljusbla-sang': ['Säng i ett ljusblått rum', 's'],
  'badrum-dorr-handfat': ['Badrum med handfat', 's'],
  'badrum-schack-svart': ['Badrum med svartvitt schackrutigt golv', 's'],
  'badrum-schack-rod': ['Badrum med rött schackrutigt golv', 's'],
  'badrum-schack-gron': ['Badrum med grönt schackrutigt golv', 's'],
  'badrum-bla-dorr': ['Badrum med blå dörr', 's'],
  'frukost-korg': ['Frukostkorg med bröd, jordgubbar och yoghurt', 's'],
  'frukost-brod': ['Hembakat bröd till frukosten', 's'],
  'frukost-tavla': ['Griffeltavla med dagens frukost', 's'],
  'matsal-biljard': ['Biljardbordet i matsalen', 'l'],
  'matsal-soffa': ['Soffa och orientalisk matta i matsalen', 's'],
  'matsal-bord': ['Matbord på tegelgolv i fiskbensmönster', 's'],
  'uterum-kvall': ['Uterummet en kväll med glasväggar och ljusslinga', 'l'],
  'detalj-blommor': ['Vas med rosor på ett bord', 's'],
};

export const GOLF = {
  namn: 'Gamla Mejeriet Golf',
  text: 'I samma hus finns en obemannad Trackman-simulator där ni har rummet för er själva. Öppen 06–24.',
  instagram: 'https://www.instagram.com/gamlamejerietgolf/',
};

export const kr = (n) => `${n.toLocaleString('sv-SE').replace(/\s/g, ' ')} kr`;
