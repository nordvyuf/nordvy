-- Påhittade testdata för adminsidan lokalt. Bara för "wrangler dev" och skärmbilder, aldrig på riktiga databasen.
-- npx wrangler d1 execute nordvy-admin --local --file scripts/admin-testdata.sql
DELETE FROM lead_events; DELETE FROM lead_forslag; DELETE FROM uppgifter; DELETE FROM leads; DELETE FROM sparr; DELETE FROM kunder; DELETE FROM morgon; DELETE FROM status_koll; DELETE FROM team; DELETE FROM sqlite_sequence;
INSERT INTO team (email, namn) VALUES ('test@example.com', 'Måns'), ('test2@example.com', 'Wille'), ('test3@example.com', 'Philip'), ('test4@example.com', 'Noah');

INSERT INTO leads (foretag, bolagsform, bransch, ort, telefon, epost, webb_social, kalla, agare, status, nasta_steg, nasta_datum, anteckning, namn_norm, ort_norm, tel_norm, epost_norm, skapad, uppdaterad) VALUES
('Testfirman Café AB', 'AB', 'Café', 'Ystad', '070-000 00 01', 'hej@example.com', 'instagram.com/testfirman', 'lista1', 'Måns', 'kontaktad', 'Ring igen', date('now','-1 day'), 'Ägaren är där före 10.', 'testfirman café', 'ystad', '0700000001', 'hej@example.com', strftime('%Y-%m-%dT%H:%M:%SZ','now','-9 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 day')),
('Ängens Blommor', 'EF', 'Blommor', 'Malmö', '070-000 00 02', 'blommor@example.com', NULL, 'lista1', 'Måns', 'ej_kontaktad', NULL, date('now'), NULL, 'ängens blommor', 'malmö', '0700000002', 'blommor@example.com', strftime('%Y-%m-%dT%H:%M:%SZ','now','-9 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-9 day')),
('Bageri Exempel HB', 'HB', 'Bageri', 'Lund', '070-000 00 03', NULL, 'exempel.se', 'lista2', 'Wille', 'svarat', 'Boka intervju', date('now','+1 day'), NULL, 'bageri exempel', 'lund', '0700000003', NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-8 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')),
('Testbyggarna AB', 'AB', 'Bygg', 'Trelleborg', '070-000 00 04', 'info@example.com', NULL, 'lista2', 'Philip', 'intervju', 'Skicka utkast', date('now','+2 day'), NULL, 'testbyggarna', 'trelleborg', '0700000004', 'info@example.com', strftime('%Y-%m-%dT%H:%M:%SZ','now','-8 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')),
('Frisör Påhitt', 'EF', 'Frisör', 'Ystad', '070-000 00 05', NULL, NULL, 'mässa', 'Noah', 'ej_kontaktad', NULL, NULL, NULL, 'frisör påhitt', 'ystad', '0700000005', NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-7 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-7 day')),
('Gårdsbutiken Test', 'AB', 'Livsmedel', 'Skurup', '070-000 00 06', 'gard@example.com', NULL, 'tips', NULL, 'ej_kontaktad', NULL, NULL, NULL, 'gårdsbutiken test', 'skurup', '0700000006', 'gard@example.com', strftime('%Y-%m-%dT%H:%M:%SZ','now','-6 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-6 day')),
('Cykelverkstan Exempel', 'EF', 'Cykel', 'Malmö', '070-000 00 07', NULL, NULL, 'lista1', 'Wille', 'kontaktad', NULL, date('now','-3 day'), NULL, 'cykelverkstan exempel', 'malmö', '0700000007', NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-6 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-3 day')),
('Nejtack Måleri AB', 'AB', 'Måleri', 'Lund', '070-000 00 08', 'nej@example.com', NULL, 'lista2', 'Philip', 'nej_tack', NULL, NULL, NULL, 'nejtack måleri', 'lund', '0700000008', 'nej@example.com', strftime('%Y-%m-%dT%H:%M:%SZ','now','-5 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 day')),
('Sommarglass UF', 'UF', 'Glass', 'Ystad', NULL, 'glass@example.com', NULL, 'tips', 'Måns', 'kund', NULL, NULL, NULL, 'sommarglass', 'ystad', NULL, 'glass@example.com', strftime('%Y-%m-%dT%H:%M:%SZ','now','-20 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-4 day')),
('Hundtrim Test', 'EF', 'Djur', 'Svedala', '070-000 00 09', NULL, NULL, 'agent', NULL, 'förslag', NULL, NULL, 'Hittad på en lokal Facebook-grupp.', 'hundtrim test', 'svedala', '0700000009', NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')),
('Kaffebaren Exempel', 'AB', 'Café', 'Lund', '070-000 00 10', NULL, NULL, 'agent', NULL, 'förslag', NULL, NULL, 'Saknar hemsida.', 'kaffebaren exempel', 'lund', '0700000010', NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day'));

INSERT INTO sparr (foretag, ort, epost, telefon, datum, namn_norm, ort_norm, tel_norm, epost_norm) VALUES
('Nejtack Måleri AB', 'Lund', 'nej@example.com', '070-000 00 08', strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 day'), 'nejtack måleri', 'lund', '0700000008', 'nej@example.com');

INSERT INTO lead_events (lead_id, typ, fran, till, kanal, text, vem, tid)
SELECT id, 'anteckning', NULL, NULL, NULL, 'Importerad', 'Måns', skapad FROM leads;
INSERT INTO lead_events (lead_id, typ, fran, till, kanal, vem, tid) SELECT id, 'status', 'ej_kontaktad', 'kontaktad', 'ring', agare, strftime('%Y-%m-%dT%H:%M:%SZ','now','-4 day') FROM leads WHERE status IN ('kontaktad','svarat','intervju','nej_tack','kund');
INSERT INTO lead_events (lead_id, typ, fran, till, kanal, vem, tid) SELECT id, 'status', 'kontaktad', 'svarat', 'ring', agare, strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 day') FROM leads WHERE status IN ('svarat','intervju','kund');
INSERT INTO lead_events (lead_id, typ, fran, till, kanal, vem, tid) SELECT id, 'status', 'svarat', 'intervju', 'besök', agare, strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day') FROM leads WHERE status IN ('intervju','kund');
INSERT INTO lead_events (lead_id, typ, fran, till, kanal, vem, tid) SELECT id, 'status', 'kontaktad', 'nej_tack', 'ring', agare, strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 day') FROM leads WHERE status = 'nej_tack';
INSERT INTO lead_events (lead_id, typ, kanal, text, vem, tid) SELECT id, 'kontakt', 'ring', 'Inget svar', agare, strftime('%Y-%m-%dT%H:%M:%SZ','now','-3 hour') FROM leads WHERE foretag LIKE 'Testfirman%';

INSERT INTO kunder (namn, paket, status, adress_sida, ansvarig, nasta_steg, nasta_datum, betalt, belopp, anteckning, uppdaterad, steg, steg_sedan) VALUES
('Sommarglass UF', 'UF', 'live', 'https://example.com/', 'Måns', 'Fråga om nya produktbilder', date('now','+5 day'), 'ja', 499, NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-4 day'), 'live', strftime('%Y-%m-%dT%H:%M:%SZ','now','-4 day')),
('Testbyggarna AB', 'Bas', 'utkast', NULL, 'Philip', 'Skicka utkastet', date('now','-1 day'), 'nej', NULL, 'Vill ha bokning i version 2.', strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day'), 'utkast_skickat', strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')),
('Exempelsalongen', 'Premium', 'väntar_på_kund', 'https://example.org/', 'Wille', 'Väntar på logga och bilder', date('now','+2 day'), 'delvis', 2999, NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-3 day'), 'väntar_material', strftime('%Y-%m-%dT%H:%M:%SZ','now','-3 day'));

INSERT INTO uppgifter (titel, ansvarig, klart_senast, status, kalla, bradskande, kund_id, lead_id, skapad, klar_tid) VALUES
('Skicka utkastet till Testbyggarna', 'Måns', date('now'), 'öppen', 'manuell', 0, 2, NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 day'), NULL),
('Ring Testfirman Café igen', 'Måns', date('now','-1 day'), 'öppen', 'manuell', 0, NULL, 1, strftime('%Y-%m-%dT%H:%M:%SZ','now','-3 day'), NULL),
('Beställ visitkort till mässan', 'Wille', date('now','+4 day'), 'öppen', 'manuell', 0, NULL, NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day'), NULL),
('Uppdatera prislistan i Canva', 'Noah', NULL, 'öppen', 'manuell', 0, NULL, NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day'), NULL),
('Svara Exempelsalongen om bilderna', 'Måns', date('now'), 'förslag', 'morgonagent', 1, 3, NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-2 hour'), NULL),
('Lägg upp inlägg om Sommarglass', 'Måns', NULL, 'klar', 'manuell', 0, 1, NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-5 day'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day'));

INSERT INTO morgon (datum, sammanfattning, raw_json, skapad) VALUES (date('now','localtime'),
'3 nya svar sedan i går. Bageri Exempel vill boka en intervju. Utkastet till Testbyggarna har legat i 2 dagar. 1 nytt intervjuunderlag kom in i natt.',
'{"mejlkvot_kvar":26,"osanda_utkast":[{"amne":"Ditt utkast från Nordvy","till_doman":"example.com","alder_timmar":49},{"amne":"Tack för samtalet","till_doman":"example.org","alder_timmar":3}]}',
strftime('%Y-%m-%dT%H:%M:%SZ','now','-3 hour'));
INSERT INTO lead_forslag (lead_id, vem_text, ny_status, varfor, status, datum, skapad) VALUES
(3, 'Bageri Exempel HB', 'intervju', 'Svarade i går och föreslog torsdag kl. 15.', 'förslag', date('now','localtime'), strftime('%Y-%m-%dT%H:%M:%SZ','now','-3 hour'));
INSERT INTO status_koll (mal, ok, http, ms, detalj, tid) VALUES
('nordvyuf.se/api/health', 1, 200, 35, NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-10 minute')),
('Sommarglass UF', 1, 200, 420, NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-10 minute')),
('Exempelsalongen', 1, 200, 380, NULL, strftime('%Y-%m-%dT%H:%M:%SZ','now','-10 minute'));
