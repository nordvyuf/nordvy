// Startsidans enda djärva drag: man går in genom husets röda pardörr.
// Skrollen styr allt: dörren växer tills man är inne, sedan tonar ett rum fram, sedan nästa, och sedan släpper skrollen.
// Bara riktiga foton (eller senare en riktig mobilfilm, INTRO_FILM), ingen AI.
// Utan rörelse (prefers-reduced-motion eller ?utan-rorelse) och utan JavaScript: dörren och rummet som vanliga bilder.
import { useEffect, useRef, useState } from 'react';
import { FAKTA, href } from '../data.js';
import { Bild } from './Bild.jsx';
import { buttonVariants } from './ui/button.jsx';

// Senare: en kort film som familjen tar med mobilen in genom dörren (WebM/MP4 i bilder/). Skrollen styr då filmen.
const INTRO_FILM = null; // till exempel href('bilder/in-genom-dorren.mp4')

const clamp = (v) => Math.min(1, Math.max(0, v));
const del = (p, fran, till) => clamp((p - fran) / (till - fran));

export function Dorren() {
  const sektion = useRef(null);
  const [aktiv, setAktiv] = useState(false);
  // Rummen bakom dörren hämtas först när man börjar skrolla, så att dörren (första bilden) laddas snabbt.
  const [rummen, setRummen] = useState(false);

  useEffect(() => {
    const av = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('utan-rorelse');
    if (!av) setAktiv(true);
  }, []);

  useEffect(() => {
    if (!aktiv) return;
    const el = sektion.current;
    const dorr = el.querySelector('.dorr-bild');
    const text = el.querySelector('.dorr-text');
    const rum1 = el.querySelector('.rum-1');
    const rum2 = el.querySelector('.rum-2');
    const rad = el.querySelector('.dorr-rad');
    const film = el.querySelector('video');
    let kö = false;

    const rita = () => {
      kö = false;
      const box = el.getBoundingClientRect();
      const p = clamp(-box.top / (box.height - innerHeight));
      // Hur mycket dörren måste växa för att täcka hela skärmen, plus lite till så att man "går in".
      // Räknas från dörrens storlek utan skala (sparad av mat()).
      const maxSkala = Math.max(innerWidth / Number(dorr.dataset.bredd), innerHeight / Number(dorr.dataset.hojd)) * 2.2;
      const zoom = del(p, 0, 0.45);
      dorr.style.transform = `scale(${1 + (maxSkala - 1) * zoom * zoom})`;
      text.style.opacity = String(1 - del(p, 0, 0.12));
      text.style.transform = `translateY(${-24 * del(p, 0, 0.12)}px)`;
      // Rummet syns genom dörröppningen och växer med den tills det fyller skärmen. Ingen överlappande toning,
      // så inget rött skimmer över rummet.
      const d = dorr.getBoundingClientRect();
      const topp = Math.max(0, d.top + d.height * 0.05);
      const vanster = Math.max(0, d.left + d.width * 0.07);
      const hoger = Math.max(0, innerWidth - (d.right - d.width * 0.07));
      const botten = Math.max(0, innerHeight - (d.bottom - d.height * 0.14));
      rum1.style.clipPath = `inset(${topp}px ${hoger}px ${botten}px ${vanster}px)`;
      rum1.style.opacity = String(del(p, 0.03, 0.06));
      rum1.style.transform = `scale(${1.1 - 0.1 * zoom})`;
      // Nästa rum sveper in från höger, som när man vänder sig om i rummet.
      const svep = del(p, 0.62, 0.84);
      rum2.style.opacity = svep > 0 ? '1' : '0';
      rum2.style.clipPath = `inset(0 0 0 ${(100 * (1 - svep)).toFixed(2)}%)`;
      rad.style.opacity = String(del(p, 0.42, 0.5) * (1 - del(p, 0.95, 1)));
      if (film && film.duration) film.currentTime = film.duration * del(p, 0, 1);
    };
    // Dörrens storlek innan den växer, så att skalan blir rätt på alla skärmar.
    const mat = () => {
      dorr.style.transform = 'none';
      const d = dorr.getBoundingClientRect();
      dorr.dataset.bredd = String(d.width);
      dorr.dataset.hojd = String(d.height);
      rita();
    };
    const vidSkroll = () => {
      setRummen(true);
      if (!kö) {
        kö = true;
        requestAnimationFrame(rita);
      }
    };
    mat();
    addEventListener('scroll', vidSkroll, { passive: true });
    addEventListener('resize', mat);
    return () => {
      removeEventListener('scroll', vidSkroll);
      removeEventListener('resize', mat);
    };
  }, [aktiv]);

  return (
    <section ref={sektion} aria-labelledby="start-rubrik" className={`dorr ${aktiv ? 'dorr-aktiv' : ''}`}>
      <div className="dorr-scen">
        {/* Rummen bakom dörren. Syns bara när rörelsen är på. */}
        <div className="dorr-lager rum-2" aria-hidden="true">
          {rummen && <Bild namn="rum-soffa-fatolj" alt="" className="hidden md:block" />}
          {rummen && <Bild namn="rum-jutematta" alt="" className="md:hidden" />}
        </div>
        <div className="dorr-lager rum-1" aria-hidden="true">
          {INTRO_FILM ? (
            <video src={INTRO_FILM} muted playsInline preload="auto" />
          ) : (
            rummen && (
              <>
                <Bild namn="rum-sang-och-sittgrupp" alt="" className="hidden md:block" />
                <Bild namn="rum-gron-vagg-ljus" alt="" className="md:hidden" />
              </>
            )
          )}
        </div>
        <p className="dorr-rad ui pointer-events-none max-w-[30ch] bg-kalk/90 px-4 py-3 text-[16px]">
          Nybyggda rum med eget badrum och egen ingång utifrån.
        </p>

        <div className="ram grid min-h-[calc(100svh-76px)] grid-cols-[minmax(0,1fr)] content-start gap-6 pb-24 pt-4 md:grid-cols-12 md:content-center md:gap-0 md:pb-10 md:pt-0">
          <div className="dorr-text relative z-10 md:col-span-6 md:row-start-1 md:pr-12">
            <h1 id="start-rubrik" className="text-[36px] sm:text-[56px] lg:text-[72px]">
              Bed and breakfast i ett mejeri från {FAKTA.byggt}
            </h1>
            <p className="mt-5 max-w-[34ch] text-[19px] md:text-[21px]">
              Fyra rum och ett attefallshus mellan fälten på Söderslätt. Tio minuter från färjan i Trelleborg, tjugo från Malmö.
            </p>
            <div className="mt-7 hidden flex-wrap items-center gap-x-6 gap-y-3 lg:flex">
              <a href={href('boka/')} className={buttonVariants({ size: 'stor' })}>
                Se lediga datum
              </a>
              <a href={href('rum/')} className="lank ui text-[17px]">
                Se rummen
              </a>
            </div>
          </div>
          {/* Dörren. Den här bilden växer när man skrollar. */}
          <div className="relative order-first flex justify-center md:order-none md:col-span-5 md:col-start-8 md:row-start-1 md:block">
            <div className="dorr-bild h-[34svh] overflow-hidden md:h-auto md:max-h-[78svh] md:w-full" style={{ aspectRatio: '3 / 4' }}>
              <Bild namn="dorr-rod-pardorr" eager ratio="3 / 4" sizes="(min-width: 768px) 40vw, 100vw" className="h-full w-full" />
            </div>
          </div>
        </div>
      </div>

      {/* Utan rörelse: rummet som en vanlig bild efter dörren. */}
      <div className="dorr-statisk ram pb-16">
        <figure>
          <Bild namn="rum-sang-och-sittgrupp" sizes="(min-width: 1240px) 1144px, 100vw" />
          <figcaption className="ui mt-3 text-[15px] text-svartgron/80">Nybyggda rum med eget badrum och egen ingång utifrån.</figcaption>
        </figure>
      </div>
    </section>
  );
}
