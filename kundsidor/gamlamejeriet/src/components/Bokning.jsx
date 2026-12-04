// Bokningen som den ska fungera: välj datum (in och ut), antal gäster och rum eller hus. Sammanfattningen visar
// nätter och ett ungefärligt totalpris. "Gå vidare till betalning" öppnar en ruta: kalendern (Smoobu) och
// kortbetalningen (Stripe) kopplas när kundens konton finns. Utkastet skickar ingenting.
//
// Lediga datum: hamtaLedigt() ska senare hämta från workern, till exempel
//   GET /api/kund/gamlamejeriet/ledigt?fran=2026-12-01&till=2027-02-28  →  { "upptaget": ["2026-12-24", …] }
// som i sin tur frågar Smoobus API. Tills dess visas inga lediga eller upptagna datum alls (inga påhittade).
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DRAFT, FAKTA, HUSREGLER, RUM, href, kr } from '../data.js';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog.jsx';
import { Button } from './ui/button.jsx';
import { Todo } from './Todo.jsx';

const LEDIGT_API = null; // href('../../api/kund/gamlamejeriet/ledigt') när API:t finns

async function hamtaLedigt() {
  if (!LEDIGT_API) return null;
  try {
    const res = await fetch(LEDIGT_API);
    return res.ok ? new Set((await res.json()).upptaget || []) : null;
  } catch {
    return null;
  }
}

const BOENDEN = [...RUM.map((r) => ({ id: r.slug, namn: r.namn })), { id: 'attefallshuset', namn: 'Attefallshuset' }];
const MANADER = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
const VECKODAGAR = ['mån', 'tis', 'ons', 'tor', 'fre', 'lör', 'sön'];

// Datum som text "ÅÅÅÅ-MM-DD" i lokal tid, så att jämförelser blir enkla.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fran = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const natter = (a, b) => Math.round((fran(b) - fran(a)) / 864e5);
const lang = (s) => {
  const d = fran(s);
  return `${d.getDate()} ${MANADER[d.getMonth()]} ${d.getFullYear()}`;
};

