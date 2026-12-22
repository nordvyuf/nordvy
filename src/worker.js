// Nordvy – Cloudflare Worker.
// Serverar sajten i /public och några små API:er:
//   POST /api/interview/turn    ett steg i självintervjun (Workers AI)
//   POST /api/interview/draft   textförslag till utkastet (Workers AI)
//   POST /api/interview/finish  mejlar underlaget till Nordvy, med logga, bilder och byggunderlag (JSON) som bilagor
//   POST /api/interview/transcribe  mikrofonknappen: tal till text (Whisper på Workers AI)
//   POST /api/contact           mejlar kontaktformuläret till Nordvy
//   POST /api/review            mejlar ett omdöme från en besökare till Nordvy (visas först när kunden godkänt).
//                               Omdömen om Nordvy sparas också i adminsidans kö (src/omdomen.js).
//   POST /api/kund/statistik och /api/kund/formular   kundsidornas Premium-moduler (src/kundsida-api.js)
//   GET  /api/kund/boende       lediga nätter och priser från kundens Smoobu (src/boende.js)
//   GET  /api/omdomen?site=nordvy   godkända omdömen om Nordvy, till startsidan (src/omdomen.js)
//   /api/matochmatt/…           Mät & Mätt UF: konton, inloggning och online-kokboken (se src/matochmatt.js)
//   /admin/ och /api/admin/…    Nordvys interna adminsida, bara på nordvyuf.se bakom Cloudflare Access (se src/admin/ och docs/admin.md)

import { interviewTurn, draftCopy, packageFor, buildSpec, transcribe } from './interview.js';
import { readReview, reviewMail } from './reviews.js';
import { saveReview, publicReviews, hamtaGoogle } from './omdomen.js';
import { handleMatochmatt } from './matochmatt.js';
import { handleAdmin } from './admin/index.js';
import { isAdminPath } from './admin/auth.js';
import { runStatusCheck } from './admin/statuskoll.js';
import { gallra, gallraKunder } from './admin/gallring.js';
import { korRegler } from './admin/regler.js';
import { fyllPoang } from './admin/poang.js';
import { skapaKundFranIntervju } from './admin/kunder.js';
import { handleAvtalSida } from './avtal-sida.js';
import { raknaStatistik, skickaFormular } from './kundsida-api.js';
import { hamtaBoende } from './boende.js';
import {
  PACKAGES,
  cleanText,
  cleanBrief,
  cleanIssues,
  cleanLog,
  missing,
  coreDone,
  briefToText,
  logToText,
  mailParts,
  slugify,
} from '../public/assets/shared/brief.js';

const MAX_BODY = 40_000;
// Underlaget med logga och bilder (förminskade i webbläsaren) och en inspelning till mikrofonknappen.
const FINISH_BODY = 9_000_000;
const AUDIO_BODY = 4_000_000;
// Logga och bilder som följer med underlaget. Gränserna ryms i ett Gmail-mejl (25 MB) med god marginal.
export const FILE_RULES = { max: 11, each: 2_800_000, total: 8_500_000, types: ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'] };
// Så långt får ett mejl med intervjuunderlaget vara. Google-skriptet kapar vid 20 000 tecken.
const MAIL_CHARS = 19_000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Gäller Nordvys egna sidor. Demosidorna under /demo/ har egna inbäddade stilar och skript.
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://app.cal.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://app.cal.com https://cal.com",
  // OpenStreetMap för kartan på kundsidor (Bas och Premium). Gratis och utan konto.
  "frame-src 'self' https://app.cal.com https://cal.com https://www.openstreetmap.org",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "object-src 'none'",
].join('; ');

function secure(response, { csp = false, mic = false } = {}) {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Mikrofonen får bara användas av självintervjun (mikrofonknappen), och bara på vår egen sida.
  headers.set('Permissions-Policy', `camera=(), microphone=(${mic ? 'self' : ''}), geolocation=()`);
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  if (csp) headers.set('Content-Security-Policy', CSP);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function json(data, status = 200) {
  return secure(
    new Response(JSON.stringify(data), {
      status,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    }),
  );
}

function siteOrigin(request, env) {
  const fixed = String(env.SITE_URL || '').replace(/\/+$/, '');
  return /^https:\/\/[a-z0-9.-]+$/i.test(fixed) ? fixed : new URL(request.url).origin;
}

async function readJson(request, max = MAX_BODY) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > max) return null;
  const text = await request.text();
  if (text.length > max) return null;
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

