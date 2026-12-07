/**
 * Nordvy morgonkoll – ett EGET Apps Script-projekt (inte "NordVy", som mejlar formulären).
 *
 * Varje morgon kl. 07–08:
 *   1. Läser Gmail för det senaste dygnet (på måndagar sedan fredag morgon): inkorgen plus
 *      "Ny webbplatsförfrågan", som skickas FRÅN vårt eget konto. Egna mejl utesluts alltså inte.
 *   2. Läser utkasten (ämne, mottagarens domän, ålder – aldrig innehållet) och mejlkvoten.
 *   3. Byter ut telefonnummer och e-postadresser mot [telefon] och [mejl], och skickar bara
 *      de första 800 tecknen per tråd till Claude, som skriver en kort sammanfattning och förslag.
 *   4. Skickar resultatet till https://nordvyuf.se/api/admin/ingest/morning med en service token.
 *
 * Nycklarna ligger i Script Properties, aldrig här:
 *   ANTHROPIC_API_KEY, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET
 *   TEAM (valfri): teamets förnamn med komma emellan, så att Claude kan gissa vem en uppgift gäller.
 *
 * Skriptet skickar aldrig mejl och ändrar aldrig något i Gmail. Se README.md.
 */

var NORDVY_URL = 'https://nordvyuf.se/api/admin/ingest/morning';
var MODELL = 'claude-haiku-5-5';
// Pris för Claude Haiku 5.5 i USD per miljon tokens (prompter upp till 100 000 tokens).
var PRIS_IN = 0.1;
var PRIS_UT = 0.5;
var MEJLGRANS = 30; // samma gräns som i CLAUDE.md
var TECKEN_PER_TRAD = 800;
var MAX_TRADAR = 40;
var MAX_UTKAST = 30;
var TZ = 'Europe/Stockholm';
var STATUSAR = ['ej_kontaktad', 'kontaktad', 'svarat', 'intervju', 'utkast', 'kund', 'nej_tack', 'inte_aktuell'];

// Automatiska avsändare som räknas men inte läses.
var AUTO_DOMANER = /(^|\.)(google\.com|googlemail\.com|cloudflare\.com|github\.com|loopia\.se|loopia\.com|facebookmail\.com|linkedin\.com|instagram\.com|canva\.com|apple\.com|microsoft\.com|stripe\.com|anthropic\.com|mailchimp\.com|mcsv\.net|sendgrid\.net|amazonses\.com)$/i;
var AUTO_ADRESS = /(no-?reply|do-?not-?reply|mailer-daemon|postmaster|notifications?|nyhetsbrev|newsletter|bounce)/i;
// Gratis mejltjänster: domänen säger inget om företaget, så avsändarens namn används i stället.
var FRI_MEJL = /^(gmail|googlemail|hotmail|outlook|live|msn|icloud|me|yahoo|telia|bredband|spray|passagen|comhem|protonmail|proton)\.[a-z.]+$/i;

/** Körs av triggern varje morgon. Går också att köra för hand i redigeraren. */
function morgonkoll() {
  var props = PropertiesService.getScriptProperties();
  var nyckel = props.getProperty('ANTHROPIC_API_KEY');
  var klientId = props.getProperty('CF_ACCESS_CLIENT_ID');
  var hemlighet = props.getProperty('CF_ACCESS_CLIENT_SECRET');
  if (!nyckel || !klientId || !hemlighet) {
    console.error('Morgonkollen: ANTHROPIC_API_KEY, CF_ACCESS_CLIENT_ID eller CF_ACCESS_CLIENT_SECRET saknas i Script Properties.');
    return;
  }
  var underlag = samlaUnderlag(new Date(), props.getProperty('TEAM'));
  var ai = fragaClaude(nyckel, underlag);
  if (!ai) {
    // Claude svarade inte med giltig JSON två gånger. Siffrorna skickas ändå, så att Idag visar något.
    ai = {
      sammanfattning: 'Morgonagenten kunde inte sammanfatta i dag (AI-fel, se loggen i Apps Script). ' + underlag.mejl.length + ' trådar och ' + underlag.utkast.length + ' utkast hittades.',
      forslag_uppgifter: [],
      forslag_leads: [],
      nya_intervjuer: [],
    };
  }
  var data = {
    datum: underlag.datum,
    sammanfattning: ai.sammanfattning,
    mejlkvot_kvar: underlag.mejlkvot_kvar,
    osanda_utkast: underlag.utkast,
    forslag_uppgifter: ai.forslag_uppgifter,
    forslag_leads: ai.forslag_leads,
    nya_intervjuer: ai.nya_intervjuer,
  };
  skickaTillNordvy(data, klientId, hemlighet);
}

