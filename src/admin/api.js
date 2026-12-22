// JSON-API:t för adminsidan, /api/admin/*. Anropen är redan inloggade och kontrollerade i index.js.

import { dokument } from './dokument.js';
import { MAX_UTKAST, medTabell, listUtkast, kandidater, bildUtkast, sparaUtkast, taBortUtkast, samtal } from './utkast.js';
import { pipeline, sparaMal } from './salj.js';
import { resultat, kostnad, stryk } from './resultat.js';
import { todayStockholm, adminJson, fel, readBody, teamNamn } from './util.js';
import { normalPath } from './auth.js';
import { listLeads, createLead, showLead, updateLead, leadAction } from './leads.js';
import { raknaOmPoang } from './poang.js';
import { importPreview, importCommit, MAX_CSV } from './import.js';
import { listKunder, createKund, updateKund } from './kunder.js';
import { listUppgifter, createUppgift, updateUppgift } from './uppgifter.js';
import { idag, decideLeadForslag, approveUppgift } from './idag.js';
import { veckan, getInstallningar, setInstallningar } from './veckan.js';
import { ingestMorning, ingestLeads } from './ingest.js';
import { listOmdomen, decideOmdome } from './omdomen.js';
import { getAutomatik, setAutomatik, listMejl, forsokIgen } from './automatik.js';
import { skapaAvtal, listAvtal } from './avtal.js';
import { betaldForHand, nyFaktura, krediteraFaktura, listFakturor } from './fakturor.js';
import { fakturaPdfSvar } from './faktura-pdf.js';
import { bokforingExport } from './bokforing.js';
import { MAX_UTDRAG, laddaUppKontoutdrag, listBetalningar, kopplaBetalning, ignoreraBetalning } from './avprickning.js';

