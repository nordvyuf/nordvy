// Ett av Gamla Mejeriets egna foton, eller en platshållare i rätt form tills fotot har laddats upp.
// Vilka foton som finns och deras mått läses vid bygget (scripts/bilder.mjs → bilder.json).
import bilder from '../bilder.json';
import { BILDER, href } from '../data.js';

export const harBild = (namn) => Boolean(bilder[namn]);

export function Bild({ namn, className = '', eager = false, sizes = '100vw', ratio, alt }) {
  const [text, form] = BILDER[namn] || [namn, 's'];
  const fil = bilder[namn];
  const forhallande = ratio || (fil ? `${fil.w} / ${fil.h}` : form === 'l' ? '4 / 3' : '3 / 4');
  if (!fil) {
    return (
      <div className={`bild-plats ${className}`} style={{ aspectRatio: forhallande }} role="img" aria-label={`Foto kommer: ${alt ?? text}`}>
        <span aria-hidden="true">Foto kommer: {(alt ?? text).charAt(0).toLowerCase() + (alt ?? text).slice(1)}</span>
      </div>
    );
  }
  return (
    <img
      className={`bild ${ratio ? 'bild-tackt' : ''} ${className}`}
      src={href(`bilder/${fil.fil}`)}
      srcSet={fil.srcset ? fil.srcset.map((v) => `${href(`bilder/${v.fil}`)} ${v.w}w`).join(', ') : undefined}
      width={fil.w}
      height={fil.h}
      alt={alt ?? text}
      sizes={sizes}
      loading={eager ? 'eager' : 'lazy'}
      fetchpriority={eager ? 'high' : undefined}
      decoding="async"
      style={ratio ? { aspectRatio: ratio } : undefined}
    />
  );
}
