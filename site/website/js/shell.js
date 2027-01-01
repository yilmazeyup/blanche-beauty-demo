// The frame of every page: the header (menu, languages, Mijn Blanche, the booking button) and the footer with the
// studio's place and hours, its contact details and KvK number. It draws itself again when the language changes or the live menu arrives.
import { account } from './account.js';
import { $, APP_OPEN, L, LANGS, LANG_NAMES, S, STORES, appLink, byId, data, esc, link, onUpdate, put, reveal, serviceLink, setLang, state, weekdayName } from './core.js';
import { SERVICES } from './services.js';

// Plain labels and the booking button. The research of 2 Dec 2026 said at most four; on 3 Dec the user asked for the
// prices in the menu too, so "Prijzen" goes to the price list and "Behandelingen" to the offer on the home page, which
// shows the treatments without prices (Hawin: prices one click away, not on the home page).
const NAV = [
  ['#aanbod', 'navTreatments'],
  ['behandelingen/', 'navPrices'],
  ['kleurstudio/', 'navShades'],
  // The portfolio (8 Dec 2026): in the bar only on very wide screens (css: .nav-work), always in the menu and footer.
  ['werk/', 'navWork'],
  ['cadeaubon/', 'navGift'],
  ['studio/', 'navStudio'],
];
const href = (path) => (path.startsWith('#') ? `${link('')}${path}` : link(path));
const TITLES = { treatments: 'navTreatments', booking: 'bookEyebrow', shades: 'navShades', live: 'liveEyebrow', giftcard: 'navGift', account: 'myBlanche', paid: 'paidPlain', about: 'navStudio', privacy: 'privacy', terms: 'terms', partners: 'partnersEyebrow', work: 'navWork', notfound: 'nfTitlePlain' };

