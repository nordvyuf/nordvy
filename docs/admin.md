# Adminsidan – så sätter du upp den

Adminsidan finns på https://nordvyuf.se/admin och är bara till för oss fyra i teamet. Den har åtta sidor: Översikt, Ring, Leads, Kunder, Ekonomi, Uppgifter, Veckan och Omdömen. Säljpipeline och importen når du från Leads. I mobilen ligger de fyra sista sidorna under Mer.

Inga e-postadresser, nycklar eller AUD-värden ska in i repot. De läggs in med kommandon i din egen terminal eller i Cloudflare-panelen.

## Så hänger det ihop

| Del | Var |
|---|---|
| Sidorna | `public/admin/` (HTML, CSS och JS utan byggsteg) |
| API:t och inloggningen | `src/admin/` (anropas från `src/worker.js`) |
| Data | Cloudflare D1, databasen `nordvy-admin` (bindningen `ADMIN_DB`), tabellerna i `migrations/` |
| Inloggning | Cloudflare Access framför `/admin` och `/api/admin`. Workern kontrollerar ändå varje anrop själv. |
| Statuskollen och gallringen | Cron Trigger var 30:e minut (`src/admin/statuskoll.js`, `src/admin/gallring.js`) |
| Morgonagenten | Google Apps Script, se [`tools/morgonkoll/README.md`](../tools/morgonkoll/README.md) |

**Skyddet i workern** finns kvar även om Access skulle vara felinställt:
- `/admin` och `/api/admin` svarar 404 på alla adresser utom `nordvyuf.se`, till exempel `nordvy.nordvyuf.workers.dev` och förhandsvisningarna.
- Varje anrop måste ha en giltig JWT från Access. Workern kontrollerar signaturen, `aud`, `iss` och att den inte har gått ut.
- E-posten i JWT:n måste finnas i tabellen `team`.
- Saknas hemligheterna svarar adminsidan 403 till alla.

## Det här gör du, i ordning

Kör kommandona i repots mapp, i din egen terminal.

### 1. Skapa databasen och kör migrationerna

```bash
npx wrangler login
npx wrangler d1 create nordvy-admin
```

Klart 7 december 2026: databasen finns, id:t står i `wrangler.jsonc` och migrationerna är körda. Nya migrationer körs så här:

```bash
npx wrangler d1 migrations apply nordvy-admin --remote
```

### 2. Cloudflare Access (Zero Trust)

Menyerna i Cloudflare byter ibland namn. Om något inte står exakt så här, leta efter samma ord.

1. Öppna https://one.dash.cloudflare.com och välj kontot.
2. **Inloggningssätt:** Settings → Authentication → Login methods. Lägg till **One-time PIN** (en kod till mejlen). Du kan också lägga till Google.
3. **Service token åt morgonagenten:** Access → Service Auth → Service Tokens → **Create Service Token**. Namn: `morgonkoll`, giltighet: till exempel 1 år. Spara **Client ID** och **Client Secret** på ett säkert ställe. Hemligheten visas bara en gång.
4. **Appen:** Access → Applications → **Add an application** → **Self-hosted**.
   - Application name: `Nordvy admin`
   - Session duration: till exempel 1 week
   - Public hostname 1: domain `nordvyuf.se`, path `admin*`
   - Public hostname 2: domain `nordvyuf.se`, path `api/admin*`
5. **Policy 1 – teamet:** Action **Allow**. Include → **Emails** → lägg till våra fyra e-postadresser, en i taget.
6. **Policy 2 – morgonagenten:** Action **Service Auth**. Include → **Service Token** → `morgonkoll`.
7. Spara appen. Öppna den igen och kopiera **Application Audience (AUD) Tag**, under Overview eller Basic information.
8. **Team-domänen:** Settings → Custom Pages (eller General). Den ser ut som `<namn>.cloudflareaccess.com`.

### 3. Lägg in teamet i databasen

Fyll i adresserna i kommandot nedan, i terminalen. Skriv inte in dem i någon fil i repot. Det måste vara samma adresser som i Access-policyn, med små bokstäver.

```bash
npx wrangler d1 execute nordvy-admin --remote --command "INSERT INTO team (email, namn) VALUES ('<adress-1>', 'Måns'), ('<adress-2>', 'Wille'), ('<adress-3>', 'Philip'), ('<adress-4>', 'Noah')"
```

Namnen syns på sidan ("Inloggad som Wille") och används som ägare på leads och uppgifter. Ta bort någon: `UPDATE team SET aktiv = 0 WHERE email = '<adress>'`.

