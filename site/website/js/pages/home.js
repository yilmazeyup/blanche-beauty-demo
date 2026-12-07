// The home page, classic and clear (Hawin, 2 and 3 Dec 2026; the research in blanche-research-2026-12). It opens with
// the studio's own film under the title, as nailartclub.nl does, then booking, the real review score and today's hours.
// Then the three crafts with their treatments; the prices are one click further, on the treatments page (Hawin: not on
// top). How Blanche works ("Stil of kletsen?" first), the colours of the season on a real hand, looks, gift cards, the
// app, Instagram, the visit, and working together.
import { api } from '../api.js';
import { $, appLink, byId, data, esc, hoursOn, img, inSentence, L, link, listOf, LOCALE, lookSpec, money, onUpdate, reveal, S, saved, state, treatments, weekdayName } from '../core.js';
import { coat } from '../fx.js';
import { palette, tryOn } from '../kleurstudio.js';
import { arrow, brand, placeCard } from '../shell.js';
import { cafeBand } from './cafe.js';

/** The colours of the season (Dutch magazines, autumn and winter 2026–27): bordeaux, espresso, mocha, latte, milky, red. */
/** December's colours from Hawin's palette: deep reds, browns and her milky white. */
const SEASON = ['truered', 'wine', 'redwood', 'tiramisu', 'macadamia', 'bride'];
/** The studio's own work for the Instagram row. */
const OWN = ['nails-red', 'nails-peony', 'nails-sparkle', 'lashes-lift', 'brows-map', 'nails-nude'];

let off = new AbortController();

