// Manus, svar och ringtider till sidan Ring. Bara text och uträkningar, så att allt går att testa.
// Priser och villkor ska stämma med public/index.html. Ändras de där ska de ändras här.

export const PRIS = 'Premium med bokning kostar 5 999 kr en gång och 299 kr i månaden. En enklare sida utan bokning kostar 2 999 kr och 149 kr i månaden.';

const hej = (u) => (u.hej ? `Hej ${u.hej}!` : 'Hej!');

// Har vi redan skickat länken är det dags för det andra samtalet.
export const ar_uppfoljning = (u) => u.status === 'utkast';

// "i morgon", eller "på måndag" / "måndag den 4 januari" när helg eller röda dagar kommer emellan.
export function nastaText(datum, nasta) {
  if (!datum || !nasta) return 'i morgon';
  const dagar = Math.round((Date.parse(nasta) - Date.parse(datum)) / 86_400_000);
  if (dagar <= 1) return 'i morgon';
  const f = (o) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC', ...o }).format(new Date(`${nasta}T12:00:00Z`));
  return dagar < 7 ? `på ${f({ weekday: 'long' })}` : `${f({ weekday: 'long' })} den ${f({ day: 'numeric', month: 'long' })}`;
}

export function manus(u, namn, igen = 'i morgon') {
  if (ar_uppfoljning(u)) {
    return [
      { gor: 'Fråga om de har tittat', sag: `${hej(u)} Det är ${namn} från Nordvy UF. Jag skickade ett förslag på en hemsida till er. Hann du titta på det?` },
      { gor: 'Om ja, låt dem prata först', sag: 'Vad kul! Vad tyckte du? Är det något som inte stämmer eller som du vill ändra?' },
      { gor: 'Om nej, titta tillsammans', sag: `Ingen fara. Har du två minuter nu, så öppnar vi den tillsammans? Annars ringer jag ${igen}.` },
      { gor: 'Fråga om de vill ha den', sag: 'Ska vi göra klart den åt er? Ni får ändra så mycket ni vill innan den går live. Sedan testar ni den i 7 dagar, och vill ni inte ha den efter det kostar det ingenting.' },
    ];
  }
  const vad = u.omdomen ? `Jag såg att ni har ${u.omdomen} men ingen egen hemsida` : 'Jag såg att ni inte har någon egen hemsida';
  return [
    { gor: 'Säg vem du är och varför du ringer', sag: `Hej! Jag heter ${namn} och driver Nordvy UF med tre andra gymnasieelever här i Skåne. ${vad}, så vi har byggt ett förslag på hur den kan se ut${u.krok ? `, ${u.krok}` : ''}.` },
    { gor: 'Fråga om du får skicka länken, och vänta på svaret', sag: 'Får jag skicka länken på sms? Det kostar ingenting att titta.' },
    { gor: 'Om ja, bestäm när du ringer igen', sag: `Toppen, då kommer den direkt efter samtalet. Jag ringer ${igen} och hör vad du tycker. Passar klockan 10 eller 14?` },
  ];
}

export const SVAR = [
  ['Vad kostar det?', `${PRIS} Ingen bindningstid, en månads uppsägning. Men titta först, förslaget är gratis.`],
  ['Vi har redan Bokadirekt', 'Bra, det kan ni behålla. Bokningsknappen på sidan kan gå direkt dit. Skillnaden är att det bara är ni som syns på er egen sida, inga konkurrenter bredvid.'],
  ['Vi har Instagram eller Facebook', 'Det är jättebra för bilder. Men den som söker på Google vill ofta se pris, öppettider och hur man bokar direkt. Sidan länkar till er Instagram också.'],
  ['Vi har fullt upp redan', 'Vad roligt! Då kan sidan svara på det folk ringer om, som priser och öppettider, så att ni slipper bli avbrutna.'],
  ['Jag har inte tid nu', 'Jag förstår. Får jag skicka länken på sms, så tittar du när det passar? När är det bäst att jag ringer igen?'],
  ['Jag måste fråga någon annan', 'Självklart. Jag skickar länken, så kan ni titta tillsammans. När har ni hunnit prata, så ringer jag då?'],
  ['Skicka ett mejl i stället', 'Det går bra. Vilken adress ska jag skicka till? Jag ringer om ett par dagar och hör vad du tyckte.'],
  ['Är ni ett riktigt företag?', 'Vi driver ett UF-företag, Ung Företagsamhet, på gymnasiet. Vi är fyra stycken. Ni betalar inget förrän sidan har varit live i 7 dagar och ni är nöjda.'],
  ['Var kommer bilderna ifrån?', 'Från det ni själva har lagt ut, som Google, Bokadirekt och Instagram. Förslaget är inte publicerat och vi visar det bara för er. Vill ni att vi tar bort det gör vi det direkt.'],
  ['Vad händer om vi inte vill ha den?', 'Då tar vi bort förslaget och det kostar ingenting. Även när sidan är live kan ni säga nej inom 7 dagar utan att betala.'],
  ['Vem äger sidan?', 'Det gör ni. Domänen står på ert företag och innehållet är ert. Vill ni flytta sidan någon gång hjälper vi er utan kostnad.'],
  ['Nej tack', 'Okej, tack för att du tog dig tid. Jag stryker er från listan. Ha en fin dag!'],
];

