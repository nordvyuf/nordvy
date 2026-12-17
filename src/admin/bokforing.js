// Bokföringsexporten (Ekonomi → Ladda ner): månadens riktiga fakturor och kopplade betalningar som CSV.
// Semikolon, decimalkomma och UTF-8 med BOM, så att filen öppnas rätt i Excel. Testfakturor kommer inte med.
import { fel } from './util.js';
import { fakturaNr } from './fakturor.js';

const krona = (ore) => (ore / 100).toFixed(2).replace('.', ',');
// Text som börjar med = + - @ tolkas som en formel i Excel. En apostrof framför gör den till vanlig text.
const text = (v) => (/^[=+\-@]/.test(String(v ?? '')) ? `'${v}` : String(v ?? ''));
const cell = (v) => {
  const s = String(v ?? '');
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function bokforingExport(db, manad) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(manad || ''))) return fel('Ange månaden som ÅÅÅÅ-MM.');
  const fakturor = (await db.prepare('SELECT * FROM fakturor WHERE test = 0 AND substr(datum, 1, 7) = ? ORDER BY nummer').bind(manad).all()).results;
  const betalningar = (
    await db
      .prepare("SELECT b.datum, b.belopp_ore, b.text, f.nummer, f.id FROM betalningar b JOIN fakturor f ON f.id = b.faktura_id WHERE b.status = 'kopplad' AND f.test = 0 AND substr(b.datum, 1, 7) = ? ORDER BY b.datum, b.id")
      .bind(manad)
      .all()
  ).results;
  const rader = [['Typ', 'Datum', 'Fakturanummer', 'Kund', 'Beskrivning', 'Belopp (kr)', 'Status']];
  for (const f of fakturor) {
    const kredit = f.typ === 'kredit';
    rader.push([kredit ? 'Kreditfaktura' : 'Faktura', f.datum, fakturaNr(f), text(f.kund_namn), text(JSON.parse(f.rader).map((r) => r.text).join(', ')), krona(f.belopp * 100), kredit ? '' : f.status]);
  }
  for (const b of betalningar) rader.push(['Betalning', b.datum, fakturaNr(b), '', text(b.text), krona(b.belopp_ore), '']);
  const intakter = await db.prepare("SELECT datum,kategori,beskrivning,ore FROM intakter WHERE struken IS NULL AND substr(datum,1,7)=? ORDER BY datum,id").bind(manad).all();
  for (const p of intakter.results) rader.push(['Intäkt',p.datum,'','',text(p.kategori+' – '+p.beskrivning),krona(p.ore),'']);
  const poster = await db.prepare("SELECT datum,kategori,beskrivning,ore FROM kostnader WHERE struken IS NULL AND substr(datum,1,7)=? ORDER BY datum,id").bind(manad).all();
  for (const p of poster.results) rader.push(['Kostnad',p.datum,'','',text(p.kategori+' – '+p.beskrivning),krona(-p.ore),'']);
  const csv = `﻿${rader.map((r) => r.map(cell).join(';')).join('\r\n')}\r\n`;
  return new Response(csv, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="nordvy-bokforing-${manad}.csv"` },
  });
}
