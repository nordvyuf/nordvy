// Månadsrapporten (kundflödet steg 6). Den 1:a (senast den 3:e) får aktiva Bas- och Premiumkunder ett mejl med förra
// månadens besökare, de mest besökta sidorna och klicken på knapparna (boka, köp och så vidare). Siffrorna kommer från
// statistikmodulen (public/assets/kund/statistik.js, tabellen statistik). Kräver att kunden har en kundsida (kunder.sida).
// Mejlet har nyckeln rapport-ÅÅÅÅ-MM, så varje månad skickas en gång.
import { todayStockholm } from './util.js';

const MANADER = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
const SISTA_DAG = 3;
const KLICK_NAMN = { boka: 'Boka', kop: 'Köp', presentkort: 'Presentkort', swish: 'Öppna Swish', ring: 'Ring' };
const tal = (n) => new Intl.NumberFormat('sv-SE').format(n);

// Förra månaden som ÅÅÅÅ-MM, räknat från dagens datum i Sverige.
export function forraManaden(now) {
  const [ar, man] = todayStockholm(now).split('-').map(Number);
  return man === 1 ? `${ar - 1}-12` : `${ar}-${String(man - 1).padStart(2, '0')}`;
}
export const manadNamn = (period) => `${MANADER[Number(period.slice(5)) - 1]} ${period.slice(0, 4)}`;

export async function rapportJobb(db, now) {
  if (Number(todayStockholm(now).slice(8, 10)) > SISTA_DAG) return [];
  const period = forraManaden(now);
  const { results } = await db
    .prepare("SELECT id FROM kunder WHERE auto = 1 AND steg = 'aktiv' AND paket IN ('Bas', 'Premium') AND sida IS NOT NULL AND live_sedan IS NOT NULL AND substr(live_sedan, 1, 7) <= ?")
    .bind(period)
    .all();
  return results.map((k) => ({ kund_id: k.id, nyckel: `rapport-${period}`, mall: 'manadsrapport' }));
}

export async function rapportVarden(db, kundId, period) {
  const k = await db.prepare('SELECT sida FROM kunder WHERE id = ?').bind(kundId).first();
  if (!k?.sida) throw new Error('Kunden har ingen kundsida (kunder.sida)');
  const like = `${period}-%`;
  const besok = await db.prepare("SELECT COALESCE(SUM(antal), 0) AS n FROM statistik WHERE sida = ? AND typ = 'besok' AND datum LIKE ?").bind(k.sida, like).first('n');
  const sidor = (await db.prepare("SELECT namn, SUM(antal) AS n FROM statistik WHERE sida = ? AND typ = 'besok' AND datum LIKE ? GROUP BY namn ORDER BY n DESC, namn LIMIT 5").bind(k.sida, like).all()).results;
  const klick = (await db.prepare("SELECT namn, SUM(antal) AS n FROM statistik WHERE sida = ? AND typ = 'klick' AND datum LIKE ? GROUP BY namn ORDER BY n DESC, namn").bind(k.sida, like).all()).results;
  return {
    rapport_manad: manadNamn(period),
    rapport_besok: tal(besok),
    rapport_sidor: sidor.length ? sidor.map((s) => `- ${s.namn === '/' ? 'Startsidan' : s.namn}: ${tal(s.n)}`).join('\n') : '- Inga sidvisningar räknades.',
    rapport_klick: klick.length ? klick.map((c) => `- ${KLICK_NAMN[c.namn] || c.namn}: ${tal(c.n)}`).join('\n') : '- Inga klick räknades.',
  };
}
