// Fakturorna som skapas av sig själva. Körs av regelmotorn (korRegler) när huvudbrytaren är på,
// och bara för kunder med automatiska mejl på:
// - Live → Aktiv dagen efter lanseringen, för Bas och Premium.
// - Startfakturan när sidan har varit live i TESTDAGAR dagar (testveckan), med engångspriset ur avtalet.
//   Kunden betalar alltså inget före lansering. Är engångspriset redan betalt skapas ingen startfaktura.
// - Månadsfakturan vid första körningen under månaden för aktiva kunder med månadsavgift, från månaden efter lanseringen.
// I testläget blir det testfakturor utan nummer (T-<id>). Indexet faktura_period stoppar dubbletter.
import { todayStockholm } from './util.js';
import { skapaFaktura } from './fakturor.js';
import { standardPris } from './avtal-text.js';

const MANADER = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];

// Så många dagar testar kunden sidan efter lansering innan startfakturan skapas.
export const TESTDAGAR = 7;

const AVTAL = (kol) => `(SELECT a.${kol} FROM avtal a WHERE a.kund_id = k.id AND a.status = 'godkänt' ORDER BY a.id DESC LIMIT 1)`;

export async function skapaAutomatiskaFakturor(db, now, { testlage }) {
  const idag = todayStockholm(now);
  const tid = now.toISOString();
  const test = testlage === 'pa';
  let skapade = 0;

  const live = test ? [] : (await db.prepare("SELECT id, live_sedan FROM kunder WHERE auto = 1 AND steg = 'live' AND paket IN ('Bas', 'Premium') AND live_sedan IS NOT NULL").all()).results;
  for (const k of live) {
    if (todayStockholm(new Date(k.live_sedan)) < idag) {
      await db.prepare("UPDATE kunder SET steg = 'aktiv', steg_sedan = ?, uppdaterad = ? WHERE id = ? AND steg = 'live'").bind(tid, tid, k.id).run();
    }
  }

  // Dubbletter stoppas av indexet faktura_period (skapaFaktura returnerar null), så frågan behöver inte filtrera bort dem.
  const kunder = (
    await db
      .prepare(
        `SELECT k.id, k.paket, k.steg, k.betalt, k.live_sedan, ${AVTAL('belopp')} AS avtal_belopp, ${AVTAL('manadsavgift')} AS avtal_manad
         FROM kunder k WHERE k.auto = 1 AND k.epost IS NOT NULL AND k.epost != '' AND k.steg IN ('aktiv', 'live')`,
      )
      .all()
  ).results;
  const forstaIManaden = `${idag.slice(0, 8)}01`;

  for (const k of kunder) {
    const testveckanSlut = k.live_sedan ? plusDagar(todayStockholm(new Date(k.live_sedan)), TESTDAGAR) : null;
    if (testveckanSlut && idag >= testveckanSlut && k.betalt !== 'ja' && k.avtal_belopp > 0) {
      const rader = [{ text: `Hemsida, paketet ${k.paket} (engångspris enligt avtalet)`, belopp: k.avtal_belopp }];
      if (await skapaFaktura(db, { kundId: k.id, typ: 'start', period: 'start', rader, test }, now)) skapade += 1;
    }
    const manad = k.avtal_manad ?? standardPris(k.paket).manadsavgift;
    const aktiv = k.steg === 'aktiv' || (test && k.steg === 'live' && ['Bas', 'Premium'].includes(k.paket));
    if (aktiv && manad > 0 && k.live_sedan && todayStockholm(new Date(k.live_sedan)) < forstaIManaden) {
      const period = idag.slice(0, 7);
      const namn = `${MANADER[Number(period.slice(5)) - 1]} ${period.slice(0, 4)}`;
      const rader = [{ text: `Månadsavgift ${namn}, paketet ${k.paket}`, belopp: manad }];
      if (await skapaFaktura(db, { kundId: k.id, typ: 'manad', period, rader, test }, now)) skapade += 1;
    }
  }
  return skapade;
}

// YYYY-MM-DD plus n kalenderdagar.
function plusDagar(datum, n) {
  const d = new Date(`${datum}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