### Vem är du? (delat konto)

Alla loggar in med samma konto. Första gången i en ny webbläsare frågar sidan "Vem är du?", och då väljer man sitt namn. Valet sparas i webbläsaren och kan bytas med knappen uppe till höger. Namnet hamnar på det man gör (historik, ägare, uppgifter och Veckan), men det ger ingen extra behörighet. Namnen är Måns, Wille, Philip och Noah. Vill ni ändra dem:

```bash
npx wrangler d1 execute nordvy-admin --remote --command "INSERT INTO installningar (nyckel, varde) VALUES ('team_namn', '[\"Måns\",\"Wille\",\"Philip\",\"Noah\"]') ON CONFLICT (nyckel) DO UPDATE SET varde = excluded.varde"
```

### 4. Hemligheterna

```bash
npx wrangler secret put ACCESS_TEAM_DOMAIN   # till exempel nordvy.cloudflareaccess.com
npx wrangler secret put ACCESS_AUD           # AUD-taggen från steg 2.7
npx wrangler secret put INGEST_CLIENT_ID     # Client ID för service token från steg 2.3 (slutar på .access)
```

Client Secret ska **inte** in i workern. Den ska bara in i morgonagentens Script Properties.

### 5. Slå ihop och publicera

Säg "slå ihop" när steg 1–4 är klara och du har testat. Efter publiceringen:
- `https://nordvyuf.se/api/health` ska fortfarande svara `"ai": true, "mail": true`.
- Under Workers → nordvy → Settings → Triggers ska det stå `*/30 * * * *`.

### 6. Morgonagenten

Följ [`tools/morgonkoll/README.md`](../tools/morgonkoll/README.md). Skapa en egen Claude-nyckel med månadsgräns för den.

### 7. Importera leadsen

1. Öppna kalkylarken i Obsidian-valvet och exportera var och en som **CSV (UTF-8)**. Spara filerna utanför repot.
2. Gå till https://nordvyuf.se/admin/import. Välj filen, eller klistra in texten.
3. Välj **Källa** (Lista 1 eller Lista 2) och eventuellt en ägare. Tryck på **Förhandsvisa**.
4. Kontrollera kolumnerna. Rätta det som blev fel i listorna.
5. Förhandsvisningen visar vilka rader som blir nya, vilka som är dubbletter, vilka som har sagt nej tack (spärrade) och vilka som har fel. Bara nya rader sparas. Tryck på **Importera**.
6. Gör samma sak med nästa kalkylark. Leads som finns i båda listorna blir dubbletter och sparas inte två gånger.

Fördela leadsen på Leads-sidan genom att öppna en lead och välja ägare under "Ändra uppgifter".

### 8. Testa att skyddet fungerar

| Test | Ska bli |
|---|---|
| Öppna https://nordvyuf.se/admin i ett inkognitofönster | Cloudflare Access ber om inloggning |
| Logga in med en adress som inte är med i policyn | Access säger nej |
| Logga in med en av våra adresser | Idag visas, med "Inloggad som …" |
| Öppna https://nordvy.nordvyuf.workers.dev/admin | 404 |
| Öppna https://nordvyuf.se/api/admin/me i inkognito | Access stoppar (inloggningssida eller 403) |
| `https://<gren>-nordvy.nordvyuf.workers.dev/admin` | 404 |

## Lokalt

```bash
ADMIN_DEV=1 ADMIN_TESTDATA=1 npm run preview
```

Öppna sedan http://localhost:8788/admin/. Den lokala servern använder en SQLite-fil i `.wrangler/` i stället för D1, och påhittade testdata från `scripts/admin-testdata.sql`. Du är inloggad som `ADMIN_DEV_EMAIL` (standard `test@example.com`). `ADMIN_DEV` fungerar bara på localhost.

Med `wrangler dev` behövs inloggning hos Cloudflare, eftersom AI-bindningen alltid körs på distans. Lägg då `ADMIN_DEV=1` i `.dev.vars` (filen committas inte) och kör `npx wrangler d1 migrations apply nordvy-admin --local`.

`npm test` kör alla tester. Testerna för adminsidan heter `test/admin-*.test.mjs` och `test/morgonkoll.test.mjs`.

## Ring (förslagen vi redan har byggt)

`/admin/ring` visar varje företag som har ett färdigt förslag: en mobilbild att bläddra i, manus, svar på vanliga invändningar, ett färdigt sms och knappar för hur samtalet gick.

**Före publiceringen** körs migrationen `0013_utkast.sql`:

