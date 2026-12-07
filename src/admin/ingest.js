// Ingest: data från agenterna (bara med service token, se auth.js).
//   POST /api/admin/ingest/morning  morgonagenten (tools/morgonkoll/), en gång per dag
//   POST /api/admin/ingest/leads    den framtida leadsagenten (byggs inte än)
// Allt blir förslag. Inget ändrar leads, kunder eller uppgifter förrän någon har godkänt det på Idag.

import { adminJson, fel, text, isDate, nowIso, norms, normName, normEmail, findMatch, STATUS } from './util.js';
import { readLead } from './leads.js';

const MAX_LISTA = 30;
// Gratis mejltjänster: domänen säger inget om vilket företag det är.
const FRI_MEJL = /^(gmail|googlemail|hotmail|outlook|live|msn|icloud|me|yahoo|telia|bredband|spray|passagen|comhem|protonmail|proton)\.[a-z.]+$/i;
// Ordningen i säljtratten, för att inte föreslå "intervju" för en lead som redan är kund.
const STEG = { förslag: 0, ej_kontaktad: 1, kontaktad: 2, svarat: 3, intervju: 4, utkast: 5, kund: 6, nej_tack: 7, inte_aktuell: 7 };

const list = (v) => (Array.isArray(v) ? v.slice(0, MAX_LISTA) : []);

// Kontrollerar morgonagentens JSON. Ogiltiga poster i listorna hoppas över och räknas.
export function readMorning(input) {
  if (!isDate(input.datum)) return { error: 'datum ska vara ÅÅÅÅ-MM-DD.' };
  const sammanfattning = text(input.sammanfattning, 1500);
  if (sammanfattning === undefined) return { error: 'sammanfattning får vara högst 1 500 tecken.' };
  const kvot = input.mejlkvot_kvar;
  if (kvot != null && (!Number.isInteger(kvot) || kvot < 0 || kvot > 2000)) return { error: 'mejlkvot_kvar ska vara ett heltal.' };
  let ogiltiga = 0;
  const keep = (arr, fn) =>
    list(arr)
      .map((x) => (x && typeof x === 'object' ? fn(x) : null))
      .filter((x) => (x ? true : ((ogiltiga += 1), false)));
  const data = {
    datum: input.datum,
    sammanfattning: sammanfattning || '',
    mejlkvot_kvar: kvot ?? null,
    osanda_utkast: keep(input.osanda_utkast, (u) => {
      const amne = text(u.amne, 200);
      const doman = text(u.till_doman, 120);
      const h = Number(u.alder_timmar);
      if (amne === undefined || doman === undefined || !Number.isFinite(h) || h < 0) return null;
      return { amne: amne || '', till_doman: doman || '', alder_timmar: Math.round(h) };
    }),
    forslag_uppgifter: keep(input.forslag_uppgifter, (u) => {
      const titel = text(u.titel, 200);
      if (!titel) return null;
      const gissning = text(u.ansvarig_gissning, 60);
      const kund = text(u.kund, 120);
      return { titel, ansvarig_gissning: gissning || null, kund: kund || null, bradskande: u.bradskande === true };
    }),
    forslag_leads: keep(input.forslag_leads, (f) => {
      const vem = text(f.foretag_eller_epost, 254);
      const varfor = text(f.varfor, 300);
      if (!vem || varfor === undefined || !STATUS.includes(f.ny_status) || f.ny_status === 'förslag') return null;
      return { foretag_eller_epost: vem, ny_status: f.ny_status, varfor: varfor || '' };
    }),
    nya_intervjuer: keep(input.nya_intervjuer, (i) => {
      const foretag = text(i.foretag, 120);
      const tid = text(i.tid, 60);
      if (!foretag || tid === undefined) return null;
      return { foretag, tid: tid || '' };
    }),
  };
  return { data, ogiltiga };
}

