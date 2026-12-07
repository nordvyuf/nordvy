# Nordvy morgonkoll (Google Apps Script)

Morgonagenten läser Nordvys Gmail varje morgon mellan 07 och 08. Den skriver en kort sammanfattning med Claude och skickar den till adminsidan (`nordvyuf.se/admin`, rutan "Morgonkollen" på Idag). Allt den föreslår hamnar under "Att godkänna", och inget ändras förrän någon i teamet trycker på Godkänn.

- **Ett eget projekt.** Rör inte det gamla skriptet "NordVy", som mejlar formulären och intervjuerna. Går det sönder kommer kunderna inte fram.
- **Inga nycklar i koden.** Nycklarna ligger i Script Properties.
- **Skickar aldrig mejl** och ändrar aldrig något i Gmail. Den läser bara.

## Vad som lämnar Gmail

| Till | Vad |
|---|---|
| Claude (Anthropic) | För varje tråd: avsändarens domän (eller förnamn om det är en Gmail- eller Hotmail-adress), ämnet och de första 800 tecknen av det senaste meddelandet, utan citerade mejl. Telefonnummer och e-postadresser byts ut mot `[telefon]` och `[mejl]`. För utkasten skickas bara ämne, mottagarens domän och ålder, aldrig texten. |
| nordvyuf.se | Sammanfattningen, förslagen, utkastens ämne, domän och ålder, och mejlkvoten. Aldrig hela mejl. |

Nyhetsbrev och automatiska mejl (List-Unsubscribe, noreply, Google, Cloudflare, GitHub, Loopia med flera) läses inte. De räknas bara.

Vill du se exakt vad som skickas till Claude? Kör funktionen `visaUnderlag` (steg 6). Den skriver allt i loggen utan att anropa Claude eller Nordvy.

## Innan du börjar

Det här ska vara klart först (se `docs/admin.md`):

1. Adminsidan är publicerad och Cloudflare Access är inställt.
2. Du har skapat en **service token** i Cloudflare Zero Trust (Access → Service Auth → Service Tokens → Create Service Token, namn `morgonkoll`). Du har sparat **Client ID** och **Client Secret**. Hemligheten visas bara en gång.
3. Client ID ligger som hemligheten `INGEST_CLIENT_ID` i workern, och Access-appen har en policy av typen "Service Auth" för den här service token.

## Steg för steg

### 1. En egen Claude-nyckel med månadsgräns

Använd inte samma nyckel som självintervjun. Med en egen nyckel ser du kostnaden för sig, och du kan stänga av den utan att intervjun påverkas.

1. Logga in på https://platform.claude.com.
2. Skapa en workspace som heter `Morgonkoll` och sätt en månadsgräns på den, till exempel 2 USD. Menyerna i konsolen kan ha flyttats, så leta under Settings efter Workspaces och Limits.
3. Skapa en API-nyckel i den workspacen, med namnet `nordvy-morgonkoll`. Kopiera den. Den visas bara en gång.

### 2. Skapa projektet

1. Logga in på https://script.google.com **som Nordvys Gmail-konto** (samma konto som tar emot formulären). Det är det kontots mejl som ska läsas, och mejlkvoten gäller per konto.
2. Tryck på **Nytt projekt** och döp det till `Nordvy morgonkoll`.

### 3. Klistra in koden

1. Ta bort allt i `Code.gs` och klistra in hela [`Code.gs`](Code.gs) från repot.
2. Klicka på kugghjulet (**Projektinställningar**) och kryssa i **Visa manifestfilen appsscript.json i redigeraren**.
3. Öppna `appsscript.json` i redigeraren och ersätt innehållet med [`appsscript.json`](appsscript.json). Den sätter svensk tid.
4. Spara (Ctrl + S).

### 4. Script Properties (nycklarna)

**Projektinställningar → Skriptegenskaper → Lägg till skriptegenskap.** Lägg till:

| Egenskap | Värde |
|---|---|
| `ANTHROPIC_API_KEY` | Claude-nyckeln från steg 1 |
| `CF_ACCESS_CLIENT_ID` | Client ID för service token (slutar på `.access`) |
| `CF_ACCESS_CLIENT_SECRET` | Client Secret för service token |
| `TEAM` (valfri) | Teamets förnamn med komma emellan, så att Claude kan gissa vem en uppgift gäller |

Spara. Skriv aldrig in nycklarna i koden.

### 5. Behörigheter som Google frågar efter

Första gången du kör en funktion frågar Google om lov. Logga in med Nordvys konto. Google kan säga att appen inte är verifierad, eftersom det är vårt eget skript. Tryck då på **Avancerat → Gå till Nordvy morgonkoll**. Formuleringarna nedan är ungefärliga:

