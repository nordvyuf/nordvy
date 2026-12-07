# Adminsidan – så sätter du upp den

Adminsidan finns på https://nordvyuf.se/admin och är bara till för oss fyra i teamet. Den har fem sidor: Idag, Leads, Kunder, Uppgifter och Veckan. Det finns också en importsida för leads.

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

## Hur siffrorna räknas

- **Kontakter:** ett företag som fick ett kontaktförsök ("Ringde – inget svar") eller blev kontaktat. Det räknas en gång per person och vecka.
- **Svar:** ett företag som gick från ej kontaktad eller kontaktad till svarat, intervju, utkast, kund eller nej tack. "Nej tack" räknas som ett svar.
- **Veckan** är måndag till söndag i svensk tid.
- Allt räknas från händelseloggen (`lead_events`). Inget sparas dubbelt.

## Gallring

Varje halvtimme raderas leads med status *nej tack* eller *inte aktuell* som inte har ändrats på 12 månader. Deras anteckningar raderas också. Spärren ligger kvar, så att vi inte hör av oss igen, och statusbytena ligger kvar utan koppling till företaget, så att statistiken stämmer. Morgonagentens sammanfattningar raderas efter 12 månader. Statuskollens rader raderas efter 7 dagar.

## Förslag till integritetstexten (inte publicerat, Måns bestämmer)

Ett nytt stycke i `public/integritet.html`, under "Vilka uppgifter vi får":

> **Företag vi kontaktar:** När vi själva hör av oss till ett företag sparar vi företagets namn, ort, bransch och de kontaktuppgifter företaget har publicerat, och korta anteckningar om våra samtal. Det gör vi för att kunna erbjuda våra tjänster (berättigat intresse). Säger ni nej tack sparar vi bara namn och kontaktuppgifter i en spärrlista, så att vi inte hör av oss igen. Övriga uppgifter raderas senast 12 månader efter vår sista kontakt.

Att tänka på:
- Morgonagenten skickar korta, förkortade utdrag ur inkomna mejl till Anthropic (Claude), med telefonnummer och e-postadresser borttagna. Integritetstexten säger i dag bara att Anthropic används för självintervjun. Vill du kan raden om Anthropic också nämna "och för att sammanfatta mejl till oss".
- Spärrlistan sparas tills vidare. Om det ska stå en tid, till exempel 3 år, måste gallringen ändras.