async function limited(request, env, bucket) {
  if (!env.RATE_LIMITER) return false;
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  try {
    const { success } = await env.RATE_LIMITER.limit({ key: `${bucket}:${ip}` });
    return !success;
  } catch {
    return false;
  }
}

// Skickar ett mejl till Nordvys Gmail via Google Apps Script (se README).
async function sendMail(env, payload) {
  const endpoint = String(env.CONTACT_ENDPOINT || '');
  if (!endpoint.startsWith('https://script.google.com/')) return { ok: false, error: 'not_configured' };
  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, website: '' }),
      redirect: 'follow',
    });
    const result = await upstream.json().catch(() => null);
    return upstream.ok && result?.ok ? { ok: true } : { ok: false, error: result?.error || 'send_failed' };
  } catch {
    return { ok: false, error: 'send_failed' };
  }
}

function readContact(input) {
  return {
    name: cleanText(input?.name, 100).replace(/\s+/g, ' '),
    email: cleanText(input?.email, 254),
    phone: cleanText(input?.phone, 40),
  };
}

async function handleContact(request, env) {
  const input = await readJson(request);
  if (!input) return json({ ok: false, error: 'invalid_request' }, 400);
  if (cleanText(input.website, 200)) return json({ ok: true }); // dolt fält som bara robotar fyller i
  const contact = readContact(input);
  if (!contact.name || !EMAIL.test(contact.email)) return json({ ok: false, error: 'invalid_request' }, 400);
  const result = await sendMail(env, {
    ...contact,
    company: cleanText(input.company, 120).replace(/\s+/g, ' '),
    package: cleanText(input.package, 40),
    message: cleanText(input.message, 1900),
  });
  return json(result, result.ok ? 200 : result.error === 'not_configured' ? 503 : 502);
}

// Bara kunder som har en omdomen.json i sin mapp tar emot omdömen. Det är så en kund "slår på" funktionen.
async function reviewsEnabled(env, url, site) {
  try {
    const probe = await env.ASSETS.fetch(new Request(new URL(`/kund/${site}/omdomen.json`, url.origin)));
    return probe.ok && (probe.headers.get('content-type') || '').includes('json');
  } catch {
    return false;
  }
}

async function handleReview(request, env, url) {
  const input = await readJson(request);
  if (!input) return json({ ok: false, error: 'invalid_request' }, 400);
  if (cleanText(input.website, 200)) return json({ ok: true }); // dolt fält som bara robotar fyller i
  const parsed = readReview(input);
  if (!parsed.ok) return json({ ok: false, error: parsed.error }, 400);
  if (!(await reviewsEnabled(env, url, parsed.review.site))) return json({ ok: false, error: 'unknown_site' }, 404);
  const datum = new Date().toISOString().slice(0, 10);
  // Omdömen om Nordvy hamnar i adminsidans kö (finns databasen), och mejlet skickas som förut.
  const saved = await saveReview(env, parsed.review, datum);
  const result = await sendMail(env, reviewMail(parsed.review, datum, { ko: saved }));
  // Sparat i kön räcker: besökaren ska inte se ett fel för att mejlet inte gick iväg.
  if (saved && !result.ok) {
    console.warn('review: mejlet gick inte, men omdömet ligger i kön', result.error);
    return json({ ok: true });
  }
  return json(result, result.ok ? 200 : result.error === 'not_configured' ? 503 : 502);
}

// Kontrollerar filerna från webbläsaren: bara bilder, rimliga storlekar och giltig base64.
// En logga först, sedan bilderna. Ger { files, dropped }.
export function readFiles(raw) {
  const out = [];
  let dropped = 0;
  let total = 0;
  const list = Array.isArray(raw) ? raw : [];
  for (const f of list) {
    const kind = f?.kind === 'logo' ? 'logo' : 'photo';
    const type = String(f?.type || '');
    const data = String(f?.data || '');
    const okType = FILE_RULES.types.includes(type) && (type !== 'image/svg+xml' || kind === 'logo');
    const okData = data.length > 100 && data.length <= FILE_RULES.each && /^[A-Za-z0-9+/]+={0,2}$/.test(data);
    if (!okType || !okData || out.length >= FILE_RULES.max || total + data.length > FILE_RULES.total || (kind === 'logo' && out.some((x) => x.kind === 'logo'))) {
      dropped += 1;
      continue;
    }
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/svg+xml': 'svg' }[type];
    const base = cleanText(f?.name, 60).replace(/\.[a-z0-9]+$/i, '').replace(/[^a-zA-Z0-9åäöÅÄÖ_-]+/g, '-') || 'bild';
    out.push({ kind, type, data, name: `${kind === 'logo' ? 'logga' : `bild-${out.filter((x) => x.kind === 'photo').length + 1}`}-${base}.${ext}` });
    total += data.length;
  }
  out.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'logo' ? -1 : 1));
  return { files: out, dropped };
}

