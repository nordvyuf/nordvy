# Tvåstryk – designbeslut (demo, påhittad målerifirma i Malmö)

Demosida av Nordvy UF. Tvåstryk finns inte på riktigt. Ingen målerifirma med namnet hittades vid en webbsökning (15/12 2026). Sidan ligger på `/demo/tvastryk/` och har `noindex`.

## Vem sidan är för
- Villa- och radhusägare i Malmö, Lund och Vellinge som ska måla om inne, tapetsera eller ta fasaden.
- Styrelser i bostadsrättsföreningar som behöver trapphus och fasad.
- Besökaren ska: se priset ungefär, förstå ROT-avdraget och skicka en offertförfrågan. Ringa går också.

## Namnet
**Tvåstryk**: målare stryker två gånger. Det är firmans löfte ("alltid två strykningar") och det enda djärva draget bygger på det.

## Det enda djärva draget
Heron målas fram av en roller när sidan öppnas: varje band rullas **ner** (första strykningen, halvtäckande med rollerstrimmor) och **upp** igen (andra strykningen, täckande). Rubriken finns i HTML från start. Målningen är lager ovanpå, och efteråt syns samma rubrik i vitt på Hamnblå. Rörelsen bygger bara på `transform`, så den ger ingen layoutförskjutning. Tiden räknas per bild (högst 1/20 s), inte med klockan.

Före/efter och färgprovaren är **ett** verktyg på samma rum: dra handtaget mellan den vita väggen (före) och kulören (efter), och byt kulör live. Från början var de två saker, men en uträknad "efter"-fasad såg konstgjord ut. Ett verktyg som är perfekt är bättre än två som är halvbra.

## Färger (påhittade kulörnamn, inga riktiga tillverkarkoder)
| Namn | Hex | Roll |
|---|---|---|
| Hamnblå | #2440C8 | Signaturen: heron, sidfoten, länkar. Vit text 8:1. |
| Möllegul | #E3B04B | Huvudknapp på blått, ROT-sektionen. Mörk text 9:1. |
| Pildammsgrön | #8FAE89 | "Så går det till". |
| Ribersborg | #E9DCC4 | Offertförfrågan. |
| Slottsrosa | #DDA59A | Kulör i provaren. |
| Kockumsgrå | #7D868F | Kulör i provaren. Inte för text. |
| Natt | #26355F | Kulör i provaren. |
| Kalk | #FAFAF7 | Grundfärg, "spacklad vägg" innan heron målas. |
| Bläck | #141A2E | Text. |

Paletten byts sektion för sektion: varje sektion är en ny "vägg" med en grovt rollad överkant. Det är ingen ritad metafor. Det är bara färgytor med en ojämn kant.

## Typsnitt
- **Young Serif** för rubriker: tjock, varm, "målad" och läsbar stor.
- **Work Sans** för brödtext, priser och formulär.
- Inga versaletiketter ovanför rubriker och ingen monospace.

## Referenser (vad vi tar, inte kopierar)
- Heath Ceramics och East Fork: produktens egen färg som identitet och stora lugna ytor.
- Svenskt Tenn: ljus botten med några mycket starka färger.
- Fogen Snickeri (vår gamla demo): det vi INTE gör igen, alltså mörk mall, ikonkort och samma sektionsöppning.
- Sump (lärdom 14): inga kända stockfoton, ingen mörk bakgrund med röd accent, olika sektionsöppningar, inga kodritade föremål. Rollern är ett riktigt foto (friläggt, med sleeven färgad i Hamnblå).

## Sektioner och varför i den ordningen
1. **Heron** målas. Där står H1 "Målare i Malmö.", vad de gör och var, och knapparna "Begär offert" och "Räkna på ROT".
2. **Tjänster med från-priser**, en bred prislista med rader. Hantverkare får mest frågor om pris.
3. **Prova kulören**: före/efter-reglaget i rummet och åtta kulörer. Bakgrunden tar kulörens ton.
4. **Så går det till**: fyra steg som en filmremsa med ett foto per steg och en rollad linje som fylls när man scrollar.
5. **ROT-räknaren** på Möllegul, med stora siffror som räknar.
6. **Om oss**: ett stort eget citat och teamet som en lista, utan ansiktsbilder.
7. **Offertförfrågan i fyra steg** som slutar i "Demo – inget skickas".
8. **Kontakt och sidfot** på Hamnblå.

## Rörelse (olika i varje sektion)
- Heron: rollern målar två strykningar (bara vid laddning, kan spelas igen).
- Prova kulören: handtaget glider en gång från 80 % till 50 % första gången verktyget syns, så att man förstår att det går att dra.
- Så går det till: en blå linje rullas fram under stegen i takt med scrollen.
- ROT: siffrorna räknas upp när man ändrar.
- Tjänster: prisraderna kommer fram en i taget.
- Offerten: View Transitions mellan stegen där det stöds.
- `prefers-reduced-motion` och `?utan-rorelse`: allt står stilla och heron är färdigmålad. `?film`: målningen väntar 0,7 s och demofliken döljs.

## Foton (Unsplash, fri licens, samma färgbehandling)
| Fil | Motiv | Fotograf |
|---|---|---|
| roller.webp | Målarroller på vit botten, friläggd, sleeven färgad | Yoann Siloine |
| rum-*.webp | Tomt rum med två väggar och fönster (provaren) | Lisa Anna |
| fasad-900.webp | Flagnande träfasad, beskuren (steg 1) | Roger Starnes Sr |
| fog-800.webp | Fönster tätas, plast över bänken (steg 2), inget ansikte | Matt Adams |
| stege-*.webp | Målare på stege med en blå fasad (steg 3), bakifrån | Patrick |
| tejp-800.webp | Gul maskeringstejp runt en dörr (steg 4) | Annie Spratt |

Väggmasken `rum-mask.png` är ritad för hand efter rummets hörn. Kulören läggs på med `mix-blend-mode: multiply`, så att väggens ljus och skuggor syns kvar.

## ROT (verifierat 15/12 2026 på skatteverket.se)
- 30 procent av arbetskostnaden. Högst 50 000 kr per person och år. Rot och rut tillsammans högst 75 000 kr.
- Bara arbetskostnaden ger avdrag, inte material, resor eller maskiner.
- Målning, tapetsering och fasad i småhus ger avdrag. I bostadsrätt gäller avdraget bara inne i lägenheten.
- Källor: "Så fungerar rotavdraget" och "Ger arbetet rätt till rotavdrag?" på skatteverket.se.

## Påhittat för demon
Namnet, adressen (Exempelgatan 12, Malmö), 070-000 00 00, hej@tvastryk.example, org.nr 000000-0000, teamets namn, priserna och kulörnamnen. Inga omdömen, betyg eller siffror som låter som statistik.
