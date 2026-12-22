// Startsidan: bildspelen, mobilens knapprad och gamla länkar till avsnitt som har fått egna sidor.
import { setupReel } from './reel.js';

// Gamla länkar, till exempel nordvyuf.se/#paket, ska fortfarande hamna rätt.
const moved = {
  '#paket': '/priser', '#exempel': '/exempel', '#faq': '/fragor', '#kontakt': '/kontakt',
  '#sa-funkar-det': '/sa-funkar-det', '#omdomen': '/arbete#omdomen', '#kunder': '/arbete', '#varfor': '/om-oss',
};
const follow = () => moved[location.hash] && location.replace(moved[location.hash]);
follow();
addEventListener('hashchange', follow);

document.querySelectorAll('[data-reel]').forEach(setupReel);

const bar = document.querySelector('#mbar');
const cta = document.querySelector('.hero-cta');
new IntersectionObserver(([entry]) => {
  const show = !entry.isIntersecting && entry.boundingClientRect.top < 0;
  bar.classList.toggle('show', show);
  bar.inert = !show;
}).observe(cta);