async function handleFinish(request, env) {
  const input = await readJson(request, FINISH_BODY);
  if (!input) return json({ ok: false, error: 'invalid_request' }, 400);
  const contact = readContact(input.contact);
  if (!contact.name || !EMAIL.test(contact.email)) return json({ ok: false, error: 'invalid_contact' }, 400);
  const brief = cleanBrief(input.brief);
  const issues = cleanIssues(input.issues);
  const left = missing(brief);
  // Ett ofullständigt underlag nekas aldrig. Kunden kan ha avslutat ("jag orkar inte mer") eller nått taket
  // för antal svar, och då är det värt mer att teamet får det som finns. Mejlet märks med vad som saknas.
  // Tidigare gav det felet "incomplete", och kunden såg "Det gick inte att skicka underlaget".
  if (left.length && !coreDone(brief)) console.warn('finish: ofullständigt underlag', JSON.stringify({ missing: left.length, partial: input.partial === true }));
  const pkg = packageFor(brief);
  const choice = ['uf', 'bas', 'premium', 'osaker'].includes(input.choice) ? input.choice : '';
  const { files, dropped } = readFiles(input.files);
  // Sa kunden att loggan eller bilderna laddades upp, men filerna kom inte med (till exempel efter
  // att sidan laddats om i en annan webbläsare)? Då behöver teamet be om dem.
  const fileIssues = [];
  if (/^laddade upp/i.test(brief.logga || '') && !files.some((f) => f.kind === 'logo')) fileIssues.push({ topic: 'logga', text: 'Kunden laddade upp en logga, men den kom inte med. Be om den.' });
  if (/^laddade upp/i.test(brief.bilder || '') && !files.some((f) => f.kind === 'photo')) fileIssues.push({ topic: 'bilder', text: 'Kunden laddade upp bilder, men de kom inte med. Be om dem.' });
  if (dropped) fileIssues.push({ topic: 'bilder', text: `${dropped} uppladdade filer kunde inte tas emot (fel format eller för stora).` });
  const allIssues = cleanIssues([...issues, ...fileIssues]);
  let spec;
  try {
    spec = await buildSpec(env, brief, { contact, choice, files, issues: allIssues });
  } catch (error) {
    console.error('finish: byggunderlaget misslyckades', String(error?.message || error).slice(0, 300));
    spec = { fel: 'Byggunderlaget kunde inte skapas. Se intervjun i mejlet.' };
  }
  const head = left.length ? `OBS: Intervjun är inte komplett (${left.length} punkter saknas).\n\n` : '';
  const attached = files.length ? `\n\nBIFOGADE FILER\n${files.map((f) => `- ${f.name}`).join('\n')}` : '';
  const text = `${head}${briefToText(brief, allIssues, contact, choice)}${attached}\n\nORDAGRANN CHATT\n${logToText(cleanLog(input.log))}`;
  // Byggunderlaget i JSON följer med som en fil, så att det går att ge direkt till hemsidebyggaren.
  const specFile = { name: `byggunderlag-${slugify(brief.foretagsnamn || 'kund')}.json`, type: 'application/json', data: utf8Base64(JSON.stringify(spec, null, 2)) };
  // Ett enda långt mejl. Kräver att Google-skriptet tar emot långa meddelanden
  // (clean(input.message, 20000) i stället för 2000, se README). Bara extremt långa chattar delas i två.
  const parts = mailParts(text, MAIL_CHARS, 2);
  let sent = 0;
  let error = '';
  for (const [i, message] of parts.entries()) {
    const payload = {
      ...contact,
      company: brief.foretagsnamn || '',
      package: PACKAGES[choice]?.name || (choice === 'osaker' ? 'Vet inte än' : PACKAGES[pkg.id].name),
      message,
      // Filerna följer bara med det första mejlet.
      attachments: i === 0 ? [specFile, ...files.map(({ name, type, data }) => ({ name, type, data }))] : [],
    };
    let result = await sendMail(env, payload);
    // Ett nytt försök, och sedan ett utan bilagor: stora bilder är den vanligaste orsaken till att Google-skriptet säger nej.
    if (!result.ok && result.error !== 'not_configured') result = await sendMail(env, payload);
    if (!result.ok && result.error !== 'not_configured' && payload.attachments.length) {
      console.warn('finish: skickar utan bilagor efter fel', result.error);
      result = await sendMail(env, { ...payload, attachments: [specFile], message: `OBS: Bilagorna kunde inte skickas med (${files.length} filer). Be kunden mejla dem.\n\n${message}` });
    }
    if (!result.ok) {
      error = result.error;
      console.error('finish: mejlet kunde inte skickas', JSON.stringify({ error, part: i + 1, parts: parts.length, chars: message.length, files: files.length }));
      break;
    }
    sent += 1;
  }
  if (!sent) return json({ ok: false, error: error || 'send_failed' }, error === 'not_configured' ? 503 : 502);
  // Kundflödet: intervjun skapar kunden på adminsidan i steget "intervju", så att tackmejlet skickas automatiskt.
  // Får aldrig stoppa intervjun, så fel loggas bara. Förhandsvisningarna har ingen databas och hoppar över det här.
  if (env.ADMIN_DB) {
    const PAKET_NAMN = { uf: 'UF', bas: 'Bas', premium: 'Premium' };
    try {
      await skapaKundFranIntervju(env.ADMIN_DB, {
        foretag: brief.foretagsnamn || contact.name,
        kontaktNamn: contact.name,
        epost: contact.email,
        paket: PAKET_NAMN[choice] || PAKET_NAMN[pkg.id] || 'UF',
      });
    } catch (err) {
      console.error('finish: kunden kunde inte skapas på adminsidan', String(err?.message || err).slice(0, 200));
    }
  }
  return json({ ok: true, sent, parts: parts.length, package: pkg, files: files.length });
}

