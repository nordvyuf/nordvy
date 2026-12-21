// Automatisk poäng för leads (0–10), enligt säljplanen 21/12: vem ska vi ringa först?
// Fylls i automatiskt för leads utan poäng. En manuell poäng skrivs inte över, utom vid en omräkning (raknaOmPoang).
//
//   +2  ort i Skåne (vi säljer lokalt och kan träffas)
//   +2  telefonnummer (vi ringer, vi mejlar inte kallt)
//   +3  bransch som tar emot bokningar (passar Premium)
//   +3  ingen egen hemsida, bara sociala medier eller inget alls
//       (Webbkoll-raden i anteckningen går först: +2 gammal sida, +1 osäker, 0 egen sida, allt 0 vid "Pausa")
//
// Högst 10. 8 eller mer: ring den här veckan.

const SKANE = [
  'skåne', 'malmö', 'lund', 'helsingborg', 'kristianstad', 'landskrona', 'trelleborg', 'ystad', 'ängelholm', 'hässleholm',
  'eslöv', 'höganäs', 'skurup', 'simrishamn', 'tomelilla', 'sjöbo', 'hörby', 'höör', 'staffanstorp', 'lomma', 'burlöv',
  'arlöv', 'vellinge', 'svedala', 'kävlinge', 'bjuv', 'åstorp', 'klippan', 'perstorp', 'svalöv', 'båstad', 'örkelljunga',
  'osby', 'broby', 'bromölla', 'åhus', 'bjärred', 'löddeköpinge', 'furulund', 'höllviken', 'skanör', 'falsterbo', 'dalby',
  'veberöd', 'södra sandby', 'genarp', 'limhamn', 'oxie', 'hyllie', 'bunkeflostrand', 'tygelsjö', 'råå', 'mölle', 'torekov',
  'kivik', 'brösarp', 'anderslöv', 'rydsgård', 'teckomatorp', 'billesholm', 'ekeby', 'tollarp', 'vinslöv', 'tyringe',
  'knislinge', 'glimåkra', 'hjärup', 'åkarp', 'löberöd', 'blentarp', 'sövde', 'svalöv', 'marieholm', 'kågeröd',
  'viken', 'jonstorp', 'arild', 'påarp', 'mörarp', 'ödåkra', 'kattarp', 'vejbystrand', 'förslöv', 'grevie', 'vallåkra',
];

const BOKNING = /fris|salong|barber|nag|nail|skönhet|hudvård|hudterap|fransar|brynen|massage|spa|bastu|sauna|boende|b&b|bed and breakfast|hotell|vandrarhem|stug|camping|glamping|kafé|café|cafe|restaurang|bistro|träning|gym|personlig tränare|\bpt\b|yoga|pilates|dans|tatuer|fotograf|däck|bilverkstad|verkstad|cykel|hundfris|hundtrim|hunddagis|veterinär|tandläk|fysio|kiropraktor|naprapat|osteopat|fotvård|golf|ridskol|ridning|kurs|catering|uthyrning/;

const SOCIAL = /instagram|facebook|fb\.com|tiktok|bokadirekt|google\.|goo\.gl|g\.page|linkedin|hitta\.se|eniro|allabolag/;

export function skane(ort) {
  const o = (ort || '').toLowerCase().trim();
  if (!o) return false;
  return SKANE.some((s) => o === s || o.startsWith(`${s} `) || o.startsWith(`${s},`) || o.includes(s));
}

function egenSida(webb) {
  const delar = (webb || '').toLowerCase().split(/[\s,;|]+/).filter((d) => /\.[a-z]{2,}/.test(d));
  return delar.some((d) => !SOCIAL.test(d));
}

export function autoPoang(lead) {
  const anteckning = lead.anteckning || '';
  const koll = (anteckning.match(/^Webbkoll · ([^\n]+)/m)?.[1] || '').toLowerCase();
  // Webbkollen säger att verksamheten kanske har lagt ner: ring inte.
  if (/pausa/.test(koll)) return 0;
  let p = 0;
  if (skane(lead.ort)) p += 2;
  if ((lead.telefon || '').replace(/\D/g, '').length >= 6) p += 2;
  if (BOKNING.test((lead.bransch || '').toLowerCase())) p += 3;
  if (koll) {
    if (/ingen|bara profil|utan färdig/.test(koll)) p += 3;
    else if (/gammal|föråldr|mobil|trasig|fungerar inte|långsam/.test(koll)) p += 2;
    else if (/osäker/.test(koll)) p += 1;
    // "Egen hemsida hittad" och liknande: +0.
  } else if (/hemsida i dag: ingen/i.test(anteckning)) p += 3;
  else if (!egenSida(lead.webb_social)) p += 3;
  return Math.min(p, 10);
}

// Fyller i poäng för alla leads som saknar en. Körs var 30:e minut och efter en import.
export async function fyllPoang(db) {
  if (!db) return 0;
  const { results } = await db
    .prepare("SELECT id, ort, telefon, bransch, webb_social, anteckning FROM leads WHERE poang IS NULL AND status NOT IN ('kund','nej_tack','inte_aktuell') LIMIT 2000")
    .all();
  if (!results.length) return 0;
  const stmt = db.prepare('UPDATE leads SET poang = ? WHERE id = ? AND poang IS NULL');
  for (let i = 0; i < results.length; i += 100) {
    await db.batch(results.slice(i, i + 100).map((l) => stmt.bind(autoPoang(l), l.id)));
  }
  return results.length;
}

// Räknar om poängen för alla leads som inte är kund, nej tack eller inte aktuella (POST /api/admin/leads/poang).
// Skriver över tidigare poäng. Returnerar antal ändrade.
export async function raknaOmPoang(db) {
  const { results } = await db
    .prepare("SELECT id, ort, telefon, bransch, webb_social, anteckning, poang FROM leads WHERE status NOT IN ('kund','nej_tack','inte_aktuell')")
    .all();
  const andra = results.map((l) => [autoPoang(l), l]).filter(([p, l]) => p !== l.poang);
  const stmt = db.prepare('UPDATE leads SET poang = ? WHERE id = ?');
  for (let i = 0; i < andra.length; i += 100) await db.batch(andra.slice(i, i + 100).map(([p, l]) => stmt.bind(p, l.id)));
  return andra.length;
}
