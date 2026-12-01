// Alla sidor på Gamla Mejeriets sajt. Varje sida förrenderas till en egen HTML-fil med egen titel och beskrivning
// (scripts/prerender.mjs). Länkar mellan sidorna är vanliga länkar, så varje sida fungerar för sig.
import { Plus } from 'lucide-react';
import { ARLIGT, AVSTAND, BADRUM, BEKVAMLIGHETER, BETYG, BOOKING_OK, FAKTA, GOLF, HUSREGLER, RUM, UTFLYKTER, href } from './data.js';
import { Ram } from './components/Ram.jsx';
import { Bild } from './components/Bild.jsx';
import { Dorren } from './components/Dorren.jsx';
import { Omdomesband } from './components/Omdomesband.jsx';
import { Bokning } from './components/Bokning.jsx';
import { Kontaktform } from './components/Kontaktform.jsx';
import { Todo } from './components/Todo.jsx';
import { buttonVariants } from './components/ui/button.jsx';

const adress = `${FAKTA.gata}, ${FAKTA.postnr} ${FAKTA.ort}`;

// Bed and breakfast som strukturerad data (mikrodata, eftersom CSP:n stoppar inbäddade skript).
// itemProp: används på rumssidorna, där boendet ligger inuti rummets mikrodata (containedInPlace).
function Strukturerat({ itemProp }) {
  return (
    <div itemProp={itemProp} itemScope itemType="https://schema.org/BedAndBreakfast" hidden>
      <meta itemProp="name" content={FAKTA.namn} />
      <meta itemProp="telephone" content={FAKTA.telefon} />
      <meta itemProp="email" content={FAKTA.mejl} />
      <meta itemProp="priceRange" content={`${FAKTA.prisPerNatt.fran}–${FAKTA.prisPerNatt.till} SEK`} />
      <meta itemProp="checkinTime" content="16:00" />
      <meta itemProp="checkoutTime" content="10:00" />
      <meta itemProp="petsAllowed" content="false" />
      <div itemProp="address" itemScope itemType="https://schema.org/PostalAddress">
        <meta itemProp="streetAddress" content={FAKTA.gata} />
        <meta itemProp="postalCode" content={FAKTA.postnr} />
        <meta itemProp="addressLocality" content={FAKTA.ort} />
        <meta itemProp="addressCountry" content="SE" />
      </div>
      <div itemProp="geo" itemScope itemType="https://schema.org/GeoCoordinates">
        <meta itemProp="latitude" content={String(FAKTA.lat)} />
        <meta itemProp="longitude" content={String(FAKTA.lon)} />
      </div>
      {/* Betyget läggs till först när familjen har sagt ja (BETYG.bekraftat). */}
      {BETYG.bekraftat && (
        <div itemProp="aggregateRating" itemScope itemType="https://schema.org/AggregateRating">
          <meta itemProp="ratingValue" content={BETYG.varde.replace(',', '.')} />
          <meta itemProp="bestRating" content={String(BETYG.av)} />
          <meta itemProp="reviewCount" content={String(BETYG.antal)} />
        </div>
      )}
    </div>
  );
}

function Rubrik({ children, under }) {
  return (
    <div className="ram pb-10 pt-10 md:pb-14 md:pt-16">
      <h1 className="max-w-[18ch] text-[44px] md:text-[64px]">{children}</h1>
      {under && <p className="mt-5 max-w-[52ch] text-[20px]">{under}</p>}
    </div>
  );
}

function BokaRad({ text = 'Se lediga datum', till = 'boka/' }) {
  return (
    <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
      <a href={href(till)} data-boka className={buttonVariants({ size: 'stor' })}>
        {text}
      </a>
    </div>
  );
}