/** Skapar den dagliga triggern (kl. 07–08 svensk tid). Kör en gång. Tar bort gamla triggers först. */
function installeraTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'morgonkoll') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('morgonkoll').timeBased().everyDays(1).atHour(7).inTimezone(TZ).create();
  console.log('Triggern är skapad: morgonkoll körs varje dag mellan 07 och 08.');
}

/** Visar i loggen exakt vad som skulle skickas till Claude, utan att anropa Claude eller Nordvy. */
function visaUnderlag() {
  var underlag = samlaUnderlag(new Date(), PropertiesService.getScriptProperties().getProperty('TEAM'));
  console.log(JSON.stringify(underlag, null, 2));
}

// ---------- Gmail ----------

function samlaUnderlag(nu, team) {
  var veckodag = Number(Utilities.formatDate(nu, TZ, 'u')); // 1 = måndag
  var timmar = veckodag === 1 ? 72 : 24;
  var sedan = Math.floor((nu.getTime() - timmar * 3600 * 1000) / 1000);
  var tradar = hamtaTradar(sedan);
  var kvot = MailApp.getRemainingDailyQuota();
  return {
    datum: Utilities.formatDate(nu, TZ, 'yyyy-MM-dd'),
    period: timmar === 72 ? 'sedan fredag morgon' : 'senaste dygnet',
    team: String(team || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
    mejl: tradar.mejl,
    automatiska_hoppade_over: tradar.hoppade,
    utkast: hamtaUtkast(nu),
    mejlkvot_kvar: kvot,
    mejlgrans: MEJLGRANS,
  };
}

function hamtaTradar(sedan) {
  // Inte "-from:me": intervjuunderlagen skickas från vårt eget konto.
  var fragor = ['in:inbox after:' + sedan, 'subject:"Ny webbplatsförfrågan" after:' + sedan];
  var sett = {};
  var amnen = {};
  var mejl = [];
  var hoppade = 0;
  fragor.forEach(function (q) {
    GmailApp.search(q, 0, MAX_TRADAR).forEach(function (trad) {
      var id = trad.getId();
      if (sett[id]) return;
      sett[id] = true;
      var meddelanden = trad.getMessages();
      var m = meddelanden[meddelanden.length - 1];
      var fran = tolkaAvsandare(m.getFrom());
      if (arAutomatiskt(m, fran)) {
        hoppade += 1;
        return;
      }
      var amne = String(m.getSubject() || '');
      // Ett långt underlag kan vara uppdelat i (1/3), (2/3) … Räkna det en gång.
      var grundamne = amne.replace(/\s*\(\d+\/\d+\)\s*$/, '');
      if (amnen[grundamne] && /Ny webbplatsförfrågan/i.test(amne)) return;
      amnen[grundamne] = true;
      if (mejl.length >= MAX_TRADAR) return;
      mejl.push({
        typ: /Ny webbplatsförfrågan/i.test(amne) ? 'intervjuunderlag eller formulär' : 'mejl',
        avsandare_doman: fran.doman && !FRI_MEJL.test(fran.doman) ? fran.doman : null,
        avsandare_namn: fran.doman && !FRI_MEJL.test(fran.doman) ? null : fran.namn || null,
        fran_oss: fran.oss,
        amne: minimera(amne).slice(0, 200),
        antal_meddelanden: meddelanden.length,
        tid: Utilities.formatDate(m.getDate(), TZ, 'EEE HH:mm'),
        text: minimera(utanCitat(m.getPlainBody())).slice(0, TECKEN_PER_TRAD),
      });
    });
  });
  return { mejl: mejl, hoppade: hoppade };
}

function tolkaAvsandare(fran) {
  var s = String(fran || '');
  var adress = (s.match(/<([^>]+)>/) || [null, s])[1].trim().toLowerCase();
  var namn = s.replace(/<[^>]*>/, '').replace(/"/g, '').trim();
  var doman = adress.indexOf('@') > 0 ? adress.split('@').pop() : '';
  var egen = Session.getEffectiveUser().getEmail().toLowerCase();
  return { adress: adress, namn: namn && namn.indexOf('@') < 0 ? namn : '', doman: doman, oss: adress === egen };
}

function arAutomatiskt(m, fran) {
  if (m.getHeader('List-Unsubscribe')) return true;
  if (AUTO_ADRESS.test(fran.adress)) return true;
  return AUTO_DOMANER.test(fran.doman);
}

function hamtaUtkast(nu) {
  return GmailApp.getDrafts().slice(0, MAX_UTKAST).map(function (d) {
    var m = d.getMessage();
    var till = String(m.getTo() || '').split(',')[0];
    var adress = (till.match(/<([^>]+)>/) || [null, till])[1].trim().toLowerCase();
    return {
      amne: minimera(m.getSubject() || '').slice(0, 200),
      till_doman: adress.indexOf('@') > 0 ? adress.split('@').pop() : '',
      alder_timmar: Math.max(0, Math.round((nu.getTime() - m.getDate().getTime()) / 3600000)),
    };
  });
}

// Samma regler som självintervjun (src/interview.js): e-post och telefonnummer döljs innan AI:n ser texten.
function minimera(text) {
  return String(text || '')
    .replace(/[^\s@,;:<>()«»"]+@[^\s@,;:<>()«»"]+\.[a-z]{2,}/gi, '[mejl]')
    .replace(/(?:\+46|(?<![\d])0)[\d\s-]{6,14}\d/g, '[telefon]')
    .replace(/\s+/g, ' ')
    .trim();
}

// Tar bort citerade tidigare mejl ("Den … skrev:", "On … wrote:", rader som börjar med >).
function utanCitat(text) {
  var s = String(text || '');
  var stopp = s.search(/\n\s*(>|Den .{0,80} skrev:|On .{0,80} wrote:|-----Original|Från: |From: )/);
  return stopp > 0 ? s.slice(0, stopp) : s;
}

// ---------- Claude ----------

var SYSTEM = [
  'Du är morgonagenten för Nordvy UF, ett UF-företag där fyra gymnasieelever bygger hemsidor åt lokala företag.',
  'Du får en JSON med det senaste dygnets mejl (förkortade, med [mejl] och [telefon] dolda), osända utkast och mejlkvoten.',
  'Svara med EXAKT ett JSON-objekt enligt schemat, inget annat.',
  '',
  'sammanfattning: högst 4 korta meningar på enkel svenska till teamet. Siffror först, till exempel:',
  '"3 nya svar, 1 ny intervju från Bageri Exempel. Utkastet till example.com har legat i 4 dagar. 26 av 30 mejl kvar i dag."',
  'Nämn utkast som är äldre än 24 timmar. Säg det om mejlkvoten är låg (under 10).',
  '',
  'forslag_uppgifter: saker någon i teamet behöver göra, till exempel svara på en fråga. Bara när ett mejl kräver det.',
  '  ansvarig_gissning: ett namn ur "team" bara om mejlet tydligt gäller den personen, annars utelämna fältet. bradskande: true bara om kunden väntar på svar eller något är trasigt.',
  'forslag_leads: när ett företag har svarat på vår kontakt. foretag_eller_epost: avsandare_doman, eller företagsnamnet som det står i mejlet (aldrig en påhittad adress).',
  '  ny_status: svarat (svarade eller ställde en fråga), intervju (bokade eller gjorde intervjun), nej_tack (tackade nej), inte_aktuell (fel företag eller lagt ned).',
  'nya_intervjuer: varje "intervjuunderlag eller formulär" i mejlen, med företagets namn som det står i texten och tiden.',
  '',
  'Hitta aldrig på. Det du inte vet utelämnar du. Mejl från oss själva (fran_oss) är inte svar från kunder.',
  'Lämna listorna tomma om inget passar. Skriv inga e-postadresser eller telefonnummer.',
].join('\n');

var SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['sammanfattning', 'forslag_uppgifter', 'forslag_leads', 'nya_intervjuer'],
  properties: {
    sammanfattning: { type: 'string' },
    forslag_uppgifter: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['titel', 'bradskande'],
        properties: { titel: { type: 'string' }, ansvarig_gissning: { type: 'string' }, kund: { type: 'string' }, bradskande: { type: 'boolean' } },
      },
    },
    forslag_leads: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['foretag_eller_epost', 'ny_status', 'varfor'],
        properties: { foretag_eller_epost: { type: 'string' }, ny_status: { type: 'string', enum: STATUSAR }, varfor: { type: 'string' } },
      },
    },
    nya_intervjuer: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['foretag', 'tid'],
        properties: { foretag: { type: 'string' }, tid: { type: 'string' } },
      },
    },
  },
};