const place = () => data.catalog.locations[0];
const score = (n) => new Intl.NumberFormat(LOCALE[state.lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);

/** "Vandaag open 09:00–21:00" or "Vandaag gesloten", from the hours in Huidly. */
function today() {
  const h = hoursOn(place());
  return h ? `<li class="open">${S('todayOpen', { a: h.open, b: h.close })}</li>` : `<li class="shut">${S('todayClosed')}</li>`;
}

/** The studio's real score where its clients review it (checked on the date in data/content.json), with the source. */
function reviews() {
  const r = data.content.reviews;
  if (!r) return '';
  return `<li><a href="${esc(r.url)}" rel="noopener"><span class="star" aria-hidden="true">★★★★★</span>${S('reviewsLine', { s: score(r.score), n: r.count, src: esc(r.source) })}</a></li>`;
}

/**
 * The studio film, from Blanche's own clips (video/, sources in apps/app/assets/photos/CREDITS.md, made by
 * scripts/studiofilm.py): on a wide screen three tiles side by side (the studio, a brow lamination, and the studio's
 * named sets one after another), on a phone one reel of all of them. Each tile's caption names what is on screen: the
 * set's own name from the looks (data/content.json), switched halfway through each cross-fade. Muted and looping; it
 * plays while in view, with a button to pause it, and not by itself for someone who prefers less motion.
 */
const FILM = [
  { name: 'studio-1', parts: [[0, 'studio']] },
  { name: 'studio-2', parts: [[0, 'brow']] },
  { name: 'studio-3', parts: [[0, 'look-red'], [3.6, 'look-cherry-french'], [6.8, 'look-molten-chrome'], [11, 'look-classic-french'], [15.3, 'look-sparkle']] },
];
const REEL = { name: 'studio-reel', parts: [[0, 'studio'], [3.9, 'brow'], [9.3, 'look-red'], [12.6, 'look-cherry-french'], [15.8, 'look-molten-chrome'], [20, 'look-classic-french'], [24.3, 'look-sparkle'], [28.7, 'studio']] };
/** What a caption says: the studio, the brow treatment's name, or a look's own name. */
const filmCaption = (key) =>
  key === 'studio' ? S('filmStudio') : key === 'brow' ? L(byId['brow-lamination']?.name) : L(data.content.looks.find((l) => l.id === key)?.name) || S('filmStudio');
const tile = ({ name, parts }, size) => `
        <figure class="film-tile ${size}"><video muted loop playsinline preload="none" poster="${link(`video/${name}.jpg`)}" data-src="${link(`video/${name}.mp4`)}" data-parts="${esc(JSON.stringify(parts.map(([at, key]) => [at, filmCaption(key)])))}"></video><figcaption aria-live="off">${esc(filmCaption(parts[0][1]))}</figcaption></figure>`;

function hero() {
  const p = place();
  return `
    <section class="intro">
      <div class="intro-head">
        <p class="eyebrow">${S('heroEyebrow')}</p>
        <h1 class="hero-name">Blanche</h1>
      </div>
      <div class="film" role="group" aria-label="${esc(S('filmLabel'))}">${FILM.map((t) => tile(t, 'wide')).join('')}${tile(REEL, 'narrow')}
        <button type="button" class="film-toggle" data-film-toggle>${S('filmPause')}</button>
      </div>
      <div class="intro-foot">
        <div class="actions">
          <a class="btn btn-cherry" href="${link('afspraak/')}" data-hero-book>${S('bookNow')}</a>
          <a class="btn btn-line" href="${link('behandelingen/')}">${S('seePrices')}</a>
        </div>
        <ul class="hero-trust">${reviews()}${today()}<li>${esc(p?.address?.split(',')[0] ?? '')}, ${esc(p?.city ?? '')}</li></ul>
      </div>
    </section>`;
}

/** The studio in four numbers: open days, the menu, the stylists, the latest hour. */
function facts() {
  const open = Object.entries(place()?.hours ?? {}).filter(([, h]) => h);
  const late = open.reduce((m, [, h]) => (h.close > m ? h.close : m), '00:00');
  const lateDays = open.filter(([, h]) => h.close === late).map(([d]) => weekdayName(Number(d)));
  const team = data.catalog.specialists ?? [];
  return `
    <section class="facts" data-reveal>
      <div><b class="num">${open.length}</b><span>${S('factDays')}</span></div>
      <div><b class="num">${treatments().length}</b><span>${S('factMenu')}</span></div>
      <div><b class="num">${team.length}</b><span>${S('factTeam', { names: esc(listOf(team.map((s) => s.name))) })}</span></div>
      <div><b class="num">${late}</b><span>${S('factLate', { d: esc(listOf(lateDays)) })}</span></div>
    </section>`;
}

/** Nails, lashes and brows with what each of them has; a treatment opens its own page, the prices are one click away. */
function menu() {
  const door = (c, i) => {
    const tagline = data.content.categories.find((x) => x.id === c.id)?.tagline;
    const rows = treatments()
      .filter((t) => t.category === c.id)
      .map((t) => `<li><a href="${link(`behandeling/?id=${t.id}`)}"><span class="pl-name">${esc(L(t.name))}</span><span class="dots"></span>${arrow}</a></li>`)
      .join('');
    return `
      <article class="craft" data-reveal>
        <a class="craft-photo" href="${link(`behandelingen/#${c.id}`)}" tabindex="-1" aria-hidden="true"><img src="${img(data.content.categoryPhotos[c.id])}" alt="" loading="lazy" /></a>
        <p class="craft-n">0${i + 1} · ${esc(L(tagline))}</p>
        <h3 class="craft-name">${esc(L(c.name))}</h3>
        <ul class="price-list names">${rows}</ul>
        <a class="link" href="${link(`behandelingen/#${c.id}`)}">${S('pricesOf', { c: esc(inSentence(L(c.name))) })} ${arrow}</a>
      </article>`;
  };
  return `
    <section class="band crafts-band" id="aanbod">
      <div class="band-head row" data-reveal>
        <div>
          <p class="eyebrow">${S('whatWeDo')}</p>
          <h2 class="title">${S('craftsTitle')}</h2>
          <p class="lede">${S('craftsText')}</p>
        </div>
      </div>
      <div class="crafts">${data.catalog.categories.map(door).join('')}</div>
    </section>`;
}

/** How a visit at Blanche goes, on a dark band: the quiet-or-chat choice first (the studio offers it for real). */
function values() {
  const items = ['Quiet', 'Price', 'Own', 'Refill'];
  return `
    <section class="band moment-band dark">
      <div class="band-head" data-reveal>
        <p class="eyebrow">${S('yourMoment')}</p>
        <h2 class="title">${S('momentTitle')}</h2>
      </div>
      <div class="moments">${items
        .map((k, i) => `<article class="moment${i ? '' : ' lead'}" data-reveal><span class="moment-n">0${i + 1}</span><h3>${S(`moment${k}Title`)}</h3><p>${S(`moment${k}Text`)}</p></article>`)
        .join('')}</div>
    </section>`;
}

/** The colours of the season on a real hand, with the way into the shade studio and the live try-on. */
function shades() {
  return `
    <section class="band studio-band" id="kleurstudio">
      <div class="studio-pin">
        <div class="studio-hand" data-reveal></div>
        <div class="studio-text" data-reveal>
          <p class="eyebrow">${S('shadeStudio')}</p>
          <h2 class="title">${S('seasonTitle')}</h2>
          <p class="lede">${S('seasonText')}</p>
          <div class="studio-palette"></div>
          <p class="studio-pick" aria-live="polite"></p>
          <div class="actions">
            <a class="btn btn-cherry" data-book-shade href="${link('afspraak/?behandeling=biab-color')}">${S('bookShade')}</a>
            <a class="btn btn-line" href="${link('kleurstudio/live/')}">${S('liveEyebrow')} ${arrow}</a>
          </div>
          <p class="fine"><a class="link" href="${link('kleurstudio/')}">${S('openStudio')} ${arrow}</a></p>
        </div>
      </div>
    </section>`;
}

function looks() {
  const mine = saved.all();
  const cards = data.content.looks
    .map((l, i) => {
      const t = byId[l.service];
      const on = mine.includes(l.id);
      return `
      <article class="look" data-reveal style="--i: ${i}">
        <a class="look-photo" href="${link(`afspraak/?behandeling=${l.service}&kleur=${l.shade}&look=${l.id}`)}"><img src="${img(l.photo)}" alt="" loading="lazy" /></a>
        <button type="button" class="heart${on ? ' on' : ''}" data-save="${l.id}" aria-pressed="${on}" aria-label="${esc(S('saveLook'))}"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>
        <div class="look-text">
          <h3>${esc(L(l.name))}</h3>
          ${lookSpec(l)}
          <p>${esc(L(t?.name))}</p>
        </div>
      </article>`;
    })
    .join('');
  return `
    <section class="band looks-band" id="inspiratie">
      <div class="band-head row" data-reveal>
        <div>
          <p class="eyebrow">${S('inspo')}</p>
          <h2 class="title">${S('looksTitle')}</h2>
          <p class="lede">${S('looksText')}</p>
        </div>
        <a class="btn btn-line" href="${appLink('inspiratie')}">${S('swipeInApp')} ${arrow}</a>
      </div>
      <div class="looks" tabindex="0" aria-label="${esc(S('inspo'))}">${cards}</div>
    </section>`;
}

const amountLinks = (prices) =>
  `${prices.map((n) => `<a class="amount" href="${link(`cadeaubon/?bedrag=${n}`)}">${money(n)}</a>`).join('')}<a class="amount own" href="${link('cadeaubon/')}">${S('giftOwn')}</a>`;

function gift() {
  return `
    <section class="band gift-band">
      <div class="gift-text" data-reveal>
        <p class="eyebrow">${S('navGift')}</p>
        <h2 class="title">${S('giftTitle')}</h2>
        <p class="lede">${S('giftText')}</p>
        <div class="amounts" data-amounts>${amountLinks([25, 50, 75, 100])}</div>
        <div class="actions"><a class="btn btn-ink" href="${link('cadeaubon/')}">${S('giftCta')}</a></div>
      </div>
      <div class="gift-card" data-reveal aria-hidden="true">${brand('on-dark')}<span class="gift-amount">${money(50)}</span></div>
    </section>`;
}

function app() {
  return `
    <section class="band app-band">
      <div class="app-text" data-reveal>
        <p class="eyebrow">${S('theApp')}</p>
        <h2 class="title">${S('appTitle')}</h2>
        <ul class="ticks">
          <li>${S('appTick1')}</li>
          <li>${S('appTick2')}</li>
          <li>${S('appTick3')}</li>
          <li>${S('appTick4')}</li>
        </ul>
        <div class="actions"><a class="btn btn-line" href="${appLink('')}">${S('openApp')} ${arrow}</a></div>
      </div>
      <div class="app-phone" data-reveal><div class="phone"><div class="screen" data-app-frame><span class="screen-mark" aria-hidden="true">Blanche</span></div></div></div>
    </section>`;
}

function insta() {
  const handle = data.content.studio.instagram;
  return `
    <section class="band insta-band">
      <div class="band-head row" data-reveal>
        <div><p class="eyebrow">Instagram</p><h2 class="title">${S('instaTitle')}</h2></div>
        <a class="btn btn-line" href="https://www.instagram.com/${esc(handle)}/" rel="noopener">@${esc(handle)} ${arrow}</a>
      </div>
      <div class="insta">${OWN.map((p, i) => `<a href="https://www.instagram.com/${esc(handle)}/" rel="noopener" data-reveal style="--i: ${i}" aria-label="@${esc(handle)}"><img src="${img(p)}" alt="" loading="lazy" /></a>`).join('')}</div>
      <p class="fine">${S('instaNote')}</p>
    </section>`;
}

/** The studio: where, when, and every way to reach it. */
function visit() {
  const s = data.content.studio;
  const email = data.catalog.business?.email;
  return `
    <section class="band visit-band" id="bezoek">
      <div class="band-head" data-reveal><p class="eyebrow">${S('visit')}</p><h2 class="title">${S('visitTitle')}</h2></div>
      <div class="visit-grid">
        ${placeCard(place())}
        <div class="place" data-reveal>
          <p class="eyebrow">${S('contact')}</p>
          <div class="contact-rows" style="grid-template-columns: minmax(0, 1fr)">
            <a href="tel:${esc(s.phoneLink)}"><span>${S('phone')}</span><b>${esc(s.phone)}</b></a>
            <a href="https://wa.me/${esc(s.phoneLink.replace(/\D/g, ''))}" rel="noopener"><span>WhatsApp</span><b>${esc(s.phone)}</b></a>
            ${email ? `<a href="mailto:${esc(email)}"><span>${S('email')}</span><b>${esc(email)}</b></a>` : ''}
            <a href="https://www.instagram.com/${esc(s.instagram)}/" rel="noopener"><span>Instagram</span><b>@${esc(s.instagram)}</b></a>
          </div>
        </div>
      </div>
    </section>`;
}

/** For creators, brands and local businesses: the way to the "Samenwerken" page. */
function partners() {
  return `
    <section class="band partners-band">
      <div class="partners-line" data-reveal>
        <div><p class="eyebrow">${S('partnersEyebrow')}</p><h2 class="title small">${S('partnersTeaser')}</h2></div>
        <a class="btn btn-line" href="${link('samenwerken/')}">${S('partnersCta')} ${arrow}</a>
      </div>
    </section>`;
}

/** What the page does on a click: the hearts on the looks. Listened to once. */
function listen(main) {
  main.addEventListener('click', (e) => {
    const heart = e.target.closest('[data-save]');
    if (!heart) return;
    const on = saved.toggle(heart.dataset.save);
    heart.classList.toggle('on', on);
    heart.setAttribute('aria-pressed', String(on));
  });
}

/** The studio film: the tiles on a wide screen, the reel on a phone, playing while they are in view. */
function film(main) {
  const box = $('.film', main);
  if (!box) return;
  const wide = matchMedia('(min-width: 901px)');
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false;
  const shown = () => [...box.querySelectorAll(`.film-tile.${wide.matches ? 'wide' : 'narrow'} video`)];
  const run = () => {
    for (const v of box.querySelectorAll('video')) if (!shown().includes(v)) v.pause();
    for (const v of shown()) {
      if (!v.getAttribute('src')) v.src = v.dataset.src;
      v.muted = true;
      if (paused || !seen) v.pause();
      else v.play().catch(() => {});
    }
  };
  // Each tile's caption follows the clip on screen.
  for (const v of box.querySelectorAll('video[data-parts]')) {
    const parts = JSON.parse(v.dataset.parts);
    if (parts.length < 2) continue;
    const cap = v.nextElementSibling;
    v.addEventListener(
      'timeupdate',
      () => {
        const now = parts.filter(([at]) => at <= v.currentTime + 0.05).pop() ?? parts[0];
        if (cap && cap.textContent !== now[1]) cap.textContent = now[1];
      },
      { signal: off.signal },
    );
  }
  const toggle = $('[data-film-toggle]', box);
  const label = () => (toggle.textContent = paused ? S('filmPlay') : S('filmPause'));
  toggle.addEventListener('click', () => {
    paused = !paused;
    label();
    run();
  });
  label();
  const io = new IntersectionObserver(
    (entries) => {
      seen = entries.some((e) => e.isIntersecting);
      run();
    },
    { threshold: 0.2 },
  );
  io.observe(box);
  wide.addEventListener('change', run, { signal: off.signal });
  off.signal.addEventListener('abort', () => io.disconnect());
}

/** The live parts of a freshly drawn page. */
function mount(main) {
  off.abort();
  off = new AbortController();
  // The colours of the season on a real hand; a tap paints the next one and books it.
  const season = SEASON.map((id) => data.content.polish.find((p) => p.id === id)).filter(Boolean);
  const hand = tryOn($('.studio-hand', main), { photo: img('nails-hand'), alt: S('handAlt') });
  const pick = (shade) => {
    hand.set(shade);
    $('.studio-pick', main).innerHTML = `${S('shadeIs')} <b>${esc(shade.name)}</b>`;
    $('[data-book-shade]', main).href = link(`afspraak/?behandeling=biab-color&kleur=${shade.id}`);
  };
  palette($('.studio-palette', main), {
    shades: season.map((s) => ({ ...s, family: 'season' })),
    selected: season[0]?.id,
    onPick: (shade) => {
      pick(shade);
      coat(shade.hex);
    },
    familyLabel: () => '',
    finishLabel: (f) => S(`fin_${f}`),
    groupLabel: S('shadeStudio'),
  });
  if (season[0]) pick(season[0]);

  film(main);

  // The app in a phone (wide screens: on a phone the phone is hidden, and a hidden phone never comes near, so it never
  // loads there), loaded once it comes near, also when the window only grows wide later. Until the app inside has drawn
  // its first screen (a second or two), the phone shows Blanche's wordmark as the app's own intro does, never an empty
  // screen; the app fades in over it.
  const frame = $('[data-app-frame]', main);
  if (frame && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const iframe = document.createElement('iframe');
        iframe.title = 'Blanche app';
        iframe.src = appLink(`?intro=0&lang=${state.lang}`);
        frame.append(iframe);
        const started = Date.now();
        const ready = () => {
          let drawn = true;
          try {
            drawn = Boolean(iframe.contentDocument?.querySelector('#root')?.textContent?.trim());
          } catch {
            // Another origin: show it once it has loaded.
          }
          if (drawn || Date.now() - started > 20000) iframe.classList.add('ready');
          else if (!off.signal.aborted) setTimeout(ready, 150);
        };
        iframe.addEventListener('load', ready, { once: true });
      },
      { rootMargin: '400px' },
    );
    io.observe(frame);
    off.signal.addEventListener('abort', () => io.disconnect());
  }

  // Gift card amounts as Huidly sells them, and an amount of your own.
  api
    .giftCards()
    .then(({ giftCards }) => {
      const box = $('[data-amounts]', main);
      if (box && giftCards?.length) box.innerHTML = amountLinks(giftCards.map((g) => g.price));
    })
    .catch(() => {});
}

export function start() {
  const main = $('#main');
  listen(main);
  let first = true;
  onUpdate(() => {
    main.innerHTML = [hero(), facts(), menu(), values(), shades(), looks(), gift(), app(), insta(), visit(), cafeBand(), partners()].join('');
    mount(main);
    reveal(main);
    // "Behandelingen" in the menu of another page opens this page at #aanbod: the section only exists once drawn, and
    // the film and fonts above it still grow while they load, so the jump is made again once they have.
    if (first && location.hash) {
      const go = () => document.getElementById(location.hash.slice(1))?.scrollIntoView();
      go();
      document.fonts?.ready.then(go);
      if (document.readyState !== 'complete') addEventListener('load', go, { once: true });
    }
    first = false;
  });
}
