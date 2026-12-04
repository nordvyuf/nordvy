// Ett lugnt band med omdömen från Booking som glider långsamt i sidled. Ren CSS-animation (se .band i styles.css).
// Spåret har exakt två likadana listor, så att loopen blir sömlös. Den andra är aria-hidden.
// Bandet rullar alltid. Det pausar bara när någon går dit med tangentbordet, eller trycker på Pausa (WCAG 2.2.2).
// Utan rörelse (prefers-reduced-motion eller ?utan-rorelse) blir det en vanlig lista som går att skrolla i sidled.
import { useEffect, useState } from 'react';
import { CITAT } from '../data.js';

// Varje omdöme har fast bredd, och avståndet ligger som padding-right på omdömet (inte som gap mellan listorna),
// så att båda listorna blir exakt lika breda och spåret kan flyttas exakt -50%.
// Skärmar från 768 px: 22 (vänsterpadding) + 1 (linje) + 380 + 52 (högerpadding) = 455 px per omdöme.
// Mindre skärmar: 18 + 1 + 290 + 40 = 349 px. Hastighet ca 30 px per sekund.
const HASTIGHET = 30;
const durD = Math.round((CITAT.length * 455) / HASTIGHET);
const durM = Math.round((CITAT.length * 349) / HASTIGHET);

function Lista({ dold }) {
  return (
    <ul className="band-lista" aria-hidden={dold ? 'true' : undefined}>
      {CITAT.map((c, i) => (
        <li key={`${c.namn}-${i}`} className="band-post">
          <blockquote lang={c.sprak === 'en' ? 'en' : undefined}>”{c.text}”</blockquote>
          <p className="ui">
            {c.namn}
            {c.sprak === 'en' && (
              <>
                {' '}
                <span className="sr-only">(på engelska)</span>
                {' '}
                <span className="band-sprak" aria-hidden="true">EN</span>
              </>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function Omdomesband() {
  const [klar, setKlar] = useState(false);
  const [pausad, setPausad] = useState(false);
  // ?utan-rorelse sätter samma klass som prefers-reduced-motion i CSS:en (på samma sätt som i Dorren.jsx).
  // Pausaknappen visas först när sidan har startat (utan JavaScript kan den inte göra något).
  useEffect(() => {
    if (new URLSearchParams(location.search).has('utan-rorelse')) document.documentElement.classList.add('r-av');
    setKlar(true);
  }, []);

  return (
    <div className={`band-vy ${pausad ? 'band-pausad' : ''}`} style={{ '--dur-d': `${durD}s`, '--dur-m': `${durM}s` }}>
      {klar && (
        <div className="ram flex justify-end">
          <button type="button" className="band-paus ui" aria-pressed={pausad} onClick={() => setPausad((p) => !p)}>
            {pausad ? 'Spela' : 'Pausa'}
          </button>
        </div>
      )}
      <div className="band" tabIndex={0} role="region" aria-label="Omdömen från gäster på Booking.com">
        <div className="band-spar">
          <Lista />
          <Lista dold />
        </div>
      </div>
    </div>
  );
}
