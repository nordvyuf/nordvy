-- Fakturor och betalningar (kundflödet steg 3). Inget raderas: fel rättas med en kreditfaktura.
-- nummer: 1001, 1002 … (visas som NV-1001). NULL för testfakturor i testläget (visas som T-<id>).
-- period: 'start' för startfakturan, 'ÅÅÅÅ-MM' för månadsavgiften, annars NULL.
-- rader: JSON [{ "text": "...", "belopp": 2999 }]. belopp i hela kronor, negativt på en kreditfaktura.
-- kund_namn, kund_kontakt, kund_adress, kund_epost: kopior, så att fakturan ser likadan ut även om kunden ändras eller gallras.
ALTER TABLE kunder ADD COLUMN faktura_adress TEXT;

CREATE TABLE fakturor (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nummer        INTEGER UNIQUE,
  test          INTEGER NOT NULL DEFAULT 0 CHECK (test IN (0, 1)),
  kund_id       INTEGER NOT NULL REFERENCES kunder (id),
  typ           TEXT NOT NULL CHECK (typ IN ('start', 'manad', 'ovrigt', 'kredit')),
  period        TEXT,
  rader         TEXT NOT NULL,
  belopp        INTEGER NOT NULL,
  datum         TEXT NOT NULL,
  forfallo      TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'obetald' CHECK (status IN ('obetald', 'betald', 'krediterad')),
  betald_datum  TEXT,
  betald_tid    TEXT,
  krediterar_id INTEGER REFERENCES fakturor (id),
  kund_namn     TEXT NOT NULL,
  kund_kontakt  TEXT,
  kund_adress   TEXT,
  kund_epost    TEXT,
  skapad        TEXT NOT NULL,
  skapad_av     TEXT
);
CREATE UNIQUE INDEX faktura_period ON fakturor (kund_id, typ, period, test) WHERE typ IN ('start', 'manad');
CREATE INDEX faktura_status ON fakturor (status, forfallo);

-- Raderna från kontoutdraget (bara insättningar). rad_nyckel gör att samma rad inte läses in två gånger.
-- status: kopplad (fakturan är betald), granska (en människa ska titta), ignorerad.
CREATE TABLE betalningar (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  rad_nyckel   TEXT NOT NULL UNIQUE,
  datum        TEXT NOT NULL,
  belopp_ore   INTEGER NOT NULL,
  text         TEXT NOT NULL,
  faktura_id   INTEGER REFERENCES fakturor (id),
  status       TEXT NOT NULL CHECK (status IN ('kopplad', 'granska', 'ignorerad')),
  uppladdad    TEXT NOT NULL,
  uppladdad_av TEXT
);
CREATE INDEX betalning_status ON betalningar (status);