// Hittar en lead från ett företagsnamn, en e-postadress eller en domän. Ger null om inget säkert finns.
export async function matchLead(db, value) {
  const v = String(value || '').trim();
  const order = 'ORDER BY uppdaterad DESC LIMIT 1';
  if (v.includes('@')) {
    const e = normEmail(v);
    if (e) {
      const hit = await db.prepare(`SELECT id, foretag, status FROM leads WHERE epost_norm = ? ${order}`).bind(e).first();
      if (hit) return hit;
    }
  }
  const domain = (v.includes('@') ? v.split('@').pop() : v).toLowerCase().replace(/^www\./, '');
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(domain) && !FRI_MEJL.test(domain)) {
    const hit = await db
      .prepare(`SELECT id, foretag, status FROM leads WHERE epost_norm LIKE ? OR lower(webb_social) LIKE ? ${order}`)
      .bind(`%@${domain}`, `%${domain}%`)
      .first();
    if (hit) return hit;
    if (!v.includes('@')) return null;
  }
  const n = normName(v);
  if (n.length < 3) return null;
  const exact = await db.prepare(`SELECT id, foretag, status FROM leads WHERE namn_norm = ? ${order}`).bind(n).first();
  if (exact) return exact;
  if (n.length < 5) return null;
  // Delvis träff bara om den är entydig.
  const { results } = await db.prepare("SELECT id, foretag, status FROM leads WHERE namn_norm LIKE ? ESCAPE '\\' LIMIT 2").bind(`%${n.replace(/[\\%_]/g, (c) => `\\${c}`)}%`).all();
  return results.length === 1 ? results[0] : null;
}

export async function ingestMorning(db, input) {
  const r = readMorning(input);
  if (r.error) return fel(r.error);
  const d = r.data;
  const now = nowIso();
  const team = (await db.prepare('SELECT namn FROM team WHERE aktiv = 1').all()).results.map((x) => x.namn);
  const teamNamn = (g) => (g ? team.find((t) => t.toLowerCase() === g.toLowerCase()) || null : null);

  const st = [
    db
      .prepare('INSERT INTO morgon (datum, sammanfattning, raw_json, skapad) VALUES (?, ?, ?, ?) ON CONFLICT (datum) DO UPDATE SET sammanfattning = excluded.sammanfattning, raw_json = excluded.raw_json, skapad = excluded.skapad')
      .bind(d.datum, d.sammanfattning, JSON.stringify(d), now),
    // Kör agenten igen samma dag ersätts dagens förslag som ingen har hanterat än.
    db.prepare("DELETE FROM uppgifter WHERE status = 'förslag' AND kalla = 'morgonagent' AND morgon_datum = ?").bind(d.datum),
    db.prepare("DELETE FROM lead_forslag WHERE status = 'förslag' AND datum = ?").bind(d.datum),
  ];
  const uppgift = (titel, { ansvarig = null, kund_id = null, lead_id = null, bradskande = false } = {}) =>
    db
      .prepare("INSERT INTO uppgifter (titel, ansvarig, status, kalla, bradskande, kund_id, lead_id, morgon_datum, skapad) VALUES (?, ?, 'förslag', 'morgonagent', ?, ?, ?, ?, ?)")
      .bind(titel.slice(0, 200), ansvarig, bradskande ? 1 : 0, kund_id, lead_id, d.datum, now);
  const forslag = (lead, ny_status, vem_text, varfor) =>
    db.prepare("INSERT INTO lead_forslag (lead_id, vem_text, ny_status, varfor, status, datum, skapad) VALUES (?, ?, ?, ?, 'förslag', ?, ?)").bind(lead.id, vem_text, ny_status, varfor, d.datum, now);

  const count = { uppgifter: 0, lead_forslag: 0, okanda: 0 };
  for (const u of d.forslag_uppgifter) {
    const kund = u.kund ? await db.prepare('SELECT id FROM kunder WHERE lower(namn) = lower(?) LIMIT 1').bind(u.kund).first() : null;
    st.push(uppgift(u.titel, { ansvarig: teamNamn(u.ansvarig_gissning), kund_id: kund?.id ?? null, bradskande: u.bradskande }));
    count.uppgifter += 1;
  }
  const planned = new Set();
  for (const f of d.forslag_leads) {
    const lead = await matchLead(db, f.foretag_eller_epost);
    if (!lead) {
      st.push(uppgift(`Okänt svar från ${f.foretag_eller_epost}${f.varfor ? `: ${f.varfor}` : ''}`));
      count.okanda += 1;
      continue;
    }
    const key = `${lead.id}|${f.ny_status}`;
    if (lead.status === f.ny_status || planned.has(key)) continue;
    planned.add(key);
    st.push(forslag(lead, f.ny_status, f.foretag_eller_epost, f.varfor));
    count.lead_forslag += 1;
  }
  for (const i of d.nya_intervjuer) {
    const lead = await matchLead(db, i.foretag);
    if (lead) {
      const key = `${lead.id}|intervju`;
      if (STEG[lead.status] < STEG.intervju && !planned.has(key)) {
        planned.add(key);
        st.push(forslag(lead, 'intervju', i.foretag, `Nytt intervjuunderlag${i.tid ? ` (${i.tid})` : ''}`));
        count.lead_forslag += 1;
      }
    } else {
      st.push(uppgift(`Nytt intervjuunderlag från ${i.foretag} – lägg in som lead`));
      count.uppgifter += 1;
    }
  }
  await db.batch(st);
  return adminJson({ ok: true, datum: d.datum, ...count, ogiltiga: r.ogiltiga });
}

