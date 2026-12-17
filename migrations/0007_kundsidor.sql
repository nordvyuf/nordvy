-- Premium-modulerna (kundflödet steg 5 och 6).
-- sida: kundsidans mapp i public/kund/, till exempel 'salonglind'. Kopplar formulär och statistik till kunden.
-- formular_epost: dit kundsidans formulär skickas (kundens företagsadress). Står aldrig i repot.
ALTER TABLE kunder ADD COLUMN sida TEXT;
ALTER TABLE kunder ADD COLUMN formular_epost TEXT;
CREATE UNIQUE INDEX kund_sida ON kunder (sida) WHERE sida IS NOT NULL;

-- Besök och klick på kundsidorna, räknade per dag. Inga kakor, inga IP-adresser, inget som pekar ut en besökare.
-- typ: 'besok' (namn är sidans sökväg) eller 'klick' (namn är knappens namn, till exempel 'boka').
CREATE TABLE statistik (
  sida  TEXT NOT NULL,
  datum TEXT NOT NULL,
  typ   TEXT NOT NULL CHECK (typ IN ('besok', 'klick')),
  namn  TEXT NOT NULL,
  antal INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (sida, datum, typ, namn)
);
