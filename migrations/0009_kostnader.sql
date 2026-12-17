CREATE TABLE kostnader (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 datum TEXT NOT NULL,
 kategori TEXT NOT NULL,
 beskrivning TEXT NOT NULL,
 ore INTEGER NOT NULL CHECK(ore > 0),
 skapad_av TEXT NOT NULL,
 skapad TEXT NOT NULL,
 struken TEXT,
 struken_av TEXT
);
CREATE INDEX kostnader_datum ON kostnader(datum);