// JSON-filer i mejlet behöver base64 av UTF-8 (å, ä, ö).
function utf8Base64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function handleApi(request, env, url) {
  const path = url.pathname;
  if (path === '/api/health' && request.method === 'GET') {
    return json({ ok: true, ai: Boolean(env.AI), claude: Boolean(env.ANTHROPIC_API_KEY), groq: Boolean(env.GROQ_API_KEY), gemini: Boolean(env.GEMINI_API_KEY), egen: String(env.LOCAL_AI_URL || '').startsWith('https://'), mail: String(env.CONTACT_ENDPOINT || '').startsWith('https://') });
  }
  if (path.startsWith('/api/matochmatt/')) {
    return secure(await handleMatochmatt(request, env, url, { limited, sameOrigin, origin: new URL(request.url).origin }));
  }
  if (path === '/api/omdomen' && request.method === 'GET') {
    const site = String(url.searchParams.get('site') || '').toLowerCase();
    const { status, data } = await publicReviews(env, url.origin, site);
    // Kort cache: ett godkänt omdöme syns inom fem minuter.
    return secure(new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': status === 200 ? 'public, max-age=300' : 'no-store' } }));
  }
  // Boendemodulen: lediga nätter och priser från kundens Smoobu (src/boende.js).
  if (path === '/api/kund/boende' && request.method === 'GET') {
    if (await limited(request, env, 'boende')) return json({ ok: false, error: 'rate_limited' }, 429);
    return secure(await hamtaBoende(env, url));
  }
  if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  if (!sameOrigin(request)) return json({ ok: false, error: 'forbidden' }, 403);

  if (path === '/api/contact' || path === '/api/interview/finish' || path === '/api/review') {
    if (await limited(request, env, 'mail')) return json({ ok: false, error: 'rate_limited' }, 429);
    if (path === '/api/review') return handleReview(request, env, url);
    return path === '/api/contact' ? handleContact(request, env) : handleFinish(request, env);
  }
  // Kundsidornas moduler (src/kundsida-api.js). Fungerar på nordvyuf.se, underadresserna och kundernas egna domäner.
  if (path === '/api/kund/statistik') {
    if (await limited(request, env, 'statistik')) return json({ ok: true });
    return secure(await raknaStatistik(request, env, await readJson(request, 2000)));
  }
  if (path === '/api/kund/formular') {
    if (await limited(request, env, 'mail')) return json({ ok: false, error: 'rate_limited' }, 429);
    return secure(await skickaFormular(env, await readJson(request, 12_000)));
  }
  if (path === '/api/interview/transcribe') {
    if (await limited(request, env, 'interview')) return json({ ok: false, error: 'rate_limited' }, 429);
    const body = await readJson(request, AUDIO_BODY);
    if (!body) return json({ ok: false, error: 'invalid_request' }, 400);
    const result = await transcribe(env, body);
    return json(result, result.ok ? 200 : result.error === 'not_configured' ? 503 : 400);
  }
  if (path === '/api/interview/turn' || path === '/api/interview/draft') {
    if (await limited(request, env, 'interview')) return json({ ok: false, error: 'rate_limited' }, 429);
    const body = await readJson(request);
    if (!body) return json({ ok: false, error: 'invalid_request' }, 400);
    const result = path.endsWith('/turn') ? await interviewTurn(env, body) : await draftCopy(env, body);
    return json(result, result.ok ? 200 : 400);
  }
  return json({ ok: false, error: 'not_found' }, 404);
}

function robots(origin) {
  return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /demo/\nDisallow: /admin/\nDisallow: /avtal/\n\nSitemap: ${origin}/sitemap.xml\n`, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}

// robots.txt och sitemap.xml för en kunds egen underadress, till exempel reboard.nordvyuf.se.
function subdomainRobots(origin) {
  return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
function subdomainSitemap(origin) {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${origin}/</loc></url>\n</urlset>\n`, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}

function sitemap(origin) {
  const urls = ['/', '/sa-funkar-det', '/exempel', '/arbete', '/priser', '/om-oss', '/fragor', '/kontakt', '/hemsida-frisor', '/hemsida-hantverkare', '/hemsida-kafe', '/hemsida-boende', '/hemsida-uf-foretag', '/hemsida-malmo', '/hjalp-med-hemsida', '/vad-kostar-en-hemsida', '/intervju', '/integritet'].map((p) => `  <url><loc>${origin}${p}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}

// Safari spelar bara film om servern kan skicka en bit i taget (Range). Filmerna är små, så hela filen läses in.
async function videoPart(request, response) {
  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!range || (!range[1] && !range[2]) || response.status !== 200) return new Response(response.body, { status: response.status, headers });
  const data = await response.arrayBuffer();
  const last = data.byteLength - 1;
  const from = range[1] ? Number(range[1]) : Math.max(0, data.byteLength - Number(range[2]));
  const to = range[1] && range[2] ? Math.min(last, Number(range[2])) : last;
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${data.byteLength}` } });
  headers.set('Content-Range', `bytes ${from}-${to}/${data.byteLength}`);
  headers.set('Content-Length', String(to - from + 1));
  return new Response(data.slice(from, to + 1), { status: 206, headers });
}

