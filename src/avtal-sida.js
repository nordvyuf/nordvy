// Avtalssidan nordvyuf.se/avtal/<token>: kunden läser sitt avtal och godkänner det med namn och kryssruta.
// Renderas på servern utan JavaScript. Länken är hemlig, så sidan indexeras inte och skickar Referrer-Policy: same-origin
// (länken går aldrig vidare till andra webbplatser). Inte no-referrer: då skickar webbläsaren Origin: null med formuläret.
// Finns bara där databasen finns (den riktiga sidan). Se src/admin/avtal.js och docs/admin.md.
import { hittaAvtal, godkannAvtal } from './admin/avtal.js';
import { mejlGar } from './admin/regler.js';

const MAX_FORM = 4_000;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const svTid = (iso) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

function sida(titel, innehall, status = 200) {
  const html = `<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(titel)} – Nordvy UF</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; font: 17px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; color: #14202e; background: #f4f1ea; }
  main { max-width: 44rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
  .marke { font-weight: 700; letter-spacing: .02em; margin: 0 0 1.5rem; }
  h1 { font-size: 1.6rem; line-height: 1.25; margin: 0 0 1rem; }
  .avtal { white-space: pre-wrap; background: #fff; border: 1px solid #d9d3c7; border-radius: 10px; padding: 1.25rem; font: 15px/1.6 system-ui, sans-serif; }
  form { margin-top: 1.5rem; display: grid; gap: 1rem; }
  label { font-weight: 600; }
  input[type=text] { display: block; width: 100%; box-sizing: border-box; margin-top: .35rem; padding: .7rem .8rem; font: inherit; border: 1px solid #9b9384; border-radius: 8px; }
  .kryss { display: flex; gap: .6rem; align-items: flex-start; font-weight: 400; }
  .kryss input { width: 1.3rem; height: 1.3rem; margin-top: .2rem; flex: none; }
  button { padding: .85rem 1.2rem; font: inherit; font-weight: 700; color: #fff; background: #14202e; border: 0; border-radius: 8px; cursor: pointer; min-height: 48px; }
  button:focus-visible, input:focus-visible { outline: 3px solid #c2410c; outline-offset: 2px; }
  .fel { color: #9f1d1d; font-weight: 600; }
  .ok { background: #e6f2e8; border: 1px solid #9cc7a4; border-radius: 10px; padding: 1rem 1.25rem; }
</style>
</head>
<body><main><p class="marke">Nordvy UF</p>${innehall}</main></body>
</html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

function avtalsSida(a, { fel = '', kopia = false } = {}) {
  if (a.status === 'godkänt') {
    return sida('Avtalet är godkänt', `<h1>Avtalet är godkänt</h1>
<p class="ok">Avtalet godkändes av ${esc(a.godkand_namn)} den ${esc(svTid(a.godkand_tid))}. ${kopia ? 'En kopia kommer till din e-post.' : 'Spara eller skriv ut den här sidan om du vill ha en egen kopia.'}</p>
<h2>Avtalet</h2><div class="avtal">${esc(a.text)}</div>`);
  }
  if (a.status === 'ersatt') {
    return sida('Avtalet har ersatts', `<h1>Det här avtalet har ersatts</h1>
<p>Vi har skickat en nyare version. Använd länken i det senaste mejlet från oss, eller svara på mejlet om du inte hittar det.</p>`, 410);
  }
  return sida('Avtal om hemsida', `<h1>Avtal om hemsida för ${esc(a.foretag)}</h1>
<p>Läs igenom avtalet. Godkänn det sedan längst ner med ditt namn.</p>
<div class="avtal">${esc(a.text)}</div>
<form method="post">
  ${fel ? `<p class="fel" role="alert">${esc(fel)}</p>` : ''}
  <label>Ditt för- och efternamn<input type="text" name="namn" required minlength="2" maxlength="120" autocomplete="name"></label>
  <label class="kryss"><input type="checkbox" name="godkanner" value="ja" required> Jag har läst avtalet och godkänner det för ${esc(a.foretag)}.</label>
  <button type="submit">Godkänn avtalet</button>
</form>`, fel ? 400 : 200);
}

const saknas = () => sida('Avtalet finns inte', '<h1>Avtalet finns inte</h1><p>Kontrollera länken i mejlet från oss.</p>', 404);

export async function handleAvtalSida(request, env, url, { secure, limited }) {
  const klar = (res) => {
    const out = secure(res, { csp: true });
    out.headers.set('Referrer-Policy', 'same-origin');
    out.headers.set('X-Robots-Tag', 'noindex, nofollow');
    out.headers.set('Cache-Control', 'no-store');
    return out;
  };
  const db = env.ADMIN_DB;
  // Lova bara en kopia när mejlen verkligen går i väg.
  const visa = async (a, fel = '') => avtalsSida(a, { fel, kopia: a.status === 'godkänt' && (await mejlGar(db, env, a.kund_auto)) });
  const token = url.pathname.replace(/^\/avtal\//, '').replace(/\/$/, '');
  if (!db) return klar(saknas());
  if (await limited(request, env, 'avtal')) return klar(sida('För många försök', '<h1>För många försök</h1><p>Vänta en minut och försök igen.</p>', 429));

  if (request.method === 'GET' || request.method === 'HEAD') {
    const a = await hittaAvtal(db, token);
    return klar(a ? await visa(a) : saknas());
  }
  if (request.method !== 'POST') return klar(new Response('Fel metod', { status: 405 }));

  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return klar(sida('Ingen behörighet', '<h1>Ingen behörighet</h1>', 403));
  if (Number(request.headers.get('content-length') || 0) > MAX_FORM) return klar(saknas());
  const form = await request.formData().catch(() => null);
  const a = await hittaAvtal(db, token);
  if (!a) return klar(saknas());
  if (!form || form.get('godkanner') !== 'ja') return klar(await visa(a, 'Kryssa i att du har läst avtalet och godkänner det.'));
  const r = await godkannAvtal(db, token, { namn: form.get('namn'), ip: request.headers.get('cf-connecting-ip') });
  if (r.ok || r.status === 409) return klar(await visa(r.avtal));
  if (r.status === 400) return klar(await visa(a, r.error));
  return klar(saknas());
}
