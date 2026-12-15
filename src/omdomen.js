// Omdömen om Nordvy på startsidan: godkännandekön i D1 och det publika API:t.
//
//   POST /api/review (site "nordvy")  sparas som 'vantar' i D1-tabellen omdomen och mejlas som förut.
//   GET  /api/omdomen?site=nordvy     godkända omdömen från D1 plus raderna i /kund/nordvy/omdomen.json.
//   Cron en gång per dygn             hämtar Nordvys omdömen från Google, om GOOGLE_PLACES_KEY och
//                                     GOOGLE_PLACE_ID finns. De hamnar också som 'vantar'.
//
// Inget visas förrän någon i teamet har tryckt Godkänn på adminsidan (/admin/omdomen).
// Saknas databasen (förhandsvisningar, lokalt utan D1) eller tabellen (innan migrationen har körts)
// fungerar allt som förut: bara mejl, och API:t visar bara JSON-filens rader. Besökaren ser aldrig ett fel.
// Kundsidorna (Premium) berörs inte: de läser sina egna omdomen.json som förut.

// Sajter som har godkännandekön. Bara Nordvys egen startsida.
export const KO_SITES = ['nordvy'];
const MAX_VISADE = 60;
const PLACES_URL = 'https://places.googleapis.com/v1/places/';
const GOOGLE_DAG = 'google_omdomen_dag';

const nowIso = () => new Date().toISOString();
const dagSv = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' });

// Sparar ett omdöme från formuläret som 'vantar'. Ger true om det sparades. Kastar aldrig.
export async function saveReview(env, review, datum) {
  if (!env.ADMIN_DB || !KO_SITES.includes(review.site)) return false;
  try {
    await env.ADMIN_DB.prepare("INSERT INTO omdomen (site, namn, betyg, text, datum, kalla, status, skapad) VALUES (?, ?, ?, ?, ?, 'formular', 'vantar', ?)")
      .bind(review.site, review.name, review.rating, review.text, datum, nowIso())
      .run();
    return true;
  } catch (error) {
    // Till exempel innan migrationen 0003 har körts. Mejlet skickas ändå.
    console.warn('omdomen: kunde inte spara i D1', String(error?.message || error).slice(0, 200));
    return false;
  }
}

function googleLink(value) {
  try {
    const u = new URL(String(value || ''));
    return u.protocol === 'https:' && /(^|\.)google\.[a-z.]+$/.test(u.hostname) ? u.href : '';
  } catch {
    return '';
  }
}

// Bara fälten som ska synas på sidan.
function publicRow(r) {
  const betyg = Number(r?.betyg);
  if (typeof r?.namn !== 'string' || typeof r?.text !== 'string' || !Number.isInteger(betyg) || betyg < 1 || betyg > 5) return null;
  const row = { namn: r.namn.slice(0, 40), betyg, text: r.text.slice(0, 600), datum: typeof r.datum === 'string' ? r.datum.slice(0, 10) : '' };
  if (r.kalla === 'google') {
    row.kalla = 'google';
    const lank = googleLink(r.lank ?? r.kalla_url);
    if (lank) row.lank = lank;
  }
  return row;
}

const samma = (r) => `${r.betyg}|${r.text.toLowerCase().replace(/\s+/g, ' ').trim()}`;

async function fileReviews(env, origin, site) {
  try {
    const res = await env.ASSETS.fetch(new Request(new URL(`/kund/${site}/omdomen.json`, origin)));
    if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) return [];
    const data = await res.json();
    return Array.isArray(data?.reviews) ? data.reviews : [];
  } catch {
    return [];
  }
}

async function approvedReviews(env, site) {
  if (!env.ADMIN_DB) return [];
  try {
    const { results } = await env.ADMIN_DB.prepare("SELECT namn, betyg, text, datum, kalla, kalla_url FROM omdomen WHERE site = ? AND status = 'godkand' ORDER BY datum DESC, id DESC LIMIT ?")
      .bind(site, MAX_VISADE)
      .all();
    return results || [];
  } catch (error) {
    console.warn('omdomen: kunde inte läsa D1', String(error?.message || error).slice(0, 200));
    return [];
  }
}

