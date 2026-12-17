# Premium-moduler

Byggklossar för Bas- och Premiumsidor. Alla fungerar med sidans CSP utan ändringar. Ett exempel med alla moduler finns i
`public/kund/demo-salonglind/` (påhittad salong, Nordvys Premium-demo).

**Grundregel:** kunden skapar och äger sina konton (Cal.com, Stripe, Swish Företag, Smoobu). Vi loggar aldrig in åt
kunden. Vi får bara länkar och nummer. Nycklar (Smoobu) lägger Måns som Secrets i Cloudflare.

## Koppla sidan till kunden
1. Sätt kundsidans mapp på `<html>`: `<html lang="sv" data-nv-sida="<mapp>">`. Lägg till `data-nv-utkast` så länge sidan är ett utkast, så räknas inget.
2. På adminsidan, Kunder → *Ändra*: fyll i **Kundsidans mapp** (samma `<mapp>`) och **Formulärets e-post** (kundens företagsadress). Utan dem tas formulär och statistik inte emot.

## Statistik (Bas och Premium)
`<script type="module" src="/assets/kund/statistik.js"></script>`. Räknar sidvisningar och klick per dag, utan kakor och
utan IP-adresser. Knappar som ska räknas får `data-nv-klick="boka"` (eller `kop`, `ring`, `swish`, `presentkort`).
Siffrorna går till månadsrapporten. Inget räknas på förhandsvisningar, lokalt eller i utkast.

## Kontaktformulär (Bas och Premium)
`<form data-nv-formular novalidate>` med fälten `namn`, `epost`, `telefon` (valfritt) och `meddelande`, en `[data-nv-status]`
och `<script type="module" src="/assets/kund/formular.js"></script>`. Hela exemplet står överst i `formular.js`.
Meddelandet mejlas via Resend till kundens formulärsadress, med besökaren som svarsadress. Skydd: dolt fält, minsta tid,
spärr för korta meddelanden med länkar och gräns per IP. `data-demo` skickar inget. I adminsidans testläge går mejlen till
vår testadress i stället för till kunden.

## Bokning (Premium)
Cal.com på kundens konto, se SKILL.md → Bokning. Lägg `data-nv-klick="boka"` på boka-länkarna.

## Kortbetalning och shop (Premium)
Stripe Payment Links på kundens konto. Vi bäddar aldrig in Stripe och rör aldrig kortuppgifter.
- **Knapp:** `<a href="https://buy.stripe.com/…" data-nv-betala data-nv-klick="kop">Köp</a>`. Bara adresser på
  `buy.stripe.com` och `checkout.stripe.com` fungerar.
- **Tack:** `<div data-nv-tack hidden>…</div>` visas när adressen har `?betalt=1`. Be kunden ställa in Payment Linken så
  att besökaren skickas tillbaka till `https://<sidan>/?betalt=1` ("After payment → Don't show confirmation page → Redirect").
  Skriv aldrig att något är bokat, bara att betalningen är gjord.
- **Shop:** `<div data-nv-shop data-src="/kund/<mapp>/varor.json"></div>`, med en Stripe-länk per vara i `varor.json`.
- `<script type="module" src="/assets/kund/betala.js"></script>`. `data-demo` öppnar en förklaring i stället för Stripe.
- Prova med Stripes testläge (länkar som börjar med `https://buy.stripe.com/test_`) innan sidan blir skarp.

## Swish (Premium)
`<div data-nv-swish data-nummer="…" data-belopp="…" data-meddelande="…"></div>` och
`<script type="module" src="/assets/kund/swish.js"></script>`. Visar nummer, belopp och meddelande med kopieringsknappar,
och på mobil "Öppna Swish" med allt ifyllt. Kunden behöver Swish Företag. Testa länken på en riktig telefon. Ingen QR-kod
än: Swish QR-tjänst skulle kräva en CSP-ändring.

## Boende (Premium, Smoobu)
Lediga nätter och priser från kundens Smoobu, i en kalender på sidan. Bokningen och betalningen görs på Smoobus
bokningssida, så vi tar aldrig emot pengar eller kortuppgifter.
1. Kunden har Smoobu med API-åtkomst (kan kräva deras Professional-abonnemang) och skapar en API-nyckel själv
   (Inställningar → API-nycklar). Kunden ger nyckeln till Måns, som lägger den som Secret:
   `npx wrangler secret put SMOOBU_API_KEY_<MAPP>` (versaler, bindestreck blir `_`, till exempel `SMOOBU_API_KEY_GAMLAMEJERIET`).
2. Kunden ger oss lägenhetens id i Smoobu (ett nummer per rum eller stuga) och länken till sin bokningssida.
3. På sidan: `<link rel="stylesheet" href="/assets/kund/boende.css">`,
   `<div data-nv-boende data-lagenhet="<id>" data-namn="Dubbelrum" data-boka="<bokningssidan>" style="--nv-accent:<färg>"></div>`
   och `<script type="module" src="/assets/kund/boende.js"></script>`. En ruta per rum.
4. `data-demo` visar påhittade datum, för utkast innan nyckeln finns.
5. **Prova med kundens riktiga nyckel innan sidan blir skarp:** att datum och priser stämmer med Smoobu. Fältnamnen i
   Smoobus svar (`price`, `available`, `min_length_of_stay`) är inte provade mot ett riktigt konto än.
Servern (`src/boende.js`) cachar svaret i 15 minuter, så en ny bokning kan synas som ledig en kort stund. Smoobus egen
bokningssida stoppar dubbelbokningar.

## Egen domän
Se SKILL.md → Kundens egen domän.
