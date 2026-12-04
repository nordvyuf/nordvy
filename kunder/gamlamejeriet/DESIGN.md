# Gamla Mejeriet i Västra Värlinge – designidé och underlag

Utkast 2026-12-01. Repot är publikt: inga personuppgifter här (inga privata namn, telefonnummer eller mejladresser). Kontaktuppgifterna står i intervjun i Gmail och hamnar bara på den publicerade sidan.

Källor: självintervjun 27/11 (Kylls AB), Måns möte med familjen, deras nuvarande sida (gamlamejerietbnb.com, Wix), Booking-annonsen, och testintervjun om golfen 17/11.

## 1. Kunden
- Företag: Kylls AB. Boendet heter **Gamla Mejeriet i Västra Värlinge** (Bed and Breakfast). Adress: Värlingevägen 273, Trelleborg (Söderslätt).
- Mejeriet byggdes 1873 och var traktens prisade mejeri. Familjen bor i huset och öppnade B&B:n sommaren 2024.
- Hela familjen är med. (Ett skämt ur intervjun ska inte stå på sidan, 2026-12-01.)
- Fyra rum och ett litet fristående hus (attefallshus). Rummen är nybyggda, 25–32 kvm, med eget badrum och egen ingång utifrån, och en egen liten uteplats med möbler.
- Gemensamt: matsal (öppen hela dagen och kvällen, biljard, man får dricka medhavt), uterum, veranda, trädgård.
- Frukost: självservering i matsalen eller uterummet, mycket hembakat (frallor med ost, granola med yoghurt, säsongens frukt och bär, kaffe).
- Läge: Trelleborg 10 min, Malmö 20 min, Köpenhamn ca 40 min, nära färjeläget i Trelleborg. Nära: Slättarpsgården (restaurang, ateljé, butik, träning), Hallongården, stränderna på Näset, Falsterbo. Promenader mellan fälten.
- Pris: 1 200–1 800 kr per natt (från intervjun; per rum och säsong saknas).
- Målgrupp: både privatpersoner och företag. Booking visar par, familjer och soloresenärer.
- Regler enligt Booking: incheckning 16–23.30, utcheckning senast 10, barn välkomna, inga husdjur, ingen rökning, inga fester (inga möhippor eller svensexor), inga extrasängar eller babysängar, gratis parkering, wifi, AC, vattenkokare med te och kaffe.
- Matsalen kan hyras för fest eller evenemang via förfrågan (enligt deras sida). Det går inte ihop med Bookings "inga fester" för gäster – se motstridigheter.

## 2. Problemet och målen (från mötet)
- I dag kommer bokningarna via Booking och Airbnb, som tar en stor provision. **Målet är så många direktbokningar som möjligt.**
- **Inga dubbelbokningar:** sidan måste vara kopplad till Booking och Airbnb.
- **Kortbetalning på sidan via Stripe.**
- Bättre **SEO** och andra sätt att få egna gäster (se avsnitt 8).
- Familjen vill **verkligen inte att sidan ser AI-gjord ut.** Det är också viktigt för Nordvy: sidan ska bli ett exempel för framtida kunder (kunden har sagt ja till att vi visar den).
- **Flera sidor**, inte en lång skrollsida. Smart gjord, så att folk vill boka.
- Använd deras befintliga bilder, men mer strukturerat, med genomtänkt rörelse.
- Golfsimulatorn ska kopplas till sidan, men ingen hel sida om den: fokus på boendet, golfen länkas.