// Leadsagenten (framtida): leads blir förslag med källa "agent". Dubbletter och spärrade hoppas över.
export async function ingestLeads(db, input) {
  if (!Array.isArray(input.leads)) return fel('Skicka { leads: [...] }.');
  if (input.leads.length > 200) return fel('Högst 200 leads åt gången.');
  const now = nowIso();
  const res = { nya: 0, dubbletter: 0, sparrade: 0, ogiltiga: 0 };
  const seen = new Set();
  const st = [];
  for (const raw of input.leads) {
    if (!raw || typeof raw !== 'object') {
      res.ogiltiga += 1;
      continue;
    }
    const { status: _s, kalla: _k, agare: _a, ...rest } = raw;
    const parsed = readLead(rest);
    if (!parsed.ok) {
      res.ogiltiga += 1;
      continue;
    }
    const v = { bolagsform: 'okänd', ...parsed.values };
    const n = norms(v);
    const keys = [n.tel_norm && `t:${n.tel_norm}`, n.namn_norm && n.ort_norm && `n:${n.namn_norm}|${n.ort_norm}`].filter(Boolean);
    if (keys.some((k) => seen.has(k)) || (await findMatch(db, 'leads', n, { phoneAndNameOnly: true }))) {
      res.dubbletter += 1;
      continue;
    }
    if (await findMatch(db, 'sparr', n)) {
      res.sparrade += 1;
      continue;
    }
    keys.forEach((k) => seen.add(k));
    st.push(
      db
        .prepare(
          `INSERT INTO leads (foretag, bolagsform, bransch, ort, telefon, epost, webb_social, kalla, tipsad_av, poang, status, anteckning, namn_norm, ort_norm, tel_norm, epost_norm, skapad, uppdaterad)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'agent', ?, ?, 'förslag', ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(v.foretag, v.bolagsform, v.bransch ?? null, v.ort ?? null, v.telefon ?? null, v.epost ?? null, v.webb_social ?? null, v.tipsad_av ?? null, v.poang ?? null, v.anteckning ?? null, n.namn_norm, n.ort_norm, n.tel_norm, n.epost_norm, now, now),
    );
    res.nya += 1;
  }
  for (let i = 0; i < st.length; i += 50) await db.batch(st.slice(i, i + 50));
  return adminJson({ ok: true, ...res });
}
