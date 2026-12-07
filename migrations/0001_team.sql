-- Teamet som får logga in på adminsidan. E-postadresserna läggs in av Måns lokalt
-- (se docs/admin.md) och står aldrig i repot.
CREATE TABLE team (
  email TEXT PRIMARY KEY,
  namn  TEXT NOT NULL,
  aktiv INTEGER NOT NULL DEFAULT 1
);
