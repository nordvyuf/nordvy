// Sidans ram: utkastrad, sidhuvud, sidfot och den fasta knappen "Se lediga datum" på mobil.
import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { DRAFT, FAKTA, href } from '../data.js';
import { buttonVariants } from './ui/button.jsx';
import { Todo } from './Todo.jsx';
import { harBild } from './Bild.jsx';
import bilder from '../bilder.json';

const MENY = [
  ['rum/', 'Rummen'],
  ['frukost-och-matsal/', 'Frukost och matsal'],
  ['hitta-hit/', 'Hitta hit'],
  ['kontakt/', 'Kontakt'],
];

// Loggan som bild (veteax och namnet). Tills den är uppladdad: namnet i rubriktypsnittet.
function Logga({ className = '' }) {
  // Loggan beskuren och med genomskinlig botten (logga-utan-bakgrund.png, gjord från kundens logga.png).
  const namn = harBild('logga-utan-bakgrund') ? 'logga-utan-bakgrund' : harBild('logga') ? 'logga' : null;
  if (namn) {
    const f = bilder[namn];
    return <img src={href(`bilder/${f.fil}`)} width={f.w} height={f.h} alt="Gamla Mejeriet i Västra Värlinge" className={`block h-auto ${className}`} />;
  }
  return (
    <span className="block font-serif text-[22px] leading-none tracking-[-0.01em]">
      Gamla Mejeriet
      <span className="ui mt-1 block text-[12px] tracking-[0.02em] text-svartgron/75">i Västra Värlinge</span>
    </span>
  );
}

