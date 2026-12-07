// Tester för morgonagenten (tools/morgonkoll/Code.gs). Skriptet körs i Node med låtsasversioner av
// Gmail, UrlFetchApp och de andra Apps Script-tjänsterna. All data är påhittad.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { readMorning } from '../src/admin/ingest.js';

const CODE = readFileSync(new URL('../tools/morgonkoll/Code.gs', import.meta.url), 'utf8');
const EGEN = 'nordvy-test@example.com';

function formatDate(date, tz, pattern) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(date).map((x) => [x.type, x.value]));
  const dow = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
  return pattern.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('EEE', p.weekday).replace('HH', p.hour).replace('mm', p.minute).replace(/^u$/, String(dow));
}

function msg({ from, subject, body, date = new Date(), headers = {}, to = '' }) {
  return { getFrom: () => from, getSubject: () => subject, getPlainBody: () => body, getDate: () => date, getHeader: (h) => headers[h] || '', getTo: () => to };
}
const thread = (id, messages) => ({ getId: () => id, getMessages: () => messages });

function run({ threads = {}, drafts = [], claude = [], now = new Date('2026-12-08T06:30:00Z'), props = {} } = {}) {
  const searches = [];
  const calls = [];
  const logs = [];
  const claudeReplies = [...claude];
  const ctx = {
    console: { log: (s) => logs.push(['log', s]), warn: (s) => logs.push(['warn', s]), error: (s) => logs.push(['error', s]) },
    Date: class extends Date {
      constructor(...a) {
        super(...(a.length ? a : [now]));
      }
    },
    Math,
    JSON,
    String,
    Number,
    Array,
    Object,
    GmailApp: { search: (q) => (searches.push(q), threads[q.split(' after:')[0]] || []), getDrafts: () => drafts.map((m) => ({ getMessage: () => m })) },
    MailApp: { getRemainingDailyQuota: () => 26 },
    Session: { getEffectiveUser: () => ({ getEmail: () => EGEN }) },
    Utilities: { formatDate },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => ({ ANTHROPIC_API_KEY: 'test-nyckel', CF_ACCESS_CLIENT_ID: 'test-id.access', CF_ACCESS_CLIENT_SECRET: 'test-hemlighet', TEAM: 'Testa, Tvåan', ...props })[k] ?? null }) },
    ScriptApp: {},
    UrlFetchApp: {
      fetch: (url, opts) => {
        calls.push({ url, opts, body: JSON.parse(opts.payload) });
        if (url.startsWith('https://api.anthropic.com/')) {
          const r = claudeReplies.shift() || { status: 500, json: { error: { message: 'slut' } } };
          return { getResponseCode: () => r.status, getContentText: () => JSON.stringify(r.json) };
        }
        return { getResponseCode: () => 200, getContentText: () => '{"ok":true}' };
      },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(CODE, ctx);
  ctx.morgonkoll();
  return { searches, calls, logs, ctx };
}

const ok = (obj, usage = { input_tokens: 4200, output_tokens: 380 }) => ({ status: 200, json: { content: [{ type: 'text', text: JSON.stringify(obj) }], stop_reason: 'end_turn', usage } });
const svar = {
  sammanfattning: '1 nytt svar från bageri.example.com. 1 nytt intervjuunderlag. Utkastet till example.com har legat i 2 dagar.',
  forslag_uppgifter: [{ titel: 'Svara Bageri Exempel om priset', bradskande: true, ansvarig_gissning: 'Testa' }],
  forslag_leads: [{ foretag_eller_epost: 'bageri.example.com', ny_status: 'svarat', varfor: 'Frågade om priset' }],
  nya_intervjuer: [{ foretag: 'Testfirman', tid: 'tis 02:14' }],
};

const THREADS = {
  'in:inbox': [
    thread('t1', [msg({ from: 'Anna Exempel <anna@bageri.example.com>', subject: 'Re: Hemsida', body: 'Hej! Vad kostar det? Ring mig på 070-000 00 03 eller anna@bageri.example.com\n\nDen 5 dec. 2026 skrev Nordvy:\n> gammal text med 0700000099' })]),
    thread('t2', [msg({ from: 'Nyhetsbrev <info@butik.example.com>', subject: 'Rea!', body: 'x', headers: { 'List-Unsubscribe': '<mailto:x>' } })]),
    thread('t3', [msg({ from: 'Google <no-reply@accounts.google.com>', subject: 'Säkerhetsvarning', body: 'x' })]),
    thread('t4', [msg({ from: 'Lisa <lisa@gmail.example>', subject: 'Fråga', body: 'Hej, jag har en salong i Ystad.' })]),
  ],
  'subject:"Ny webbplatsförfrågan"': [
    thread('t5', [msg({ from: `Nordvy — webbformulär <${EGEN}>`, subject: 'Ny webbplatsförfrågan: Testfirman (1/2)', body: 'Företag: Testfirman\nTelefon: +46 70 000 00 04\nE-post: kund@example.com' })]),
    thread('t6', [msg({ from: `Nordvy — webbformulär <${EGEN}>`, subject: 'Ny webbplatsförfrågan: Testfirman (2/2)', body: 'fortsättning' })]),
    thread('t1', []), // samma tråd i båda sökningarna räknas en gång
  ],
};
const DRAFTS = [msg({ from: EGEN, subject: 'Ditt utkast från Nordvy', body: 'hemlig text', to: 'Kund <kund@example.com>', date: new Date('2026-12-06T06:00:00Z') })];