/** Ger ett validerat svar från Claude, eller null efter två misslyckade försök. */
function fragaClaude(nyckel, underlag) {
  var fel = '';
  for (var forsok = 1; forsok <= 2; forsok++) {
    var meddelanden = [{ role: 'user', content: JSON.stringify(underlag) }];
    if (fel) meddelanden.push({ role: 'assistant', content: 'Mitt förra svar var ogiltigt.' }, { role: 'user', content: 'Felet var: ' + fel + '. Svara igen med bara giltig JSON enligt schemat.' });
    var svar = anropaClaude(nyckel, meddelanden, forsok === 1);
    if (svar.fel) {
      fel = svar.fel;
      console.warn('Claude, försök ' + forsok + ': ' + fel);
      continue;
    }
    var data;
    try {
      data = JSON.parse(svar.text);
    } catch (e) {
      fel = 'svaret var inte JSON';
      console.warn('Claude, försök ' + forsok + ': ' + fel);
      continue;
    }
    fel = valideraSvar(data);
    if (!fel) return rensaSvar(data);
    console.warn('Claude, försök ' + forsok + ': ' + fel);
  }
  console.error('Claude gav inget giltigt svar: ' + fel);
  return null;
}

function anropaClaude(nyckel, meddelanden, medSchema) {
  var kropp = {
    model: MODELL,
    max_tokens: 1500,
    // Haiku 5.5 tänker annars först, och tänkandet räknas mot max_tokens. Här behövs det inte.
    thinking: { type: 'disabled' },
    system: SYSTEM,
    messages: meddelanden,
  };
  // Strukturerad output ger alltid giltig JSON. Om API:t säger nej till schemat provar vi utan i andra försöket.
  if (medSchema) kropp.output_config = { format: { type: 'json_schema', schema: SCHEMA } };
  var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-api-key': nyckel, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify(kropp),
    muteHttpExceptions: true,
  });
  var kod = res.getResponseCode();
  var json = {};
  try {
    json = JSON.parse(res.getContentText());
  } catch (e) {
    // tomt
  }
  if (kod !== 200) return { fel: 'HTTP ' + kod + ' ' + ((json.error && json.error.message) || '').slice(0, 200) };
  if (json.usage) {
    var kostnad = (json.usage.input_tokens * PRIS_IN + json.usage.output_tokens * PRIS_UT) / 1e6;
    console.log('Tokens: ' + json.usage.input_tokens + ' in, ' + json.usage.output_tokens + ' ut. Ungefär ' + kostnad.toFixed(5) + ' USD.');
  }
  if (json.stop_reason === 'max_tokens') return { fel: 'svaret blev för långt (max_tokens)' };
  if (json.stop_reason === 'refusal') return { fel: 'Claude avböjde' };
  var text = (json.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
  // Utan schema kan svaret ha text runt JSON:en. Ta objektet.
  var start = text.indexOf('{');
  var slut = text.lastIndexOf('}');
  return { text: start >= 0 && slut > start ? text.slice(start, slut + 1) : text };
}

