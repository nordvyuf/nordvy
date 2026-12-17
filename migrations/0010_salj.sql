ALTER TABLE leads ADD COLUMN affarsvarde INTEGER CHECK(affarsvarde BETWEEN 0 AND 10000000);
ALTER TABLE leads ADD COLUMN chans INTEGER CHECK(chans BETWEEN 0 AND 100);
ALTER TABLE leads ADD COLUMN avslutsdatum TEXT;
ALTER TABLE lead_events ADD COLUMN saljare TEXT;
ALTER TABLE lead_events ADD COLUMN ordervarde INTEGER;
-- Frys ägare och värde i samma transaktion som statusbytet, även via snabbknappar.
CREATE TRIGGER saljutfall AFTER INSERT ON lead_events
WHEN NEW.typ='status' AND NEW.till IN ('kund','nej_tack','inte_aktuell')
BEGIN
  UPDATE lead_events SET saljare=(SELECT agare FROM leads WHERE id=NEW.lead_id),
    ordervarde=(SELECT affarsvarde FROM leads WHERE id=NEW.lead_id)
    WHERE id=NEW.id;
END;
CREATE TABLE saljmal (
 manad TEXT NOT NULL, namn TEXT NOT NULL,
 kronor INTEGER CHECK(kronor BETWEEN 1 AND 100000000),
 antal INTEGER CHECK(antal BETWEEN 1 AND 100000),
 PRIMARY KEY(manad,namn)
);
