// Ett lugnt band med omdömen från Booking som glider långsamt i sidled. Ren CSS-animation (se .band i styles.css).
// Två kopior av listan ger en sömlös loop. Den andra är aria-hidden. Bandet pausar vid hover, fokus och tryck.
// Utan rörelse (prefers-reduced-motion eller ?utan-rorelse) blir det en vanlig lista som går att skrolla i sidled.
import { useEffect } from 'react';
import { CITAT } from '../data.js';

// Varje omdöme har fast bredd, så varaktigheten kan räknas ut: antal × (bredd + mellanrum) / önskad hastighet.
// Skärmar från 768 px: 380 + 22 (vänsterpadding) + 1 (linje) + 52 (mellanrum) = 455 px per omdöme.
// Mindre skärmar: 290 + 18 + 1 + 40 = 349 px. Hastighet ca 30 px per sekund.
const HASTIGHET = 30;
const durD = Math.round((CITAT.length * 455) / HASTIGHET);
const durM = Math.round((CITAT.length * 349) / HASTIGHET);

function Lista({ dold }) {
  return (
    <ul className="band-lista" aria-hidden={dold ? 'true' : undefined}>
      {CITAT.map((c, i) => (
        <li key={`${c.namn}-${i}`} className="band-post">
          <blockquote>”{c.text}”</blockquote>
          <p className="ui">{c.namn}</p>
        </li>
      ))}
    </ul>
  );
}

export function Omdomesband() {
  // ?utan-rorelse sätter samma klass som prefers-reduced-motion i CSS:en (på samma sätt som i Dorren.jsx).
  useEffect(() => {
    if (new URLSearchParams(location.search).has('utan-rorelse')) document.documentElement.classList.add('r-av');
  }, []);

  return (
    <div className="band" tabIndex={0} role="region" aria-label="Omdömen från gäster på Booking.com" style={{ '--dur-d': `${durD}s`, '--dur-m': `${durM}s` }}>
      <div className="band-spar">
        <Lista />
        <Lista dold />
      </div>
    </div>
  );
}
