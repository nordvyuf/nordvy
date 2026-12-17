// Boendemodulen (kundflödet steg 7): lediga nätter och priser från Smoobu, till kalendern på kundsidan
// (public/assets/kund/boende.js).
//   GET /api/kund/boende?sida=<mapp>&lagenhet=<Smoobus id>&fran=ÅÅÅÅ-MM-DD&till=ÅÅÅÅ-MM-DD
// Kundens Smoobu-nyckel är en Secret per kundsida: SMOOBU_API_KEY_<MAPP> (versaler, bindestreck blir _), till exempel
// SMOOBU_API_KEY_GAMLAMEJERIET. Kunden skapar den själv i Smoobu (Inställningar → API-nycklar) och ger den till Måns,
// som lägger in den. Nyckeln lämnar aldrig servern. Svaret cachas i 15 minuter, så att Smoobu inte frågas vid varje besök.
// Smoobus API: https://docs.smoobu.com/#get-rates
const SIDA = /^[a-z0-9-]{1,40}$/;
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAGAR = 120;
const CACHE_S = 900;

const svar = (data, status = 200, cache = false) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache ? `public, max-age=${CACHE_S}` : 'no-store' } });

export const nyckelNamn = (sida) => `SMOOBU_API_KEY_${sida.toUpperCase().replace(/-/g, '_')}`;

export async function hamtaBoende(env, url, fetchImpl = fetch, cache = globalThis.caches?.default) {
  const p = url.searchParams;
  const sida = p.get('sida') || '';
  const lagenhet = p.get('lagenhet') || '';
  const fran = p.get('fran') || '';
  const till = p.get('till') || '';
  if (!SIDA.test(sida) || !/^\d{1,12}$/.test(lagenhet) || !DATUM.test(fran) || !DATUM.test(till)) return svar({ ok: false, error: 'invalid_request' }, 400);
  const dagar = (Date.parse(till) - Date.parse(fran)) / 86_400_000;
  if (!(dagar >= 0 && dagar <= MAX_DAGAR)) return svar({ ok: false, error: 'invalid_range' }, 400);
  const nyckel = env[nyckelNamn(sida)];
  if (!nyckel) return svar({ ok: false, error: 'not_configured' }, 404);

  const cacheKey = new Request(`https://boende.cache/${sida}/${lagenhet}/${fran}/${till}`);
  const sparad = cache ? await cache.match(cacheKey).catch(() => null) : null;
  if (sparad) return sparad;

  let data;
  try {
    const q = new URLSearchParams({ start_date: fran, end_date: till });
    q.append('apartments[]', lagenhet);
    const res = await fetchImpl(`https://login.smoobu.com/api/rates?${q}`, { headers: { 'Api-Key': nyckel, 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Smoobu svarade ${res.status}`);
    data = await res.json();
  } catch (error) {
    console.error('boende: smoobu', error?.message || error);
    return svar({ ok: false, error: 'upstream' }, 502);
  }
  const rader = data?.data?.[lagenhet] || {};
  const ut = Object.keys(rader)
    .filter((d) => DATUM.test(d))
    .sort()
    .map((d) => {
      const r = rader[d] || {};
      const pris = Number(r.price);
      return { datum: d, ledig: r.available === 1 || r.available === true, pris: Number.isFinite(pris) && pris > 0 ? pris : null, minNatter: Number(r.min_length_of_stay) || 1 };
    });
  const res = svar({ ok: true, dagar: ut }, 200, true);
  if (cache) await cache.put(cacheKey, res.clone()).catch(() => {});
  return res;
}