```
npx wrangler d1 migrations apply nordvy-admin --remote
```

Utan den fungerar resten av adminsidan, men Ring säger att tabellen saknas.

**Lägga in förslag:** *Lägg till förslag* för ett i taget, eller *Läs in fil* med en JSON-fil: `{ "utkast": [{ "foretag", "ort", "telefon", "bransch", "url", "omdomen", "krok", "hej", "tider", "tips", "fragor", "visar", "sms", "bild" }] }`. Filen ska aldrig in i repot. Finns företaget redan som lead (samma telefon, eller samma namn och ort) kopplas förslaget dit. Att läsa in samma fil igen uppdaterar bara. Har företaget sagt nej tack stoppas det.

| Knapp | Vad som händer |
|---|---|
| Inget svar, Ring igen senare | Nytt datum. Standard är nästa vardag, och helgdagar hoppas över |
| Vill se förslaget | Status *Utkast*, och manuset byts till andra samtalet |
| Ja, de vill ha sidan | Måns får uppgiften att skicka avtalet. *Lägg in som kund* öppnar kundformuläret ifyllt, och uppgiften bockas av när avtalet mejlas automatiskt |
| Nej tack | Spärras, ingen kan ringa igen |

Har någon annan hunnit spara på samma företag stoppas ditt, så att två inte ringer samma. Sms skickas aldrig av sidan, knappen öppnar bara telefonens egen sms-app.

**Bygg härnäst** visar upp till tolv företag med minst 8 poäng som saknade egen hemsida vid webbkollen och inte har något förslag än. *Kopiera prompt* ger en färdig text att klistra in hos Claude. Lägg till förslaget på sidan när det är byggt.

I den vanliga ringlistan på Översikt ger *Vill ha utkast* Måns uppgiften att bygga, med två vardagars frist.

Uppgifter som inte har någon av er fyra som ansvarig syns för alla under *Ingen har tagit de här* på sidan Uppgifter.

Texterna finns i `public/admin/ring-data.js`. Ändras priserna på nordvyuf.se säger testerna till.

## Omdömen (sidan Omdömen)

Omdömessektionen på nordvyuf.se läser `GET /api/omdomen?site=nordvy`. Svaret är raderna i `public/kund/nordvy/omdomen.json` plus de omdömen som har **Godkänts** på `/admin/omdomen`, med det nyaste först. Svaret cachas i fem minuter.

- Ett omdöme från formuläret på nordvyuf.se sparas som *Väntar* i tabellen `omdomen` och mejlas som förut till Nordvyuf@gmail.com. Mejlet länkar till `/admin/omdomen`. Där trycker ni **Godkänn** (visas på sidan) eller **Neka** (visas aldrig). Båda går att ångra.
- Lägg inte samma omdöme i `omdomen.json` också. (Skulle det ändå hända visas det bara en gång.)
- Kundsidornas omdömen (Premium) går inte hit. De mejlas och läggs i kundens egen `omdomen.json` som förut.
- Utan databas (förhandsvisningar, lokalt utan D1) och innan migrationen `0003_omdomen.sql` har körts fungerar allt som förut: bara mejl, och sidan visar bara JSON-filen.

Migrationen körs en gång efter att grenen har slagits ihop:

```
npx wrangler d1 migrations apply nordvy-admin --remote
```

### Google-omdömen automatiskt (avstängt tills nyckeln finns)

Cronen (var 30:e minut) hämtar Nordvys omdömen från Google Places API (New) **högst en gång per dygn**, men bara om både `GOOGLE_PLACES_KEY` och `GOOGLE_PLACE_ID` finns. De läggs som *Väntar* på `/admin/omdomen`, så de måste också godkännas. Samma omdöme läggs aldrig in två gånger (Googles namn på omdömet är unikt). Ändrar skribenten sitt omdöme på Google hamnar det i kön igen. Utan nyckeln gör koden ingenting och skriver inget i loggen.

