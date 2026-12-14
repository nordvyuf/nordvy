# Gamla Mejeriet – research inför bygget (2026-12-01)

Komplement till `DESIGN.md`. Inget här är juridisk rådgivning; punkterna markerade **Kontrollera** ska bekräftas av kunden eller en jurist innan sidan blir skarp.

## A. Lagar och regler som påverkar sidan

### Ingen ångerrätt, men tydliga villkor
- Logi som ska levereras ett visst datum är undantaget från den 14-dagars ångerrätten (lag om distansavtal, 2 kap. 11 § p. 12). **Sidan måste ändå tala om att ångerrätt saknas** – annars kan ångerfristen förlängas.
- Före betalningen ska gästen se: totalpris, vad som ingår (frukost), avbokningsvillkor, betalningsvillkor, in- och utcheckningstider och husregler. Gästen ska få en bekräftelse (mejl från kanalhanteraren).
- Egen sida "Bokningsvillkor" med avbokningsregler, ingen ångerrätt, reklamation och att tvister kan prövas av ARN. Länka inte till EU:s ODR-plattform (den lades ned 2025).

### Priser
- Prisinformationslagen: visa **totalpriset** direkt, med alla obligatoriska avgifter (t.ex. städavgift) och moms inräknad för konsumenter. Inga avgifter som dyker upp först i kassan.
- Moms på logi är 12 %. Skriv inget om moms på sidan utan att kunden har bekräftat hur de redovisar (regel i CLAUDE.md). **Kontrollera.**
- "Bästa pris hos oss" får bara stå om det är sant (marknadsföringslagen). Det är tillåtet att ha lägre pris direkt än på Booking: EU:s DMA förbjuder Booking.com prisparitetskrav sedan 2024.

### Företagsuppgifter (e-handelslagen)
- På sidan: företagsnamn (Kylls AB), organisationsnummer, adress, mejl och telefon. Organisationsnumret saknas. **Fråga kunden.**

### Personuppgifter och kakor
- Integritetspolicy: vilka uppgifter som samlas in vid bokning och kontakt, varför, hur länge, och vilka biträden som används (kanalhanteraren, Stripe, Booking/Airbnb). Kunden behöver personuppgiftsbiträdesavtal med kanalhanteraren (finns oftast i deras villkor).
- Kakor: samtycke krävs för kakor som inte är nödvändiga (lagen om elektronisk kommunikation). Bokning och Stripe räknas som nödvändiga. Använd ingen statistik med kakor; Cloudflare Web Analytics fungerar utan kakor. Då behövs ingen kakbanner – skriv det i integritetspolicyn.

### Tillstånd och gästregistrering (kundens ansvar, inte sidans)
- Lagen om hotell- och pensionatrörelse: sedan 1 januari 2025 räcker en **anmälan till Polisen** i stället för tillstånd, för verksamhet med minst 9 gäster eller minst 5 gästrum. Fyra rum plus attefallshuset kan hamna på gränsen. **Kontrollera med kunden.**
- Utländska gäster ska fylla i registreringskort enligt utlänningsförordningen. Kanalhanteraren kan ofta samla in uppgifterna digitalt. **Kontrollera.**

### Tillgänglighet
- Tillgänglighetslagen (sedan 28 juni 2025) gäller e-handelstjänster, men mikroföretag (under 10 anställda och högst 2 miljoner euro i omsättning) som säljer tjänster är undantagna. Vi bygger ändå efter WCAG 2.2 AA, enligt `design.md`, eftersom en tillgänglig bokning ger fler bokningar.

## B. Detaljer som får gäster att boka direkt
- Synlig fördel med att boka direkt, vid varje bokningsknapp: pris (om lägre), flexiblare avbokning, eller något litet extra. Kunden bestämmer. Bokningsmotorer som tar procent per bokning motverkar syftet – kolla avgiften.
- Bokningen ska fungera snabbt på mobilen. Många besöker hotellets sida och bokar sedan på Booking för att den egna kassan är krånglig.
- Lediga datum och totalpris syns innan man fyller i något.
- Förtroende nära knappen: betyget 8,8 från 149 gäster på Booking (med kundens ja), säker kortbetalning via Stripe, riktiga foton, "vi svarar samma dag", adress och telefon.
- Per rum: storlek, sängar, max antal gäster, badrum, egen ingång och uteplats, vad som saknas (tv, kylskåp), planlösning eller kort film.
- Praktiskt: in- och utcheckning, parkering (singel – motorcyklar har haft svårt), laddning för elbil (fråga), avstånd till färjan med tider, frukostens tid, husdjur nej, barn ja.
- Google: Google-företagsprofilen med boka-länk. Kanalhanterare kan ofta kopplas till Googles gratis bokningslänkar (Google Hotels), så att det egna priset syns bredvid Bookings. **Kontrollera** i Smoobu/Beds24.
- Lokal SEO: egna sidor per rum och för närområdet (färjan i Trelleborg, Falsterbo, Skanör, stränderna på Näset), samma namn, adress och telefon överallt (NAP), mikrodata `LodgingBusiness`, `HotelRoom` och `AggregateRating`.
- Språk: engelska och tyska (färjetrafik till Tyskland och Polen) med `hreflang`. Andra fas.
- Snabbhet: WebP/AVIF, rätt storlekar, inga stora skript – Lighthouse 90+ på mobil.

## C. Verktyg, skills och repos

### Skills vi redan har (använd alla)
- `kundsida` (Nordvys egen): regler, React-vägen, rörelse, checklista, blind granskning.
- `frontend-design`, `website-design:web-design-system`, `website-design:web-review`, `design:accessibility-review`, `design:ux-copy`, `marketing:seo-audit`.

### Plugins i katalogen som passar (ej installerade)
- **SearchFit SEO** (Anthropics Knowledge Work-katalog): schema, on-page SEO, tekniskt SEO, internlänkar, översättning.
- **SEO Audit** och **Claude SEO and GEO Site Audit** (community): granskning före lansering.

### GitHub-repos (läs koden innan något installeras)
- `anthropics/skills` – officiella, bl.a. testning av webbsidor med Playwright.
- `github/awesome-copilot` – skillen `web-design-reviewer` (granskar layout och tillgänglighet visuellt).
- `jezweb/claude-skills` – `seo-local-business`, Cloudflare- och React-skills; passar vår teknik.
- Vercels `web-design-guidelines` – tillgänglighet, Core Web Vitals, bilder.
- Verktyg i bygget: Playwright (klicka igenom bokningen), axe-core (tillgänglighet), Lighthouse CI (prestanda), sharp (bilder).

### Kanalhanterare
- Smoobu: API med "Prices & Availability" och "Create Reservation", inbyggd bokningsmotor och Stripe. Docs: docs.smoobu.com.
- Beds24: API v2 (api.beds24.com/v2) och anpassningsbara bokningswidgets.
- API-nycklar ligger bara i Cloudflare som Secret (Måns lägger in dem), aldrig i repot.