// Svaret för GET /api/omdomen. Ger { status, data }.
export async function publicReviews(env, origin, site) {
  if (!KO_SITES.includes(site)) return { status: 404, data: { reviews: [] } };
  const seen = new Set();
  const reviews = [];
  // JSON-filen först, så att ett omdöme som finns på båda ställena bara visas en gång.
  for (const raw of [...(await fileReviews(env, origin, site)), ...(await approvedReviews(env, site))]) {
    const row = publicRow(raw);
    if (!row || seen.has(samma(row))) continue;
    seen.add(samma(row));
    reviews.push(row);
  }
  reviews.sort((a, b) => b.datum.localeCompare(a.datum));
  const data = { reviews: reviews.slice(0, MAX_VISADE) };
  // Googles villkor: tala om hur omdömena sorteras och väljs ut när omdömen från Google Maps visas.
  if (data.reviews.some((r) => r.lank)) data.notis = 'Nyast först. Vi läser varje omdöme, även de från Google Maps, innan det visas här.';
  return { status: 200, data };
}

// Hämtar Nordvys omdömen från Google Places API (New) högst en gång per dygn och lägger nya i kön.
// Avstängt tills Måns har lagt in GOOGLE_PLACES_KEY (secret) och GOOGLE_PLACE_ID (var), se docs/admin.md.
// Utan dem gör funktionen ingenting och skriver inget i loggen.
export async function hamtaGoogle(env, now = new Date(), fetchImpl = fetch) {
  const key = String(env.GOOGLE_PLACES_KEY || '').trim();
  const place = String(env.GOOGLE_PLACE_ID || '').trim();
  const db = env.ADMIN_DB;
  if (!key || !place || !db) return { ok: false, av: true };
  const idag = dagSv(now);
  try {
    if ((await db.prepare('SELECT varde FROM installningar WHERE nyckel = ?').bind(GOOGLE_DAG).first('varde')) === idag) return { ok: true, redan: true };
    // Sätts före anropet: går något fel försöker vi i morgon, inte var 30:e minut.
    await db.prepare('INSERT INTO installningar (nyckel, varde) VALUES (?, ?) ON CONFLICT(nyckel) DO UPDATE SET varde = excluded.varde').bind(GOOGLE_DAG, idag).run();
  } catch (error) {
    console.warn('google-omdömen: D1 saknar tabellerna', String(error?.message || error).slice(0, 200));
    return { ok: false };
  }
  if (!/^[A-Za-z0-9_-]{10,300}$/.test(place)) {
    console.warn('google-omdömen: GOOGLE_PLACE_ID ser fel ut');
    return { ok: false };
  }
  let data;
  try {
    const res = await fetchImpl(`${PLACES_URL}${place}?languageCode=sv`, {
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'reviews,rating,userRatingCount' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.warn('google-omdömen: Google svarade', res.status);
      return { ok: false, status: res.status };
    }
    data = await res.json();
  } catch (error) {
    console.warn('google-omdömen: kunde inte hämta', String(error?.message || error).slice(0, 200));
    return { ok: false };
  }
  for (const g of Array.isArray(data?.reviews) ? data.reviews : []) {
    const id = typeof g?.name === 'string' ? g.name.slice(0, 300) : '';
    const betyg = Number(g?.rating);
    // Originaltexten, inte Googles översättning.
    const text = String(g?.originalText?.text || g?.text?.text || '').replace(/\s+/g, ' ').trim().slice(0, 600);
    const namn = String(g?.authorAttribution?.displayName || '').trim().slice(0, 40);
    const datum = /^\d{4}-\d{2}-\d{2}/.test(g?.publishTime || '') ? g.publishTime.slice(0, 10) : idag;
    // Ett betyg utan text visas inte (sidan visar bara omdömen med text).
    if (!id || !namn || !text || !Number.isInteger(betyg) || betyg < 1 || betyg > 5) continue;
    await db
      .prepare(
        `INSERT INTO omdomen (site, namn, betyg, text, datum, kalla, kalla_id, kalla_url, status, skapad)
         VALUES ('nordvy', ?, ?, ?, ?, 'google', ?, ?, 'vantar', ?)
         ON CONFLICT(kalla_id) DO UPDATE SET
           status = CASE WHEN omdomen.text = excluded.text AND omdomen.betyg = excluded.betyg THEN omdomen.status ELSE 'vantar' END,
           namn = excluded.namn, betyg = excluded.betyg, text = excluded.text, datum = excluded.datum, kalla_url = excluded.kalla_url`,
      )
      .bind(namn, betyg, text, datum, id, googleLink(g?.googleMapsUri) || null, nowIso())
      .run();
  }
  return { ok: true, antal: Array.isArray(data?.reviews) ? data.reviews.length : 0 };
}