async function handleAsset(request, env, url) {
  // Salongdemon togs bort 22/12 2026. Gamla länkar till den hamnar bland de andra demosidorna.
  if (url.pathname.startsWith('/demo/salong-ask')) return Response.redirect(`${url.origin}/exempel`, 301);
  const response = await env.ASSETS.fetch(request);
  const type = response.headers.get('content-type') || '';
  const isDemo = url.pathname.startsWith('/demo/');
  if (!type.includes('text/html')) {
    const out = secure(response.ok && type === 'video/mp4' ? await videoPart(request, response) : response);
    if (response.ok && url.pathname.startsWith('/assets/')) {
      const long = /\.(woff2|webp|jpg|png|svg|mp4)$/.test(url.pathname);
      out.headers.set('Cache-Control', long ? 'public, max-age=2592000' : 'public, max-age=300, must-revalidate');
    }
    return out;
  }
  if (isDemo || !response.body || response.status === 304) return secure(response, { csp: !isDemo });
  // HTML-filerna innehåller __ORIGIN__ där en fullständig adress behövs (delningsbild, canonical).
  // En kundsida med egen underadress som är live får sin underadress i canonical, og:url och delningsbilden.
  let html = await response.text();
  for (const [name, site] of Object.entries(SUBDOMAINS)) {
    if (site.live) html = html.replaceAll(`__ORIGIN__/kund/${site.dir}/`, mainUrl(name));
  }
  html = html.replaceAll('__ORIGIN__', siteOrigin(request, env));
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  return secure(new Response(html, { status: response.status, headers }), { csp: true, mic: /^\/intervju(\.html)?\/?$/.test(url.pathname) });
}

