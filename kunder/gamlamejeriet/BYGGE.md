# Gamla Mejeriet – så är sidan byggd (1 december)

Designidén och underlaget står i `DESIGN.md` och `RESEARCH.md`, som laddas upp med bilderna. Den här filen beskriver tekniken och hur man fyller i det som saknas.

## Bygga
```
cd kundsidor/gamlamejeriet
npm install
npm run build
```
Bygget gör så här:
1. Rensar förra bygget, men aldrig `bilder/`.
2. Läser vilka foton som finns i `public/kund/gamlamejeriet/bilder/`, och deras mått, till `src/bilder.json`.
3. Bygger JavaScript.
4. Förrenderar alla 13 sidor till egna HTML-filer.

**Efter att nya foton har laddats upp måste sidan byggas om och committas.** Cloudflare har inget byggsteg. Ett foto som inte finns visas som en platshållare i rätt form.

## Sidorna (`src/pages.jsx`)
| Adress | Sida |
|---|---|
| `/` | Start: dörren, frukosten, läget, betyget (todo), boka direkt, rummen |
| `/rum/` | Översikt över rummen |
| `/rum/rum-1/` till `/rum/rum-4/` | Ett rum per sida (bilderna fördelade efter väggfärg, todo) |
| `/attefallshuset/` | Attefallshuset |
| `/frukost-och-matsal/` | Frukost, matsal, uterum, veranda och golfkortet |
| `/hitta-hit/` | Hitta hit |
| `/boka/` | Bokningen |
| `/kontakt/` | Kontakt |
| `/bokningsvillkor/` | Bokningsvillkor |
| `/integritet/` | Integritet |

## Fakta
Allt står i `src/data.js`. Vad man ändrar där:
- **Rummens namn och bilder:** `RUM`.
- **Priser:** `FAKTA.prisPerNatt`.
- **Betyg och citat:** `BETYG.bekraftat = true` sedan Linda svarade "ja" i självintervjun 2026-11-27. Gul markering och streckad ram är borta, och `AggregateRating` finns i den strukturerade datan. Bandet har 24 omdömen (svenska och engelska, ordagranna), rullar alltid och har en Pausa-knapp. Foton är fortfarande inte godkända av Linda.
- **Utkast eller skarp:** `DRAFT` är det enda som ändras när sidan blir skarp.

## Dörren (`src/components/Dorren.jsx`)
- **Rörelsen:** skrollen styr hur dörren växer, och hur rummet och sedan nästa rum tonar fram.
- **Utan rörelse:** med `prefers-reduced-motion`, `?utan-rorelse` eller utan JavaScript visas dörren och rummet som vanliga bilder.
- **Film senare:** sätt `INTRO_FILM` till en kort mobilfilm. Då styr skrollen filmen i stället för fotot.

## Bokningen (`src/components/Bokning.jsx`)
- **Utan påhittade datum:** inga lediga eller upptagna datum visas, eftersom inga data finns. Utkastet skickar ingenting.
- **Kalendern senare:** sätt `LEDIGT_API`. Workern får då en väg, till exempel `GET /api/kund/gamlamejeriet/ledigt?fran=…&till=…`, som hämtar upptagna datum från Smoobus API (nyckeln som Secret i Cloudflare) och svarar `{ "upptaget": ["2026-12-24", …] }`. Kalendern stänger de dagarna.
- **Betalningen senare:** "Gå vidare till betalning" skapar en Stripe Checkout-session i workern, med summan från Smoobus pris. Smoobu bokar dagarna när Stripe bekräftar betalningen, och Smoobu för över bokningen till Booking och Airbnb.