export async function routeApi(request, env, url, who) {
  const path = normalPath(url.pathname).replace(/\/+$/, '');
  const method = request.method;
  const db = env.ADMIN_DB;

  if (!db) return fel('Databasen är inte kopplad.', 503);
  const body = async (max) => {
    const data = await readBody(request, max);
    if (!data) throw Object.assign(new Error('bad body'), { badBody: true });
    return data;
  };

  if (path.startsWith('/api/admin/ingest/')) {
    if (who.kind !== 'service') return fel('Bara morgonagenten får skicka hit.', 403);
    if (method !== 'POST') return fel('Fel metod.', 405);
    try {
      if (path === '/api/admin/ingest/morning') return await ingestMorning(db, await body(64_000));
      if (path === '/api/admin/ingest/leads') return await ingestLeads(db, await body(300_000));
    } catch (error) {
      if (error?.badBody) return fel('Ogiltig eller för stor JSON.');
      throw error;
    }
    return fel('Finns inte.', 404);
  }
  if (who.kind !== 'user') return fel('Ingen behörighet.', 403);

  try {
    if (path === '/api/admin/me' && method === 'GET') return adminJson({ email: who.email, namn: who.namn });

    if (path === '/api/admin/team' && method === 'GET') {
      return adminJson({ team: await teamNamn(db), jag: who.namn, valt: who.som === true });
    }

    if (path === '/api/admin/salj' && method === 'GET') return pipeline(db,url.searchParams.get('manad'));
    if (path === '/api/admin/salj/mal' && method === 'POST') return sparaMal(db,await body());
    if (path === '/api/admin/leads') {
      if (method === 'GET') return adminJson(await listLeads(db, url.searchParams));
      if (method === 'POST') return createLead(db, await body(), who);
    }

    if (path === '/api/admin/leads/poang' && method === 'POST') return adminJson({ andrade: await raknaOmPoang(db) });

    let m = path.match(/^\/api\/admin\/leads\/(\d{1,9})$/);
    if (m) {
      const id = Number(m[1]);
      if (method === 'GET') return showLead(db, id);
      if (method === 'PATCH') return updateLead(db, id, await body(), who);
    }

    m = path.match(/^\/api\/admin\/leads\/(\d{1,9})\/events$/);
    if (m && method === 'POST') return leadAction(db, Number(m[1]), await body(), who);
    if (m && method === 'GET') return showLead(db, Number(m[1]));

    if (path === '/api/admin/utkast') {
      if (method === 'GET') return await medTabell(() => listUtkast(db, who));
      if (method === 'POST') {
        const data = await body(MAX_UTKAST);
        return await medTabell(() => sparaUtkast(db, data, who));
      }
    }
    if (path === '/api/admin/utkast/kandidater' && method === 'GET') return await medTabell(() => kandidater(db));
    m = path.match(/^\/api\/admin\/utkast\/(\d{1,9})(?:\/(bild|samtal))?$/);
    if (m) {
      const id = Number(m[1]);
      if (!m[2] && method === 'DELETE') return await medTabell(() => taBortUtkast(db, id));
      if (m[2] === 'bild' && method === 'GET') return await medTabell(() => bildUtkast(db, id));
      if (m[2] === 'samtal' && method === 'POST') {
        const data = await body();
        return await medTabell(() => samtal(db, id, data, who));
      }
    }

    if (path === '/api/admin/kunder') {
      if (method === 'GET') return listKunder(db);
      if (method === 'POST') return createKund(db, await body(), who);
    }
    m = path.match(/^\/api\/admin\/kunder\/(\d{1,9})$/);
    if (m && method === 'PATCH') return updateKund(db, Number(m[1]), await body());
    m = path.match(/^\/api\/admin\/kunder\/(\d{1,9})\/mejl$/);
    if (m && method === 'GET') return listMejl(db, Number(m[1]));
    m = path.match(/^\/api\/admin\/kunder\/(\d{1,9})\/avtal$/);
    if (m && method === 'GET') return listAvtal(db, Number(m[1]));
    if (m && method === 'POST') return skapaAvtal(db, Number(m[1]), await body(), who, new Date(), env);
    m = path.match(/^\/api\/admin\/(intakter|fakturor)\/(\d{1,9})\/(utkast|skicka|underlag|eml)$/);
    if (m && (m[3]==='skicka'?method==='POST':method==='GET')) return await dokument(env,m[1],Number(m[2]),m[3],method==='POST'?await body():{});
    if (path === '/api/admin/resultat' && method === 'GET') return adminJson(await resultat(db,todayStockholm(),true));
    if (path === '/api/admin/intakter' && method === 'POST') return kostnad(db,await body(),who,true);
    m = path.match(/^\/api\/admin\/intakter\/(\d{1,9})\/stryk$/);
    if (m && method === 'POST') return stryk(db,Number(m[1]),who,true);
    if (path === '/api/admin/kostnader' && method === 'POST') return kostnad(db,await body(),who);
    m = path.match(/^\/api\/admin\/kostnader\/(\d{1,9})\/stryk$/);
    if (m && method === 'POST') return stryk(db,Number(m[1]),who);
    m = path.match(/^\/api\/admin\/fakturor\/(\d{1,9})\/betald$/);
    if(m && method==='POST')return betaldForHand(db,Number(m[1]),await body(),who);
    if (path === '/api/admin/fakturor') {
      if (method === 'GET') return listFakturor(db, { status: url.searchParams.get('status') });
      if (method === 'POST') return nyFaktura(db, await body(), who);
    }
    m = path.match(/^\/api\/admin\/fakturor\/(\d{1,9})\/kreditera$/);
    if (m && method === 'POST') return krediteraFaktura(db, Number(m[1]), who);
    m = path.match(/^\/api\/admin\/fakturor\/(\d{1,9})\/pdf$/);
    if (m && method === 'GET') return fakturaPdfSvar(db, env, Number(m[1]));
    if (path === '/api/admin/ekonomi/export' && method === 'GET') return bokforingExport(db, url.searchParams.get('manad'));
    if (path === '/api/admin/betalningar' && method === 'GET') return listBetalningar(db);
    if (path === '/api/admin/betalningar/uppladdning' && method === 'POST') return laddaUppKontoutdrag(db, await body(MAX_UTDRAG + 10_000), who);
    m = path.match(/^\/api\/admin\/betalningar\/(\d{1,9})\/(koppla|ignorera)$/);
    if (m && method === 'POST') return m[2] === 'koppla' ? kopplaBetalning(db, Number(m[1]), await body()) : ignoreraBetalning(db, Number(m[1]));
    m = path.match(/^\/api\/admin\/mejl\/(\d{1,9})\/igen$/);
    if (m && method === 'POST') return forsokIgen(db, Number(m[1]));
    if (path === '/api/admin/automatik') {
      if (method === 'GET') return getAutomatik(db, env);
      if (method === 'PATCH') return setAutomatik(db, env, await body());
    }

    if (path === '/api/admin/uppgifter') {
      if (method === 'GET') return listUppgifter(db, url.searchParams, who);
      if (method === 'POST') return createUppgift(db, await body(), who);
    }
    m = path.match(/^\/api\/admin\/uppgifter\/(\d{1,9})$/);
    if (m && method === 'PATCH') return updateUppgift(db, Number(m[1]), await body());

    if (path === '/api/admin/idag' && method === 'GET') return idag(db, who);
    if (path === '/api/admin/veckan' && method === 'GET') return veckan(db);
    if (path === '/api/admin/installningar') {
      if (method === 'GET') return getInstallningar(db);
      if (method === 'PATCH') return setInstallningar(db, await body());
    }
    m = path.match(/^\/api\/admin\/forslag\/(leads|uppgifter)\/(\d{1,9})$/);
    if (m && method === 'POST') return m[1] === 'leads' ? decideLeadForslag(db, Number(m[2]), await body(), who) : approveUppgift(db, Number(m[2]), await body());

    if (path === '/api/admin/omdomen' && method === 'GET') return listOmdomen(db);
    m = path.match(/^\/api\/admin\/omdomen\/(\d{1,9})$/);
    if (m && method === 'PATCH') return decideOmdome(db, Number(m[1]), await body(), who);

    if (path === '/api/admin/import/preview' && method === 'POST') return importPreview(db, await body(MAX_CSV + 10_000));
    if (path === '/api/admin/import/commit' && method === 'POST') return importCommit(db, await body(MAX_CSV + 10_000), who);
  } catch (error) {
    if (error?.badBody) return fel('Ogiltig eller för stor JSON.');
    throw error;
  }

  return fel('Finns inte.', 404);
}
