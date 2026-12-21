// Automatisk poäng för leads (0–10), enligt säljplanen 21/12: vem ska vi ringa först?
// Används bara när ingen har satt en poäng själv. En poäng som någon har skrivit in skrivs aldrig över.
//
//   +2  ort i Skåne (vi säljer lokalt och kan träffas)
//   +2  telefonnummer (vi ringer, vi mejlar inte kallt)
//   +3  bransch som tar emot bokningar (passar Premium)
//   +3  ingen egen hemsida, bara sociala medier eller inget alls
//       (+2 om webbkollen säger att sidan är gammal eller inte fungerar i mobilen)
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
  let p = 0;
  if (skane(lead.ort)) p += 2;
  if ((lead.telefon || '').replace(/\D/g, '').length >= 6) p += 2;
  if (BOKNING.test((lead.bransch || '').toLowerCase())) p += 3;
  const koll = ((lead.anteckning || '').match(/^Webbkoll · ([^\n]+)/m)?.[1] || '').toLowerCase();
  if (/ingen/.test(koll) || !egenSida(lead.webb_social)) p += 3;
  else if (/gammal|föråldr|mobil|trasig|fungerar inte|långsam/.test(koll)) p += 2;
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