export const HJALP = [
  ['Det blir tyst', 'Räkna till tre. Säg sedan: ”Vad är det folk oftast ringer och frågar er om?”'],
  ['Du tappar tråden', '”Förlåt, jag tappade bort mig lite. Det jag ville fråga är om jag får skicka länken?”'],
  ['Du kan inte svaret', '”Bra fråga, det vill jag kolla så att jag säger rätt. Jag ringer upp dig med svaret.”'],
  ['Fel person svarar', '”Vem är det som bestämmer om sånt hos er, och när är det bäst att ringa?”'],
  ['Du hör att de har kund', '”Jag hör att du är upptagen. Ska jag ringa om en timme?”'],
  ['Telefonsvararen går igång', 'Lägg på utan att prata. Tryck på Inget svar, så hamnar de på listan igen.'],
];

export const smsText = (u, namn) => {
  const t = u.sms || `${hej(u)} Här är förslaget på en hemsida för ${u.foretag} som vi pratade om: ${u.url} Säg till om något ska ändras! /[namn], Nordvy UF`;
  return t.replaceAll('[namn]', namn);
};

export function smsHref(u, namn) {
  const d = String(u.telefon || '').replace(/[^\d+]/g, '');
  // Bara mobilnummer kan ta emot sms.
  return /^(\+467|07)\d{8}$/.test(d) ? `sms:${d}?&body=${encodeURIComponent(smsText(u, namn))}` : null;
}

// ---------- När är det bra att ringa? ----------

const DAG = ['', 'mån', 'tis', 'ons', 'tors', 'fre', 'lör', 'sön'];

// "2-5 10:00-11:00 14:00-15:00" → { fran: 2, till: 5, pass: [['10:00','11:00'], …] }
export function lasTider(s) {
  const m = String(s || '').match(/^([1-7])(?:-([1-7]))?((?: \d{2}:\d{2}-\d{2}:\d{2})+)$/);
  return m && { fran: +m[1], till: +(m[2] || m[1]), pass: m[3].trim().split(' ').map((p) => p.split('-')) };
}

export function tiderText(s) {
  const t = lasTider(s);
  if (!t) return '';
  const kl = (x) => x.replace(/^0/, '').replace(':00', '').replace(':', '.');
  return `${DAG[t.fran]}${t.till !== t.fran ? `–${DAG[t.till]}` : ''} ${t.pass.map(([a, b]) => `${kl(a)}–${kl(b)}`).join(' och ')}`;
}

// nu = { dag: 1–7, kl: 'HH:MM' } i svensk tid
export function braTid(s, nu) {
  const t = lasTider(s);
  return Boolean(t) && nu.dag >= t.fran && nu.dag <= t.till && t.pass.some(([a, b]) => nu.kl >= a && nu.kl < b);
}

export function svenskTid(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Stockholm', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]));
  return { dag: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) + 1, kl: `${p.hour}:${p.minute}` };
}

// ---------- Listan ----------

// 'ring' = kan ringas i dag, 'vantar' = senare datum, 'klar' = ja, nej eller kund
export function grupp(u, datum) {
  if (u.sparr_datum || ['nej_tack', 'inte_aktuell', 'kund'].includes(u.status) || u.nasta_steg === 'Skicka avtalet') return 'klar';
  return u.nasta_datum && u.nasta_datum > datum ? 'vantar' : 'ring';
}

// Uppföljningar först (de har sagt ja till att titta), sedan de som har bra ringtid just nu.
export function ordna(lista, datum, nu) {
  const vikt = (u) => (ar_uppfoljning(u) ? 0 : 2) + (braTid(u.tider, nu) ? 0 : 1);
  const g = { ring: [], vantar: [], klar: [] };
  for (const u of lista) g[grupp(u, datum)].push(u);
  g.ring.sort((a, b) => vikt(a) - vikt(b) || a.id - b.id);
  g.vantar.sort((a, b) => a.nasta_datum.localeCompare(b.nasta_datum) || a.id - b.id);
  return g;
}

// Klistras in hos Claude för att bygga nästa förslag. Följer Rutin 2 i säljrutinerna.
export function byggprompt(l) {
  return `Bygg ett utkast enligt skillen kundsida åt ${l.foretag}${l.ort ? `, ${l.ort}` : ''}${l.bransch ? ` (${l.bransch.toLowerCase()})` : ''}.
Kontrollera först på Google att företaget finns kvar och fortfarande saknar egen hemsida. Har de en, stanna och säg det.
Använd bara fakta från deras Google-profil, Bokadirekt, Facebook och Instagram: tjänster, priser, öppettider, betyg och antal omdömen. Hitta inte på något. Saknas något, skriv en gul fråga till företaget i stället.
Märk sidan "Förslag från Nordvy UF, inte publicerat" och använd noindex. Bokningsknappen ska inte vara kopplad.
Arbeta på en egen gren och pusha bara den. Ingen PR och ingen sammanslagning. Skriv inga privata uppgifter i repot.
Kontrollera sidan på dator och mobil. Ge mig sedan länken, antal omdömen, två bra ringtider och frågorna till företaget, så att jag kan lägga in det på nordvyuf.se/admin/ring.`;
}