**Läs först Googles villkor.** Googles policysida för Places API säger att man inte ska kopiera och spara användares omdömen, och att man ska hämta färska uppgifter i stället (https://developers.google.com/maps/documentation/places/web-service/policies, avsnittet om lagring och cachning). Vår kod sparar omdömet i D1 och skriver över texten varje dygn. Om det räcker enligt Googles tjänstevillkor (Service Specific Terms) har vi **inte** kunnat bekräfta. Slå inte på det här innan ni har läst villkoren. Alternativet är att skriva in Google-omdömen för hand i `omdomen.json` med `"kalla": "google"`, som vi gjort med Viktors.

Visas ett omdöme från Google Places API kräver Google källhänvisning: kortet visar skribentens namn och "via Google Maps" med länk till omdömet, och under omdömena står hur de sorteras och väljs ut.

**Så slår du på det (Måns):**

1. Gå till https://console.cloud.google.com/ och skapa ett projekt, till exempel "nordvy-omdomen". Google kräver ett faktureringskonto (kort) för Places API.
2. *APIs & Services → Library*: sök på **Places API (New)** och tryck *Enable*. (Inte det gamla "Places API".)
3. *APIs & Services → Credentials → Create credentials → API key*. Öppna nyckeln och välj under *API restrictions* **Restrict key → Places API (New)**, och spara. Lägg inga andra API:er på nyckeln.
4. Hitta vårt Place ID: öppna https://developers.google.com/maps/documentation/places/web-service/place-id, sök på "Nordvy UF" i kartan och kopiera id:t (börjar ofta med `ChIJ`).
5. Lägg in nyckeln som hemlighet (den ska aldrig in i repot):
   ```
   npx wrangler secret put GOOGLE_PLACES_KEY
   ```
6. Lägg Place ID i `wrangler.jsonc` under `"vars"` (inte under `previews`): `"GOOGLE_PLACE_ID": "ChIJ…"`. Place ID får sparas enligt Googles villkor. Committa på en gren och slå ihop som vanligt.
7. Nästa dygn ligger Googles omdömen (högst fem, det är vad Google skickar) på `/admin/omdomen`.

**Kostnad** (Googles prissida, https://developers.google.com/maps/billing-and-pricing/pricing, läst 2026-12-15): SKU:n *Places API Place Details Enterprise + Atmosphere* kostar 25 USD per 1 000 anrop och har **1 000 gratis anrop per månad**. Vi gör högst ett anrop per dygn, cirka 31 i månaden. **Inte verifierat:** prissidan säger inte vilken SKU fältet `reviews` räknas till. Är det den SKU:n (den dyraste för Place Details) ligger 31 anrop ändå långt under gratisgränsen. Kontrollera i Google Cloud Console (*Billing*) efter första månaden att det står 0 kr, och sätt gärna en budgetvarning.

## Automatiska mejl (kundflödet)

Varje kund har ett **steg**: Intervju klar → Utkast skickat → Väntar på material → Avtal skickat → Avtal godkänt → Betald → Bygg → Live → Aktiv → Avslutad. Självintervjun skapar kunden själv i steget *Intervju klar*. Resten flyttar ni på Kunder → Ändra.

Cron-jobbet (var 30:e minut) skickar standardmejl enligt reglerna i `src/admin/regler.js`. Texterna finns i `src/admin/mallar.js`.

| Regel | Mejl |
|---|---|
| Intervju klar, samma dag | Tack, utkastet kommer senast om två vardagar |
| Väntar på material, dag 3 och dag 7 | Påminnelse. Fältet "Det vi väntar på" på kunden står i mejlet |
| Avtal godkänt, samma dag (bara Premium) | Så skapar du Stripe- och bokningskonton |
| Live, samma dag | Sidan är live, med länken |
| Live, dag 14 | Be om ett omdöme |

Så fungerar det:
- **Bara 08–20** svensk tid. En regel gäller i två dagar efter sin dag, så en kund som slås på i efterhand får inga gamla mejl.
- **Samma mejl skickas aldrig två gånger** (tabellen `mejl`, en rad per kund och regel).
- **Fel** provas igen vid nästa körning, högst tre gånger. Sedan syns mejlet under "Mejl som inte gick fram" på Idag, med knappen *Försök igen*. Statuskollen blir röd.
- **Svar** från kunden kommer till Nordvyuf@gmail.com (`MAIL_REPLY_TO`).
- **Personliga mejl** (utkastet med frågor, svar på kundens frågor) skriver vi fortfarande själva i Gmail.

Brytare (Kunder → Automatiska mejl):
- **Huvudbrytaren** är av från början. "Stäng av alla" stoppar allt direkt.
- **Testläget** är på från början. Alla mejl går då till `MAIL_TEST_TO`, med ämnet `[TEST till kundens adress] …`. Test och skarpt läge har separata mejlloggar och omförsök. Ett testutskick hindrar inte ett skarpt utskick om regeln fortfarande gäller. Testmejl saknar aktiv avtalslänk.
- **Per kund:** kryssrutan "Automatiska mejl till den här kunden". Kunder som fanns innan kundflödet har den urkryssad. Fyll i kontaktperson och e-post och kryssa i när ni vill.

### Så slår du på det (Måns, en gång)

1. Skapa ett konto på https://resend.com med Nordvyuf@gmail.com.
2. **Domains → Add domain** → `nordvyuf.se`, region EU. Lägg in DNS-posterna Resend visar i Cloudflare → DNS, med proxy **av**: DKIM (`TXT` på `resend._domainkey`), SPF (`MX` och `TXT` på `send`) och gärna DMARC (`TXT` på `_dmarc`, till exempel `v=DMARC1; p=none;`). Vänta tills Resend visar *Verified*.
3. **API Keys → Create API key**, med behörighet *Sending access* och bara domänen `nordvyuf.se`.
4. Lägg in hemligheterna (de ska aldrig in i repot):
   ```
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put MAIL_REPLY_TO   # Nordvyuf@gmail.com
   npx wrangler secret put MAIL_TEST_TO    # Nordvyuf@gmail.com
   ```
   Avsändaren `MAIL_FROM` står i `wrangler.jsonc`.
5. Efter sammanslagningen: `npx wrangler d1 migrations apply nordvy-admin --remote`.
6. **Testveckan:** slå på huvudbrytaren med testläget kvar. Skapa en provkund med en egen e-postadress och kryssrutan i, och flytta den genom stegen. Läs varje mejl i Gmail och ändra texterna i `src/admin/mallar.js` om något låter fel.
7. Stäng av testläget först när teamet har godkänt alla mallar.

## Kunder att följa upp (Översikt → Att göra)

Listan räknas fram ur kundens steg och fungerar även när automatiska mejl och fakturor är av (`src/admin/kundkoll.js`):

| Läge | Visas |
|---|---|
| Väntar på material | Efter 7 dagar, med en färdig påminnelse att kopiera |
| Avtal skickat | Efter 4 dagar utan godkännande, med en färdig påminnelse |
| Avtal godkänt | Direkt, tills steget byts |
| Live eller Aktiv, inte betald | När testveckan är slut och ingen riktig faktura finns |
| Månadsavgift | Månaden efter testveckan, om inget är fakturerat den månaden |
| Nästa steg med datum på kunden | När datumet är här |

*Vänta en vecka* flyttar fram kundens datum. Inget skickas.

## Avtalet (kundflödet steg 2)

**Så skickar du:** Kunder → *Skicka avtal* på kunden. Är de automatiska mejlen av, eller pausade för kunden, visar sidan mejlet färdigt att kopiera och skicka från Gmail. Då bockar du själv av uppgiften. Kunden måste ha en e-post. Engångspriset tas från kundens belopp, eller från paketets standardpris om beloppet är tomt. Månadsavgiften tas från paketet (UF 0 kr, Bas 149 kr, Premium 299 kr). Vill du ge ett annat engångspris: ändra beloppet på kunden först.

**Mejlen** (går ut som de andra automatiska mejlen, vid nästa körning 08–20):
- Avtalet med länken, samma dag.
- En påminnelse dag 3 om avtalet inte är godkänt.
- En kopia av avtalet när kunden har godkänt. Premiumkunder får också kontoguiden.

**Kunden** läser avtalet på `nordvyuf.se/avtal/<kod>`, skriver sitt namn, kryssar i och trycker *Godkänn avtalet*. Namnet, tiden och IP-adressen sparas, och steget blir *Avtal godkänt*. Länken är hemlig (128 bitar slump), indexeras inte och skickas inte vidare till andra webbplatser.

**När kunden har godkänt** står det på Översikt under *Att göra*, och uppgiften "Skicka avtal" bockas av.

**Nytt avtal:** ett nytt *Skicka avtal* ersätter det gamla, om det inte redan är godkänt. Den gamla länken visar då "Det här avtalet har ersatts", och kunden får ett nytt mejl.

**Ändra avtalstexten:** `src/admin/avtal-text.js`. Höj `AVTAL_VERSION` när texten ändras. Varje skickat avtal sparar sin färdiga text i tabellen `avtal`, så redan skickade avtal ändras inte.

**Före sammanslagningen (Måns):**
- Bekräfta tre punkter i avtalstexten: domänen (punkt 5: Nordvy registrerar och betalar, flyttas gratis till kunden), punkt 7 (vad som händer när UF-året slutar 30 juni 2027) och betalningstiden 10 dagar.
- Visa gärna avtalet för UF-rådgivaren.

**Efter sammanslagningen:** `npx wrangler d1 migrations apply nordvy-admin --remote` (migrationen `0005_avtal.sql`).

## Fakturor och avprickning (kundflödet steg 3)

**Fakturorna skapas av sig själva**, när huvudbrytaren är på och bara för kunder med automatiska mejl på:
- **Startfakturan** 7 dagar efter lanseringen (testveckan), med engångspriset ur avtalet. Kunden betalar inget före lansering. Är kunden redan markerad som betald skapas ingen startfaktura. Vill kunden inte behålla sidan efter testveckan tar vi ner den och kunden betalar ingenting (beslut 21/12): sätt steget Avslutad innan dag 7, så skapas varken startfaktura eller månadsfaktura.
- **Live → Aktiv** dagen efter lanseringen, för Bas och Premium. UF-kunder stannar i Live.
- **Månadsfakturan** vid första lyckade körningen i månaden för aktiva Bas- och Premiumkunder, från månaden efter att testveckan tog slut (beslut 21/12). Månadsavgiften tas från avtalet. Testveckan och resten av den månaden är gratis.

Fakturan betalas inom 10 dagar. Nummerserien är NV-1001, NV-1002 och så vidare, och numret är betalningsreferensen. Inget raderas: ett fel rättas med en kreditfaktura.

**Mejlen** (som de andra automatiska mejlen, 08–20):
- Fakturan, med fakturan som PDF.
- En påminnelse 3 dagar efter förfallodagen, med PDF:en igen.
- Ett kvitto när fakturan är betald. Efter startfakturan står det också att vi bygger klart sidan.
- En kreditfaktura som PDF, om en faktura krediteras.
- Kopian av avtalet (steg 2) har nu avtalet som PDF.

Är fakturan obetald 10 dagar efter förfallodagen syns den i rött på Idag under *Fakturor att följa upp*. Ring kunden.

**Testläget:** både manuella och automatiska fakturor blir testfakturor utan nummer (T-12). De mejlas till testadressen och kommer inte med i bokföringen. **Innan du stänger av testläget:** flytta provkunderna till Avslutad, annars får de riktiga fakturor nästa gång.

**Sidan Ekonomi:**
- *Ny faktura* för hand, till exempel 195 kr för en extra ändring. Formuläret visar om den blir en testfaktura eller en riktig faktura. En faktura kan bara krediteras i det läge den skapades i.
- *Kreditera* om något blev fel. En kreditfaktura med nästa nummer skapas och mejlas. Var fakturan redan betald: betala tillbaka pengarna för hand.
- *PDF* visar fakturan.
- Kundens fakturaadress fyller du i under Kunder → *Ändra*. Den står på fakturan.

**Avprickning, en gång i veckan:**
1. Exportera kontoutdraget som CSV från banken.
2. Ladda upp det på Ekonomi.
3. Rader med fakturans nummer (NV-1001) och rätt belopp markeras som betalda, och kvittot går ut vid nästa körning. Allt annat hamnar under *Att granska*: välj fakturan och tryck *Koppla*, eller *Ignorera* om insättningen inte är en betalning.

Samma rad läses aldrig in två gånger, så det går bra att ladda upp en period som överlappar förra veckans.

**Inte provat än:** Swedbanks exakta CSV-format, och om Swish-meddelandet syns i kontoutdraget. Kolumnerna hittas på namn (Bokföringsdag eller Datum, Belopp, Referens, Beskrivning, Meddelande). Prova med en riktig export innan första kunden. Hittas inte kolumnerna: skicka kolumnrubrikerna (inte raderna) till den som bygger.

**Bokföring:** *Ladda ner* på Ekonomi ger månadens fakturor och betalningar som CSV, att lämna till den som bokför. Fakturor och betalningar sparas i sju år (bokföringslagen) och gallras inte.

### Så slår du på det (Måns)

Lägg in Nordvys uppgifter som hemligheter. De står på varje faktura men aldrig i repot:
```
npx wrangler secret put FAKTURA_ADRESS   # Nordvys postadress, rader skilda med |, till exempel Gatan 1|123 45 Ort
npx wrangler secret put FAKTURA_KONTO    # UF-kontots clearingnummer och kontonummer
npx wrangler secret put FAKTURA_SWISH    # Nordvys Swish-nummer
```

Efter sammanslagningen: `npx wrangler d1 migrations apply nordvy-admin --remote` (migrationen `0006_fakturor.sql`). Statuskollen visar raden *Fakturor* i rött tills de tre hemligheterna finns, och om nummerserien någon gång får ett hål.

## Premium: egen domän, moduler, månadsrapport och boende (kundflödet steg 4–7)

**Egen domän (steg 4):** Bas- och Premiumkunder kan ha en egen domän, till exempel `gamlamejeriet.se`. Fältet `domain` i `SUBDOMAINS` i `src/worker.js`. Domänen måste ligga i Nordvys Cloudflare-konto och kopplas som Custom domain på workern, både med och utan `www`. Steg för steg: skillen `kundsida`, avsnittet "Kundens egen domän".

**Moduler på kundsidorna (steg 5):** statistik, kontaktformulär, Stripe-knappar och shop, Swish och boende. Guiden finns i `.claude/skills/kundsida/moduler.md`, och demosidan `public/kund/demo-salonglind/` (påhittad salong) visar dem alla. För att formulär och statistik ska fungera fyller du i två fält på kunden under Kunder → *Ändra*:
- **Kundsidans mapp:** samma namn som mappen i `public/kund/`.
- **Formulärets e-post:** dit sidans formulär skickas.

Formulären går via Resend. Medan Automatik står i testläge går de till testadressen i stället för till kunden.

**Statistiken** räknas av vår egen server, utan kakor och utan IP-adresser, så besökarna behöver inte godkänna något. Den sparar bara antal per dag. Rader äldre än två år raderas. Vi valde bort Cloudflare Web Analytics, eftersom det hade krävt en ändring i CSP:n.

**Månadsrapporten (steg 6):** den 1:a (senast den 3:e) får aktiva Bas- och Premiumkunder med en kundsida ett mejl om förra månaden. Det innehåller sidvisningar, de mest besökta sidorna och klicken på knapparna. Det skickas som de andra automatiska mejlen: bara när huvudbrytaren är på, och i testläget till testadressen. Kunder som gick live samma månad får ingen rapport förrän nästa månad.

**Boende med Smoobu (steg 7):** kalendern på sidan visar lediga nätter och priser från kundens Smoobu. Bokningen och betalningen sker på Smoobus bokningssida. Kundens API-nyckel läggs som Secret:
```
npx wrangler secret put SMOOBU_API_KEY_GAMLAMEJERIET   # mappens namn i versaler, bindestreck blir _
```
Inte provat mot ett riktigt Smoobu-konto än. Kontrollera datum och priser med kundens nyckel innan sidan blir skarp.

**Efter sammanslagningen:** `npx wrangler d1 migrations apply nordvy-admin --remote` (migrationen `0007_kundsidor.sql`).

## Hur siffrorna räknas

- **Kontakter:** ett företag som fick ett kontaktförsök ("Ringde – inget svar") eller blev kontaktat, också när det svarade direkt. Det räknas en gång per person och vecka.
- **Svar:** ett företag som gick från ej kontaktad eller kontaktad till svarat, intervju, utkast, kund eller nej tack. "Nej tack" räknas som ett svar.
- **Veckan** är måndag till söndag i svensk tid.
- Allt räknas från händelseloggen (`lead_events`). Inget sparas dubbelt.

## Gallring

Varje halvtimme raderas leads med status *nej tack* eller *inte aktuell* som inte har ändrats på 12 månader. Deras anteckningar raderas också. Spärren ligger kvar, så att vi inte hör av oss igen, och statusbytena ligger kvar utan koppling till företaget, så att statistiken stämmer. Morgonagentens sammanfattningar raderas efter 12 månader. Statuskollens rader raderas efter 7 dagar. Avslutade kunders kontaktuppgifter (kontaktperson, e-post, fakturaadress, det vi väntar på) och deras mejllogg raderas 12 månader efter sista ändringen, och de automatiska mejlen stängs av. Fakturorna har egna kopior av namn och adress och sparas i sju år (bokföringslagen).

## Förslag till integritetstexten (inte publicerat, Måns bestämmer)

Ett nytt stycke i `public/integritet.html`, under "Vilka uppgifter vi får":

> **Företag vi kontaktar:** När vi själva hör av oss till ett företag sparar vi företagets namn, ort, bransch och de kontaktuppgifter företaget har publicerat, och korta anteckningar om våra samtal. Det gör vi för att kunna erbjuda våra tjänster (berättigat intresse). Säger ni nej tack sparar vi bara namn och kontaktuppgifter i en spärrlista, så att vi inte hör av oss igen. Övriga uppgifter raderas senast 12 månader efter vår sista kontakt.

Att tänka på:
- Morgonagenten skickar korta, förkortade utdrag ur inkomna mejl till Anthropic (Claude), med telefonnummer och e-postadresser borttagna. Integritetstexten säger i dag bara att Anthropic används för självintervjun. Vill du kan raden om Anthropic också nämna "och för att sammanfatta mejl till oss".
- Spärrlistan sparas tills vidare. Om det ska stå en tid, till exempel 3 år, måste gallringen ändras.

### Företagsöversikt och resultat

Kör migrationerna till och med 0009 före den nya versionen. Pausa automatiska utskick under bytet. 0008 bevarar mejlloggen och skiljer test från skarpt läge. 0009 lägger till kostnader. Kontrollera provkunder innan utskick aktiveras igen. Testläget styr mejl och fakturor. Kundredigering, avtal som skapas manuellt, kostnader och bankimport arbetar fortfarande med riktiga uppgifter.

Välj månad på diagrammet för belopp i kronor. Intäkten utgår från fakturadatum och inkluderar obetalt. Kreditfakturor minskar intäkten när de utfärdas. Resultatet är ett enkelt verksamhetsmått före skatt. Det förutsätter att alla kostnader har registrerats. Kontoutdraget registrerar inte kostnader automatiskt.

Under Ekonomi väljer ni datum, kategori och belopp inklusive ören. Stryk felskrivningar och lägg in den korrigerade posten. Den strukna posten sparas med datum och namn men räknas inte i resultat eller export. Ladda ner månadens CSV igen efter rättelser.

Prognosen antar oförändrade månadsavgifter från senast godkända avtal för lanserade Bas- och Premiumkunder. Den antar inga nya affärer. Kostnader uppskattas från de tre senaste avslutade månaderna med urval inom den perioden av månader där kostnader registrerats. Om alla tre saknar kostnader visas ingen resultatprognos. Kontrollera att avtalen löper under hela prognosperioden.

Månadsfakturor kan skapas hela innevarande månad vid en försenad körning. En helt passerad månad efterdebiteras inte automatiskt. Kontrollera sådana avbrott manuellt.

### Säljpipeline

Kör migrationerna till och med 0010 före publicering. Öppna Säljpipeline från Översikt eller Leads. Ni kan filtrera på ansvarig, söka på företagsnamn och välja en prognosstapel för att visa de affärer som ingår. Sökningen och stapelfiltret gäller bara tavlan. Dra kortet till ett steg eller öppna kortet och välj steg. Ändringen sparas först med Spara. Nej tack lägger till en kontaktspärr.

Ange affärsvärde i hela kronor, en egen bedömning av vinstchansen från 0 till 100 procent och förväntat avslutsdatum. Använd samma värdegrund i teamet, exempelvis engångspris för hemsidan. Prognosen summerar värde gånger sannolikhet för affärer från idag till slutet av andra månaden efter innevarande månad. Saknas belopp, chans eller datum räknas affären bara på tavlan. Spärrade leads och förslag visas inte där. Ordervärden påverkar inte ekonomins fakturor eller avtalsprognos.

Månadsväljaren styr mål och utfall. Tavlan och prognosen visar alltid dagens läge. Klicka på en säljare för att ange månadsmål i kronor och antal vunna affärer. Ett tomt fält tar bort det målet. Alla som använder teamets gemensamma inloggning kan ändra målen.

För varje lead räknas sista statusändringen under svensk kalendermånad. Kund är vinst, Nej tack och Inte aktuell är förlust. Avvisade förslag räknas inte. Konvertering är vunna delat med avgjorda affärer. Öppnas en lead igen samma månad räknas det tidigare avslutet bort. Ägare och värde sparas vid avslut. Äldre händelser utan dessa uppgifter bidrar till teamets antal och konvertering men saknar individuellt utfall och ordervärde. Att välja Kund skapar ingen faktura eller separat kundpost.

## Poäng på leads (21/12)

Leads som saknar poäng får en automatisk poäng 0–10 var 30:e minut och direkt efter en import (`src/admin/poang.js`): ort i Skåne +2, telefonnummer +2, bransch som tar emot bokningar +3, ingen egen hemsida +3 (Webbkoll-raden går först: gammal sida +2, osäker +1, egen sida 0, "Pausa" ger 0 totalt). Alla poäng räknades om 21/12 (POST /api/admin/leads/poang). 8 eller mer är grönt i listan och betyder "ring den här veckan". Ringlistan på Översikt tar högst poäng först. En poäng som någon har skrivit in själv skrivs aldrig över. Kunder, nej tack och inte aktuella får ingen poäng.

Systemstatus på Översikt går att klicka upp och visar vad som inte fungerar.
