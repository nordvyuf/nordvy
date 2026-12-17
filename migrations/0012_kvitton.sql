-- Kvitto på en redan registrerad direktbetalning. Inget nytt belopp bokas.
ALTER TABLE intakter ADD COLUMN kund_id INTEGER REFERENCES kunder(id);
ALTER TABLE intakter ADD COLUMN kund_namn TEXT;
ALTER TABLE intakter ADD COLUMN kund_epost TEXT;
ALTER TABLE intakter ADD COLUMN betalsatt TEXT;
ALTER TABLE intakter ADD COLUMN kvitto_text TEXT;
ALTER TABLE intakter ADD COLUMN kvitto_auto INTEGER NOT NULL DEFAULT 0;
CREATE INDEX intakt_kund ON intakter(kund_id);