function Fragor({ fragor }) {
  return (
    <div>
      {fragor.map(([q, a]) => (
        <details key={q} className="fraga">
          <summary>
            {q}
            <Plus className="plus" size={22} aria-hidden="true" />
          </summary>
          <div>{a}</div>
        </details>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Start */

function Start() {
  return (
    <Ram sida="">
      <Strukturerat />
      <Dorren />

      {/* Huset och vi: mejeriet från 1873 och familjen som bor där. */}
      <section aria-labelledby="huset" className="ram grid gap-8 pb-16 pt-6 md:grid-cols-12 md:gap-x-0 md:pb-24 md:pt-10">
        <div className="md:col-span-5">
          <Bild namn="hus-fasad" ratio="4 / 3" sizes="(min-width: 768px) 40vw, 100vw" className="object-[50%_62%]" />
        </div>
        <div className="md:col-span-6 md:col-start-7 md:self-center">
          <h2 id="huset" className="text-[36px] md:text-[48px]">
            Mejeriet och familjen
          </h2>
          <p className="mt-5 max-w-[46ch] text-[20px]">
            Mejeriet byggdes {FAKTA.byggt}. I dag bor familjen i huset, och sedan {FAKTA.oppnade} tar de emot gäster i fyra nybyggda rum och ett litet hus på gården.
          </p>
          <p className="mt-6 max-w-[30ch] font-serif text-[28px] italic leading-snug">”{FAKTA.familjen}”</p>
          <p className="ui mt-2 text-[15px] text-svartgron/80">Familjen på Gamla Mejeriet</p>
        </div>
      </section>

      {/* Rummen: en rad med alla fyra och huset. */}
      <section aria-labelledby="rummen" className="py-16 md:py-20">
        <div className="ram">
          <h2 id="rummen" className="text-[36px] md:text-[48px]">
            Fyra rum och ett hus
          </h2>
          <p className="mt-4 max-w-[48ch]">Rummen är nybyggda, 25–32 kvm, och har eget badrum, egen ingång utifrån och en egen liten uteplats.</p>
          <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-5 md:gap-x-5">
            {RUM.map((r) => (
              <li key={r.slug}>
                <a href={href(`rum/${r.slug}/`)} className="group block no-underline">
                  <Bild namn={r.bilder[0]} ratio="3 / 4" sizes="(min-width: 768px) 20vw, 50vw" />
                  <span className="mt-3 block text-[22px] group-hover:underline">{r.namn}</span>
                  <span className="ui mt-1 block text-[14px] text-svartgron/80">{r.kort}</span>
                </a>
              </li>
            ))}
            <li className="col-span-2 md:col-span-1">
              <a href={href('attefallshuset/')} className="group block no-underline">
                <div className="bild-plats aspect-[16/9] md:aspect-[3/4]" role="img" aria-label="Foto kommer: attefallshuset utifrån">
                  <span aria-hidden="true">Foto kommer: huset utifrån</span>
                </div>
                <span className="mt-3 block text-[22px] group-hover:underline">Attefallshuset</span>
              </a>
            </li>
          </ul>
        </div>
      </section>
      {/* Betyget och gästernas ord. Visas som todo tills familjen har sagt ja. */}
      {/* Allt från Booking döljs när DRAFT är false och betyget inte är bekräftat (BOOKING_OK i data.js). */}
      {BOOKING_OK && (
        <section aria-labelledby="gaster" className="py-16 md:py-20">
          <div className="ram flex flex-wrap items-end gap-x-14 gap-y-6">
            <div>
              <h2 id="gaster" className="text-[36px] md:text-[48px]">
                Det säger gästerna
              </h2>
              <p className="ui mt-3 text-[16px]">
                Ord från gäster på {BETYG.kalla}
              </p>
              {!BETYG.bekraftat && (
                <p className="ui mt-3 text-[14px]">
                  <Todo>Väntar på ert ja: får betyget och citaten visas?</Todo>
                </p>
              )}
            </div>
            <div className="flex items-baseline gap-4">
              <p className="font-serif text-[72px] leading-none md:text-[88px]">{BETYG.varde}</p>
              <p className="ui text-[16px]">
                av {BETYG.av} på {BETYG.kalla},
                <br />
                {BETYG.antal} omdömen
              </p>
            </div>
          </div>
          {/* Bandet ligger direkt under betyget och går kant i kant. Gulmarkerat tills familjen har sagt ja. */}
          <div className={`mt-10 ${BETYG.bekraftat ? '' : 'band-utkast'}`}>
            <Omdomesband />
          </div>
        </section>
      )}

      {/* Frukosten: deras egen beskrivning bredvid korgen. */}
      <section aria-labelledby="frukost" className="ram grid gap-8 py-16 md:grid-cols-12 md:gap-x-0 md:py-20">
        <div className="md:col-span-6">
          <Bild namn="frukost-korg" ratio="4 / 5" sizes="(min-width: 768px) 50vw, 100vw" />
        </div>
        <div className="md:col-span-5 md:col-start-8 md:self-center">
          <h2 id="frukost" className="text-[36px] md:text-[48px]">
            Frukost, mycket av den hembakad
          </h2>
          <p className="mt-5 text-[20px]">Frallor med ost, granola med yoghurt, säsongens frukter och bär och såklart dagens viktigaste bränsle, kaffe.</p>
          <p className="mt-4">Ni tar själva, i matsalen eller i uterummet.</p>
          <a href={href('frukost-och-matsal/')} className="lank ui mt-6 inline-block text-[17px]">
            Frukost och matsal
          </a>
        </div>
      </section>

      {/* Läget: en lista med avstånd, på salviagrönt som rummens väggar. */}
      <section aria-labelledby="laget" className="bg-salvia">
        <div className="ram grid gap-8 py-16 md:grid-cols-12 md:gap-x-0 md:py-20">
          <div className="md:col-span-5">
            <h2 id="laget" className="text-[36px] md:text-[48px]">
              Mellan fälten, nära färjan
            </h2>
            <p className="mt-5 max-w-[36ch]">Västra Värlinge ligger på Söderslätt. Härifrån är det nära till färjan i Trelleborg, Malmö och Köpenhamn.</p>
            <a href={href('hitta-hit/')} className="lank ui mt-6 inline-block text-[17px]">
              Hitta hit
            </a>
          </div>
          <dl className="md:col-span-6 md:col-start-7">
            {AVSTAND.map((a) => (
              <div key={a.till} className="flex items-baseline justify-between gap-6 border-b border-svartgron/20 py-4 first:border-t">
                <dt className="text-[22px] md:text-[26px]">{a.till}</dt>
                <dd className="ui whitespace-nowrap text-[17px]">{a.hur}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Boka direkt: den enda oxblodsytan på sidan. */}
      <section aria-labelledby="direkt" className="pa-mork bg-oxblod text-kalk">
        <div className="ram py-16 md:py-20">
          <h2 id="direkt" className="max-w-[20ch] text-[36px] md:text-[52px]">
            Boka direkt hos oss – bästa priset
          </h2>
          <p className="mt-4 max-w-[46ch] text-[20px]">Samma rum som på Booking och Airbnb, utan mellanhand.</p>
          <a href={href('boka/')} data-boka className={`${buttonVariants({ variant: 'ljus', size: 'stor' })} mt-8`}>
            Se lediga datum
          </a>
        </div>
      </section>

    </Ram>
  );
}

/* ---------------------------------------------------------------- Rummen */

// Bilderna i rumsöversikten. Varje rum får sitt eget utsnitt, så att raderna inte ser ut som en mall.
// Mobil: en bild per rum. Från 768 px: hela uppsättningen. Utsnitten följer fotonas egna format (ett stående foto beskärs inte till liggande).
const OVERSIKT_BILDER = [
  // Rum 1: liggande bild och tre rutor under.
  (r) => (
    <>
      <Bild namn={r.bilder[0]} ratio="4 / 3" sizes="(min-width: 768px) 50vw, 100vw" className="h-auto" />
      <div className="mt-2 hidden grid-cols-3 gap-2 md:grid">
        {r.bilder.slice(1, 4).map((b) => (
          <Bild key={b} namn={b} ratio="1 / 1" sizes="17vw" className="h-auto" />
        ))}
      </div>
    </>
  ),
  // Rum 2: bred bild och två smala liggande bilder.
  (r) => (
    <>
      <Bild namn={r.bilder[0]} ratio="3 / 2" sizes="(min-width: 768px) 50vw, 100vw" className="h-auto" />
      <div className="mt-2 hidden grid-cols-2 gap-2 md:grid">
        {r.bilder.slice(1, 3).map((b) => (
          <Bild key={b} namn={b} ratio="16 / 9" sizes="25vw" className="h-auto" />
        ))}
      </div>
    </>
  ),
  // Rum 3: två stående bilder, den andra något nedsänkt.
  (r) => (
    <div className="md:grid md:grid-cols-2 md:gap-3">
      <Bild namn={r.bilder[0]} ratio="4 / 5" sizes="(min-width: 768px) 25vw, 100vw" className="h-auto" />
      <Bild namn={r.bilder[1]} ratio="4 / 5" sizes="25vw" className="hidden h-auto md:mt-10 md:block" />
    </div>
  ),
  // Rum 4: en enda hög bild, smalare än de andra.
  (r) => <Bild namn={r.bilder[0]} ratio="4 / 5" sizes="(min-width: 768px) 40vw, 100vw" className="h-auto md:max-w-[82%]" />,
];

function RumBilder({ rum, variant }) {
  return OVERSIKT_BILDER[variant](rum);
}

function RumOversikt() {
  return (
    <Ram sida="rum/">
      <Strukturerat />
      <Rubrik under="Nybyggda rum, 25–32 kvm, med eget badrum och egen ingång utifrån. Alla har en egen liten uteplats med möbler.">
        Rummen
      </Rubrik>
      <div className="ram grid gap-16 pb-16 md:pb-24">
        {RUM.map((r, i) => (
          <article key={r.slug} className="grid gap-6 md:grid-cols-12 md:gap-x-0">
            <a href={href(`rum/${r.slug}/`)} className={`block md:col-span-6 ${i % 2 ? 'md:col-start-7 md:row-start-1' : ''}`} aria-label={`Se ${r.namn.toLowerCase()}`}>
              <RumBilder rum={r} variant={i % OVERSIKT_BILDER.length} />
            </a>
            <div className={`md:row-start-1 md:self-center ${i % 2 ? 'md:col-span-5 md:col-start-1' : 'md:col-span-5 md:col-start-8'}`}>
              <h2 className="text-[36px]">
                <a href={href(`rum/${r.slug}/`)} className="no-underline hover:underline">
                  {r.namn}
                </a>{' '}
                <Todo>
                  <span className="ui text-[14px]">rummets namn?</span>
                </Todo>
              </h2>
              <p className="mt-3 max-w-[40ch] text-[20px]">{r.kort}</p>
              <dl className="ui mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 text-[15px]">
                <dt className="text-svartgron/75">Storlek</dt>
                <dd>25–32 kvm</dd>
                <dt className="text-svartgron/75">Sängar</dt>
                <dd><Todo>vilka?</Todo></dd>
                <dt className="text-svartgron/75">Pris</dt>
                <dd><Todo>per natt?</Todo></dd>
              </dl>
              <a href={href(`rum/${r.slug}/`)} className="lank ui mt-4 inline-block text-[17px]">
                Se {r.namn.toLowerCase()}
              </a>
            </div>
          </article>
        ))}
        <article className="grid gap-6 border-t border-linje pt-12 md:grid-cols-12 md:gap-x-0">
          <div className="md:col-span-6">
            <h2 className="text-[36px]">
              <a href={href('attefallshuset/')} className="no-underline hover:underline">
                Attefallshuset
              </a>
            </h2>
            <p className="mt-3">Ett eget litet hus på gården.</p>
            <a href={href('attefallshuset/')} className="lank ui mt-4 inline-block text-[17px]">
              Se huset
            </a>
          </div>
        </article>
      </div>
      <Bra />
    </Ram>
  );
}

// Det ärliga: vad gästerna har saknat. Färre besvikna gäster.
function Bra({ extra }) {
  return (
    <section aria-labelledby="bra" className="ram pb-20 md:pb-28">
      <div className="grid gap-6 border-t border-linje pt-10 md:grid-cols-12 md:gap-x-0">
        <h2 id="bra" className="text-[30px] md:col-span-4">
          Bra att veta
        </h2>
        <ul className="grid gap-2 md:col-span-7 md:col-start-6">
          {extra && <li>{extra}</li>}
          {ARLIGT.map((a) => (
            <li key={a.text}>
              {a.text}
              {a.kolla && (
                <>
                  {' '}
                  <Todo>Stämmer det fortfarande?</Todo>
                </>
              )}
              {a.todo && (
                <>
                  {' '}
                  <Todo>{a.todo}</Todo>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function RumSida({ rum }) {
  const [forsta, ...resten] = rum.bilder;
  return (
    <Ram sida="rum/" bakgrund="bg-salvia">
      <div itemScope itemType="https://schema.org/HotelRoom" hidden>
        <meta itemProp="name" content={`${rum.namn}, ${FAKTA.namn}`} />
        <Strukturerat itemProp="containedInPlace" />
        <div itemProp="floorSize" itemScope itemType="https://schema.org/QuantitativeValue">
          <meta itemProp="minValue" content="25" />
          <meta itemProp="maxValue" content="32" />
          <meta itemProp="unitCode" content="MTK" />
        </div>
      </div>
      <div className="ram pt-8 md:pt-12">
        <a href={href('rum/')} className="lank ui text-[16px]">
          Alla rum
        </a>
      </div>
      <div className="ram grid gap-10 pb-16 pt-6 md:grid-cols-12 md:gap-x-0 md:pb-24">
        <div className="md:col-span-7">
          <Bild namn={forsta} eager sizes="(min-width: 768px) 58vw, 100vw" />
        </div>
        <div className="md:sticky md:top-6 md:col-span-4 md:col-start-9 md:self-start">
          <h1 className="text-[48px] md:text-[64px]">{rum.namn}</h1>
          <p className="mt-3 text-[19px]">{rum.kort}</p>
          <p className="ui mt-2 text-[14px]">
            <Todo>Rummets namn, och vilka bilder som hör hit (nu fördelade efter väggfärg)?</Todo>
          </p>
          <dl className="ui mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 border-t border-svartgron/20 pt-5 text-[16px]">
            <dt className="text-svartgron/75">Storlek</dt>
            <dd>
              25–32 kvm <Todo>exakt?</Todo>
            </dd>
            <dt className="text-svartgron/75">Sängar</dt>
            <dd>
              <Todo>vilka sängar?</Todo>
            </dd>
            <dt className="text-svartgron/75">Badrum</dt>
            <dd>{BADRUM}</dd>
            <dt className="text-svartgron/75">Ute</dt>
            <dd>Egen liten uteplats med möbler, egen ingång utifrån</dd>
            <dt className="text-svartgron/75">Pris</dt>
            <dd>
              <Todo>pris per natt?</Todo>
            </dd>
          </dl>
          <a href={href(`boka/?rum=${rum.slug}`)} data-boka className={`${buttonVariants({ size: 'stor' })} mt-8 w-full`}>
            Boka det här rummet
          </a>
        </div>
      </div>
      {/* Resten av fotona i sina egna format, uppifrån, så att raden inte blir en mall med lika stora rutor. */}
      <div className="ram pb-16 md:pb-24">
        <div className="columns-2 gap-4 md:columns-3 md:gap-5">
          {resten.map((b) => (
            <div key={b} className="mb-4 break-inside-avoid md:mb-5">
              <Bild namn={b} sizes="(min-width: 768px) 33vw, 50vw" />
            </div>
          ))}
        </div>
      </div>
      <div className="bg-kalk">
        <div className="ram py-12">
          <p className="max-w-[56ch] text-[20px]">Badrummen är inspirerade av gamla klassiska badrum, med fina schackrutiga golv och exklusivare engelskt porslin.</p>
          <h2 className="mt-8 text-[26px]">I alla rum</h2>
          <ul className="ui mt-3 grid max-w-[640px] gap-x-8 text-[16px] sm:grid-cols-2">
            {BEKVAMLIGHETER.map((b) => (
              <li key={b} className="border-b border-linje py-2">
                {b}
              </li>
            ))}
          </ul>
        </div>
        <Bra />
      </div>
      {/* Sidan slutar med nästa steg: boka rummet eller se de andra. */}
      <div className="ram flex flex-wrap items-center gap-x-8 gap-y-4 py-14 md:py-20">
        <a href={href(`boka/?rum=${rum.slug}`)} data-boka className={buttonVariants({ size: 'stor' })}>
          Boka det här rummet
        </a>
        <a href={href('rum/')} className="lank ui text-[17px]">
          Se alla rum
        </a>
      </div>
    </Ram>
  );
}

/* ---------------------------------------------------------------- Attefallshuset */

function Attefallshuset() {
  return (
    <Ram sida="rum/">
      <Rubrik under={<>Ett eget litet hus på gården. <Todo>Hur stort är det, vilka sängar finns, och har det kök eller pentry?</Todo></>}>Attefallshuset</Rubrik>
      <div className="ram grid gap-5 pb-16 md:grid-cols-12 md:pb-24">
        {[
          ['huset utifrån', '4 / 3', 'md:col-span-7'],
          ['rummet i huset', '3 / 4', 'md:col-span-5'],
          ['badrummet i huset', '3 / 4', 'hidden md:flex md:col-span-5'],
          ['uteplatsen vid huset', '4 / 3', 'hidden md:flex md:col-span-7'],
        ].map(([vad, form, cls]) => (
          <div key={vad} className={`bild-plats ${cls}`} style={{ aspectRatio: form }} role="img" aria-label={`Foto kommer: ${vad}`}>
            <span aria-hidden="true">Foto kommer: {vad}</span>
          </div>
        ))}
      </div>
      <div className="ram pb-20">
        <dl className="ui grid max-w-[640px] grid-cols-[auto_1fr] gap-x-6 gap-y-3 border-t border-linje pt-5 text-[16px]">
          <dt className="text-svartgron/75">Storlek</dt>
          <dd><Todo>kvm?</Todo></dd>
          <dt className="text-svartgron/75">Sängar</dt>
          <dd><Todo>vilka sängar?</Todo></dd>
          <dt className="text-svartgron/75">Pris</dt>
          <dd><Todo>pris per natt?</Todo></dd>
        </dl>
        <BokaRad text="Boka attefallshuset" till="boka/?rum=attefallshuset" />
      </div>
    </Ram>
  );
}

/* ---------------------------------------------------------------- Frukost och matsal */

function Frukost() {
  return (
    <Ram sida="frukost-och-matsal/">
      <Rubrik under="Frukosten tar ni själva i matsalen eller i uterummet. Mycket av den är hembakad.">Frukost och matsal</Rubrik>
      <section aria-labelledby="f-frukost" className="ram grid gap-5 pb-16 md:grid-cols-12 md:pb-24">
        <div className="md:col-span-5">
          <Bild namn="frukost-korg" sizes="(min-width: 768px) 40vw, 100vw" className="aspect-[4/5] h-auto object-cover md:aspect-auto" />
        </div>
        <div className="grid gap-5 md:col-span-7">
          <div className="grid grid-cols-2 gap-5">
            <Bild namn="frukost-brod" ratio="3 / 4" sizes="(min-width: 768px) 28vw, 50vw" />
            <Bild namn="frukost-tavla" ratio="3 / 4" sizes="(min-width: 768px) 28vw, 50vw" />
          </div>
          <div className="order-first md:order-none">
            <h2 id="f-frukost" className="text-[32px]">
              Frukosten
            </h2>
            <p className="mt-3 max-w-[52ch]">Frallor med ost, granola med yoghurt, säsongens frukter och bär och såklart dagens viktigaste bränsle, kaffe.</p>
            <p className="mt-3">
              <Todo>Vilka tider serveras frukosten?</Todo>
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="f-matsal" className="bg-kalk-2">
        <div className="ram grid gap-5 py-16 md:grid-cols-12 md:py-20">
          <div className="md:col-span-12">
            <Bild namn="matsal-biljard" ratio="16 / 9" sizes="(min-width: 1240px) 1144px, 100vw" />
          </div>
          <div className="md:col-span-5">
            <h2 id="f-matsal" className="text-[32px] md:text-[40px]">
              Matsalen med biljard
            </h2>
            <p className="mt-3">En stor matsal med biljardbord, öppen hela dagen och kvällen. Ni får gärna dricka medhavt här.</p>
            <p className="mt-3">
              Vill ni hyra matsalen? Skriv till{' '}
              <a href={`mailto:${FAKTA.mejl}`} className="lank">
                {FAKTA.mejl}
              </a>
              . <Todo>Gäller det även fester? Booking säger "inga fester".</Todo>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-5 md:col-span-6 md:col-start-7">
            <Bild namn="matsal-soffa" ratio="3 / 4" sizes="(min-width: 768px) 25vw, 50vw" />
            <Bild namn="matsal-bord" ratio="3 / 4" sizes="(min-width: 768px) 25vw, 50vw" />
          </div>
        </div>
      </section>

      <section aria-labelledby="f-ute" className="ram grid gap-8 py-16 md:grid-cols-12 md:gap-x-0 md:py-20">
        <div className="md:col-span-7">
          <Bild namn="uterum-kvall" sizes="(min-width: 768px) 58vw, 100vw" />
        </div>
        <div className="md:col-span-4 md:col-start-9 md:self-end">
          <h2 id="f-ute" className="text-[32px] md:text-[40px]">
            Uterum, veranda och trädgård
          </h2>
          <p className="mt-3">Uterummet har glasväggar, och på verandan vid tegelväggen finns lampor och en sittgrupp.</p>
          <div className="mt-6">
            <Bild namn="veranda" sizes="(min-width: 768px) 30vw, 100vw" />
          </div>
        </div>
      </section>

      {/* Golfsimulatorn: bara ett kort med länk, ingen egen sida. */}
      <section aria-labelledby="golf" className="ram pb-20 md:pb-28">
        <div className="max-w-[620px] border border-svartgron/25 px-6 py-6">
          <h2 id="golf" className="text-[28px]">
            {GOLF.namn}
          </h2>
          <p className="mt-2">{GOLF.text}</p>
          <p className="mt-3">
            <a href={GOLF.instagram} className="lank ui text-[16px]">
              @gamlamejerietgolf på Instagram
            </a>{' '}
            <Todo>Golfsidans adress, och får B&B-gästerna använda simulatorn?</Todo>
          </p>
        </div>
      </section>
    </Ram>
  );
}

/* ---------------------------------------------------------------- Hitta hit */

function HittaHit() {
  const { lat, lon } = FAKTA;
  const bbox = [lon - 0.012, lat - 0.006, lon + 0.012, lat + 0.006].map((n) => n.toFixed(5)).join('%2C');
  return (
    <Ram sida="hitta-hit/">
      <Rubrik under={`${adress}. Västra Värlinge ligger på Söderslätt, mellan fälten.`}>Hitta hit</Rubrik>
      <div className="ram grid gap-10 pb-16 md:grid-cols-12 md:gap-x-0 md:pb-24">
        <div className="md:col-span-7" data-skym-ej>
          <iframe
            title="Karta till Gamla Mejeriet i Västra Värlinge"
            loading="lazy"
            width="100%"
            height="420"
            className="block w-full border-0"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`}
          />
          <p className="ui mt-1 text-[15px]">
            <a className="lank inline-block" href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}`}>
              Öppna i kartan
            </a>
          </p>
        </div>
        <div className="md:col-span-4 md:col-start-9">
          <h2 className="text-[30px]">Avstånd</h2>
          <dl className="mt-3">
            {AVSTAND.map((a) => (
              <div key={a.till} className="flex items-baseline justify-between gap-4 border-b border-linje py-3">
                <dt>{a.till}</dt>
                <dd className="ui whitespace-nowrap text-[16px]">{a.hur}</dd>
              </div>
            ))}
          </dl>
          <h2 className="mt-10 text-[30px]">Parkering</h2>
          <p className="mt-2">Gratis parkering vid huset. Parkeringen har djup singel. Kommer ni på motorcykel, säg gärna till i förväg.</p>
        </div>
      </div>
      <section aria-labelledby="utflykter" className="bg-salvia">
        <div className="ram grid gap-8 py-16 md:grid-cols-12 md:gap-x-0 md:py-20">
          <div className="md:col-span-5">
            <h2 id="utflykter" className="text-[36px] md:text-[44px]">
              I närheten
            </h2>
            <div className="mt-6 max-w-[420px]">
              <Bild namn="rapsfalt" sizes="(min-width: 768px) 35vw, 100vw" />
            </div>
          </div>
          <ul className="md:col-span-6 md:col-start-7">
            {UTFLYKTER.map((u) => (
              <li key={u.namn} className="border-b border-svartgron/20 py-4 first:border-t">
                <p className="text-[24px]">{u.namn}</p>
                <p className="mt-1">{u.vad || <Todo>en mening om {u.namn}?</Todo>}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </Ram>
  );
}

/* ---------------------------------------------------------------- Boka */

function Boka() {
  return (
    <Ram sida="boka/" fastKnapp={false}>
      <Rubrik under="Samma rum som på Booking och Airbnb, utan mellanhand.">Boka</Rubrik>
      <div className="ram pb-20 md:pb-28">
        <Bokning />
      </div>
    </Ram>
  );
}

/* ---------------------------------------------------------------- Kontakt */

function Kontakt() {
  return (
    <Ram sida="kontakt/" fastKnapp={false}>
      <Rubrik under="Familjen bor i huset. Skriv eller ring, så svarar vi.">Kontakt</Rubrik>
      <div className="ram grid gap-12 pb-20 md:grid-cols-12 md:gap-x-0 md:pb-28">
        <div className="md:col-span-5">
          <dl className="grid gap-2">
            <div>
              <dt className="ui text-[15px] text-svartgron/75">Mejl</dt>
              <dd className="text-[22px]">
                <a href={`mailto:${FAKTA.mejl}`} className="lank inline-block">
                  {FAKTA.mejl}
                </a>
              </dd>
            </div>
            <div>
              <dt className="ui text-[15px] text-svartgron/75">Telefon</dt>
              <dd className="text-[22px]">
                <a href={`tel:${FAKTA.telefonLank}`} className="lank inline-block">
                  {FAKTA.telefon}
                </a>
              </dd>
            </div>
            <div>
              <dt className="ui text-[15px] text-svartgron/75">Adress</dt>
              <dd className="text-[22px]">
                <a href={href('hitta-hit/')} className="lank inline-block">
                  {adress}
                </a>
              </dd>
            </div>
          </dl>
        </div>
        <div className="md:col-span-6 md:col-start-7">
          <Kontaktform />
        </div>
      </div>
    </Ram>
  );
}

/* ---------------------------------------------------------------- Villkor och integritet */

function Villkor() {
  return (
    <Ram sida="bokningsvillkor/">
      <Rubrik>Bokningsvillkor</Rubrik>
      <div className="ram grid max-w-[880px] gap-10 pb-20 md:pb-28">
        <section>
          <h2 className="text-[30px]">Avbokning</h2>
          <p className="mt-2">
            <Todo>Hur många dagar före ankomst kan gästen avboka utan kostnad, och vad kostar en senare avbokning eller utebliven ankomst?</Todo>
          </p>
        </section>
        <section>
          <h2 className="text-[30px]">Ingen ångerrätt</h2>
          <p className="mt-2">
            En bokning av logi för ett bestämt datum har ingen ångerrätt enligt lagen om distansavtal (2 kap. 11 § punkt 12). Vill ni ändra eller avboka gäller i stället
            avbokningsvillkoren ovan.
          </p>
        </section>
        <section>
          <h2 className="text-[30px]">Betalning</h2>
          <p className="mt-2">
            <Todo>Hur betalar gästen? Kort via Stripe när det är på plats. Betalas allt vid bokningen eller en del vid ankomst?</Todo>
          </p>
        </section>
        <section>
          <h2 className="text-[30px]">Om något inte blir som det ska</h2>
          <p className="mt-2">
            Säg till oss så snart som möjligt, helst under vistelsen, så försöker vi lösa det på plats. Ni kan också reklamera i efterhand till{' '}
            <a href={`mailto:${FAKTA.mejl}`} className="lank">
              {FAKTA.mejl}
            </a>
            . Kommer vi inte överens kan ni vända er till Allmänna reklamationsnämnden (ARN).
          </p>
        </section>
        <section>
          <h2 className="text-[30px]">Husregler</h2>
          <ul className="mt-2 grid gap-1.5">
            {HUSREGLER.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
        <p className="ui text-[15px] text-svartgron/80">
          {FAKTA.bolag}, org.nr <Todo>organisationsnummer</Todo>, {adress}.
        </p>
      </div>
    </Ram>
  );
}

function Integritet() {
  return (
    <Ram sida="integritet/">
      <Rubrik>Integritet</Rubrik>
      <div className="ram grid max-w-[880px] gap-10 pb-20 md:pb-28">
        <section>
          <h2 className="text-[30px]">Det här sparar vi</h2>
          <p className="mt-2">
            När ni bokar sparar vi namn, mejl, telefonnummer, datum för vistelsen, antal gäster och det ni skriver till oss. När ni skriver via kontaktformuläret sparar vi
            namn, mejl och meddelandet. Uppgifterna används för att hantera bokningen och svara er.
          </p>
        </section>
        <section>
          <h2 className="text-[30px]">Tjänster vi använder</h2>
          <ul className="mt-2 grid gap-1.5">
            <li>Smoobu, för bokningskalendern och för att samma rum inte ska bokas två gånger.</li>
            <li>Stripe, för kortbetalningen. Kortuppgifterna hanteras av Stripe och når aldrig oss.</li>
            <li>Booking.com och Airbnb, om ni bokar via dem.</li>
            <li>OpenStreetMap, för kartan på sidan Hitta hit. När kartan visas hämtas den från OpenStreetMap, som då får se er IP-adress.</li>
          </ul>
          <p className="mt-2">
            <Todo>Bekräfta när Smoobu och Stripe är valda.</Todo>
          </p>
        </section>
        <section>
          <h2 className="text-[30px]">Inga kakor för statistik</h2>
          <p className="mt-2">Sidan använder inga kakor för statistik eller reklam.</p>
        </section>
        <section>
          <h2 className="text-[30px]">Hur länge och era rättigheter</h2>
          <p className="mt-2">
            <Todo>Hur länge sparar ni gästuppgifter? Bestäms med familjen.</Todo> Ni kan alltid fråga vilka uppgifter vi har om er, och be oss rätta
            eller ta bort dem.
          </p>
        </section>
        <section>
          <h2 className="text-[30px]">Kontakt</h2>
          <p className="mt-2">
            {FAKTA.bolag}, {adress}.{' '}
            <a href={`mailto:${FAKTA.mejl}`} className="lank">
              {FAKTA.mejl}
            </a>
            , <a href={`tel:${FAKTA.telefonLank}`} className="lank">{FAKTA.telefon}</a>.
          </p>
        </section>
      </div>
    </Ram>
  );
}

/* ---------------------------------------------------------------- Sidlistan */

// path: adressen under /kund/gamlamejeriet/. titel och beskrivning: det folk söker efter.
export const PAGES = [
  {
    path: '',
    titel: 'Gamla Mejeriet – bed and breakfast nära Trelleborg på Söderslätt',
    beskrivning: 'Bed and breakfast i ett mejeri från 1873 i Västra Värlinge. Fyra rum med eget badrum och ett attefallshus, tio minuter från färjan i Trelleborg och tjugo från Malmö. Boka direkt för bästa pris.',
    bild: 'dorr-rod-pardorr',
    komponent: Start,
  },
  { path: 'rum/', titel: 'Rummen – Gamla Mejeriet, B&B på Söderslätt', beskrivning: 'Fyra nybyggda rum, 25–32 kvm, med eget badrum, egen ingång och egen uteplats, plus ett attefallshus. Bed and breakfast nära Trelleborg och Falsterbo.', bild: 'rum-sang-och-sittgrupp', komponent: RumOversikt },
  ...RUM.map((rum) => ({
    path: `rum/${rum.slug}/`,
    titel: `${rum.namn} – Gamla Mejeriet, bed and breakfast nära Trelleborg`,
    beskrivning: `${rum.namn} på Gamla Mejeriet i Västra Värlinge: eget badrum med schackrutigt golv, egen ingång och egen uteplats. Boka direkt för bästa pris.`,
    bild: rum.bilder[0],
    komponent: () => <RumSida rum={rum} />,
  })),
  { path: 'attefallshuset/', titel: 'Attefallshuset – Gamla Mejeriet, B&B på Söderslätt', beskrivning: 'Ett eget litet hus på gården vid Gamla Mejeriet i Västra Värlinge, nära Trelleborg och Malmö.', bild: 'hus-fasad', komponent: Attefallshuset },
  { path: 'frukost-och-matsal/', titel: 'Frukost och matsal – Gamla Mejeriet i Västra Värlinge', beskrivning: 'Hembakad frukost, en stor matsal med biljard, uterum och veranda på Gamla Mejeriet, bed and breakfast på Söderslätt.', bild: 'frukost-korg', komponent: Frukost },
  { path: 'hitta-hit/', titel: 'Hitta hit – boende nära färjan i Trelleborg | Gamla Mejeriet', beskrivning: 'Värlingevägen 273, Trelleborg. Tio minuter till färjan i Trelleborg, tjugo till Malmö och fyrtio till Köpenhamn. Nära Falsterbo och stränderna på Näset.', bild: 'hus-fasad', komponent: HittaHit },
  { path: 'boka/', titel: 'Boka direkt – Gamla Mejeriet, bed and breakfast nära Trelleborg', beskrivning: 'Boka ditt rum direkt hos Gamla Mejeriet för bästa pris. Välj datum, rum och antal gäster.', bild: 'dorr-rod-pardorr', komponent: Boka },
  { path: 'kontakt/', titel: 'Kontakt – Gamla Mejeriet i Västra Värlinge', beskrivning: 'Mejla eller ring Gamla Mejeriet, bed and breakfast på Värlingevägen 273 nära Trelleborg.', bild: 'hus-entre', komponent: Kontakt },
  { path: 'bokningsvillkor/', titel: 'Bokningsvillkor – Gamla Mejeriet', beskrivning: 'Avbokning, betalning, reklamation och husregler för Gamla Mejeriet i Västra Värlinge.', bild: 'dorr-rod-pardorr', komponent: Villkor },
  { path: 'integritet/', titel: 'Integritet – Gamla Mejeriet', beskrivning: 'Vilka uppgifter Gamla Mejeriet sparar när ni bokar eller skriver till oss, och varför.', bild: 'dorr-rod-pardorr', komponent: Integritet },
];