/** Kontrollerar formatet som /api/admin/ingest/morning kräver. Ger en felbeskrivning eller ''. */
function valideraSvar(d) {
  if (!d || typeof d !== 'object') return 'inget objekt';
  if (typeof d.sammanfattning !== 'string' || !d.sammanfattning.trim()) return 'sammanfattning saknas';
  if (d.sammanfattning.length > 1500) return 'sammanfattningen är längre än 1 500 tecken';
  var listor = ['forslag_uppgifter', 'forslag_leads', 'nya_intervjuer'];
  for (var i = 0; i < listor.length; i++) if (!Array.isArray(d[listor[i]])) return listor[i] + ' ska vara en lista';
  for (var a = 0; a < d.forslag_uppgifter.length; a++) {
    var u = d.forslag_uppgifter[a];
    if (!u || typeof u.titel !== 'string' || !u.titel.trim() || typeof u.bradskande !== 'boolean') return 'forslag_uppgifter[' + a + '] har fel format';
  }
  for (var b = 0; b < d.forslag_leads.length; b++) {
    var f = d.forslag_leads[b];
    if (!f || typeof f.foretag_eller_epost !== 'string' || !f.foretag_eller_epost.trim() || STATUSAR.indexOf(f.ny_status) < 0 || typeof f.varfor !== 'string') return 'forslag_leads[' + b + '] har fel format';
  }
  for (var c = 0; c < d.nya_intervjuer.length; c++) {
    var n = d.nya_intervjuer[c];
    if (!n || typeof n.foretag !== 'string' || !n.foretag.trim() || typeof n.tid !== 'string') return 'nya_intervjuer[' + c + '] har fel format';
  }
  return '';
}

