-- Färdigbyggda förslag som vi ringer om (sidan Ring). Ett förslag per lead.
-- Företagens uppgifter läggs in på sidan, aldrig i repot. bild är en mobilbild som data:image/webp;base64.
CREATE TABLE utkast (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id    INTEGER NOT NULL UNIQUE REFERENCES leads (id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  omdomen    TEXT, -- "180 omdömen på Google", används i öppningen
  krok       TEXT, -- "med era priser och öppettider", används i öppningen
  hej        TEXT, -- förnamnet på den man ringer, om det är känt
  visar      TEXT,
  fragor     TEXT, -- en fråga per rad
  tips       TEXT,
  tider      TEXT, -- "2-5 10:00-11:00 14:00-15:00" (1 = måndag)
  sms        TEXT, -- [namn] byts mot den som ringer
  bild       TEXT,
  skapad     TEXT NOT NULL,
  uppdaterad TEXT NOT NULL
);