const globe = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>`;
const person = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1.2-4 4.2-6 8-6s6.8 2 8 6"/></svg>`;
export const arrow = `<svg class="arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
export const brand = (cls = '') => `<span class="brand ${cls}" role="img" aria-label="Blanche" translate="no"><span class="script">Blanche</span></span>`;

/** "De app staat in de App Store en op Google Play.", with both names as links (the menu and the footer). */
const inStores = () => {
  if (!APP_OPEN) return '';
  const [apple, google] = [STORES.apple, STORES.google].map(({ name, href: to }) => `<a href="${to}" rel="noopener">${name}</a>`);
  return `<p class="in-stores">${S('inStores', { apple, google })}</p>`;
};

/** Hours of a place as lines, Monday first: "Dinsdag 09:00–21:00". */
export function hoursList(place) {
  return [1, 2, 3, 4, 5, 6, 0]
    .map((d) => {
      const h = place.hours?.[String(d)];
      const today = new Date().getDay() === d;
      return `<li${today ? ' class="today"' : ''}><span>${esc(weekdayName(d))}</span><span>${h ? `${h.open}–${h.close}` : S('closed')}</span></li>`;
    })
    .join('');
}

/** A place with its address, hours, a booking link and the route (home and studio pages). */
export const placeCard = (l) => `
  <article class="place" data-reveal>
    <p class="eyebrow">${esc(l.city)}</p>
    <h3>${esc(l.address)}</h3>
    <p>${S('insidePure')}</p>
    <ul class="hours">${hoursList(l)}</ul>
    <div class="actions">
      <a class="btn btn-cherry btn-sm" href="${link(`afspraak/?locatie=${l.id}`)}">${S('bookHere')}</a>
      <a class="link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.address} ${l.city}`)}" rel="noopener">${S('route')} ${arrow}</a>
    </div>
  </article>`;

function header() {
  const page = document.body.dataset.page;
  const me = account.current();
  const nav = NAV.map(([path, key]) => {
    const current = (page === 'treatments' && key === 'navPrices') || (page === 'shades' && key === 'navShades') || (page === 'giftcard' && key === 'navGift') || (page === 'about' && key === 'navStudio') || (page === 'work' && key === 'navWork');
    const cls = key === 'navTreatments' ? ' class="nav-offer"' : key === 'navWork' ? ' class="nav-work"' : '';
    return `<a href="${href(path)}"${cls}${current ? ' aria-current="page"' : ''}>${S(key)}</a>`;
  }).join('');
  const langs = LANGS.map((l) => `<option value="${l}"${l === state.lang ? ' selected' : ''}>${LANG_NAMES[l]}</option>`).join('');
  put($('#top'), `
    <nav class="top-nav" aria-label="${esc(S('menu'))}">${nav}</nav>
    <a class="top-brand" href="${link('')}">${brand()}</a>
    <div class="top-side">
      <label class="lang">${globe}<select id="lang" aria-label="${esc(S('language'))}">${langs}</select></label>
      <a class="top-me" href="${link('account/')}" aria-label="${esc(me?.name ? me.name.split(' ')[0] : S('myBlanche'))}">${person}<span>${me?.name ? esc(me.name.split(' ')[0]) : S('myBlanche')}</span></a>
      <a class="btn btn-cherry btn-sm top-book" href="${link('afspraak/')}">${S('bookShort')}</a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu"><span></span><span></span><span class="sr">${S('menu')}</span></button>
    </div>`);
  put($('#menu'), `
    <nav>${NAV.map(([path, key]) => `<a href="${href(path)}">${S(key)}</a>`).join('')}<a href="${link('account/')}">${S('myBlanche')}</a>${APP_OPEN ? `<a href="${appLink('')}">${S('theApp')}</a>` : ''}</nav>
    <div class="menu-foot">
      <a class="btn btn-cherry" href="${link('afspraak/')}">${S('bookNow')}</a>
      <label class="lang">${globe}<select id="lang-menu" aria-label="${esc(S('language'))}">${langs}</select></label>
      ${inStores()}
    </div>`);
  for (const select of [$('#lang'), $('#lang-menu')]) select.addEventListener('change', (e) => setLang(e.target.value));
  const btn = $('.menu-btn');
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    $('#menu').hidden = !open;
    document.body.classList.toggle('menu-open', open);
  });
  $('#menu').addEventListener('click', (e) => {
    if (!e.target.closest('a')) return;
    btn.setAttribute('aria-expanded', 'false');
    $('#menu').hidden = true;
    document.body.classList.remove('menu-open');
  });
}

function footer() {
  const studio = data.content.studio;
  const business = data.catalog.business ?? {};
  const places = data.catalog.locations
    .map(
      (l) => `<div class="foot-place">
        <p class="eyebrow">${esc(l.city)}</p>
        <p>${esc(l.address)}<br />${S('insidePure')}</p>
        <ul class="hours">${hoursList(l)}</ul>
      </div>`,
    )
    .join('');
  const first = data.catalog.locations[0];
  put($('#foot'), `
    <div class="foot-grid">
      <div class="foot-brand">
        <a href="${link('')}">${brand('on-dark')}</a>
        <p>${S('footTagline')}</p>
        <a class="btn" href="${link('afspraak/')}">${S('bookNow')}</a>
        ${inStores()}
      </div>
      ${places}
      <div class="foot-links">
        <p class="eyebrow">${S('contact')}</p>
        <a href="tel:${esc(studio.phoneLink)}">${esc(studio.phone)}</a>
        <a href="https://wa.me/${esc(studio.phoneLink.replace(/\D/g, ''))}" rel="noopener">WhatsApp</a>
        ${business.email ? `<a href="mailto:${esc(business.email)}">${esc(business.email)}</a>` : ''}
        <a href="https://www.instagram.com/${esc(studio.instagram)}/" rel="noopener">Instagram · @${esc(studio.instagram)}</a>
      </div>
      <div class="foot-links">
        <p class="eyebrow">${S('footMore')}</p>
        <a href="${href('#aanbod')}">${S('navTreatments')}</a>
        <a href="${link('behandelingen/')}">${S('navPrices')}</a>
        <a href="${link('werk/')}">${S('navWork')}</a>
        <a href="${link('cadeaubon/')}">${S('navGift')}</a>
        <a href="${link('cafe/')}">Blanche Café</a>
        <a href="${link('samenwerken/')}">${S('partnersEyebrow')}</a>
        ${APP_OPEN ? `<a href="${appLink('')}">${S('theApp')}</a>` : ''}
        <a href="${link('account/')}">${S('myBlanche')}</a>
        <a href="${link('voorwaarden/')}">${S('terms')}</a>
        <a href="${link('privacy/')}">${S('privacy')}</a>
      </div>
    </div>
    <nav class="foot-services" aria-label="${esc(S('navTreatments'))}">${SERVICES.filter((s) => s.covers.some((id) => byId[id]))
      .map((s) => `<a href="${serviceLink(s)}">${esc(L(s.name))}</a>`)
      .join('')}</nav>
    <div class="foot-fine">
      <span>© ${new Date().getFullYear()} Blanche · ${esc(first?.address ?? '')} ${esc(first?.city ?? '')}</span>
      ${business.kvk ? `<span>${S('kvk', { n: esc(business.kvk) })}</span>` : ''}
      <span>${S('vatShort')}</span>
      <span>${S('poweredBy')}</span>
    </div>`);
}

/**
 * On a phone, booking stays at hand: one bar at the bottom with WhatsApp and "Boek nu", shown once the page's own
 * booking button (the opening's, where there is one) has scrolled away. Not on the booking page itself.
 */
function bookBar() {
  if (document.body.dataset.page === 'booking') return;
  const studio = data.content.studio;
  const bar = document.createElement('div');
  bar.className = 'book-bar';
  bar.innerHTML = `
    <a class="wa" href="https://wa.me/${esc(studio.phoneLink.replace(/\D/g, ''))}" rel="noopener" aria-label="WhatsApp"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 20l1.3-3.8A8 8 0 1 1 8 19z"/><path d="M9 8.5c0 3 2.5 5.5 5.5 5.5l1-1.3-1.8-.9-.8.8a4 4 0 0 1-2.2-2.2l.8-.8-.9-1.8z"/></svg></a>
    <a class="btn btn-cherry" href="${link('afspraak/')}">${S('bookShort')}</a>`;
  document.body.append(bar);
  const anchor = () => document.querySelector('[data-hero-book]');
  const place = () => {
    const a = anchor();
    // Whenever the page's own booking button is off screen: above (scrolled past) or still below the studio film.
    const box = a?.getBoundingClientRect();
    const past = box ? box.bottom < 0 || box.top > innerHeight : scrollY > 360;
    // While someone types, the bar steps aside so it never covers a field.
    const typing = document.activeElement?.matches?.('input, textarea, select');
    bar.classList.toggle('on', past && !typing);
  };
  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', place);
  // The page draws itself after the shell (and again in another language), and the web fonts move its button once they
  // are in: measure again each time.
  const main = document.getElementById('main');
  if (main) new MutationObserver(() => requestAnimationFrame(place)).observe(main, { childList: true });
  addEventListener('load', place);
  document.fonts?.ready.then(place);
  addEventListener('focusin', place);
  addEventListener('focusout', () => setTimeout(place, 50));
  onUpdate(() => {
    bar.querySelector('.btn').textContent = S('bookShort');
    // After the page has drawn itself, so its booking button is there to measure.
    setTimeout(place, 0);
  });
}

export function shell() {
  // On myblanche.nl the frame came with the page (core.js, put).
  if (!$('#top')) {
    document.body.insertAdjacentHTML(
      'afterbegin',
      `<a class="skip" href="#main">${S('skip')}</a><header class="top" id="top"></header><div class="menu" id="menu" hidden></div>`,
    );
    document.body.insertAdjacentHTML('beforeend', `<footer class="foot" id="foot"></footer>`);
  }
  /** The page's Dutch title, as its HTML has it: written for search results, so it stays. */
  const own = document.title;
  // The header turns solid once the page scrolls (over a photo it starts clear on the home page).
  const onScroll = () => document.body.classList.toggle('scrolled', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  onUpdate(() => {
    header();
    footer();
    reveal($('#foot'));
    $('.skip').textContent = S('skip');
    // The tab's title in the visitor's language (a treatment page names the treatment itself).
    const key = TITLES[document.body.dataset.page];
    document.title = state.lang === 'nl' || !key ? own : `${S(key)} · Blanche`;
  });
  account.onChange(header);
  bookBar();
}
