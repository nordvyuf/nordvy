-- Avtalen som kunderna godkänner på nordvyuf.se/avtal/<token> (src/avtal-sida.js).
-- text är hela avtalet som kunden såg, så att vi alltid vet exakt vad som godkändes.
-- token är länkens hemliga kod (32 hextecken). status: skickat, godkänt, ersatt (ett nyare avtal skickades).
CREATE TABLE avtal (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  kund_id      INTEGER NOT NULL REFERENCES kunder (id) ON DELETE CASCADE,
  token        TEXT NOT NULL UNIQUE,
  version      TEXT NOT NULL,
  text         TEXT NOT NULL,
  paket        TEXT NOT NULL,
  belopp       INTEGER NOT NULL,
  manadsavgift INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'skickat' CHECK (status IN ('skickat','godkänt','ersatt')),
  skapad       TEXT NOT NULL,
  skapad_av    TEXT,
  godkand_tid  TEXT,
  godkand_namn TEXT,
  godkand_ip   TEXT
);
CREATE INDEX avtal_kund ON avtal (kund_id, status);
