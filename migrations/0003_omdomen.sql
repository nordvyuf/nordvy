-- Omdömen om Nordvy som väntar på att någon i teamet säger ja (adminsidan → Omdömen).
-- Inget visas på nordvyuf.se förrän status är 'godkand'. Rör inga andra tabeller.
-- kalla: 'formular' = vårt eget omdömesformulär, 'google' = hämtat från Google Places API.
-- kalla_id: Googles namn på omdömet ("places/…/reviews/…"), unikt så att samma omdöme aldrig läggs in två gånger.
-- kalla_url: länken till omdömet på Google Maps (Googles krav på källhänvisning). Bara för Google.

CREATE TABLE omdomen (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  site      TEXT NOT NULL,
  namn      TEXT NOT NULL,
  betyg     INTEGER NOT NULL CHECK (betyg BETWEEN 1 AND 5),
  text      TEXT NOT NULL,
  datum     TEXT NOT NULL,
  kalla     TEXT NOT NULL DEFAULT 'formular' CHECK (kalla IN ('formular','google')),
  kalla_id  TEXT UNIQUE,
  kalla_url TEXT,
  status    TEXT NOT NULL DEFAULT 'vantar' CHECK (status IN ('vantar','godkand','nekad')),
  skapad    TEXT NOT NULL,
  beslut_av TEXT,
  beslutad  TEXT
);
CREATE INDEX omdomen_site_status ON omdomen (site, status);
