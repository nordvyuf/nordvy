// Kunder att följa upp, till Översikt → Att göra. Räknas fram ur kundens steg, inget lagras.
// Behövs när de automatiska mejlen och fakturorna är av: då påminner annars ingen.
// "Vänta en vecka" sätter nasta_datum framåt, och då är kunden tyst till dess. Ett godkänt avtal visas alltid.
import { todayStockholm, addDays } from './util.js';
import { renderMall, mallVarden } from './mallar.js';
import { dagarSedan } from './regler.js';
import { TESTDAGAR } from './fakturor-auto.js';
import { standardPris } from './avtal-text.js';

// En vecka respektive fyra dagar: efter de automatiska påminnelserna (dag 3), så att det blir dags att ringa.
export const MATERIAL_DAGAR = 7;
export const AVTAL_DAGAR = 4;

const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;

function mejl(k, mall) {
  if (!k.epost) return null;
  try {
    return { till: k.epost, ...renderMall(mall, mallVarden(k)) };
  } catch {
    return null; // en platshållare saknar värde: visa raden utan färdigt mejl
  }
}

export function kundLage(k, now) {
  const idag = todayStockholm(now);
  if (k.steg === 'avslutad') return null;
  if (k.steg === 'avtal_godkänt') return { typ: 'godkant', text: `${k.godkand_namn || 'Kunden'} har godkänt avtalet. Bygg klart sidan och byt steg på kunden.` };
  if (k.nasta_datum && k.nasta_datum > idag) return null;
  if (k.nasta_datum && k.nasta_steg) return { typ: 'planerat', text: k.nasta_steg };

  const dagar = k.steg_sedan ? dagarSedan(k.steg_sedan, now) : 0;
  if (k.steg === 'väntar_material' && dagar >= MATERIAL_DAGAR) {
    return { typ: 'material', text: `Vi har väntat på material i ${dagar} dagar. ${k.saknas ? `Saknas: ${k.saknas}` : 'Ring och fråga vad som är kvar.'}`, mejl: mejl(k, 'paminn-material') };
  }
  if (k.steg === 'avtal_skickat' && dagar >= AVTAL_DAGAR) {
    return { typ: 'avtal', text: `Har inte godkänt avtalet. Det skickades för ${dagar} dagar sedan. Ring och fråga om något är oklart.`, mejl: mejl(k, 'paminn-avtal') };
  }
  if (['live', 'aktiv'].includes(k.steg)) {
    const start = k.live_sedan || k.steg_sedan;
    const slut = start ? addDays(todayStockholm(new Date(start)), TESTDAGAR) : null;
    const std = standardPris(k.paket);
    const belopp = k.avtal_belopp ?? k.belopp ?? std.belopp;
    if (slut && slut <= idag && k.betalt !== 'ja' && belopp > 0 && !k.engangsfakturor) {
      return { typ: 'faktura', text: k.betalt === 'delvis' ? 'Testveckan är slut och resten är inte fakturerat. Skapa fakturan.' : `Testveckan är slut. Skapa fakturan på ${kr(belopp)}.` };
    }
    const manad = k.avtal_manad ?? std.manadsavgift;
    if (slut && manad > 0 && slut <= `${idag.slice(0, 8)}01` && !k.fakturor_manad) return { typ: 'faktura', text: `Månadsavgiften på ${kr(manad)} är inte fakturerad den här månaden.` };
  }
  if (k.nasta_datum) return { typ: 'planerat', text: 'Datumet ni satte på kunden är här. Bestäm nästa steg.' };
  return null;
}

export async function kunderAttGora(db, who, now = new Date()) {
  const avtal = (kol, status) => `(SELECT a.${kol} FROM avtal a WHERE a.kund_id = k.id AND a.status = '${status}' ORDER BY a.id DESC LIMIT 1)`;
  const riktig = "f.kund_id = k.id AND f.test = 0 AND f.typ != 'kredit' AND f.status != 'krediterad'";
  const { results } = await db
    .prepare(
      `SELECT k.*, ${avtal('token', 'skickat')} AS avtal_token, ${avtal('godkand_namn', 'godkänt')} AS godkand_namn,
         ${avtal('belopp', 'godkänt')} AS avtal_belopp, ${avtal('manadsavgift', 'godkänt')} AS avtal_manad,
         (SELECT COUNT(*) FROM fakturor f WHERE ${riktig} AND f.typ != 'manad') AS engangsfakturor,
         (SELECT COUNT(*) FROM fakturor f WHERE ${riktig} AND substr(f.datum, 1, 7) = ?) AS fakturor_manad
       FROM kunder k WHERE k.steg != 'avslutad' ORDER BY CASE WHEN k.steg = 'avtal_godkänt' THEN 0 ELSE 1 END, CASE WHEN k.ansvarig = ? THEN 0 ELSE 1 END, k.steg_sedan, k.id`,
    )
    .bind(todayStockholm(now).slice(0, 7), who.namn)
    .all();
  return results.flatMap((k) => {
    const lage = kundLage(k, now);
    return lage ? [{ id: k.id, namn: k.namn, ansvarig: k.ansvarig || null, epost_saknas: !k.epost, mejl: null, ...lage }] : [];
  });
}