// Korta adresser till kundsidor, till exempel nordvyuf.se/reboarduf. Sidan visas på den korta
// adressen (adressfältet ändras inte), och dess filer hämtas som vanligt från /kund/<namn>/.
export const SHORT_PATHS = {
  reboarduf: '/kund/reboard/',
};

// Egna adresser för UF-kunder: <namn>.nordvyuf.se visar public/kund/<dir>/ (UF-paketet lovar ert-namn.nordvyuf.se).
// Ny kund: lägg till en rad här och lägg till <namn>.nordvyuf.se som Custom domain på workern i Cloudflare
// (Workers → nordvy → Settings → Domains & Routes).
// live: false = underadressen fungerar, men canonical och de gamla adresserna är som förut.
// live: true  = sätts först när underadressen fungerar. Då pekar canonical, og:url och delningsbilden på underadressen,
//               och nordvyuf.se/kund/<dir>/ och den korta adressen skickas vidare dit med 301.
// domain: kundens egen domän (Bas och Premium), till exempel 'gamlamejeriet.se'. Lägg till den som Custom domain på
//         workern (både gamlamejeriet.se och www.gamlamejeriet.se). www skickas vidare till domänen utan www.
//         Med live: true är den egna domänen huvudadressen, och även <namn>.nordvyuf.se skickas vidare dit med 301.
export const SUBDOMAINS = {
  reboard: { dir: 'reboard', live: true },
  matochmatt: { dir: 'matochmatt', live: true },
};
const ROOT_DOMAIN = 'nordvyuf.se';
const subdomainUrl = (name) => `https://${name}.${ROOT_DOMAIN}/`;
// Kundsidans huvudadress: den egna domänen om den finns, annars underadressen.
const mainUrl = (name) => (SUBDOMAINS[name]?.domain ? `https://${SUBDOMAINS[name].domain}/` : subdomainUrl(name));

// Kundens egen domän: { name, www } för gamlamejeriet.se och www.gamlamejeriet.se, annars null.
function customDomainOf(hostname) {
  const host = hostname.toLowerCase();
  for (const [name, site] of Object.entries(SUBDOMAINS)) {
    if (!site.domain) continue;
    if (host === site.domain) return { name, www: false };
    if (host === `www.${site.domain}`) return { name, www: true };
  }
  return null;
}

// "reboard" för reboard.nordvyuf.se, null för nordvyuf.se, www.nordvyuf.se och alla andra värdar (som förhandsvisningar).
function subdomainOf(hostname) {
  const host = hostname.toLowerCase();
  if (!host.endsWith(`.${ROOT_DOMAIN}`)) return null;
  const name = host.slice(0, -(ROOT_DOMAIN.length + 1));
  return name === 'www' ? null : name;
}

// Kundsidans egna sidadresser på nordvyuf.se (inte dess filer), som skickas vidare när underadressen är live.
function livePageRedirect(url) {
  if (url.hostname !== ROOT_DOMAIN) return null;
  for (const [name, site] of Object.entries(SUBDOMAINS)) {
    if (!site.live) continue;
    const page = `/kund/${site.dir}`;
    if ([page, `${page}/`, `${page}/index.html`].includes(url.pathname)) return Response.redirect(mainUrl(name) + url.search, 301);
  }
  return null;
}

