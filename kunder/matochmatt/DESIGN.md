# Mät & Mätt UF – designidé (utkast 2, 3 december 2026)

Byggt om från grunden efter kundens nya intervju 3/12. Det första utkastet (17/11) bedömdes som "väldigt AI-genererat": krämvit bakgrund, serifrubrik med ett kursivt ord, ritad bok, svävande etiketter. Inget av det är kvar.

## Vem sidan är för och vad besökaren ska göra
Äldre och träningsintresserade. Besökaren ska köpa **online-kokboken för 49 kr**, som är kundens huvudsak.

**Ändrat 3/12 efter Pelles svar:** Den tryckta boken är borttagen tills den börjar tryckas. Online-kokboken ska läsas här på sidan efter inloggning. Köparen skapar ett konto och swishar, och Mät & Mätt godkänner betalningen i en enkel adminsida. Då öppnas boken i kontot. Inloggningen och den digitala boken byggs när mer information har kommit. Tills dess öppnar köpknappen en ruta som säger "Köpet öppnar snart". Pelle får det inom UF-paketet (Måns beslut).

## Det enda djärva draget
**Receptkortet med en näringsruta.** Namnet "Mät & Mätt" betyder att man mäter, och recepten är planerade efter kalorier, protein, kolhydrater, fett och fiber. Sektionen Recepten visar ett riktigt receptkort med en mängdkolumn för ingredienserna, "Gör så här" och en näringsruta som liknar en livsmedelsetikett (svart ram och kraftiga linjer). Kortet visar kundens eget recept, saffranspasta, med deras näringsvärden: kalorier, protein, kolhydrater, fett och fiber. Det är produkten de säljer, inte en utritad metafor. Allt annat på sidan är lugnt.

## Färger (från loggan)
- Olivgrön `#354621`: loggans cirkel. Bandet för online-kokboken, rubriker och fokusmarkering.
- Röd `#7A1A22`: loggans båge och namn. **Bara** köpknappen för online-kokboken.
- Svart `#141612`: all text.
- Ljus salviagrå `#EEF1E8`: bakgrund. Kall och grönaktig, inte krämvit.
- Vit `#FFFFFF`: receptkortet och rutan "Bra att veta före köpet".

## Typsnitt
- Bricolage Grotesque, kraftig: rubriker och priser. Loggans namn är en kraftig geometrisk sans, och Bricolage ligger nära den men med egen karaktär.
- Work Sans: brödtext, 19 px på mobil och 20 px på dator. Inga små grå texter.

## Ordning och varför
1. **Start:** loggan, en mening med kundens egna ord ("Vi gör en kokbok och kokrecept online"), en röd knapp för 49 kr och en sekundär knapp till receptet.
2. **Online-kokboken:** ett olivgrönt band. Priset är stort, köpet beskrivs i fyra steg (en riktig ordning) och rutan "Bra att veta före köpet" visar pris, betalning, leverans och ångerrätt, som lagen kräver.
3. **Recepten:** receptkortet.
4. **Om oss:** de fem med roller som en lista med stora namn, och en platshållare för gruppbilden.
5. **Kontakt:** e-post och formulär.

Den tryckta boken (249 kr, samma innehåll, hämtas på Citadellsskolan vardagar 11–13 eller skickas för 50 kr) läggs tillbaka när den börjar tryckas. Koden finns i git-historiken (ac66dc6).

Online-kokboken kommer före receptet, eftersom kunden vill sälja den. Receptet kommer direkt efter och visar vad man köper.

## Referenser
- **Tartine:** en köpknapp som alltid ligger på samma ställe och har en egen färg. Hos oss är det den röda knappen, som bara används för köpet.
- **Hart Bageri:** en kort meny med få ord. Vi har tre länkar som får plats på mobilen utan menyknapp.
- **Pom & Flora:** en ljus, kall grönaktig grundfärg i stället för krämvitt, och en logga som bär första skärmen.
- **Gail's:** produkten i en riktig situation. Det väntar vi med tills kunden har foton på boken.

## Bilder
Kunden har inga foton än (de kommer snart). Platshållare: en gruppbild på de fem (liggande 3:2). Loggan har frilagts till en genomskinlig bakgrund (`bilder/logga*.webp`).

## Utan foton
Sidan bärs typografiskt: loggan i full storlek på första skärmen, det stora priset i det gröna bandet och receptkortet.

