// Startsidans enda djärva drag: man går in genom husets röda pardörr.
// Skrollen styr allt: dörrbladen svänger upp, man ser rummet bakom, väggen växer lite och tonar bort tills
// rummet fyller skärmen, och sedan sveper nästa rum in. Sedan släpper skrollen.
// Bara riktiga foton (eller senare en riktig mobilfilm, INTRO_FILM), ingen AI.
// Utan rörelse (prefers-reduced-motion eller ?utan-rorelse) och utan JavaScript: dörren och rummet som vanliga bilder.
import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import bilder from '../bilder.json';
import { FAKTA, href } from '../data.js';
import { Bild } from './Bild.jsx';
import { buttonVariants } from './ui/button.jsx';

// Senare: en kort film som familjen tar med mobilen in genom dörren (WebM/MP4 i bilder/). Skrollen styr då filmen.
const INTRO_FILM = null; // till exempel href('bilder/in-genom-dorren.mp4')

// Var pardörren sitter i fotot dorr-rod-pardorr (andelar av bredd och höjd), uppmätt i fotot.
const DORR = { v: 0.099, h: 0.8, t: 0.085, b: 0.75, springa: 0.455 };
const pct = (n) => `${(n * 100).toFixed(2)}%`;

const clamp = (v) => Math.min(1, Math.max(0, v));
const del = (p, fran, till) => clamp((p - fran) / (till - fran));
const mjuk = (t) => t * t * (3 - 2 * t);

// Ett dörrblad: en bit av dörrfotot, i exakt samma läge som i fotot, som kan svänga på sina gångjärn.
function Blad({ sida, src }) {
  const vanster = sida === 'v' ? DORR.v : DORR.springa;
  const hoger = sida === 'v' ? DORR.springa : DORR.h;
  const bredd = hoger - vanster;
  const hojd = DORR.b - DORR.t;
  return (
    <div
      className={`dorr-blad dorr-blad-${sida}`}
      style={{ left: pct(vanster), width: pct(bredd), top: pct(DORR.t), height: pct(hojd) }}
      aria-hidden="true"
    >
      <img src={src} alt="" style={{ width: pct(1 / bredd), height: pct(1 / hojd), left: pct(-vanster / bredd), top: pct(-DORR.t / hojd) }} />
    </div>
  );
}