test('hela morgonen: rätt sökningar, inga adresser eller nummer till Claude, och giltig JSON till Nordvy', () => {
  const { searches, calls, logs } = run({ threads: THREADS, drafts: DRAFTS, claude: [ok(svar)] });
  assert.ok(searches.every((q) => !/-from:me/.test(q)), 'egna mejl får inte uteslutas');
  assert.ok(searches.some((q) => q.startsWith('subject:"Ny webbplatsförfrågan"')));
  // Tisdag: senaste dygnet.
  const after = Number(searches[0].split('after:')[1]);
  assert.equal(new Date('2026-12-08T06:30:00Z').getTime() / 1000 - after, 24 * 3600);

  const [toClaude, toNordvy] = calls;
  assert.equal(toClaude.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(toClaude.body.model, 'claude-haiku-5-5');
  assert.equal(toClaude.opts.headers['anthropic-version'], '2023-06-01');
  assert.equal(toClaude.body.max_tokens, 1500);
  const sent = toClaude.body.messages[0].content;
  assert.doesNotMatch(sent, /@/, 'inga e-postadresser alls');
  assert.doesNotMatch(sent, /anna@|lisa@gmail|kund@example\.com|nordvy-test@/);
  assert.doesNotMatch(sent, /070|0700|\+46/);
  assert.doesNotMatch(sent, /gammal text|hemlig text/, 'citat och utkastens innehåll skickas inte');
  const underlag = JSON.parse(sent);
  assert.equal(underlag.automatiska_hoppade_over, 2);
  assert.equal(underlag.mejl.length, 3); // bageriet, Lisa, underlaget (en gång)
  assert.equal(underlag.mejl[0].avsandare_doman, 'bageri.example.com');
  assert.equal(underlag.mejl[1].avsandare_doman, null); // gmail säger inget om företaget
  assert.equal(underlag.mejl[1].avsandare_namn, 'Lisa');
  assert.equal(underlag.mejl[2].fran_oss, true);
  assert.deepEqual(underlag.team, ['Testa', 'Tvåan']);

  assert.equal(toNordvy.url, 'https://nordvyuf.se/api/admin/ingest/morning');
  assert.equal(toNordvy.opts.headers['CF-Access-Client-Id'], 'test-id.access');
  assert.equal(toNordvy.opts.headers['CF-Access-Client-Secret'], 'test-hemlighet');
  const body = toNordvy.body;
  assert.equal(body.datum, '2026-12-08');
  assert.equal(body.mejlkvot_kvar, 26);
  assert.deepEqual(body.osanda_utkast, [{ amne: 'Ditt utkast från Nordvy', till_doman: 'example.com', alder_timmar: 49 }]);
  const check = readMorning(body);
  assert.equal(check.error, undefined);
  assert.equal(check.ogiltiga, 0);
  assert.ok(logs.some(([, s]) => /Tokens: 4200 in, 380 ut/.test(s)));
});

test('måndag: läser sedan fredag morgon (72 timmar)', () => {
  const { searches } = run({ claude: [ok(svar)], now: new Date('2026-12-07T06:30:00Z') });
  const after = Number(searches[0].split('after:')[1]);
  assert.equal(new Date('2026-12-07T06:30:00Z').getTime() / 1000 - after, 72 * 3600);
});

test('ogiltig JSON första gången: ett nytt försök utan schema, med felet', () => {
  const trasig = { status: 200, json: { content: [{ type: 'text', text: '{"sammanfattning": ""}' }], stop_reason: 'end_turn' } };
  const { calls } = run({ claude: [trasig, ok(svar)] });
  assert.equal(calls.length, 3);
  assert.ok(calls[0].body.output_config, 'första försöket har schemat');
  assert.equal(calls[1].body.output_config, undefined);
  assert.match(calls[1].body.messages.at(-1).content, /sammanfattning saknas/);
  assert.equal(calls[2].body.sammanfattning, svar.sammanfattning);
});

test('två misslyckanden: siffrorna skickas ändå, med en ärlig sammanfattning', () => {
  const { calls, logs } = run({ threads: THREADS, drafts: DRAFTS, claude: [{ status: 529, json: { error: { message: 'Overloaded' } } }, { status: 529, json: {} }] });
  const body = calls.at(-1).body;
  assert.match(body.sammanfattning, /kunde inte sammanfatta/);
  assert.deepEqual(body.forslag_leads, []);
  assert.equal(body.osanda_utkast.length, 1);
  assert.equal(readMorning(body).error, undefined);
  assert.ok(logs.some(([t]) => t === 'error'));
});

test('saknade nycklar: inget anropas', () => {
  const { calls, logs } = run({ props: { ANTHROPIC_API_KEY: null } });
  assert.equal(calls.length, 0);
  assert.match(logs[0][1], /saknas i Script Properties/);
});

test('valideringen stoppar fel status, för lång sammanfattning och fel typer', () => {
  const { ctx } = run({ claude: [ok(svar)] });
  assert.equal(ctx.valideraSvar(svar), '');
  assert.match(ctx.valideraSvar({ ...svar, sammanfattning: 'x'.repeat(1501) }), /1 500/);
  assert.match(ctx.valideraSvar({ ...svar, forslag_leads: [{ foretag_eller_epost: 'x', ny_status: 'förslag', varfor: '' }] }), /forslag_leads/);
  assert.match(ctx.valideraSvar({ ...svar, forslag_uppgifter: [{ titel: 'x', bradskande: 'ja' }] }), /forslag_uppgifter/);
  assert.match(ctx.valideraSvar({ ...svar, nya_intervjuer: 'ingen' }), /lista/);
  assert.equal(ctx.minimera('Ring 070-123 45 67 eller +46701234567, mejla a.b@example.com'), 'Ring [telefon] eller [telefon], mejla [mejl]');
});
