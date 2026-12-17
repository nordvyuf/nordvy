-- Testutskick och riktiga utskick har varsin historik.
CREATE TABLE mejl_ny (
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
  UNIQUE (kund_id, nyckel, testlage)
);
INSERT INTO mejl_ny SELECT * FROM mejl;
DROP TABLE mejl;
ALTER TABLE mejl_ny RENAME TO mejl;
CREATE INDEX mejl_status ON mejl (status);
