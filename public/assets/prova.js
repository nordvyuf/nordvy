// Skriv ditt företagsnamn: scenen i toppen av startsidan med besökarens eget namn och bransch.
// Namnet stannar i webbläsaren. Självintervjun fyller i det som första svar (se intervju.js).

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NAME_KEY = 'nordvy-namn';

const TRADES = {
  kafe: {
    name: 'Solkorn', type: 'Hantverksbageri i Malmö', own: 'Kafé', slogan: ['Malmö vaknar', 'med oss.'],
    action: 'Boka bord', order: 'Se vårt sortiment', color: '0', src: '/assets/img/solkorn.webp', demo: '/demo/solkorn/',
    alt: 'Nybakade kardemummabullar på ett mörkt träbord', says: [', ett bageri i Malmö.', ' och se sortimentet.'], ownSays: ', ett kafé.',
  },
  salong: {
    name: 'Salong Ask', type: 'Frisörsalong i Malmö', own: 'Salong', slogan: ['Klippt för hur', 'du lever.'],
    action: 'Boka tid', order: 'Se våra priser', color: '1', src: '/assets/img/prova/salong.svg', demo: '/demo/salong-ask/',
    alt: '', says: [', en frisörsalong i Malmö.', ' och se priserna.'], ownSays: ', en salong.',
  },
  hantverk: {
    name: 'Tvåstryk', type: 'Målerifirma i Malmö', own: 'Hantverk', slogan: ['Målare', 'i Malmö.'],
    action: 'Begär offert', order: 'Se våra tjänster', color: '0', src: '/assets/img/prova/hantverk.webp', demo: '/demo/tvastryk/',
    alt: 'En målare på en stege målar en fasad blå', says: [', en målerifirma i Malmö.', ' och se tjänsterna.'], ownSays: ', ett hantverksföretag.',
  },
  boende: {
    name: 'Saltö Havsbad', type: 'Bastu och havsbad', own: 'Boende', slogan: ['Havet för', 'er själva.'],
    action: 'Boka', order: 'Se lediga tider', color: '3', src: '/assets/img/prova/boende.webp', demo: '/demo/salto/',
    alt: 'En upplyst bastu på vattnet i skymningen', says: [', bastu och havsbad.', ' och se lediga tider.'], ownSays: ', ett boende.',
  },
};

// finishBuild stoppar bygganimationen, motion spelar en kort rörelse och paintColor byter färg (alla i home.js).
export function setupTryIt({ finishBuild, motion, paintColor }) {
  const atelier = $('.atelier');
  const bakery = $('.bakery');
  const form = $('.tryit');
  const input = $('#try-name');
  const explain = $('.explain');
  let trade = 'kafe';
  let explained = '';
  let timer;

  const typed = () => input.value.replace(/\s+/g, ' ').trim();

  function show() {
    const t = TRADES[trade];
    const own = typed();
    const name = own || t.name;
    const [first, second] = own ? ['Välkommen till', own] : t.slogan;
    atelier.classList.toggle('named', Boolean(own) || trade !== 'kafe');
    // Långa namn krymper så att de får plats på en rad.
    bakery.style.setProperty('--fit', Math.min(1, 16 / Math.max(1, second.length)).toFixed(3));
    $('.brand-name').textContent = name;
    $('.shoptype').textContent = own ? t.own : t.type;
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

  function pick(next) {
    finishBuild();
    trade = next;
    const t = TRADES[next];
    $$('button', form).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.trade === next)));
    const image = $('.photo img');
    image.removeAttribute('srcset');
    image.src = t.src;
    image.alt = t.alt;
    atelier.dataset.trade = next;
    paintColor(t.color);
    show();
    describe();
    motion($('.photo'), { transform: ['translateX(6%)', 'translateX(0)'], opacity: [0.3, 1] }, 420);
    motion($('.typeset'), { transform: ['translateY(14px)', 'translateY(0)'], opacity: [0, 1] }, 420);
  }

  $$('button', form).forEach((b) => b.addEventListener('click', () => pick(b.dataset.trade)));
  input.addEventListener('focus', finishBuild);
  input.addEventListener('input', () => {
    finishBuild();
    show();
    describe();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    input.blur();
  });
  // Webbläsaren kan ha kvar namnet när besökaren går tillbaka hit.
  addEventListener('pageshow', () => {
    if (!typed()) return;
    finishBuild();
    show();
    describe();
  });
  form.hidden = false;
}
