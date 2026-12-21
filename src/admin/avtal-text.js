// Avtalet om hemsida, som kunden godkänner på nordvyuf.se/avtal/<kod>. Bygger på Kundavtal (utkast) i Obsidian.
// Ändras texten: höj AVTAL_VERSION. Varje skickat avtal sparar sin färdiga text i tabellen avtal.
import { PACKAGES } from '../../public/assets/shared/brief.js';

export const AVTAL_VERSION = '2026-12-v2';

const PAKET_ID = { UF: 'uf', Bas: 'bas', Premium: 'premium' };

export function standardPris(paket) {
  const p = PACKAGES[PAKET_ID[paket]] || PACKAGES.bas;
  return { belopp: p.oneTime, manadsavgift: p.monthly };
}

// Samma punkter som på nordvyuf.se (public/index.html, paketen). Ändras paketen där, ändra här och höj AVTAL_VERSION.
export const PAKET_INNEHALL = {
  UF: [
    '1 sida med information om ert UF-företag',
    'Era produkter med bild och pris (upp till 10)',
    'Beställningsknapp som skickar förfrågan till er',
    'Mobilanpassad design',
    'Webbadress ert-namn.nordvyuf.se',
    'Kontaktformulär och sociala länkar',
    'Online till 30 juni 2027',
  ],
  Bas: [
    '1 sida med upp till 5 sektioner',
    'Mobilanpassad design',
    'Kontaktformulär, karta och ring-/mejlknappar',
    'Domän och hosting ingår',
    'Google-profil (grunduppsättning)',
    'Grundläggande synlighet i Google (SEO)',
    '1 liten ändring per månad',
    'Mejlsupport',
  ],
  Premium: [
    'Allt i Bas',
    'Upp till 5 sidor',
    'Bokningssystem',
    'Betalning med Swish eller på plats, och enkel webshop (ca 20 produkter)',
    'Mejlnotiser vid bokning och order',
    'Besöksstatistik',
    'Utökad SEO',
    'Google-profil med recensionslänk',
    'Omdömen från besökare, som visas när du godkänt dem',
    '3 ändringar per månad',
    'Prioriterad support',
  ],
};

const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;
const langtDatum = (d) => new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));

export function avtalText({ foretag, paket, belopp, manadsavgift, datum }) {
  const uf = paket === 'UF';
  const manad = manadsavgift > 0
    ? `- Månadsavgift: ${kr(manadsavgift)} i månaden, från att testperioden på 7 dagar är slut. Ingen bindningstid.`
    : '- Ingen månadsavgift.';
  const doman = uf
    ? '- Adressen: sidan ligger på en adress under nordvyuf.se.'
    : '- Domänen: registreras och betalas av Nordvy och flyttas till kunden utan kostnad när avtalet slutar.';
  const slut = uf
    ? 'UF-paketet gäller till 30 juni 2027, som det står på nordvyuf.se.'
    : 'Nordvy UF är ett UF-företag inom Ung Företagsamhet och avslutas 30 juni 2027. Vi planerar att fortsätta som eget företag och ta över det här avtalet med samma villkor. Kunden får besked senast 1 juni 2027. Fortsätter vi inte, eller vill kunden inte fortsätta, flyttar vi sidan och domänen till kunden eller till ett webbhotell kunden väljer, utan kostnad, och månadsavgiften upphör.';

  return `AVTAL OM HEMSIDA
mellan Nordvy UF och ${foretag}
Version ${AVTAL_VERSION}, ${langtDatum(datum)}

1. Vad vi gör
Nordvy UF bygger en hemsida åt ${foretag} enligt paketet ${paket}. Det som ingår står i bilagan längst ner.

2. Vad kunden gör
- Material: kunden skickar logga, bilder och texter. Saknas något använder vi platshållare tills det kommer.
- Bilder: kunden lovar att de har rätt att använda bilderna och texterna de skickar.
- Granskning: kunden ser utkastet och svarar på våra följdfrågor inom 7 dagar. Kunden ser sidan innan vi ställer frågorna.

3. Tid
- Utkast: ett första utkast inom 2 vardagar efter intervjun.
- Färdig sida: inom 7 dagar från att vi har fått allt material.
- Ändringar: kunden kan ändra så mycket som önskas innan sidan går live.
- Testperiod: efter lansering testar kunden sidan i 7 dagar innan betalning. Vill kunden inte behålla sidan säger kunden till innan testperioden är slut. Då tar Nordvy ner sidan och kunden betalar ingenting.

4. Pris och betalning
- Engångspris: ${kr(belopp)}.
${manad}
- Nordvy UF är inte momsregistrerat.
- Betalning: engångspriset betalas först efter testperioden på 7 dagar, till Nordvy UF:s bankkonto eller med Swish, med fakturans nummer som meddelande. Fakturan betalas inom 10 dagar.

5. Vem som äger vad
- Innehållet: sidans texter, bilder och logga tillhör kunden.
${doman}
- Koden: när allt är betalt får kunden en kopia av sidan att använda som de vill.

6. Uppsägning
- Kunden kan säga upp månadsavgiften med en månads varsel.
- Efter uppsägning ligger sidan kvar till periodens slut. Kunden får domänen och en kopia av sidan.

7. När UF-året slutar
${slut}

8. Personuppgifter
Vi hanterar personuppgifter enligt vår integritetspolicy, nordvyuf.se/integritet. Tar sidan emot beställningar eller bokningar är kunden ansvarig för sina kunders uppgifter, och vi hjälper till som biträde.

9. Ansvar
Vi gör vårt bästa för att sidan ska fungera, men vi ansvarar inte för förlorad försäljning om sidan ligger nere en stund. Vårt ansvar är högst det kunden har betalat de senaste 12 månaderna.

Bilaga: det här ingår i ${paket}
${PAKET_INNEHALL[paket].map((r) => `- ${r}`).join('\n')}

Kunden godkänner avtalet digitalt på nordvyuf.se. Namnet, tiden och IP-adressen sparas.`;
}