function Manad({ ar, manad, idag, inDatum, utDatum, valj, upptaget, fokus, tangent }) {
  const forsta = new Date(ar, manad, 1);
  const tomma = (forsta.getDay() + 6) % 7; // måndag först
  const dagar = new Date(ar, manad + 1, 0).getDate();
  return (
    <div>
      <p className="ui mb-3 text-[16px] font-medium capitalize">
        {MANADER[manad]} {ar}
      </p>
      <div className="grid grid-cols-7 gap-1" role="group" aria-label={`${MANADER[manad]} ${ar}`}>
        {VECKODAGAR.map((v) => (
          <span key={v} className="ui pb-1 text-center text-[13px] text-svartgron/70" aria-hidden="true">
            {v}
          </span>
        ))}
        {Array.from({ length: tomma }, (_, i) => (
          <span key={`t${i}`} />
        ))}
        {Array.from({ length: dagar }, (_, i) => {
          const s = iso(new Date(ar, manad, i + 1));
          const passerat = s < idag;
          const taget = upptaget?.has(s);
          const vald = s === inDatum || s === utDatum;
          const mellan = inDatum && utDatum && s > inDatum && s < utDatum;
          return (
            <button
              key={s}
              type="button"
              className={`dag h-11 rounded-[3px] border border-svartgron/10 text-[15px] hover:bg-salvia ${mellan ? 'i-spannet' : ''} ${s === idag ? 'idag' : ''}`}
              aria-pressed={vald}
              aria-current={s === idag ? 'date' : undefined}
              aria-label={`${lang(s)}${s === idag ? ', i dag' : ''}${s === inDatum ? ', incheckning' : ''}${s === utDatum ? ', utcheckning' : ''}${taget ? ', upptaget' : ''}`}
              disabled={passerat || taget}
              data-dag={s}
              // Bara en dag i taget går att nå med Tab. Piltangenterna flyttar mellan dagarna.
              tabIndex={s === fokus ? 0 : -1}
              onKeyDown={(e) => tangent(e, s)}
              onClick={() => valj(s)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Bokning({ forvalt = '' }) {
  const [idag, setIdag] = useState('');
  const [visa, setVisa] = useState(null); // första månaden som visas
  const [inDatum, setIn] = useState('');
  const [utDatum, setUt] = useState('');
  const [gaster, setGaster] = useState(2);
  const [boende, setBoende] = useState(forvalt);
  const [upptaget, setUpptaget] = useState(null);
  const [fel, setFel] = useState('');
  const [oppen, setOppen] = useState(false);
  const [fokus, setFokus] = useState('');
  const flytta_fokus = useRef(false);
  const kalender = useRef(null);
  const boendeVal = useRef(null);
  // Knappen som öppnade rutan får fokus tillbaka när den stängs.
  const oppnare = useRef(null);

  // Dagens datum och vilket rum som är valt sätts i webbläsaren, så att förrenderingen inte låser ett datum.
  useEffect(() => {
    const d = new Date();
    setIdag(iso(d));
    setFokus(iso(d));
    setVisa({ ar: d.getFullYear(), manad: d.getMonth() });
    const rum = new URLSearchParams(location.search).get('rum');
    if (rum && BOENDEN.some((b) => b.id === rum)) setBoende(rum);
    hamtaLedigt().then(setUpptaget);
  }, []);

  // Piltangenter: en dag eller en vecka. PageUp/PageDown: en månad. Kalendern bläddrar med när det behövs.
  const tangent = (e, s) => {
    const steg = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    const manadSteg = { PageUp: -1, PageDown: 1 }[e.key];
    if (steg === undefined && manadSteg === undefined) return;
    e.preventDefault();
    const d = fran(s);
    if (steg) d.setDate(d.getDate() + steg);
    else d.setMonth(d.getMonth() + manadSteg);
    let ny = iso(d);
    if (ny < idag) ny = idag;
    flytta_fokus.current = true;
    setFokus(ny);
  };
  // Flytta fokus till den nya dagen. Syns den inte (en annan månad, eller andra månaden på mobil): bläddra dit först.
  useEffect(() => {
    if (!flytta_fokus.current || !fokus) return;
    const el = document.querySelector(`[data-dag="${fokus}"]`);
    if (el && el.offsetParent) {
      flytta_fokus.current = false;
      el.focus();
    } else {
      const d = fran(fokus);
      setVisa({ ar: d.getFullYear(), manad: d.getMonth() });
    }
  }, [fokus, visa]);

  const valj = (s) => {
    setFokus(s);
    setFel('');
    if (!inDatum || utDatum || s <= inDatum) {
      setIn(s);
      setUt('');
    } else setUt(s);
  };
  const n = inDatum && utDatum ? natter(inDatum, utDatum) : 0;
  const pris = FAKTA.prisPerNatt;
  const manader = useMemo(() => {
    if (!visa) return [];
    return [0, 1].map((k) => {
      const d = new Date(visa.ar, visa.manad + k, 1);
      return { ar: d.getFullYear(), manad: d.getMonth() };
    });
  }, [visa]);
  // Dagen som går att nå med Tab: den med fokus om den syns, annars första valbara dagen i första synliga månaden.
  const synligFokus = (() => {
    if (!manader.length) return '';
    const syns = (s) => manader.some((m) => fran(s).getFullYear() === m.ar && fran(s).getMonth() === m.manad);
    if (fokus && syns(fokus)) return fokus;
    const forsta = iso(new Date(manader[0].ar, manader[0].manad, 1));
    return forsta < idag ? idag : forsta;
  })();
  const kanBakat = visa && idag && (visa.ar > fran(idag).getFullYear() || visa.manad > fran(idag).getMonth());
  const flytta = (steg) => setVisa((v) => {
    const d = new Date(v.ar, v.manad + steg, 1);
    return { ar: d.getFullYear(), manad: d.getMonth() };
  });

  const vidare = () => {
    // Vid fel: skrolla mjukt till kalendern (eller rum-valet) och flytta fokus dit. Felet i rutan under knappen är role="alert".
    const tillFelet = (el, text) => {
      setFel(text);
      if (!el) return;
      const lugnt = matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: lugnt ? 'auto' : 'smooth', block: 'center' });
      el.focus({ preventScroll: true });
    };
    if (!inDatum || !utDatum) return tillFelet(kalender.current?.querySelector('[data-dag][tabindex="0"]') || kalender.current, 'Välj datum för incheckning och utcheckning i kalendern.');
    if (!boende) return tillFelet(boendeVal.current, 'Välj vilket rum eller om ni vill bo i attefallshuset.');
    setFel('');
    oppnare.current = document.activeElement;
    setOppen(true);
  };

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-x-0">
      <div className="lg:col-span-7 lg:pr-12">
        <h2 className="text-[30px]">Datum</h2>
        <p className="ui mt-1 text-[15px] text-svartgron/80">
          Välj först dagen ni kommer och sedan dagen ni åker. Med tangentbordet: piltangenterna flyttar mellan dagarna.{' '}
          {!upptaget && <Todo>Lediga datum syns här när kalendern är kopplad till Booking och Airbnb.</Todo>}
        </p>
        {/* Kalendern ritas i webbläsaren (dagens datum). Platsen är reserverad så att sidan inte hoppar. */}
        <div className="min-h-[420px]" ref={kalender} tabIndex={-1}>
        {visa ? (
          <div className="mt-5">
            <div className="ui mb-3 flex items-center justify-between">
              <button type="button" className="grid h-11 w-11 place-items-center rounded-[3px] hover:bg-salvia disabled:opacity-30" onClick={() => flytta(-1)} disabled={!kanBakat}>
                <ChevronLeft size={22} aria-hidden="true" />
                <span className="sr-only">Föregående månad</span>
              </button>
              <button type="button" className="grid h-11 w-11 place-items-center rounded-[3px] hover:bg-salvia" onClick={() => flytta(1)}>
                <ChevronRight size={22} aria-hidden="true" />
                <span className="sr-only">Nästa månad</span>
              </button>
            </div>
            <div className="grid gap-8 sm:grid-cols-2">
              {manader.map((m, i) => (
                <div key={`${m.ar}-${m.manad}`} className={i === 1 ? 'hidden sm:block' : undefined}>
                  <Manad {...m} idag={idag} inDatum={inDatum} utDatum={utDatum} valj={valj} upptaget={upptaget} fokus={synligFokus} tangent={tangent} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="ui mt-5 text-[15px]">Kalendern behöver JavaScript.</p>
        )}
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="b-boende" className="ui mb-1.5 block text-[15px] font-medium">
              Rum eller hus
            </label>
            <select id="b-boende" ref={boendeVal} value={boende} onChange={(e) => { setBoende(e.target.value); setFel(''); }} className="ui h-12 w-full rounded-[3px] border border-svartgron/30 bg-white/70 px-3 text-[16px]">
              <option value="">Välj</option>
              {BOENDEN.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.namn}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="b-gaster" className="ui mb-1.5 block text-[15px] font-medium">
              Gäster
            </label>
            <select id="b-gaster" value={gaster} onChange={(e) => setGaster(Number(e.target.value))} className="ui h-12 w-full rounded-[3px] border border-svartgron/30 bg-white/70 px-3 text-[16px]">
              {[1, 2, 3, 4].map((g) => (
                <option key={g} value={g}>
                  {g} {g === 1 ? 'gäst' : 'gäster'}
                </option>
              ))}
            </select>
            <p className="ui mt-1.5 text-[14px]">
              <Todo>Hur många får bo i varje rum och i huset?</Todo>
            </p>
          </div>
        </div>
      </div>

      {/* Sammanfattningen: priset syns tydligt innan något är ifyllt (prisinformationslagen). */}
      <aside aria-labelledby="sammanfattning" className="lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
        <div className="bg-white/60 px-4 py-6 sm:px-7 lg:sticky lg:top-6" aria-live="polite">
          <h2 id="sammanfattning" className="text-[30px]">
            Er bokning
          </h2>
          <p className="ui mt-3 text-[16px]">
            {boende ? (
              <>
                Pris per natt och rum: <b className="whitespace-nowrap">{kr(pris.fran)}–{kr(pris.till)}</b>
              </>
            ) : (
              'Välj rum eller hus för att se priset per natt.'
            )}
            {boende && !pris.bekraftat && (
              <>
                {' '}
                <Todo>Vad kostar varje rum och huset?</Todo>
              </>
            )}
          </p>
          <dl className="ui mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-linje pt-5 text-[16px]">
            <dt className="text-svartgron/75">Incheckning</dt>
            <dd>{inDatum ? `${lang(inDatum)}, ${FAKTA.incheckning}` : '–'}</dd>
            <dt className="text-svartgron/75">Utcheckning</dt>
            <dd>{utDatum ? `${lang(utDatum)}, ${FAKTA.utcheckning}` : '–'}</dd>
            <dt className="text-svartgron/75">Nätter</dt>
            <dd>{n || '–'}</dd>
            <dt className="text-svartgron/75">Boende</dt>
            <dd>{BOENDEN.find((b) => b.id === boende)?.namn || '–'}</dd>
            <dt className="text-svartgron/75">Gäster</dt>
            <dd>{gaster}</dd>
          </dl>
          <p className="mt-5 border-t border-linje pt-5 text-[22px] leading-snug">
            {n ? (
              <>
                Ungefär <span className="whitespace-nowrap">{kr(n * pris.fran)}–{kr(n * pris.till)}</span> för {n} {n === 1 ? 'natt' : 'nätter'}
              </>
            ) : (
              'Välj datum för att se totalpriset'
            )}
          </p>
          {n > 0 && !pris.bekraftat && (
            <p className="ui mt-1 text-[14px]">
              <Todo>Exakt totalpris när priserna per rum är klara.</Todo>
            </p>
          )}
          <Button size="stor" className="mt-6 w-full px-3 text-[16px] sm:px-7 sm:text-[17px] aria-disabled:opacity-60" aria-disabled={!n} onClick={vidare}>
            Gå vidare till betalning
          </Button>
          <p className="falt-fel" role="alert">
            {fel}
          </p>
          <p className="ui mt-3 text-[14px] text-svartgron/85">
            Ingen ångerrätt för bokade nätter – se{' '}
            <a href={href('bokningsvillkor/')} className="lank">
              avbokningsvillkoren
            </a>
            .
          </p>
          <p className="mt-5 border-t border-linje pt-5 text-[18px]">{FAKTA.direktbokning}</p>
        </div>
      </aside>

      <section aria-labelledby="husregler" className="lg:col-span-7 lg:pr-12">
        <h2 id="husregler" className="text-[30px]">
          Husregler
        </h2>
        <ul className="mt-3 grid gap-1.5">
          {HUSREGLER.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <h2 className="mt-8 text-[30px]">Avbokning</h2>
        <p className="mt-2">
          <Todo>Hur många dagar före ankomst kan man avboka utan kostnad, och vad gäller sedan?</Todo>
        </p>
      </section>

      <Dialog open={oppen} onOpenChange={setOppen}>
        <DialogContent
          aria-describedby="betalning-besk"
          onCloseAutoFocus={(e) => {
            if (oppnare.current?.isConnected) {
              e.preventDefault();
              oppnare.current.focus();
            }
          }}
        >
          <div className="px-5 pb-6 sm:px-8 sm:pb-8">
            <DialogTitle className="pr-12 text-[32px]">Här betalar ni</DialogTitle>
            <DialogDescription id="betalning-besk" className="mt-3 text-[18px]">
              Betalningen på sidan är inte öppen än. Mejla oss ert datum på {FAKTA.mejl} eller ring {FAKTA.telefon}, så svarar vi.
            </DialogDescription>
            <p className="ui mt-5 text-[15px] text-svartgron/85">
              {lang(inDatum || idag)} till {utDatum ? lang(utDatum) : '–'}, {BOENDEN.find((b) => b.id === boende)?.namn}, {gaster} {gaster === 1 ? 'gäst' : 'gäster'}.
              {DRAFT ? ' Inget är bokat.' : ''}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