| Google frågar om | Varför |
|---|---|
| Läsa, skriva, skicka och ta bort e-post i Gmail | `GmailApp` har ingen behörighet som bara läser. Skriptet använder bara `search` och `getDrafts` och ändrar ingenting. |
| Skicka e-post som du | Behövs bara för `MailApp.getRemainingDailyQuota()`, som läser hur många mejl som finns kvar i dag. Skriptet skickar inga mejl. |
| Ansluta till en extern tjänst | Anropen till Claude (api.anthropic.com) och till nordvyuf.se. |
| Köra när du inte är närvarande | Triggern som kör skriptet varje morgon. |

### 6. Provkör

1. Välj funktionen **`visaUnderlag`** i listan överst och tryck på **Kör**. Godkänn behörigheterna. Läs loggen (Körningslogg): stämmer det med det som står ovan, och finns det inga telefonnummer eller e-postadresser?
2. Välj **`morgonkoll`** och tryck på **Kör**. Loggen ska visa ungefär:
   ```
   Tokens: 4100 in, 380 ut. Ungefär 0.00060 USD.
   Skickat till Nordvy: {"ok":true,"datum":"…","uppgifter":1,"lead_forslag":2,"okanda":0,"ogiltiga":0}
   ```
3. Öppna https://nordvyuf.se/admin/. Rutan Morgonkollen ska visa dagens sammanfattning.

Du kan köra `morgonkoll` flera gånger samma dag. Dagens rad skrivs då över, och förslag som ingen har hanterat byts ut.

### 7. Starta morgonkörningen

Välj **`installeraTrigger`** och tryck på **Kör**, en gång. Kontrollera under **Utlösare** (klockikonen) att `morgonkoll` körs varje dag mellan 07 och 08. Kör du `installeraTrigger` igen tas den gamla triggern bort först, så det blir aldrig dubbla körningar.

## Kostnad

Priset för Claude Haiku 5.5 är 0,10 USD per miljon input-tokens och 0,50 USD per miljon output-tokens (prompter under 100 000 tokens). Det står i Anthropics modelltabell (läst 2026-11-03), och priset finns också som `PRIS_IN` och `PRIS_UT` i koden.

Storleken är mätt på skriptets eget underlag: systemprompten och schemat är cirka 2 500 tecken. Varje tråd tar som mest cirka 1 000 tecken med 800 tecken text. Omräkningen till tokens är en uppskattning (cirka 3 tecken per token för svensk text och JSON). Det finns ingen inloggning till Anthropics API här, så tokens har inte räknats exakt.

| Dag | Tecken in | Tokens in (ca) | Tokens ut (ca) | Kostnad per dag |
|---|---|---|---|---|
| Lugn (3 trådar) | 5 600 | 1 900 | 250 | 0,0003 USD |
| Vanlig (10 trådar) | 12 500 | 4 200 | 400 | 0,0006 USD |
| Mycket (40 trådar, taket) | 41 700 | 14 000 | 1 500 | 0,0022 USD |

En vanlig månad kostar alltså ungefär 0,02 USD (cirka 0,20 kr). Om Claude svarar fel en gång körs ett nytt försök, och det kan som mest fördubbla dagens kostnad. Skriptet loggar de **verkliga** tokenmängderna och kostnaden varje morgon ("Tokens: … in, … ut"). Titta där efter första veckan.

## Om något går fel

Skriptet mejlar aldrig om fel, eftersom gränsen är 30 mejl per dag. Adminsidan visar "Morgonagenten har inte kört i dag" i gult. Titta då i **Körningar** i Apps Script:

| Loggen säger | Gör så här |
|---|---|
| `… saknas i Script Properties` | Lägg in egenskapen (steg 4). |
| `Claude, försök 1: HTTP 401` | Fel eller spärrad Claude-nyckel. |
| `HTTP 400 … output_config` | API:t godtog inte schemat. Andra försöket körs utan schema, så det brukar ordna sig. Hör av dig om det händer varje dag. |
| `Morgonagenten kunde inte sammanfatta i dag` | Claude svarade fel två gånger. Siffrorna (utkast och mejlkvot) kom ändå fram. |
| `Cloudflare Access släppte inte igenom anropet (302)` | Service token eller policyn "Service Auth" i Access är fel. |
| `Nordvy sa nej (403)` | `INGEST_CLIENT_ID` i workern är inte samma som `CF_ACCESS_CLIENT_ID` här. |
| `Nordvy svarade 400: …` | Felet står i svaret. Skicka det till den som bygger sidan. |

## Mejlkvoten

`MailApp.getRemainingDailyQuota()` gäller det Google-konto som skriptet körs som, för alla skript på kontot tillsammans. Därför ska projektet ligga på Nordvys Gmail-konto. Då visar siffran hur många mejl formulären och självintervjun har kvar i dag av de 30 som står i CLAUDE.md.