export function Ram({ sida, children, bakgrund = 'bg-kalk', fastKnapp = true }) {
  const [oppen, setOppen] = useState(false);
  const menyKnapp = useRef(null);
  // Fasta knappen på mobil visas först när man har skrollat förbi sidans början (startsidan styr den själv, se Dorren.jsx).
  const [knappDold, setKnappDold] = useState(false);
  useEffect(() => {
    // Startsidan: knappen syns uppe på sidan (Dorren.jsx döljer den under scenen), men göms vid sidfoten som på övriga sidor.
    const start = sida === '';
    // Dold uppe på sidan, så länge en annan bokningsknapp (data-boka) syns, över kartan (data-skym-ej) och vid sidfoten,
    // så att två knappar aldrig står bredvid varandra och inget döljs bakom knappen.
    let uppe = !start && scrollY < 360;
    const synliga = new Set();
    const satt = () => setKnappDold(uppe || synliga.size > 0);
    const koll = () => {
      uppe = !start && scrollY < 360;
      satt();
    };
    const io = new IntersectionObserver((poster) => {
      for (const p of poster) {
        if (p.isIntersecting) synliga.add(p.target);
        else synliga.delete(p.target);
      }
      satt();
    });
    document.querySelectorAll(start ? 'footer' : 'main [data-boka], main [data-skym-ej], footer').forEach((el) => io.observe(el));
    koll();
    addEventListener('scroll', koll, { passive: true });
    return () => {
      removeEventListener('scroll', koll);
      io.disconnect();
    };
  }, [sida]);
  // Esc stänger mobilmenyn.
  useEffect(() => {
    if (!oppen) return;
    const esc = (e) => {
      if (e.key !== 'Escape') return;
      setOppen(false);
      menyKnapp.current?.focus();
    };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [oppen]);
  return (
    <div className={bakgrund}>
      <a href="#innehall" className="ui sr-only z-50 bg-kalk px-4 py-3 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Hoppa till innehållet
      </a>
      {DRAFT && (
        <div className="ui bg-svartgron px-4 py-2 text-center text-[14px] text-kalk [text-wrap:balance]">
          Utkast från <b>Nordvy UF</b>. <mark className="todo">Gult</mark> = vi väntar på svar.
        </div>
      )}
      <header data-r="huvud" className="sidhuvud relative z-30">
        <div className="ram flex min-h-[76px] items-center justify-between gap-6 py-3">
          <a href={href()} className="rounded-[2px] no-underline" aria-label="Gamla Mejeriet, startsidan">
            <Logga className="w-[172px] md:w-[230px]" />
          </a>
          <nav aria-label="Huvudmeny" className="hidden items-center gap-8 lg:flex">
            {MENY.map(([path, namn]) => (
              <a key={path} href={href(path)} aria-current={sida === path ? 'page' : undefined} className="ui text-[16px] no-underline hover:underline aria-[current=page]:underline aria-[current=page]:underline-offset-8">
                {namn}
              </a>
            ))}
            <a href={href('boka/')} className={buttonVariants({ size: 'liten' })}>
              Se lediga datum
            </a>
          </nav>
          {/* Mobilmenyn är en inbyggd <details>, så att den öppnas även utan JavaScript. Med JavaScript stänger Esc den. */}
          <details className="lg:hidden" open={oppen} onToggle={(e) => setOppen(e.currentTarget.open)}>
            <summary ref={menyKnapp} className="ui inline-flex h-11 cursor-pointer list-none items-center gap-2 rounded-[3px] px-2 text-[16px] [&::-webkit-details-marker]:hidden">
              {oppen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
              Meny
            </summary>
            <nav id="mobilmeny" aria-label="Huvudmeny" className="absolute inset-x-0 top-full border-b border-linje bg-kalk">
              <ul className="ram grid gap-1 pb-5 pt-1">
                {MENY.map(([path, namn]) => (
                  <li key={path}>
                    <a href={href(path)} aria-current={sida === path ? 'page' : undefined} className="block py-2.5 text-[22px] no-underline">
                      {namn}
                    </a>
                  </li>
                ))}
                <li>
                  <a href={href('boka/')} className="block py-2.5 text-[22px] text-oxblod no-underline">
                    Boka
                  </a>
                </li>
              </ul>
            </nav>
          </details>
        </div>
      </header>

      <main id="innehall" tabIndex={-1} className="outline-none">
        {children}
      </main>

      <footer className="pa-mork bg-svartgron text-kalk">
        <div className="ram grid gap-10 pb-28 pt-16 md:grid-cols-12 md:gap-x-8 md:pb-14">
          <div className="md:col-span-5">
            <p className="font-serif text-[26px] leading-tight">{FAKTA.namn}</p>
            <p className="mt-3 max-w-[34ch] text-kalk/80">Bed and breakfast i ett mejeri från {FAKTA.byggt}, på {FAKTA.region}.</p>
          </div>
          <div className="ui grid text-[15px] md:col-span-4 md:col-start-6 [&_a]:min-h-[44px] [&_a]:items-center [&_a]:justify-self-start [&_a]:inline-flex">
            <p>{FAKTA.bolag}</p>
            <p>
              Org.nr <Todo>organisationsnummer</Todo>
            </p>
            <p>
              {FAKTA.gata}, {FAKTA.postnr} {FAKTA.ort}
            </p>
            <a href={`mailto:${FAKTA.mejl}`} className="underline underline-offset-4">
              {FAKTA.mejl}
            </a>
            <a href={`tel:${FAKTA.telefonLank}`} className="underline underline-offset-4">
              {FAKTA.telefon}
            </a>
          </div>
          <ul className="ui grid content-start text-[15px] md:col-span-3 md:col-start-10 [&_a]:inline-flex [&_a]:min-h-[44px] [&_a]:items-center">
            <li><a href={href('boka/')} className="underline underline-offset-4">Boka</a></li>
            <li><a href={href('bokningsvillkor/')} className="underline underline-offset-4">Bokningsvillkor</a></li>
            <li><a href={href('integritet/')} className="underline underline-offset-4">Integritet</a></li>
            <li className="pt-3 text-kalk/70">Sidan är gjord av Nordvy UF.</li>
          </ul>
        </div>
      </footer>

      {/* Mobil: "Se lediga datum" syns alltid. Raden tar egen plats längst ner, så den täcker inget. */}
      {fastKnapp && (
        <div data-dold={knappDold ? '' : undefined} className="fast-knapp fixed inset-x-0 flex bottom-0 z-40 border-t border-linje bg-kalk/95 px-4 py-[6px] backdrop-blur-sm lg:hidden">
          <a href={href('boka/')} className={`${buttonVariants({ size: 'normal' })} h-[46px]! w-full`}>
            Se lediga datum
          </a>
        </div>
      )}
    </div>
  );
}
