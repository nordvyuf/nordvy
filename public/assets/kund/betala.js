// Kortbetalning och liten shop på kundsidor (Premium), med Stripe på kundens eget konto.
// Vi bäddar aldrig in Stripe och rör aldrig kortuppgifter: knapparna är vanliga länkar till Stripes betalsida
// (Payment Links). I Stripe ställer kunden in att besökaren skickas tillbaka till sidan med ?betalt=1 efteråt.
//
// Betalknapp:  <a href="https://buy.stripe.com/…" data-nv-betala data-nv-klick="kop">Köp presentkort</a>
// Tack-ruta:   <div data-nv-tack hidden>Tack för ditt köp! Kvittot kommer från Stripe till din e-post.</div>
//              Visas när adressen har ?betalt=1. Den säger aldrig att något är bokat, bara att betalningen är gjord.
// Shop:        <div data-nv-shop data-src="/kund/<namn>/varor.json"></div>
//              varor.json: { "varor": [{ "namn", "pris", "text", "bild", "alt", "lank" }] }, en Stripe-länk per vara.
// Demo:        data-demo på en knapp eller shoppen öppnar en förklaring i stället för Stripe.
// <script type="module" src="/assets/kund/betala.js"></script>
const kr = (n) => `${new Intl.NumberFormat('sv-SE').format(n)} kr`;
const STRIPE = /^https:\/\/(buy\.stripe\.com|checkout\.stripe\.com)\//;

function demoRuta() {
  let d = document.getElementById('nv-betala-demo');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'nv-betala-demo';
    d.className = 'nv-dialog';
    d.innerHTML = '<h2>Här öppnas betalningen</h2><p>På en riktig sida öppnas Stripes säkra betalsida, där besökaren betalar med kort, Apple Pay eller Google Pay. Pengarna går direkt till företaget.</p><p>Det här är en demosida, så ingen betalning görs.</p><button type="button">Stäng</button>';
    d.querySelector('button').addEventListener('click', () => d.close());
    document.body.append(d);
  }
  d.showModal();
}

function knapp(a, demo) {
  if (demo) {
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      demoRuta();
    });
  } else if (!STRIPE.test(a.href)) {
    a.removeAttribute('href'); // bara Stripes egna adresser, så att en felskriven länk inte leder någon annanstans
    a.setAttribute('aria-disabled', 'true');
  }
}

for (const a of document.querySelectorAll('a[data-nv-betala]')) knapp(a, 'demo' in a.dataset);

if (new URLSearchParams(location.search).get('betalt') === '1') {
  for (const t of document.querySelectorAll('[data-nv-tack]')) {
    t.hidden = false;
    t.setAttribute('role', 'status');
    t.setAttribute('tabindex', '-1');
    t.focus();
  }
}

for (const shop of document.querySelectorAll('[data-nv-shop]')) {
  const demo = 'demo' in shop.dataset;
  fetch(shop.dataset.src)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then(({ varor = [] }) => {
      const lista = document.createElement('ul');
      lista.className = 'nv-shop-lista';
      for (const v of varor) {
        const li = document.createElement('li');
        li.className = 'nv-vara';
        if (v.bild) {
          const img = document.createElement('img');
          Object.assign(img, { src: v.bild, alt: v.alt || '', loading: 'lazy', width: 600, height: 600 });
          li.append(img);
        }
        const h = document.createElement('h3');
        h.textContent = v.namn;
        const p = document.createElement('p');
        p.className = 'nv-vara-text';
        p.textContent = v.text || '';
        const pris = document.createElement('p');
        pris.className = 'nv-vara-pris';
        pris.textContent = kr(v.pris);
        const a = document.createElement('a');
        a.className = 'nv-vara-kop';
        a.href = v.lank || '#';
        a.textContent = 'Köp';
        a.setAttribute('aria-label', `Köp ${v.namn}, ${kr(v.pris)}`);
        a.setAttribute('data-nv-klick', 'kop');
        knapp(a, demo);
        li.append(h, p, pris, a);
        lista.append(li);
      }
      shop.replaceChildren(lista);
    })
    .catch(() => {
      shop.textContent = 'Varorna kunde inte visas just nu. Hör av dig till oss, så hjälper vi dig.';
    });
}
