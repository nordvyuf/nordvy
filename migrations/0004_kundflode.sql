-- Kundflödet (steg 1): kundsteg, kontaktuppgifter för automatiska mejl, pausknapp och mejllogg.
-- Den gamla kolumnen status ligger kvar men används inte längre. Steget står i steg.
-- Tabellen byggs inte om: DROP TABLE kunder skulle nollställa uppgifter.kund_id (ON DELETE SET NULL).
-- Kontaktuppgifterna (kontakt_namn, epost) behövs för att mejla kunden automatiskt. De ligger bara i D1, aldrig i repot.

ALTER TABLE kunder ADD COLUMN steg TEXT NOT NULL DEFAULT 'intervju'
  CHECK (steg IN ('intervju','utkast_skickat','väntar_material','avtal_skickat','avtal_godkänt','betald','bygg','live','aktiv','avslutad'));
ALTER TABLE kunder ADD COLUMN steg_sedan TEXT;   -- när kunden kom till sitt nuvarande steg (UTC, ISO 8601)
ALTER TABLE kunder ADD COLUMN live_sedan TEXT;   -- när sidan gick live första gången
ALTER TABLE kunder ADD COLUMN kontakt_namn TEXT;
ALTER TABLE kunder ADD COLUMN epost TEXT;
ALTER TABLE kunder ADD COLUMN saknas TEXT;       -- det vi väntar på från kunden, används i påminnelsen
ALTER TABLE kunder ADD COLUMN auto INTEGER NOT NULL DEFAULT 0 CHECK (auto IN (0, 1)); -- 0 = pausad: inga automatiska mejl

-- Befintliga kunder: steget från den gamla statusen. auto förblir 0, så ingen får mejl förrän vi slår på det.
UPDATE kunder SET
  steg = CASE status WHEN 'utkast' THEN 'utkast_skickat' WHEN 'väntar_på_kund' THEN 'väntar_material' WHEN 'live' THEN 'live' ELSE 'avslutad' END,
  steg_sedan = uppdaterad,
  live_sedan = CASE status WHEN 'live' THEN uppdaterad END;

-- Ett mejl per kund och regel (nyckel). UNIQUE gör att samma mejl aldrig skickas två gånger.
-- status: skickar (påbörjat), skickad, fel (provas igen), gav_upp (efter 3 försök, syns på Idag).
CREATE TABLE mejl (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  kund_id   INTEGER NOT NULL REFERENCES kunder (id) ON DELETE CASCADE,
  nyckel    TEXT NOT NULL,
  mall      TEXT NOT NULL,
  till      TEXT,
  amne      TEXT,
  status    TEXT NOT NULL CHECK (status IN ('skickar','skickad','fel','gav_upp')),
  testlage  INTEGER NOT NULL DEFAULT 0,
  forsok    INTEGER NOT NULL DEFAULT 0,
  resend_id TEXT,
  fel_text  TEXT,
  skapad    TEXT NOT NULL,
  skickad   TEXT,
  UNIQUE (kund_id, nyckel)
);
CREATE INDEX mejl_status ON mejl (status);

-- Huvudbrytaren (av) och testläget (på). Ändras på adminsidan → Kunder.
INSERT INTO installningar (nyckel, varde) VALUES ('auto_utskick', 'av'), ('auto_testlage', 'pa');