## Konton och online-kokboken (byggt 3/12)
- **Sidor:** `konto/` (köp = skapa konto, logga in, nytt lösenord, "betala med Swish"), `boken/` (bara för godkända köpare) och `admin/` (Mät & Mätt godkänner betalningar). "Se boken" i sidhuvudet leder till boken, eller till inloggningen om man inte är inloggad.
- **Flöde:** köparen skapar ett konto och kryssar i att ångerrätten upphör. Sedan swishar köparen 49 kr med sin e-post som meddelande. Mät & Mätt trycker "Godkänn" på adminsidan, och då visar `boken/` recepten.
- **Server:** `src/matochmatt.js` (API under `/api/matochmatt/`) och tester i `test/matochmatt.test.mjs`. Lösenorden sparas som PBKDF2 med salt, och inloggningen är en kaka med HttpOnly, Secure och SameSite=Lax (30 dagar för kunder, 12 timmar för admin).
- **Lagring:** Cloudflare KV i bindningen `MATOCHMATT`. Adminlösenordet är hemligheten `MATOCHMATT_ADMIN`. Saknas de svarar API:et "inte kopplad", och sidorna säger det.
- **Boken:** repot är publikt, så bara exempelreceptet ligger i koden (`src/matochmatt-bok.js`). De 25 recepten sparas i KV under nyckeln `bok` och visas bara via API:et, aldrig som en fil i `public/`.
- **Glömt lösenord:** mejla Mät & Mätt. Adminsidan ger en engångslänk (7 dagar) som de mejlar till köparen. Inga mejl skickas automatiskt, eftersom Apps Script bara klarar 30 per dag.

## Live (3/12)
- Utkastraden, `noindex` på startsidan och de gula rutorna är borta. Kontaktformuläret öppnar ett mejl (`DRAFT = false`).
- **Köpet är pausat tills Swish-numret finns:** `SWISH` i `src/matochmatt.js` är tom. Då visar köpsidan "Köpet öppnar snart", men inloggningen fungerar. Köpet öppnas när numret skrivs in där (eller sätts i variabeln `MATOCHMATT_SWISH`). Numret visas sedan automatiskt på kontosidan och boksidan.
- Underadressen `matochmatt.nordvyuf.se` finns i `SUBDOMAINS` med `live: false` tills Custom domain är tillagd i Cloudflare.

## The Macro Book i boksidan (10/12)
- **Källa:** kundens PDF "E-bok Macrobook" (31 sidor). De 25 recepten, med kategori, beskrivning, portioner, tid, ingredienser i grupper, steg och näringsvärden, ligger i KV under `bok`. Källfilen `bok.json` ligger i valvet (`Media/kunder/matochmatt/`), aldrig i repot. Ändra där och lägg upp med `npx wrangler kv key put bok --path <fil> --namespace-id b7f4fab975de4da68c7aea198a7880e0 --remote`.
- **Teckningarna** ur PDF:en (blyerts, en per recept) ligger i `bilder/recept/<id>.webp`. De är inte boken, så de får vara öppna filer.
- **Bokens färgkodning:** proteinrika grön `#387A1C`, fiberrika blågrön `#124F5C`, låga kolhydrater mörkröd `#990000`, lågkalori gul `#E9B932`. Bara som en kort färgad linje vid etiketten, aldrig som stora ytor.
- **Boksidan:** rubrik "The Macro Book", bokens näringsberäkning som kalkylator (hopfälld), filter per kategori, rutnät med teckning, namn, kcal och protein. Ett recept öppnas i en egen vy (`#recept-<id>`) med teckningen, receptkortet och förra/nästa.
- **Startsidan:** receptkortet har teckningen, och en ny sektion "Det här finns i boken" listar de 25 recepten per kategori.
- **Köpet är öppet utan Swish-nummer.** På UF-mässan skannar köparen Mät & Mätts Swish-kod i montern. Väntesidan frågar servern var 8:e sekund och öppnar boken av sig själv när Mät & Mätt har godkänt. Köpet kan pausas med variabeln `MATOCHMATT_KOP = pausat`.
- **Underadressen** `matochmatt.nordvyuf.se` är kopplad som Custom domain och `live: true`.
- **Gruppbilden** (10/12) ligger under Om oss, beskuren till 3:2 ur kundens story-bild. Godkännande lovas "senast inom en arbetsdag" (kundens svar).
