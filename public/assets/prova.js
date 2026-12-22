// Skriv ditt företagsnamn: scenen i toppen av startsidan med besökarens eget namn och bransch.
// Namnet stannar i webbläsaren. Självintervjun fyller i det som första svar (se intervju.js).

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NAME_KEY = 'nordvy-namn';

const TRADES = {
  kafe: {
    name: 'Solkorn', type: 'Hantverksbageri i Malmö', own: 'Kafé', slogan: ['Malmö vaknar', 'med oss.'],
    action: 'Boka bord', order: 'Se vårt sortiment', color: '0', src: '/assets/img/solkorn.webp', demo: '/demo/solkorn/',
    alt: 'Nybakade kardemummabullar på ett mörkt träbord', says: [', ett bageri i Malmö.', ' och se sortimentet.'], ownSays: ', ett kafé.', ownFirst: 'Välkommen till',
  },
  salong: {
    name: 'Salong Ask', type: 'Frisörsalong i Malmö', own: 'Salong', slogan: ['Klippt för hur', 'du lever.'],
    action: 'Boka tid', order: 'Se våra priser', color: '1', src: '/assets/img/prova/salong.svg', demo: '/demo/salong-ask/',
    alt: '', says: [', en frisörsalong i Malmö.', ' och se priserna.'], ownSays: ', en salong.', ownFirst: 'Boka tid hos',
  },
  hantverk: {
    name: 'Tvåstryk', type: 'Målerifirma i Malmö', own: 'Hantverk', slogan: ['Målare', 'i Malmö.'],
    action: 'Begär offert', order: 'Se våra tjänster', color: '0', src: '/assets/img/prova/hantverk.webp', demo: '/demo/tvastryk/',
    alt: 'En målare på en stege målar en fasad blå', says: [', en målerifirma i Malmö.', ' och se tjänsterna.'], ownSays: ', ett hantverksföretag.', ownFirst: 'Få hjälp av',
  },
  boende: {
    name: 'Saltö Havsbad', type: 'Bastu och havsbad', own: 'Boende', slogan: ['Havet för', 'er själva.'],
    action: 'Boka', order: 'Se lediga tider', color: '3', src: '/assets/img/prova/boende.webp', demo: '/demo/salto/',
    alt: 'En upplyst bastu på vattnet i skymningen', says: [', bastu och havsbad.', ' och se lediga tider.'], ownSays: ', ett boende.', ownFirst: 'Boka hos',
  },
  // När namnet inte avslöjar branschen: en neutral sida, hellre än en gissning som blir fel.
  annat: {
    name: 'Ditt företag', type: '', own: '', slogan: ['Välkommen', 'till oss.'],
    action: 'Kontakta oss', order: 'Läs mer om oss', color: '3', src: '/assets/img/prova/annat.svg', demo: '#exempel',
    alt: '', says: ['.', '.'], ownSays: '.', ownFirst: 'Välkommen till',
  },
};

// Ordningen spelar roll: "Klippans Bageri" ska bli ett kafé och "Salong Bygget" en salong.
const HINTS = [
  ['salong', /salong|frisör|frisor|(?<!\p{L})hår(?!d)|klipp(?!an)|barber|(?<!\p{L})(hair|naglar|nagel|beauty|skönhet)/u],
  ['kafe', /caf[eé]|kaf[eé]|kaffe|bageri|konditori|restaurang|krog(?!\p{L}{3})|pizz|bistro|sushi|(?<!\p{L})(grill|bar)(?!\p{L})/u],
  ['hantverk', /bygg|måleri|målare|målarn|snick|rör(?!e)|(?<!\p{L})el(?!\p{L})|elektr|elservice|elinstall|(?<!\p{L})vvs|(?<!\p{L})tak(?!\p{L})|takläg|golv|plåt|murar|murning|kakel|trädgård/u],
  ['boende', /b\s?&\s?b|(?<!\p{L})bnb|bed (&|and) breakfast|hotell|hostel|pensionat|vandrarhem|stug(a|or|an)|camping/u],
];
export const guessTrade = (name) => HINTS.find(([, re]) => re.test(name.toLowerCase()))?.[0] || 'annat';

// Fotona visar en bulle, en målare och en bastu. En pizzeria eller rörmokare får hellre den neutrala bilden.
const PHOTO_FITS = { kafe: /caf[eé]|kaf[eé]|kaffe|bageri|konditori/, hantverk: /måleri|målare|målarn|bygg/, boende: /(?!)/ };
export const photoFits = (trade, name) => PHOTO_FITS[trade]?.test(name.toLowerCase()) ?? true;