export function Dorren() {
  const sektion = useRef(null);
  const [aktiv, setAktiv] = useState(false);
  // Rummen bakom dörren hämtas först när man börjar skrolla, så att dörren (första bilden) laddas snabbt.
  const [rummen, setRummen] = useState(false);
  const dorrFil = bilder['dorr-rod-pardorr'];

  useEffect(() => {
    const av = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('utan-rorelse');
    if (!av && dorrFil) setAktiv(true);
  }, [dorrFil]);

  // Rummen hämtas strax efter att dörren har visats, så att de redan finns när man skrollar (annars syns en grå ruta i dörröppningen).
  useEffect(() => {
    if (!aktiv) return;
    const t = setTimeout(() => setRummen(true), 1200);
    return () => clearTimeout(t);
  }, [aktiv]);

  useEffect(() => {
    if (!aktiv) return;
    const el = sektion.current;
    const dorr = el.querySelector('.dorr-bild');
    const vagg = el.querySelector('.dorr-vagg');
    const bladV = el.querySelector('.dorr-blad-v');
    const bladH = el.querySelector('.dorr-blad-h');
    const oppning = el.querySelector('.dorr-oppning');
    const text = el.querySelector('.dorr-text');
    const rum1 = el.querySelector('.rum-1');
    const rum2 = el.querySelector('.rum-2');
    const film = el.querySelector('video');
    const hint = el.querySelector('.dorr-hint');
    let kö = false;
    let knappNere = false;

    const rita = () => {
      kö = false;
      const box = el.getBoundingClientRect();
      const p = clamp(-box.top / (box.height - innerHeight));
      // Rubriken står kvar medan dörren öppnas och är helt borta (opacity 0, visibility hidden) innan rummet börjar växa (p 0,32),
      // så att den aldrig syns genom eller bredvid ett foto, på mobil och dator.
      const tona = del(p, 0.2, 0.3);
      text.style.opacity = String(1 - tona);
      text.style.visibility = tona >= 1 ? 'hidden' : 'visible';
      text.style.transform = `translateY(${-24 * tona}px)`;
      // Skrollhinten (bara mobil) försvinner så fort man har börjat skrolla.
      if (hint) hint.style.opacity = p > 0.02 ? '0' : '1';

      // 1. Bladen svänger upp på sina gångjärn. Bakom dem syns rummet genom dörröppningen.
      const oppna = mjuk(del(p, 0.02, 0.3));
      bladV.style.transform = `rotateY(${-84 * oppna}deg)`;
      bladH.style.transform = `rotateY(${84 * oppna}deg)`;

      // 2. Man går in: väggen växer lite (aldrig så mycket att fotot blir suddigt) och tonar bort,
      // och rummet växer från dörröppningen till hela skärmen.
      const inne = mjuk(del(p, 0.32, 0.54));
      // Dörrfotot förstoras inte: det är bara 506 px brett, och en förstoring gör det suddigt. Rummet som växer fram ger känslan av att gå in.
      dorr.style.transform = 'none';
      // Väggen och bladen är helt täckta (opacity 1, aldrig halvgenomskinliga) tills rummet växer: då läggs rummet
      // över dörrkolumnen med sin skarpa klippkant, och väggen döljs först när rummet fyller hela skärmen.
      const tackt = inne >= 1;
      vagg.style.visibility = bladV.style.visibility = bladH.style.visibility = tackt ? 'hidden' : 'visible';
      rum1.style.zIndex = inne > 0 ? '35' : '';
      const o = oppning.getBoundingClientRect();
      // Rummet klipps till dörröppningen, 2 px innanför kanten så att ingen remsa syns utanför dörren.
      const kvar = (v) => Math.max(0, (v + 2) * (1 - inne));
      rum1.style.clipPath = `inset(${kvar(o.top)}px ${kvar(innerWidth - o.right)}px ${kvar(innerHeight - o.bottom)}px ${kvar(o.left)}px)`;
      rum1.style.opacity = p > 0.02 ? '1' : '0';

      // 3. Nästa rum tonar in.
      // Rak avtäckning underifrån: rosorna har full opacity och täcker soffrummet med en skarp kant som sveper upp.
      // Ingen korstoning, så inga två foton är halvgenomskinliga samtidigt. Före svepet är lagret dolt (visibility hidden).
      const svep = mjuk(del(p, 0.62, 0.86));
      rum2.style.opacity = '1';
      rum2.style.visibility = svep > 0 ? 'visible' : 'hidden';
      rum2.style.clipPath = svep > 0 ? `inset(${((1 - svep) * 100).toFixed(2)}% 0 0 0)` : 'inset(100% 0 0 0)';
      rum2.style.transform = 'none';
      // Den fasta knappen tonas ner medan scenen pågår, så att fotona får fylla skärmen. Den syns uppe på sidan och efter scenen.
      const pa = p > 0.1 && p < 0.97;
      if (pa !== knappNere) {
        knappNere = pa;
        document.documentElement.toggleAttribute('data-dorr-pa', pa);
      }
      if (film && film.duration) film.currentTime = film.duration * del(p, 0, 1);
    };
    const vidSkroll = () => {
      setRummen(true);
      if (!kö) {
        kö = true;
        requestAnimationFrame(rita);
      }
    };
    rita();
    addEventListener('scroll', vidSkroll, { passive: true });
    addEventListener('resize', rita);
    return () => {
      removeEventListener('scroll', vidSkroll);
      removeEventListener('resize', rita);
      document.documentElement.removeAttribute('data-dorr-pa');
    };
  }, [aktiv]);

  const dorrSrc = dorrFil ? href(`bilder/${dorrFil.fil}`) : '';
  const forhallande = dorrFil ? `${dorrFil.w} / ${dorrFil.h}` : '9 / 16';
  // Väggen med ett hål där dörren sitter. Bladen ligger i hålet, och rummet syns bakom när de öppnas.
  const hal = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${pct(DORR.v)} ${pct(DORR.t)}, ${pct(DORR.v)} ${pct(DORR.b)}, ${pct(DORR.h)} ${pct(DORR.b)}, ${pct(DORR.h)} ${pct(DORR.t)}, ${pct(DORR.v)} ${pct(DORR.t)})`;

  return (
    <section ref={sektion} aria-labelledby="start-rubrik" className={`dorr ${aktiv ? 'dorr-aktiv' : ''}`}>
      <div className="dorr-scen">
        {/* Rummet bakom dörren. Syns bara när rörelsen är på. */}
        <div className="dorr-lager rum-1" aria-hidden="true">
          {INTRO_FILM ? (
            <video src={INTRO_FILM} muted playsInline preload="auto" />
          ) : (
            rummen && (
              <>
                {/* Skarpa originalfoton från familjens egen sida (3024 × 4032). Utsnittet följer soffgruppen. */}
                <Bild namn="matsal-soffa" alt="" sizes="100vw" className="object-[45%_66%]" />
              </>
            )
          )}
        </div>
        <div className="dorr-lager rum-2" aria-hidden="true">
          {rummen && <Bild namn="detalj-blommor" alt="" sizes="100vw" className="object-[52%_55%]" />}
        </div>

        <div className="ram grid min-h-[calc(100svh-76px)] grid-cols-[minmax(0,1fr)] content-start gap-8 pb-24 pt-4 md:grid-cols-12 md:content-center md:gap-0 md:pb-10 md:pt-0">
          <div className="dorr-text relative z-10 md:col-span-6 md:row-start-1 md:pr-12">
            <h1 id="start-rubrik" className="text-[36px] sm:text-[56px] lg:text-[72px]">
              Bed and breakfast i ett mejeri från {FAKTA.byggt}
            </h1>
            <p className="mt-5 max-w-[34ch] text-[19px] md:text-[21px]">
              Fyra rum och ett attefallshus mellan fälten på Söderslätt. Tio minuter från färjan i Trelleborg, tjugo från Malmö.
            </p>
            <a href={href('rum/')} className="lank ui mt-3 text-[17px] lg:hidden">
              Se rummen
            </a>
            <div className="mt-7 hidden flex-wrap items-center gap-x-6 gap-y-3 lg:flex">
              <a href={href('boka/')} className={buttonVariants({ size: 'stor' })}>
                Se lediga datum
              </a>
              <a href={href('rum/')} className="lank ui text-[17px]">
                Se rummen
              </a>
            </div>
          </div>
          {/* Dörren i fotots eget format, så att hela pardörren syns. */}
          <div className="relative z-30 order-first flex justify-center md:order-none md:col-span-5 md:col-start-8 md:row-start-1">
            <div className="dorr-bild relative h-[47svh] md:h-[min(78svh,720px)]" style={{ aspectRatio: forhallande }}>
              <div className="dorr-vagg absolute inset-0" style={aktiv ? { clipPath: hal } : undefined}>
                <Bild namn="dorr-rod-pardorr" eager alt="Gamla Mejeriets röda pardörr i den vita putsfasaden" sizes="(min-width: 768px) 30vw, 60vw" className="h-full w-full object-cover" />
              </div>
              {/* Dörröppningen: här syns rummet när bladen har öppnats. */}
              <div className="dorr-oppning absolute" style={{ left: pct(DORR.v), width: pct(DORR.h - DORR.v), top: pct(DORR.t), height: pct(DORR.b - DORR.t) }} aria-hidden="true" />
              {aktiv && dorrSrc && (
                <>
                  <Blad sida="v" src={dorrSrc} />
                  <Blad sida="h" src={dorrSrc} />
                </>
              )}
            </div>
            {/* Skrollhint på mobil, i luckan mellan dörren och rubriken (inte över fotot eller texten). Tonas bort när man börjar skrolla. */}
            {aktiv && (
              <div className="dorr-hint ui md:hidden" aria-hidden="true">
                Skrolla
                <ChevronDown size={18} className="dorr-hint-pil" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Utan rörelse: rummet som en vanlig bild efter dörren. */}
      <div className="dorr-statisk ram pb-16">
        <figure>
          <Bild namn="detalj-blommor" sizes="(min-width: 1240px) 1144px, 100vw" className="max-h-[70svh] object-cover" />
          <figcaption className="ui mt-3 text-[15px] text-svartgron/80">Nybyggda rum med eget badrum och egen ingång utifrån.</figcaption>
        </figure>
      </div>
    </section>
  );
}
