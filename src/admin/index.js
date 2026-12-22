// Nordvys interna adminsida: nordvyuf.se/admin (sidorna i public/admin/) och /api/admin/* (JSON).
// Inloggningen kontrolleras i auth.js. Data ligger i D1 (bindningen ADMIN_DB). Se docs/admin.md.

import { allowedHost, identify, isLocalDev, normalPath } from './auth.js';
import { routeApi } from './api.js';
import { adminJson, teamNamn } from './util.js';

const MUTATING = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

// Rubriker som alla svar från adminsidan får.
function adminHeaders(response, secure) {
  const out = secure(response, { csp: true });
  out.headers.set('Cache-Control', 'no-store');
  out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return out;
}

async function notFound(request, env, url, isApi) {
  if (isApi) return adminJson({ ok: false, error: 'not_found' }, 404);
  // Samma 404-sida som resten av sajten, så att adminsidan inte syns utanför nordvyuf.se.
  try {
    const page = await env.ASSETS.fetch(new Request(new URL('/404.html', url)));
    return new Response(page.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
  } catch {
    return new Response('Sidan finns inte', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
}

function forbidden(isApi, error) {
  if (isApi) return adminJson({ error }, 403);
  return new Response(`<!doctype html><meta charset="utf-8"><title>Ingen behörighet</title><p>${error.replace(/[<>&"]/g, '')}</p>`, {
    status: 403,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

function sameAdminOrigin(request, url, env) {
  const origin = request.headers.get('origin');
  if (isLocalDev(url, env)) return origin === url.origin;
  return origin === 'https://nordvyuf.se';
}

async function rateLimited(env, key) {
  if (!env.RATE_LIMITER) return false;
  try {
    const { success } = await env.RATE_LIMITER.limit({ key });
    return !success;
  } catch {
    return false;
  }
}

export async function handleAdmin(request, env, url, { secure }) {
  const path = normalPath(url.pathname);
  const isApi = path.startsWith('/api/');
  const done = (res) => adminHeaders(res, secure);

  if (!allowedHost(url, env)) return done(await notFound(request, env, url, isApi));

  const id = await identify(request, env, url);
  if (!id.ok) return done(id.status === 403 ? forbidden(isApi, id.error) : adminJson({ error: id.error }, id.status));
  let who = id.who;
  // Delat konto: rubriken x-nordvy-som säger vem i teamet som använder sidan (vald i webbläsaren).
  // Den ger ingen extra behörighet, bara namnet på det man gör. Okända namn ignoreras.
  if (who.kind === 'user' && env.ADMIN_DB) {
    let som = '';
    try {
      som = decodeURIComponent(request.headers.get('x-nordvy-som') || '').trim();
    } catch {
      som = '';
    }
    if (som && (await teamNamn(env.ADMIN_DB)).includes(som)) who = { ...who, konto: who.namn, namn: som, som: true };
  }

  if (!isApi) {
    // Sidorna och deras filer i public/admin/. Bara GET.
    if (request.method !== 'GET' && request.method !== 'HEAD') return done(adminJson({ error: 'Fel metod.' }, 405));
    const res = await env.ASSETS.fetch(request);
    return done(new Response(res.body, { status: res.status, headers: res.headers }));
  }

  if (MUTATING.has(request.method)) {
    if (!sameAdminOrigin(request, url, env) && who.kind === 'user') return done(adminJson({ error: 'Fel ursprung.' }, 403));
    const type = (request.headers.get('content-type') || '').toLowerCase();
    if (!type.startsWith('application/json')) return done(adminJson({ error: 'Skicka JSON.' }, 415));
  } else if (request.method !== 'GET') {
    return done(adminJson({ error: 'Fel metod.' }, 405));
  }

  // Alla fyra delar konto, så gränsen räknas per person. Annars stoppar ni varandra när flera ringer samtidigt.
  const key = who.kind === 'user' ? `admin:${who.email}${who.som ? `:${who.namn}` : ''}` : `ingest:${who.id}`;
  if (await rateLimited(env, key)) return done(adminJson({ error: 'För många anrop. Vänta en minut.' }, 429));

  try {
    return done(await routeApi(request, env, url, who));
  } catch (error) {
    console.error('admin: fel', error?.stack || error);
    return done(adminJson({ error: 'Något gick fel på servern.' }, 500));
  }
}
