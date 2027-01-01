// What a page says to search engines in schema.org's words (JSON-LD): the studio with its address and hours, and on a
// service's page the service with its prices and the questions, all from the same menu and texts the page shows.
// scripts/prerender.mjs writes it into every page of myblanche.nl, in Dutch like the page itself; app.js writes it again
// when the live menu from Huidly differs.
import { L, S, STORES, byId, categoryName, data, img, link, photoOf, serviceLink, treatments } from './core.js';
import { questionsOf, shown } from './pages/treatment.js';
import { SERVICES } from './services.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STUDIO = link('#studio');

/** "Sint Annastraat 1, 6524 EA" in parts. */
function address(place) {
  const [streetAddress, postalCode] = place.address.split(', ');
  return { '@type': 'PostalAddress', streetAddress, postalCode, addressLocality: place.city, addressRegion: 'Gelderland', addressCountry: 'NL' };
}

/** Opening hours, days with the same hours together. */
function hours(place) {
  const same = new Map();
  for (const d of [1, 2, 3, 4, 5, 6, 0]) {
    const h = place.hours?.[String(d)];
    if (h) same.set(`${h.open}-${h.close}`, [...(same.get(`${h.open}-${h.close}`) ?? []), DAYS[d]]);
  }
  return [...same].map(([time, dayOfWeek]) => {
    const [opens, closes] = time.split('-');
    return { '@type': 'OpeningHoursSpecification', dayOfWeek, opens, closes };
  });
}

const mapOf = (place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.address} ${place.city}`)}`;

function studio() {
  const place = data.catalog.locations[0];
  const { phoneLink, instagram } = data.content.studio;
  const prices = treatments().flatMap((t) => [t.priceFrom, t.priceTo ?? t.priceFrom]);
  return {
    '@type': ['NailSalon', 'BeautySalon'],
    '@id': STUDIO,
    name: 'Blanche',
    description: 'Studio voor nagels, wimpers en brows in Nijmegen: BIAB, nail art, Korean lash lift en brow lamination.',
    url: link(''),
    logo: link('apple-touch-icon.png'),
    image: [link('img/blanche-og.jpg'), ...['nails-red', 'lashes-lift', 'brows-map'].map(img)],
    telephone: phoneLink,
    email: data.catalog.business?.email,
    address: address(place),
    hasMap: mapOf(place),
    openingHoursSpecification: hours(place),
    priceRange: `€${Math.min(...prices)}–€${Math.max(...prices)}`,
    currenciesAccepted: 'EUR',
    sameAs: [`https://www.instagram.com/${instagram}/`, STORES.apple.href, STORES.google.href],
    potentialAction: { '@type': 'ReserveAction', target: link('afspraak/'), result: { '@type': 'Reservation', name: 'Afspraak bij Blanche' } },
  };
}

/** A treatment's price: one amount, or from … to … when it depends on the design. */
const offer = (t) => ({
  '@type': 'Offer',
  name: L(t.name),
  ...(t.priceTo
    ? { priceSpecification: { '@type': 'PriceSpecification', priceCurrency: 'EUR', minPrice: t.priceFrom, maxPrice: t.priceTo } }
    : { priceCurrency: 'EUR', price: t.priceFrom }),
  url: link(`afspraak/?behandeling=${t.id}`),
  availability: 'https://schema.org/InStock',
});

const onMenu = (s) => s.covers.map((id) => byId[id]).filter(Boolean);

/** A service (services.js) with its treatments and their prices. */
function service(s) {
  const list = onMenu(s);
  return {
    '@type': 'Service',
    '@id': `${serviceLink(s)}#behandeling`,
    name: L(s.name),
    description: L(list[0].description),
    serviceType: categoryName(list[0].category),
    url: serviceLink(s),
    image: s.photo ? img(s.photo) : photoOf(list[0]),
    provider: { '@id': STUDIO },
    areaServed: { '@type': 'City', name: data.catalog.locations[0].city },
    offers: list.map(offer),
  };
}

/** The questions on a service's page, with their answers. */
const questions = (s) => ({
  '@type': 'FAQPage',
  '@id': `${serviceLink(s)}#vragen`,
  mainEntity: questionsOf(s).map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
});

/** What the studio offers, on the home page: each service with its page. */
const offers = () => ({
  '@type': 'OfferCatalog',
  name: S('navTreatments'),
  itemListElement: SERVICES.filter((s) => onMenu(s).length).map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: L(s.name), url: serviceLink(s) } })),
});

function cafe() {
  const place = data.catalog.locations[0];
  return {
    '@type': 'CafeOrCoffeeShop',
    '@id': link('cafe/#cafe'),
    name: 'Blanche Café',
    url: link('cafe/'),
    image: link('img/blanche-og.jpg'),
    address: address(place),
    hasMap: mapOf(place),
    openingHoursSpecification: hours(data.catalog.cafe ?? {}),
    hasMenu: link('cafe/#kaart'),
  };
}

/** Where a page stands, from the home page down: [its name, its address] each. */
const trail = (...steps) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [['Blanche', ''], ...steps].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: link(path) })),
});
const PAGES = {
  treatments: ['navPrices', 'behandelingen/'],
  booking: ['bookEyebrow', 'afspraak/'],
  shades: ['navShades', 'kleurstudio/'],
  giftcard: ['navGift', 'cadeaubon/'],
  work: ['navWork', 'werk/'],
  about: ['navStudio', 'studio/'],
  partners: ['partnersEyebrow', 'samenwerken/'],
  terms: ['terms', 'voorwaarden/'],
  privacy: ['privacy', 'privacy/'],
};

/** Everything a page says, as one JSON-LD graph. */
export function factsOf(page = document.body.dataset.page) {
  const graph = [studio(), { '@type': 'WebSite', '@id': link('#site'), url: link(''), name: 'Blanche', inLanguage: 'nl-NL', publisher: { '@id': STUDIO } }];
  if (page === 'home') graph[0].hasOfferCatalog = offers();
  if (page === 'treatment') {
    const { s, list } = shown();
    if (s && list.length) graph.push(service(s), questions(s), trail([S('navPrices'), 'behandelingen/'], [L(s.name), `behandelingen/${s.slug}/`]));
  }
  if (page === 'treatments') graph.push(...SERVICES.filter((s) => onMenu(s).length).map(service));
  if (page === 'live') graph.push(trail([S('navShades'), 'kleurstudio/'], [S('liveEyebrow'), 'kleurstudio/live/']));
  if (page === 'cafe') graph.push(cafe(), trail(['Blanche Café', 'cafe/']));
  if (PAGES[page]) graph.push(trail([S(PAGES[page][0]), PAGES[page][1]]));
  return { '@context': 'https://schema.org', '@graph': graph };
}
