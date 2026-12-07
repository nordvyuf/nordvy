-- Adminsidans data. Tider lagras i UTC (ISO 8601). Datum utan tid (nasta_datum, klart_senast)
-- är svenska kalenderdagar, YYYY-MM-DD.
-- *_norm-kolumnerna är normaliserade kopior som används för att hitta dubbletter och spärrade.

CREATE TABLE leads (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  foretag     TEXT NOT NULL,
  bolagsform  TEXT NOT NULL DEFAULT 'okänd' CHECK (bolagsform IN ('AB','HB','EF','UF','okänd')),
  bransch     TEXT,
  ort         TEXT,
  telefon     TEXT,
  epost       TEXT,
  webb_social TEXT,
  kalla       TEXT NOT NULL DEFAULT 'annat' CHECK (kalla IN ('lista1','lista2','mässa','tips','agent','annat')),
  tipsad_av   TEXT,
  poang       INTEGER,
  agare       TEXT,
  status      TEXT NOT NULL DEFAULT 'ej_kontaktad' CHECK (status IN ('förslag','ej_kontaktad','kontaktad','svarat','intervju','utkast','kund','nej_tack','inte_aktuell')),
  nasta_steg  TEXT,
  nasta_datum TEXT,
  anteckning  TEXT,
  namn_norm   TEXT,
  ort_norm    TEXT,
  tel_norm    TEXT,
  epost_norm  TEXT,
  skapad      TEXT NOT NULL,
  uppdaterad  TEXT NOT NULL
);
CREATE INDEX leads_status ON leads (status);
CREATE INDEX leads_nasta ON leads (nasta_datum);
CREATE INDEX leads_tel ON leads (tel_norm);
CREATE INDEX leads_epost ON leads (epost_norm);
CREATE INDEX leads_namn ON leads (namn_norm, ort_norm);

-- Allt som händer med en lead. Veckans siffror räknas härifrån.
-- lead_id blir NULL när en gammal lead raderas, så att statistiken ligger kvar utan personuppgifter.
CREATE TABLE lead_events (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER REFERENCES leads (id) ON DELETE SET NULL,
  typ     TEXT NOT NULL CHECK (typ IN ('status','anteckning','kontakt')),
  fran    TEXT,
  till    TEXT,
  kanal   TEXT CHECK (kanal IS NULL OR kanal IN ('ring','besök','mejl','dm','mässa')),
  text    TEXT,
  vem     TEXT,
  tid     TEXT NOT NULL
);
CREATE INDEX lead_events_lead ON lead_events (lead_id);
CREATE INDEX lead_events_tid ON lead_events (tid);

-- De som har sagt nej tack. Ligger kvar när leaden raderas, så att vi inte hör av oss igen.
CREATE TABLE sparr (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  foretag    TEXT,
  ort        TEXT,
  epost      TEXT,
  telefon    TEXT,
  datum      TEXT NOT NULL,
  namn_norm  TEXT,
  ort_norm   TEXT,
  tel_norm   TEXT,
  epost_norm TEXT
);
CREATE INDEX sparr_tel ON sparr (tel_norm);
CREATE INDEX sparr_epost ON sparr (epost_norm);
CREATE INDEX sparr_namn ON sparr (namn_norm, ort_norm);

-- Kunderna. Inga kontaktuppgifter: kundanteckningen i Obsidian är facit.
CREATE TABLE kunder (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  namn        TEXT NOT NULL,
  paket       TEXT NOT NULL DEFAULT 'UF' CHECK (paket IN ('UF','Bas','Premium')),
  status      TEXT NOT NULL DEFAULT 'utkast' CHECK (status IN ('utkast','väntar_på_kund','live','pausad')),
  adress_sida TEXT,
  ansvarig    TEXT,
  nasta_steg  TEXT,
  nasta_datum TEXT,
  betalt      TEXT NOT NULL DEFAULT 'nej' CHECK (betalt IN ('nej','delvis','ja')),
  belopp      INTEGER,
  anteckning  TEXT,
  uppdaterad  TEXT NOT NULL
);

CREATE TABLE uppgifter (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  titel        TEXT NOT NULL,
  ansvarig     TEXT,
  klart_senast TEXT,
  status       TEXT NOT NULL DEFAULT 'öppen' CHECK (status IN ('förslag','öppen','klar','struken')),
  kalla        TEXT NOT NULL DEFAULT 'manuell' CHECK (kalla IN ('manuell','morgonagent')),
  bradskande   INTEGER NOT NULL DEFAULT 0,
  kund_id      INTEGER REFERENCES kunder (id) ON DELETE SET NULL,
  lead_id      INTEGER REFERENCES leads (id) ON DELETE SET NULL,
  morgon_datum TEXT, -- dagen morgonagenten föreslog uppgiften (så att en ny körning samma dag ersätter förslagen)
  skapad       TEXT NOT NULL,
  klar_tid     TEXT
);
CREATE INDEX uppgifter_status ON uppgifter (status, ansvarig);

-- Morgonagentens förslag på leaduppdateringar. Ändrar ingenting förrän någon godkänner.
CREATE TABLE lead_forslag (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id    INTEGER REFERENCES leads (id) ON DELETE CASCADE,
  vem_text   TEXT,
  ny_status  TEXT NOT NULL,
  varfor     TEXT,
  status     TEXT NOT NULL DEFAULT 'förslag' CHECK (status IN ('förslag','godkänd','struken')),
  datum      TEXT NOT NULL,
  skapad     TEXT NOT NULL
);

-- En rad per dag från morgonagenten. raw_json är bara det agenten skickade, aldrig hela mejl.
CREATE TABLE morgon (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  datum          TEXT NOT NULL UNIQUE,
  sammanfattning TEXT,
  raw_json       TEXT,
  skapad         TEXT NOT NULL
);

-- Statuskollen (cron var 30:e minut). Rensas efter 7 dagar.
CREATE TABLE status_koll (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  mal    TEXT NOT NULL,
  ok     INTEGER NOT NULL,
  http   INTEGER,
  ms     INTEGER,
  detalj TEXT,
  tid    TEXT NOT NULL
);
CREATE INDEX status_koll_tid ON status_koll (tid);

CREATE TABLE installningar (
  nyckel TEXT PRIMARY KEY,
  varde  TEXT
);
INSERT INTO installningar (nyckel, varde) VALUES ('veckomal', '32');
