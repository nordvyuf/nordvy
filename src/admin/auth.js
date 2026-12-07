// Inloggningen till adminsidan.
//
// Cloudflare Access står framför nordvyuf.se/admin och /api/admin, men workern litar inte på det.
// Den svarar också på nordvy.nordvyuf.workers.dev och förhandsvisningarnas adresser, där det inte
// finns något Access. Därför:
//   1. Allt under /admin och /api/admin finns bara på nordvyuf.se (och localhost med ADMIN_DEV=1).
//   2. Varje anrop måste ha en giltig JWT från Access i rubriken Cf-Access-Jwt-Assertion.
//   3. E-posten i JWT:n måste finnas i D1-tabellen team. Service tokens (morgonagenten) får bara
//      anropa /api/admin/ingest/*.
// Hemligheterna ACCESS_TEAM_DOMAIN, ACCESS_AUD och INGEST_CLIENT_ID läggs in av Måns, se docs/admin.md.

export const ADMIN_HOST = 'nordvyuf.se';
const CERT_TTL_MS = 60 * 60 * 1000; // nycklarna cachas i högst en timme
const REFETCH_MIN_MS = 60 * 1000; // okänt kid: hämta om, men högst en gång i minuten
const NBF_SKEW_S = 60;

// Sökvägen som adminsidan bryr sig om: avkodad, gemener, utan dubbla snedstreck. Så att
// /%61dmin, //admin och /ADMIN inte slinker förbi kontrollen.
export function normalPath(pathname) {
  let p = String(pathname || '/');
  try {
    p = decodeURIComponent(p);
  } catch {
    // ogiltig kodning: använd som den är
  }
  return p.replace(/\\/g, '/').replace(/\/{2,}/g, '/').toLowerCase();
}

export function isAdminPath(pathname) {
  return /^\/(api\/)?admin(\/|$|\.)/.test(normalPath(pathname));
}

export function isLocalDev(url, env) {
  return env.ADMIN_DEV === '1' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
}

export function allowedHost(url, env) {
  return url.hostname === ADMIN_HOST || isLocalDev(url, env);
}

function teamDomain(env) {
  const d = String(env.ACCESS_TEAM_DOMAIN || '')
    .trim()
    .replace(/^https:\/\//, '')
    .replace(/\/+$/, '')
    .toLowerCase();
  return /^[a-z0-9-]+\.cloudflareaccess\.com$/.test(d) ? d : '';
}

function b64urlBytes(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function b64urlJson(s) {
  return JSON.parse(new TextDecoder().decode(b64urlBytes(s)));
}

// Nycklarna från Access, per team-domän: { keys: Map(kid → CryptoKey), at }.
const certCache = new Map();

export function resetCertCache() {
  certCache.clear();
}

async function loadKeys(domain) {
  const res = await fetch(`https://${domain}/cdn-cgi/access/certs`, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`certs ${res.status}`);
  const body = await res.json();
  const keys = new Map();
  for (const jwk of Array.isArray(body?.keys) ? body.keys : []) {
    if (jwk?.kty !== 'RSA' || !jwk.kid) continue;
    try {
      const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      keys.set(jwk.kid, key);
    } catch {
      // trasig nyckel: hoppa över
    }
  }
  const entry = { keys, at: Date.now() };
  certCache.set(domain, entry);
  return entry;
}

async function keyFor(domain, kid) {
  let entry = certCache.get(domain);
  if (!entry || Date.now() - entry.at > CERT_TTL_MS) entry = await loadKeys(domain);
  if (!entry.keys.has(kid) && Date.now() - entry.at > REFETCH_MIN_MS) entry = await loadKeys(domain);
  return entry.keys.get(kid) || null;
}

// Kontrollerar en JWT från Cloudflare Access. Ger { ok: true, claims } eller { ok: false, reason }.
export async function verifyAccessJwt(token, env, now = Date.now()) {
  const domain = teamDomain(env);
  const aud = String(env.ACCESS_AUD || '').trim();
  if (!domain || !aud) return { ok: false, reason: 'not_configured' };
  if (typeof token !== 'string' || token.length > 8192) return { ok: false, reason: 'missing' };
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9_-]+$/.test(p))) return { ok: false, reason: 'malformed' };
  let header;
  let claims;
  try {
    header = b64urlJson(parts[0]);
    claims = b64urlJson(parts[1]);
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (header?.alg !== 'RS256' || typeof header.kid !== 'string') return { ok: false, reason: 'alg' };
  let key;
  try {
    key = await keyFor(domain, header.kid);
  } catch (error) {
    console.error('admin: kunde inte hämta Access-nycklarna', String(error?.message || error));
    return { ok: false, reason: 'certs' };
  }
  if (!key) return { ok: false, reason: 'kid' };
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!valid) return { ok: false, reason: 'signature' };
  if (!claims || typeof claims !== 'object') return { ok: false, reason: 'claims' };
  const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!auds.includes(aud)) return { ok: false, reason: 'aud' };
  if (claims.iss !== `https://${domain}`) return { ok: false, reason: 'iss' };
  const t = Math.floor(now / 1000);
  if (typeof claims.exp !== 'number' || claims.exp <= t) return { ok: false, reason: 'expired' };
  if (typeof claims.nbf === 'number' && claims.nbf > t + NBF_SKEW_S) return { ok: false, reason: 'nbf' };
  return { ok: true, claims };
}

export function isIngestPath(pathname) {
  return /^\/api\/admin\/ingest\//.test(normalPath(pathname));
}

// Vem som gör anropet. Ger { ok: true, who } där who är
//   { kind: 'user', email, namn } eller { kind: 'service', id },
// eller { ok: false, status, error }.
export async function identify(request, env, url, now = Date.now()) {
  const ingest = isIngestPath(url.pathname);
  if (isLocalDev(url, env)) {
    if (ingest) return { ok: true, who: { kind: 'service', id: 'dev' } };
    const email = String(env.ADMIN_DEV_EMAIL || 'test@example.com').toLowerCase();
    return lookupTeam(env, email);
  }
  const result = await verifyAccessJwt(request.headers.get('cf-access-jwt-assertion'), env, now);
  if (!result.ok) {
    if (result.reason === 'not_configured') console.error('admin: ACCESS_TEAM_DOMAIN eller ACCESS_AUD saknas');
    return { ok: false, status: 403, error: 'Du är inte inloggad.' };
  }
  const { claims } = result;
  const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
  if (email) {
    if (ingest) return { ok: false, status: 403, error: 'Bara morgonagenten får skicka hit.' };
    return lookupTeam(env, email);
  }
  const id = typeof claims.common_name === 'string' ? claims.common_name : '';
  const allowed = String(env.INGEST_CLIENT_ID || '').trim();
  if (!id || !allowed || id !== allowed) return { ok: false, status: 403, error: 'Okänd tjänst.' };
  if (!ingest) return { ok: false, status: 403, error: 'Tjänsten får bara skicka till ingest.' };
  return { ok: true, who: { kind: 'service', id } };
}

async function lookupTeam(env, email) {
  if (!env.ADMIN_DB) return { ok: false, status: 503, error: 'Databasen är inte kopplad.' };
  const row = await env.ADMIN_DB.prepare('SELECT email, namn FROM team WHERE email = ?1 AND aktiv = 1').bind(email).first();
  if (!row) return { ok: false, status: 403, error: 'Den här e-postadressen har inte tillgång.' };
  return { ok: true, who: { kind: 'user', email: row.email, namn: row.namn } };
}
