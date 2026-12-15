# Sump – kafferosteri och kafé i Malmö (påhittad demokund)

Demosida för Nordvys reels och sälj. Företaget, adressen, priserna och texterna är påhittade. Sidan ligger i `public/demo/sump/` och har `noindex`.

**Namnet:** "Sump" är det som blir kvar när kaffet är bryggt. Kort, svenskt och lite kaxigt. En webbsökning 15/12 2026 hittade inget kafé eller rosteri i Skåne med namnet.

## Vem sidan är för
Kaffeintresserade i Malmö som vill köpa nyrostade bönor hem, och folk som letar ett kafé. Besökaren ska: **handla bönor** (huvudknapp), hitta rätt böna (quizet) eller hitta till kaféet (öppettider och adress utan att leta).

För Nordvy: sidan ska filmas på dator (1440×900) och mobil (390×844). Bild 0 måste röra sig.

## Det enda djärva draget
**Sidan rostas medan du scrollar.** I berättelsen "Från bär till kopp" ändrar hela sidan färg som en böna i rostaren, från rött bär och grönt råkaffe till mörkrost, medan en riktig rostkurva (temperatur mot tid, med första knäcket) ritas och temperaturen räknas upp. Det är sant för just ett rosteri: rostkurvan är rostarens viktigaste verktyg. Ingen metafor ritas i CSS, fotona visar det riktiga arbetet.

Resten är lugnt: stora foton, stor typografi och en lista som säljer.

## Vad som rör sig, och varför
1. **Hero (bild 0):** heron rostar. Gröna bönor sprängs ut från mitten när sidan laddas, faller i tre djup och rostas på ungefär fyra sekunder: grönt, gult, kanel, brunt. En mätare räknar temperaturen från 95 till 210 °C (Torkning, Rostning, Första knäcket, Nyrostat), och vid första knäcket hoppar varje böna till. Sedan kan man trycka "Rosta en gång till". Rubriken och knapparna syns från första bilden (de lyfts bara, ingen tona-in). Musen ger djup, och vid scroll flyger bönorna ut åt sidorna. Bönorna är ritade i kod, inte en bild, och samma bönor visas i kaffelistan i varje kaffes rostgrad.
2. **Berättelsen:** fastlåst scen i fyra steg. Fotona byts med en cirkelmask, rubriken avslöjas ord för ord och bakgrunden rostas. På mobil ligger fotot överst och texten under, och sträckan är kortare.
3. **Hitta din böna:** tre frågor, ett tryck per fråga, sedan ett resultat med smakstaplar som fylls och en knapp som lägger bönan i korgen.
4. **Mikrointeraktioner:** en böna flyger till korgen, räknaren studsar, korgen glider in (View Transitions där det finns), knappar trycks ner.
5. `?film` (för inspelning): rostningen väntar 0,7 s på grönt och demofliken på kanten döljs. Heron räknar sin egen tid per bild, så att den inte hoppar fram när en inspelning gör webbläsaren långsam.
6. Allt står still och syns direkt med `prefers-reduced-motion` eller `?utan-rorelse`. Canvasen ritar då en stilla bild.

Rörelsepaketet `/assets/kund/rorelse.*` används inte: demon behöver egen scrolldriven rörelse, men samma regler gäller (ingen inglidning på varje sektion, inga bildspel som byter själva, allt syns utan JavaScript).

## Färger (från kaffets egna stadier)
| Namn | Färg | Roll |
|---|---|---|
| Espresso | `#150D0A` | Hero, mörka sektioner, text på ljust |
| Rost | `#2A1A13` | Ytor på mörkt |
| Råkaffe | `#E2E4D6` | Ljus bakgrund (grönaktig, inte krämvit) |
| Bär | `#B3302A` | Huvudknapp och markeringar, en accent |
| Mjölk | `#F4EDE3` | Text på mörkt |
| Kanel | `#C08A4E` | Rostkurvan och detaljer på mörkt |

Kontrast kontrollerad: mjölk på espresso 16:1, espresso på råkaffe 15:1, vit på bär 5,9:1.

## Typsnitt
- **Bricolage Grotesque** (800) för rubriker: egensinnig och tung, syns på film.
- **Work Sans** för brödtext och knappar.
- **IBM Plex Mono** bara för riktiga mätvärden: temperatur och tid i rostkurvan.

## Ordning och varför
1. Hero: vad (kafferosteri och kafé), var (Malmö), live-rad om öppet och senaste rostning, knappen Handla kaffe.
2. Från bär till kopp: varför kaffet smakar som det gör, och det som är vackrast att filma.
3. Hitta din böna: leken, som leder rakt in i köpet.
4. Kaffet: fyra bönor som en bred prislista med storlek, pris och korg. Varje kaffe har en påse ritad i CSS (kraftpapper, vikt topp, etikett i kaffets egen färg: blå Guji, röd Huila, kola Cerrado, svart Sumpen). Påsen lutar när man pekar på raden.
5. Kaféet: öppettider (dagens rad markerad), meny med priser och adress. Den ritade kartan togs bort efter granskning: den såg ut som en mall.
6. Rosteriet: ett foto över hela bredden (bönor ur rostaren) och texten i två spalter under, så att sidan inte bara växlar bild och text 50/50.
7. Kontakt med "Kom förbi" (adress och tider), och sidfot med fotokrediter, köpvillkor och integritet (demotext) och demomärkning.

## Foton (Unsplash, fri licens, samma varma ton)
Alla adresser har `&sat=-20&sepia=15&con=8`, så att fotona får samma lite dämpade, varma ton.
| Var | Foto | Fotograf |
|---|---|---|
| Bäret | Hand med kaffebär | George Dagerotip |
| Råkaffet | Gröna bönor | wisnu dwi wibowo |
| Rostningen | Bönor som rörs i kylkaret | Tim Mossholder |
| Koppen | Handbryggning i V60 | Nadia Valko |
| Kaffet | Rostgrader från grönt till mörkt | nousnou iwasaki |
| Hitta din böna | Espresso ur portafilter | Nathan Dumlao |
| Kaféet | Latte som hälls, mönster i skummet | Nathan Dumlao |
| Rosteriet | Bönor hälls i rostaren | Yanapi Senaud |

## AI-mönster vi har undvikit
Ingen etikett i versaler över varje rubrik, inga ikonkort, inga numrerade steg (berättelsen har namn, inte 01–04), inga omdömen eller siffror som låter som statistik, ingen krämvit och terrakotta. Knapparna är raka med liten rundning, inte piller. Alla tvåspaltiga sektioner delar ett rutnät (`--gap`), så att högerkolumnerna står på samma linje. Monospace används bara för siffror. Ingen jättelogga i sidfoten och ingen ritad karta. Demomärket sitter i sidhuvudet på mobil och som flik på kanten på dator.

## Referenser
Café Pascal (bönor ur rostmaskinen i första bilden), Drop Coffee (produkten stor och varmt ljus) och Hart Bageri (handen och arbetet). Vi lånar idéer, inga bilder eller texter.

## Blindgranskning
Fem rundor 15/12 gav helhet 7–7,5, wow 6–7 och 45–47 av 52. Vad som lagades efter varje runda står i valvet, `05 Webbyggnad/Demosida – sump.md`.