const handler = {
  async fetch(request, env) {
    let url = new URL(request.url);

    // Adminsidan först, före underadresser och korta adresser. Den kontrollerar själv värd och inloggning.
    if (isAdminPath(url.pathname)) {
      try {
        return await handleAdmin(request, env, url, { secure });
      } catch (error) {
        console.error('admin error', error?.stack || error);
        return json({ ok: false, error: 'server_error' }, 500);
      }
    }

    // Avtalssidan: kunden läser och godkänner sitt avtal (src/avtal-sida.js). Bara på nordvyuf.se, inte på kundernas
    // underadresser. 404 där databasen saknas.
    // Kundens underadress eller egna domän, till exempel reboard.nordvyuf.se eller gamlamejeriet.se.
    const custom = customDomainOf(url.hostname);
    if (custom?.www) {
      url.hostname = SUBDOMAINS[custom.name].domain;
      return Response.redirect(url.toString(), 301);
    }
    const sub = custom ? custom.name : subdomainOf(url.hostname);

    if (url.pathname.startsWith('/avtal/') && sub === null) {
      try {
        return await handleAvtalSida(request, env, url, { secure, limited });
      } catch (error) {
        console.error('avtal error', error?.stack || error);
        return json({ ok: false, error: 'server_error' }, 500);
      }
    }

    if (sub !== null) {
      const site = SUBDOMAINS[sub];
      // Okänd underadress: till Nordvys startsida i stället för en tom sida.
      if (!site) return Response.redirect(`https://${ROOT_DOMAIN}/`, 302);
      // Har kunden en egen domän som är live, skickas underadressen dit.
      if (!custom && site.domain && site.live) return Response.redirect(`https://${site.domain}${url.pathname}${url.search}`, 301);
      const origin = `https://${url.hostname}`;
      if (url.pathname === '/robots.txt') return secure(subdomainRobots(origin));
      if (url.pathname === '/sitemap.xml') return secure(subdomainSitemap(origin));
      // En annan kunds sida hör inte hemma på den här adressen.
      if (url.pathname.startsWith('/kund/') && !url.pathname.startsWith(`/kund/${site.dir}/`)) return Response.redirect(`${origin}/`, 302);
      // Sidans filer ligger på /kund/<dir>/… och /assets/… och hämtas som vanligt. Allt annat, till exempel /
      // och /dela.png, hämtas från kundens mapp, så att adressfältet visar underadressen.
      if (!/^\/(assets|api|kund)\//.test(url.pathname)) {
        url = new URL(`/kund/${site.dir}${url.pathname}${url.search}`, url);
        request = new Request(url, request);
      }
    }

    const short = SHORT_PATHS[url.pathname.replace(/^\/|\/$/g, '').toLowerCase()];
    if (short && url.hostname !== 'www.nordvyuf.se' && sub === null) {
      url = new URL(short + url.search, url);
      request = new Request(url, request);
    }
    const moved = livePageRedirect(url);
    if (moved) return moved;
    // www.nordvyuf.se skickas vidare till nordvyuf.se, med samma sökväg.
    if (url.hostname === 'www.nordvyuf.se') {
      url.hostname = 'nordvyuf.se';
      return Response.redirect(url.toString(), 301);
    }
    try {
      if (url.pathname.startsWith('/api/')) return await handleApi(request, env, url);
      if (url.pathname === '/robots.txt') return secure(robots(siteOrigin(request, env)));
      if (url.pathname === '/sitemap.xml') return secure(sitemap(siteOrigin(request, env)));
      return await handleAsset(request, env, url);
    } catch (error) {
      console.error('worker error', error?.stack || error);
      return json({ ok: false, error: 'server_error' }, 500);
    }
  },

  // Var 30:e minut (Cron Trigger i wrangler.jsonc): statuskollen, gallringen efter 12 månader, kundflödets mejl och Google-omdömen.
  // Statuskollen anropar vår egen fetch direkt i koden, se src/admin/statuskoll.js.
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(
      Promise.all([
        runStatusCheck(env, (request) => handler.fetch(request, env)).catch((error) => console.error('statuskoll: fel', error?.stack || error)),
        gallra(env.ADMIN_DB).catch((error) => console.error('gallring: fel', error?.stack || error)),
        gallraKunder(env.ADMIN_DB).catch((error) => console.error('gallring kunder: fel', error?.stack || error)),
        // Kundflödet: automatiska mejl enligt reglerna i src/admin/regler.js. Gör inget när huvudbrytaren är av.
        korRegler(env).catch((error) => console.error('kundflöde: fel', error?.stack || error)),
        // Leads utan poäng får en automatisk poäng (src/admin/poang.js). Manuella poäng ändras aldrig.
        fyllPoang(env.ADMIN_DB).catch((error) => console.error('poäng: fel', error?.stack || error)),
        // Google-omdömen: gör ingenting förrän GOOGLE_PLACES_KEY och GOOGLE_PLACE_ID finns. Högst en gång per dygn.
        hamtaGoogle(env).catch((error) => console.error('google-omdömen: fel', error?.stack || error)),
      ]),
    );
  },
};

export default handler;