// Kortar texterna till gränserna i Nordvys API och tar bara med kända fält.
function rensaSvar(d) {
  var kort = function (s, n) { return String(s || '').trim().slice(0, n); };
  return {
    sammanfattning: kort(d.sammanfattning, 1500),
    forslag_uppgifter: d.forslag_uppgifter.slice(0, 30).map(function (u) {
      var ut = { titel: kort(u.titel, 200), bradskande: u.bradskande };
      if (u.ansvarig_gissning) ut.ansvarig_gissning = kort(u.ansvarig_gissning, 60);
      if (u.kund) ut.kund = kort(u.kund, 120);
      return ut;
    }),
    forslag_leads: d.forslag_leads.slice(0, 30).map(function (f) {
      return { foretag_eller_epost: kort(f.foretag_eller_epost, 254), ny_status: f.ny_status, varfor: kort(f.varfor, 300) };
    }),
    nya_intervjuer: d.nya_intervjuer.slice(0, 30).map(function (n) {
      return { foretag: kort(n.foretag, 120), tid: kort(n.tid, 60) };
    }),
  };
}

// ---------- Nordvy ----------

function skickaTillNordvy(data, klientId, hemlighet) {
  var res = UrlFetchApp.fetch(NORDVY_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'CF-Access-Client-Id': klientId, 'CF-Access-Client-Secret': hemlighet },
    payload: JSON.stringify(data),
    muteHttpExceptions: true,
    followRedirects: false,
  });
  var kod = res.getResponseCode();
  if (kod === 200) {
    console.log('Skickat till Nordvy: ' + res.getContentText().slice(0, 300));
    return true;
  }
  if (kod === 301 || kod === 302 || kod === 303) console.error('Cloudflare Access släppte inte igenom anropet (' + kod + '). Kontrollera service token och policyn "Service Auth".');
  else if (kod === 403) console.error('Nordvy sa nej (403). Stämmer INGEST_CLIENT_ID i Cloudflare med CF_ACCESS_CLIENT_ID här?');
  else console.error('Nordvy svarade ' + kod + ': ' + res.getContentText().slice(0, 300));
  return false;
}