## 3. Bokning och betalning (beslut väntar)
- **Rekommendation: kanalhanterare, i första hand Smoobu** (enklast), Beds24 som alternativ. Den kopplas till Booking och Airbnb via deras officiella kopplingar, så att en bokning stänger datumet överallt direkt, och har bokningsmotor och Stripe inbyggt.
- Kunden skapar kontot själv i företagets namn och kopplar sina annonser och sitt eget Stripe-konto. Nordvy loggar aldrig in åt dem och skriver aldrig in API-nycklar (Måns lägger in eventuella nycklar som Secret i Cloudflare).
- Egen iCal-synk avråds: Booking och Airbnb läser andras kalendrar bara med några timmars mellanrum, så dubbelbokningar kan ändå ske, och vi skulle behöva bygga betalning, databas och bekräftelser.
- **Tekniskt att lösa:** CSP:n tillåter bara Cal.com och OpenStreetMap. Smoobus inbäddade bokningsruta kräver att CSP:n i `src/worker.js` ändras, och det görs bara om Måns säger till. Alternativ utan CSP-ändring: knappen "Boka" leder till kanalhanterarens bokningssida, eller workern hämtar lediga datum via deras API och visar dem i vår egen kalender.
- Avvikelse från skillen: `kundsida` utgår från Cal.com och Swish för Premium. Här används kanalhanterare och Stripe i stället, eftersom kunden har bett om det.
- Tills kontot finns: bokningen är en platshållare som säger att kalendern kopplas senare. Inga påhittade lediga datum.

## 4. Det enda djärva draget
**Man går in genom deras röda dörr.** På startsidan står den röda pardörren (deras riktiga foto). När man skrollar zoomas man in genom dörren och står i ett rum (riktigt foto), sedan nästa.
- Byggs med kundens egna foton och skrollstyrd CSS/JS. Stängs av vid `prefers-reduced-motion`.
- Måns idé var Higgsfield (AI-video). **Avrådes:** AI-genererade rum ser AI-gjorda ut och visar inte rummen som de är, vilket kan bli vilseledande när man säljer boende. Bättre: familjen filmar en 10–15 sekunders promenad in i varje rum med mobilen (dagsljus, stående), och skrollen styr den riktiga filmen. Beslut: Måns.
- Allt annat är lugnt: stora foton, lite text, en tydlig knapp "Se lediga datum" på varje sida.

## 5. Färger (från husets egna ytor)
- Salvia (rummens väggar) – bakgrund på rumssidorna
- Oxblod (dörrarna, fasaden) – knappar och länkar
- Kalkputs, en kall vit med grå ton – sidans bakgrund. Inte krämvit runt #F4F1EA (AI-standardval enligt `design.md`).
- Svartgrön (schackgolven) – text
- Rapsgul (fältet) – en enda gång: lediga datum i kalendern
Exakta hex tas från fotona när bygget börjar, och kontrasten kontrolleras (4,5:1).

## 6. Typsnitt
Newsreader för rubriker och brödtext, Work Sans för knappar, priser och kalendern (båda finns i `/assets/fonts/kund/typsnitt.css`). Loggan (veteax med namnet i tunn sans) används som bild och ritas inte om.

## 7. Sidor
1. **Start** – dörren och skrollen in i rummen. Sedan: betyget från gästerna, frukosten, läget (färjan, Malmö, Köpenhamn). "Boka direkt hos oss – bästa priset" (deras egna ord: "För bästa pris så boka direkt genom oss!").
2. **Rummen** – en sida per rum: foton, storlek, sängar, badrummet (schackrutiga golv, engelskt porslin), uteplatsen, pris, "Boka det här rummet". Ärligt om det gästerna saknat: ingen tv, inget kylskåp, ett rum har bara fönster ovanför dörren.
3. **Attefallshuset** – egen sida, eget boende. Bilder och fakta saknas.
4. **Frukost och matsalen** – hembakat, griffeltavlan med frukosten, matsalen, biljarden, uterummet, verandan. Förfrågan om att hyra matsalen.
5. **Hitta hit och närområdet** – karta (OpenStreetMap), adress, avstånd och utflyktsmål.
6. **Boka** – kalender, val av rum, pris för vistelsen, kortbetalning (se avsnitt 3), husreglerna.
7. **Kontakt** – kontaktformulär (kunden bad om det), mejl och telefon som länkar.
8. **Golfsimulatorn** – inget eget avsnitt med mycket text, utan ett kort med bild och länk till golfsidan. Fakta från testintervjun 17/11: obemannad, man har rummet för sig själv, senaste Trackman med kameror och 4K, biljard och fika, öppet 06–24, Instagram @gamlamejerietgolf, önskad domän gammlamejerietgolf.com (finns sidan?). Inget i dag tyder på att Booking-gästerna får använda den – fråga.

