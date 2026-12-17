// Fakturan och avtalet som PDF (se pdf.js). Nordvys postadress, bankkonto och Swish-nummer är Secrets
// (FAKTURA_ADRESS med "|" mellan raderna, FAKTURA_KONTO, FAKTURA_SWISH), så att de aldrig står i det publika repot.
import { pdf, textSidor, bredd } from './pdf.js';
import { fakturaNr, hamtaFaktura } from './fakturor.js';
import { fel } from './util.js';

// Intl skriver minus som U+2212, som inte finns i WinAnsi. Skriv ett vanligt bindestreck i stället.
const kr = (n) => `${n < 0 ? '-' : ''}${new Intl.NumberFormat('sv-SE').format(Math.abs(n))} kr`;
const HOGER = 539;

export function saljare(env) {
  const saknas = ['FAKTURA_ADRESS', 'FAKTURA_KONTO', 'FAKTURA_SWISH'].filter((k) => !String(env[k] || '').trim());
  if (saknas.length) throw new Error(`Fakturauppgifter saknas: ${saknas.join(', ')}`);
  return {
    adress: String(env.FAKTURA_ADRESS).split('|').map((s) => s.trim()).filter(Boolean),
    konto: String(env.FAKTURA_KONTO).trim(),
    swish: String(env.FAKTURA_SWISH).trim(),
  };
}

export function fakturaPdf(f, env) {
  const betald = f.status === 'betald';
  const s = f.test ? {adress:['Testläge'],konto:'Test',swish:'Test'} : betald
    ? {adress:String(env.FAKTURA_ADRESS || '').split('|')} : saljare(env);
  const nr = fakturaNr(f);
  const kredit = f.typ === 'kredit';
  const o = [];
  const text = (x, y, t, storlek = 10, fet = false) => o.push({ t: 'text', x, y, text: t, storlek, fet });
  const hoger = (y, t, storlek = 10, fet = false) => text(HOGER - bredd(t, storlek, fet), y, t, storlek, fet);
  const linje = (y) => o.push({ t: 'linje', x1: 56, y1: y, x2: HOGER, y2: y });

  text(56, 780, 'Nordvy UF', 20, true);
  s.adress.forEach((r, i) => text(56, 762 - i * 12, r, 9));
  hoger(780, kredit ? 'KREDITFAKTURA' : 'FAKTURA', 16, true);
  let y = 752;
  const fakta = [['Fakturanummer', nr], ['Fakturadatum', f.datum]];
  if (betald) fakta.push(['Betald',f.betald_datum]);
  else if (!kredit) fakta.push(['Förfallodag', f.forfallo]);
  for (const [etikett, varde] of fakta) {
    text(380, y, etikett, 9);
    hoger(y, varde, 9, true);
    y -= 13;
  }
  if (f.test) text(56, 705, 'TESTFAKTURA – ska inte betalas', 12, true);

  y = 680;
  text(56, y, 'Faktura till', 9, true);
  const kund = [f.kund_namn, f.kund_kontakt, ...String(f.kund_adress || '').split(/\r?\n/), f.kund_epost].map((r) => String(r || '').trim()).filter(Boolean);
  for (const r of kund) {
    y -= 13;
    text(56, y, r, 10);
  }

  y = Math.min(y - 36, 570);
  text(56, y, 'Beskrivning', 9, true);
  hoger(y, 'Belopp', 9, true);
  y -= 6;
  linje(y);
  for (const r of f.rader) {
    y -= 16;
    text(56, y, r.text, 10);
    hoger(y, kr(r.belopp), 10);
  }
  y -= 10;
  linje(y);
  y -= 18;
  text(56, y, kredit ? 'Summa' : betald ? 'Betalt' : 'Att betala', 11, true);
  hoger(y, kr(f.belopp), 11, true);

  y -= 40;
  if (betald) {
    text(56,y,'BETALD   /   Kvar att betala 0 kr. Spara fakturan som underlag.',11,true);
  } else if (kredit) {
    text(56, y, `Krediterar faktura ${f.krediterar_nr}. Du behöver inte betala något.`, 10);
  } else {
    text(56, y, 'Betalning', 10, true);
    for (const r of [`Bankkonto: ${s.konto}`, `Swish: ${s.swish}`, `Ange ${nr} som meddelande när du betalar.`]) {
      y -= 14;
      text(56, y, r, 10);
    }
  }
  text(56, 72, 'Ej momsregistrerat (UF-företag). Nordvy UF är ett UF-företag inom Ung Företagsamhet.', 8);
  text(56, 60, 'Frågor om fakturan? Svara på mejlet, eller skriv till Nordvyuf@gmail.com.', 8);
  return pdf([o], { titel: `${kredit ? 'Kreditfaktura' : 'Faktura'} ${nr}` });
}

const svTid = (iso) => {
  const d = new Date(iso);
  const datum = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
  const tid = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' }).format(d);
  return `${datum} kl. ${tid}`;
};

export function avtalPdf(a) {
  const text = `${a.text}\n\nGodkänt digitalt av ${a.godkand_namn} den ${svTid(a.godkand_tid)}.`;
  return pdf(textSidor(text), { titel: `Avtal om hemsida – ${a.foretag}` });
}

// Visar fakturan i webbläsaren (Ekonomi → PDF).
export async function fakturaPdfSvar(db, env, id) {
  const f = await hamtaFaktura(db, id);
  if (!f) return fel('Fakturan finns inte.', 404);
  try {
    return new Response(fakturaPdf(f, env), { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${f.nr}.pdf"` } });
  } catch (e) {
    return fel(e.message, 409);
  }
}
