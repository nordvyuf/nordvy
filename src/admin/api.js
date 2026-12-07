// JSON-API:t för adminsidan, /api/admin/*. Anropen är redan inloggade och kontrollerade i index.js.

import { adminJson } from './util.js';
import { normalPath } from './auth.js';

export async function routeApi(request, env, url, who) {
  const path = normalPath(url.pathname).replace(/\/+$/, '');
  const method = request.method;

  if (path === '/api/admin/me' && method === 'GET') {
    return adminJson(who.kind === 'user' ? { email: who.email, namn: who.namn } : { tjanst: true });
  }

  if (path.startsWith('/api/admin/ingest/')) {
    if (who.kind !== 'service') return adminJson({ error: 'Bara morgonagenten får skicka hit.' }, 403);
    return adminJson({ error: 'Inte byggt än.' }, 501);
  }

  return adminJson({ error: 'Finns inte.' }, 404);
}