Tekniskt: React-vägen (`react.md`), men med flera förrenderade sidor (ReBoards mall är en sida, så prerender måste utökas till varje adress). Under 100 KB JavaScript.

## 8. SEO och fler direktbokningar
- En egen sida per rum, med rubriker och texter för det folk söker: "bed and breakfast Trelleborg", "boende nära färjan Trelleborg", "B&B Söderslätt", "boende Falsterbo", "övernattning Skanör Falsterbo".
- Strukturerad data som **mikrodata** i HTML (`LodgingBusiness`, `HotelRoom`, adress, betyg) – inte JSON-LD, eftersom CSP:n stoppar inbäddade skript.
- **Domänen:** deras sida ligger på gamlamejerietbnb.com hos Wix. För SEO bör den nya sidan ligga på samma domän, och de gamla adresserna (`/book-a-room`, `/om`) skickas vidare med 301. Workern stödjer i dag bara `namn.nordvyuf.se`, så en egen domän kräver en ändring och ett beslut av Måns.
- Google-företagsprofilen kopplad till sidan med "Boka"-länk.
- Förslag (inte beslutat): engelska och tyska versioner (färjegäster), "bästa pris direkt" synligt vid varje bokningsknapp, och be gäster som bott hos dem om omdömen.

## 9. Bilder (kundens egna, från Booking och deras sida)
- Dörren: bk-581709218 (röd pardörr)
- Huset: bk-687303710, bk-687304073
- Rum: bk-585313817, 687222665, 687222783, 687226210, 687229173, 687229568, 687296960
- Badrum: 687222872 (röd/vit schack), 687226362 och 687226311 (grön/vit schack)
- Frukost: 585329001, 585328868, wix-bb873 (griffeltavlan)
- Matsal och biljard: wix-1bc571, wix-5880a, wix-533bab. Uterum 687302997. Veranda 687303378
- Raps: 687302904. Trädgård och uteplatser: 581709247, 581709264
- Loggan: wix-dd7b0a (PNG 3000 × 3000)
Konverteras till WebP, högst 1600 px. Fråga om vi får använda fotona från Booking (de är deras egna, men bekräfta).

## 10. Omdömen
Booking: 8,8 av 10 från 149 omdömen (Personal 9,2, Städning 9,2, Bekvämlighet 9,2, Prisvärt 8,9, Faciliteter 8,7, Läge 8,6). Det gästerna återkommer till: sängen, frukosten, inredningen i gammal stil, värdarna, lugnet. Citat bara med kundens ja, med förnamn och "via Booking.com".

## 11. Motstridigheter att reda ut
- Erfarenhet: intervjun säger 4 år, sidan och Booking säger att B&B:n öppnade sommaren 2024.
- Sociala medier: intervjun säger inga, men deras sida och Booking hänvisar till Instagram och Facebook.
- Rum: deras sida säger fyra rum och ett hus, Booking visar tvåbäddsrum, trebäddsrum och två dubbelrum. Vilket är vilket?
- Fester: matsalen kan hyras för fest, men Booking säger inga fester. Gäller det bara gäster i rummen?

## 12. Saknas från kunden
Rumsnamn, sängar och pris per rum och säsong. Attefallshusets foton och fakta. Länkarna till Airbnb- och Booking-annonserna. Kanalhanterare och Stripe-konto. Domänbeslut. Golfsidans adress. Ja till omdömescitat och Booking-fotona. Gärna filmerna in i rummen. Paketet (intervjun rekommenderade Premium, kunden vill gå igenom paketen tillsammans; kanalhanterarens avgift och Stripes avgifter tillkommer för kunden).

## 13. Tid
Intervjun kom 27/11 och lovar ett utkast inom 2 vardagar, alltså 1/12. Ingen har svarat kunden än.
