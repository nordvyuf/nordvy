// Tester för gallringen efter 12 månader. Påhittade data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sqliteD1 } from '../scripts/sqlite-d1.mjs';
import { gallra, gransFor } from '../src/admin/gallring.js';

test('gamla nej tack och inte aktuella raderas, spärren och statistiken ligger kvar', async () => {
  const db = sqliteD1();
  const now = new Date('2027-12-07T12:00:00Z');
  assert.equal(gransFor(now), '2026-12-07T12:00:00.000Z');
  db.raw.exec(`
    INSERT INTO leads (id, foretag, status, skapad, uppdaterad) VALUES
      (1, 'Gammalt nej', 'nej_tack', 'x', '2026-11-01T00:00:00Z'),
      (2, 'Gammal inte aktuell', 'inte_aktuell', 'x', '2026-12-01T00:00:00Z'),
      (3, 'Nytt nej', 'nej_tack', 'x', '2027-06-01T00:00:00Z'),
      (4, 'Gammal men aktiv', 'kontaktad', 'x', '2025-01-01T00:00:00Z');
    INSERT INTO sparr (foretag, tel_norm, datum) VALUES ('Gammalt nej', '0700000001', '2026-11-01T00:00:00Z');
    INSERT INTO lead_events (lead_id, typ, fran, till, text, vem, tid) VALUES
      (1, 'status', 'kontaktad', 'nej_tack', NULL, 'Testa', '2026-11-01T00:00:00Z'),
      (1, 'anteckning', NULL, NULL, 'Ägaren heter Påhittad', 'Testa', '2026-10-01T00:00:00Z'),
      (1, 'kontakt', NULL, NULL, 'Inget svar', 'Testa', '2026-10-02T00:00:00Z'),
      (3, 'anteckning', NULL, NULL, 'Ska stanna', 'Testa', '2027-06-01T00:00:00Z');
    INSERT INTO lead_forslag (lead_id, ny_status, datum, skapad) VALUES (2, 'svarat', '2026-12-01', 'x');
    INSERT INTO uppgifter (titel, lead_id, skapad) VALUES ('Ring gammalt nej', 1, 'x');
    INSERT INTO morgon (datum, sammanfattning, skapad) VALUES ('2026-11-30', 'gammal', '2026-11-30T06:00:00Z'), ('2027-12-07', 'ny', '2027-12-07T06:00:00Z');
  `);
  const res = await gallra(db, now);
  assert.deepEqual(res, { ok: true, leads: 2, morgon: 1 });
  assert.deepEqual(db.raw.prepare('SELECT id FROM leads ORDER BY id').all().map((r) => r.id), [3, 4]);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM sparr').get().n, 1);
  const ev = db.raw.prepare('SELECT lead_id, typ, till, text FROM lead_events ORDER BY id').all().map((r) => ({ ...r }));
  assert.deepEqual(ev, [
    { lead_id: null, typ: 'status', till: 'nej_tack', text: null },
    { lead_id: null, typ: 'kontakt', till: null, text: null },
    { lead_id: 3, typ: 'anteckning', till: null, text: 'Ska stanna' },
  ]);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM lead_forslag').get().n, 0);
  assert.equal(db.raw.prepare('SELECT lead_id FROM uppgifter').get().lead_id, null);
  assert.deepEqual(db.raw.prepare('SELECT datum FROM morgon').all().map((r) => r.datum), ['2027-12-07']);
  // En andra körning gör ingenting.
  assert.deepEqual(await gallra(db, now), { ok: true, leads: 0, morgon: 0 });
});
