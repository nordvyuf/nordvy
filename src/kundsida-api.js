// API:erna för kundsidornas Premium-moduler (se .claude/skills/kundsida/moduler.md):
//   POST /api/kund/statistik  { sida, sokvag } eller { sida, klick }  räknar ett besök eller ett klick för dagen
//   POST /api/kund/formular   { sida, namn, epost, telefon?, meddelande, webbplats, startad }  mejlar till kunden
// En kundsida räknas bara om den finns som kund i adminsidans databas (kunder.sida). Inga kakor och inga IP-adresser
// sparas. Formuläret går via Resend till kundens formulärsadress (kunder.formular_epost), med besökaren som svarsadress.
// I testläget (adminsidans Automatik) går formulärmejlen till MAIL_TEST_TO i stället.
import { todayStockholm } from './admin/util.js';
import { lasAutomatik } from './admin/regler.js';
import { skickaResend } from './admin/mejl.js';

const SIDA = /^[a-z0-9-]{1,40}$/;
const SOKVAG = /^\/[a-z0-9/_.-]{0,100}$/i;
const KLICK = /^[a-z0-9-]{1,30}$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|fetch|curl|wget|python|monitor/i;
const MIN_TID_MS = 3000; // ett formulär som skickas snabbare än så är en robot

const svar = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function kundFor(db, sida) {
  if (!db || !SIDA.test(String(sida || ''))) return null;
  return db.prepare("SELECT id, namn, formular_epost FROM kunder WHERE sida = ? AND steg != 'avslutad'").bind(sida).first();
}

export async function raknaStatistik(request, env, body, now = new Date()) {
  // Robotar och den som bett om att inte bli spårad räknas inte. Svaret är detsamma, så att inget går att utläsa.
  if (ROBOT.test(request.headers.get('user-agent') || '') || request.headers.get('dnt') === '1') return svar({ ok: true });
  const kund = await kundFor(env.ADMIN_DB, body?.sida);
  if (!kund) return svar({ ok: true });
  let typ;
  let namn;
  if (typeof body.klick === 'string' && KLICK.test(body.klick)) [typ, namn] = ['klick', body.klick];
  else if (typeof body.sokvag === 'string' && SOKVAG.test(body.sokvag)) [typ, namn] = ['besok', body.sokvag.replace(/\/index\.html$/, '/').toLowerCase()];
  else return svar({ ok: false, error: 'invalid_request' }, 400);
  await env.ADMIN_DB.prepare('INSERT INTO statistik (sida, datum, typ, namn, antal) VALUES (?, ?, ?, ?, 1) ON CONFLICT (sida, datum, typ, namn) DO UPDATE SET antal = antal + 1')
    .bind(body.sida, todayStockholm(now), typ, namn)
    .run();
  return svar({ ok: true });
}

const ren = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);

export async function skickaFormular(env, body, now = new Date(), fetchImpl = fetch) {
  // Dolt fält ifyllt eller för snabbt: en robot. Svara som om allt gick bra, så att den inte försöker igen.
  if (ren(body?.webbplats, 200)) return svar({ ok: true });
  const startad = Number(body?.startad);
  if (!Number.isFinite(startad) || now.getTime() - startad < MIN_TID_MS) return svar({ ok: true });
  const namn = ren(body?.namn, 120);
  const epost = ren(body?.epost, 254);
  const telefon = ren(body?.telefon, 40);
  const meddelande = ren(body?.meddelande, 4000);
  if (!namn || !meddelande) return svar({ ok: false, error: 'missing' }, 400);
  if (!EMAIL.test(epost)) return svar({ ok: false, error: 'email' }, 400);
  if (/https?:\/\/|www\./i.test(meddelande) && meddelande.length < 200) return svar({ ok: true }); // länkspam
  const kund = await kundFor(env.ADMIN_DB, body?.sida);
  if (!kund?.formular_epost) return svar({ ok: false, error: 'not_configured' }, 503);
  const { testlage } = await lasAutomatik(env.ADMIN_DB);
  const test = testlage === 'pa';
  const till = test ? env.MAIL_TEST_TO : kund.formular_epost;
  if (!till) return svar({ ok: false, error: 'not_configured' }, 503);
  const text = [`Nytt meddelande från er hemsida.`, '', `Namn: ${namn}`, `E-post: ${epost}`, telefon ? `Telefon: ${telefon}` : null, '', meddelande, '', 'Svara på det här mejlet, så går svaret direkt till personen.', '', '— Skickat via hemsidan som Nordvy UF har byggt.']
    .filter((r) => r !== null)
    .join('\n');
  const amne = `${test ? `[TEST till ${kund.formular_epost}] ` : ''}Meddelande från hemsidan: ${namn}`;
  const r = await skickaResend(env, { till, amne, text, nyckel: `formular-${kund.id}-${now.getTime()}-${epost}`, svarTill: epost }, fetchImpl);
  return r.ok ? svar({ ok: true }) : svar({ ok: false, error: 'mail_failed' }, 502);
}