// Långa namn delas på två rader. Talet är hur mycket texten måste krympa för att den längsta raden ska få plats.
export function fitName(text) {
  const words = text.split(' ');
  let best = text.length;
  if (text.length > 16) {
    for (let i = 1; i < words.length; i++) best = Math.min(best, Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length));
  }
  return Math.min(1, 16 / Math.max(1, best));
}

// finishBuild stoppar bygganimationen, motion spelar en kort rörelse och paintColor byter färg (alla i home.js).
export function setupTryIt({ finishBuild, motion, paintColor }) {
  const atelier = $('.atelier');
  const bakery = $('.bakery');
  const form = $('.tryit');
  const input = $('#try-name');
  const explain = $('.explain');
  let trade = 'kafe';
  let plain = false; // neutral bild i stället för branschens foto
  let chosen = false; // besökaren har själv tryckt på en bransch
  let explained = '';
  let timer;

  const typed = () => input.value.replace(/\s+/g, ' ').trim();

  function show() {
    const t = TRADES[trade];
    const own = typed();
    const name = own || t.name;
    const [first, second] = own ? [t.ownFirst, own.replace(/\s+AB$/i, '')] : t.slogan;
    atelier.classList.toggle('named', Boolean(own) || trade !== 'kafe');
    bakery.style.setProperty('--fit', fitName(second).toFixed(3));
    $('.brand-name').textContent = name;
    $('.shoptype').textContent = own ? (plain ? '' : t.own) : t.type;
    $('.slogan span').textContent = first;
    $('.slogan em').textContent = second;
    const link = $('.shopbar a');
    link.textContent = `${t.action} ↗`;
    link.href = t.demo;
    $('.order').href = t.demo;
    $('.order').firstChild.data = `${t.order} `;
    const [who, what] = $$('.reply');
    $('span', who).textContent = name;
    $('i', who).textContent = own ? t.ownSays : t.says[0];
    $('span', what).textContent = t.action;
    $('i', what).textContent = t.says[1];
    try {
      if (own) sessionStorage.setItem(NAME_KEY, own);
      else sessionStorage.removeItem(NAME_KEY);
    } catch {
      /* namnet är bara en bekvämlighet */
    }
  }

  // Texten under scenen läses upp av skärmläsare, så den ändras först när besökaren har slutat skriva.
  function describe() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const own = typed();
      const key = own || `bransch:${trade}`;
      if (key === explained) return;
      explained = key;
      if (!own) {
        explain.textContent = `${TRADES[trade].name} är ett påhittat företag. Skriv ditt eget namn och se hur det blir.`;
        return;
      }
      const go = document.createElement('a');
      go.href = '/intervju';
      go.textContent = `Få ett riktigt utkast till ${own}`;
      explain.replaceChildren('Det här är en snabb skiss. Det riktiga utkastet bygger vi för hand, med dina bilder. ', go);
    }, 500);
  }

  // Tills besökaren själv väljer bransch följer scenen namnet.
  function follow() {
    if (chosen) return show();
    const next = typed() ? guessTrade(typed()) : 'kafe';
    const nextPlain = Boolean(typed()) && !photoFits(next, typed());
    if (next === trade && nextPlain === plain) return show();
    pick(next, nextPlain);
  }

  function pick(next, neutral = false) {
    finishBuild();
    trade = next;
    plain = neutral;
    const t = TRADES[next];
    $$('button', form).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.trade === next)));
    const image = $('.photo img');
    image.removeAttribute('srcset');
    image.src = plain ? TRADES.annat.src : t.src;
    image.alt = plain ? '' : t.alt;
    atelier.dataset.trade = plain ? 'annat' : next;
    paintColor(t.color);
    show();
    describe();
    motion($('.photo'), { transform: ['translateX(6%)', 'translateX(0)'], opacity: [0.3, 1] }, 420);
    motion($('.typeset'), { transform: ['translateY(14px)', 'translateY(0)'], opacity: [0, 1] }, 420);
  }

  $$('button', form).forEach((b) => b.addEventListener('click', () => {
    chosen = true;
    pick(b.dataset.trade);
  }));
  input.addEventListener('focus', finishBuild);
  input.addEventListener('input', () => {
    finishBuild();
    follow();
    describe();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    input.blur();
    // I mobilen täcker tangentbordet sidan, så visa resultatet när besökaren är klar.
    if (innerWidth <= 900) $('.workbar').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
  // Webbläsaren kan ha kvar namnet när besökaren går tillbaka hit.
  addEventListener('pageshow', () => {
    if (!typed()) return;
    finishBuild();
    follow();
    describe();
  });
}
