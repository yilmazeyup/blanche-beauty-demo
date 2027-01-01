// The home page, classic and clear (Hawin, 2 and 3 Dec 2026; the research in blanche-research-2026-12). It opens with
// the studio's own film under the title, as nailartclub.nl does (since 8 Dec one calm reel between two of her photos),
// then booking and today's hours (and a review score where data/content.json has one with a page to check it: the
// Salonized score went at the go-live of 20 Dec 2026, see reviews()).
// Then the three crafts with their treatments; the prices are one click further, on the treatments page (Hawin: not on
// top). How Blanche works ("Stil of kletsen?" first), the colours of the season on a real hand, looks, gift cards, the
// app, Instagram, the visit, and working together.
import { api } from '../api.js';
import { $, APP_OPEN, REFILL_MAILS, STORES, appLink, byId, data, esc, hoursOn, img, inSentence, L, link, listOf, LOCALE, lookSpec, money, onUpdate, ownStore, put, reveal, S, saved, shadeArt, state, treatmentForShade, treatmentLink, treatments, weekdayName } from '../core.js';
import { coat } from '../fx.js';
import { palette, tryOn } from '../kleurstudio.js';
import { arrow, brand, placeCard } from '../shell.js';
import { cafeBand, mountCafeBand } from './cafe.js';

/** The colours of the season (Dutch magazines, autumn and winter 2026–27): bordeaux, espresso, mocha, latte, milky, red. */
/** December's colours from Hawin's palette: deep reds, browns and her milky white. */
const SEASON = ['truered', 'wine', 'redwood', 'tiramisu', 'macadamia', 'bride'];
/** The line under the big name, like a logo's line (Hawin, 20 Dec 2026): her own words, the same in every language. */
const TAGLINE = 'Nails • Lashes • Brows';
/** The studio's own work for the Instagram row. */
const OWN = ['nails-red', 'nails-peony', 'nails-sparkle', 'lashes-lift', 'brows-map', 'nails-nude'];

let off = new AbortController();

const place = () => data.catalog.locations[0];
const score = (n) => new Intl.NumberFormat(LOCALE[state.lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);

/** "Vandaag open 09:00–21:00" or "Vandaag gesloten", from the hours in Huidly. */
function today() {
  const h = hoursOn(place());
  return h ? `<li class="open" data-today>${S('todayOpen', { a: h.open, b: h.close })}</li>` : `<li class="shut" data-today>${S('todayClosed')}</li>`;
}

/**
 * The studio's real score where its clients review it (checked on the date in data/content.json), with the source, and
 * only with a page a visitor can open to check it. None since the go-live of 20 Dec 2026: Salonized is no longer used,
 * its page (blanchebeauty.nl/reviews) only opens over plain http (the https certificate fails), and about 30 of its 82
 * reviews are of a former hairdresser on the same account, not of Blanche's nails, lashes and brows.
 */
function reviews() {
  const r = data.content.reviews;
  if (!r?.url?.startsWith('https://')) return '';
  return `<li><a href="${esc(r.url)}" rel="noopener"><span class="star" aria-hidden="true">★★★★★</span>${S('reviewsLine', { s: score(r.score), n: r.count, src: esc(r.source) })}</a></li>`;
}

/**
 * The studio film (8 Dec 2026, after Hawin's notes on the three tiles): one calm reel of her own clips, one at a time with
 * slow cross-fades (video/studio-film.mp4, and -sm for phones; made by scripts/studiofilm.py, sources in
 * apps/app/assets/photos/CREDITS.md), between two still photos of her work from the portfolio. The caption under the
 * reel names what is on screen: a look's own name (data/content.json) or the treatment, switched halfway through each
 * cross-fade (the times are what the script prints). Muted and looping; it plays while in view, with a button to pause
 * it, and not by itself for someone who prefers less motion. Phones get the reel alone.
 */
const FILM = [[0, 'biab-nude'], [3.8, 'look-red'], [6.9, 'look-cherry-french'], [9.9, 'lash-lift'], [12.6, 'look-colour-pop-french'], [14.8, 'look-classic-french'], [18, 'look-molten-chrome'], [21.2, 'brow-lamination'], [25.4, 'look-sparkle'], [28.6, 'look-strawberry-dots'], [31.4, 'look-graffiti-pastel'], [34.6, 'biab-nude']];
/** What a caption says: a look's own name, or a treatment's. */
const filmCaption = (key) => L(data.content.looks.find((l) => l.id === key)?.name) || L(byId[key]?.name) || S('filmStudio');
/** A still beside the reel: one of her photos from the portfolio (img/werk/), with a way into it. */
const still = (id, side, href, caption) => `
        <figure class="film-still ${side}">
          <a href="${href}" tabindex="-1" aria-hidden="true"><img src="${link(`img/werk/${id}-640.webp`)}" srcset="${link(`img/werk/${id}-640.webp`)} 640w, ${link(`img/werk/${id}-1280.webp`)} 1280w" sizes="(min-width: 901px) 33vw, 10px" alt="" loading="lazy" decoding="async" /></a>
          <figcaption><a href="${href}">${caption}</a>${arrow}</figcaption>
        </figure>`;
const pauseIcon = `<svg class="pause" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5h2.6v11H3zM8.4 1.5H11v11H8.4z" fill="currentColor"/></svg><svg class="play" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 1.5 12 7l-8.5 5.5z" fill="currentColor"/></svg>`;

function hero() {
  const p = place();
  const crafts = data.catalog.categories.filter((c) => c.id !== 'nails').map((c, i) => (i ? inSentence(L(c.name)) : L(c.name)));
  return `
    <section class="intro">
      <div class="intro-head">
        <h1><span class="hero-name">Blanche</span> <span class="hero-tagline">${TAGLINE}</span></h1>
      </div>
      <div class="film" role="group" aria-label="${esc(S('filmLabel'))}">${still('img-1782', 'left', link('werk/?soort=lashes'), esc(crafts.join(' & ')))}
        <figure class="film-main">
          <div class="film-frame">
            <video muted loop playsinline preload="none" poster="${link('video/studio-film.jpg')}" data-src="${link('video/studio-film.mp4')}" data-src-sm="${link('video/studio-film-sm.mp4')}"></video>
            <button type="button" class="film-toggle" data-film-toggle>${pauseIcon}</button>
          </div>
          <figcaption><span class="film-name" data-film-name>${esc(filmCaption(FILM[0][1]))}</span><span class="film-where">${esc(place()?.city ?? 'Nijmegen')}</span></figcaption>
        </figure>${still('ec160ace-cad', 'right', link('werk/'), S('navWork'))}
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
      .map((t) => `<li><a href="${treatmentLink(t.id)}"><span class="pl-name">${esc(L(t.name))}</span><span class="dots"></span>${arrow}</a></li>`)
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
        .map((k, i) => `<article class="moment${i ? '' : ' lead'}" data-reveal><span class="moment-n">0${i + 1}</span><h3>${S(`moment${k}Title`)}</h3><p>${S(k === 'Refill' && REFILL_MAILS ? 'momentRefillMail' : `moment${k}Text`)}</p></article>`)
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
            <a class="btn btn-cherry" data-book-shade href="${link('afspraak/?behandeling=biab-nude')}">${S('bookShade')}</a>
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
        <a class="look-photo" href="${link(`afspraak/?behandeling=${l.service}&kleur=${l.shade}&look=${l.id}`)}"><img src="${img(l.photo)}" alt="${esc(`${L(l.name)}, ${L(t?.name)}`)}" loading="lazy" /></a>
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
        <div class="actions">
          <a class="btn btn-line" href="${link('werk/')}">${S('navWork')} ${arrow}</a>
          ${APP_OPEN ? `<a class="btn btn-line" href="${appLink('inspiratie')}">${S('swipeInApp')} ${arrow}</a>` : ''}
        </div>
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

/** The app's two stores: on a phone its own store comes first and filled, on a computer they stand side by side. */
function stores() {
  const own = ownStore();
  return (own === 'google' ? ['google', 'apple'] : ['apple', 'google'])
    .map((k) => `<a class="btn ${k === own ? 'btn-ink' : 'btn-line'}" href="${STORES[k].href}" rel="noopener">${STORES[k].name} ${arrow}</a>`)
    .join('');
}

/** The member app, in a phone on wide screens; only while the site leads to the app (core.js APP_OPEN). */
function app() {
  if (!APP_OPEN) return '';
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
        <p class="app-free">${S('appFree')}</p>
        <div class="actions app-stores">${stores()}</div>
        <p class="app-web"><a class="link" href="${appLink('')}">${S('openApp')} ${arrow}</a></p>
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

/** The studio film: one reel (the smaller file on a phone), playing while it is in view; its caption follows the clip. */
function film(main) {
  const video = $('.film-frame video', main);
  if (!video) return;
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false;
  const run = () => {
    if (!video.getAttribute('src')) video.src = matchMedia('(max-width: 700px)').matches ? video.dataset.srcSm : video.dataset.src;
    video.muted = true;
    if (paused || !seen) video.pause();
    else video.play().catch(() => {});
  };
  const name = $('[data-film-name]', main);
  const parts = FILM.map(([at, key]) => [at, filmCaption(key)]);
  let shown = parts[0][1];
  let swap = 0;
  video.addEventListener(
    'timeupdate',
    () => {
      const now = (parts.filter(([at]) => at <= video.currentTime + 0.05).pop() ?? parts[0])[1];
      if (now === shown) return;
      shown = now;
      // The old name fades out, the new one in.
      name.classList.add('swap');
      clearTimeout(swap);
      swap = setTimeout(() => {
        name.textContent = shown;
        name.classList.remove('swap');
      }, 230);
    },
    { signal: off.signal },
  );
  const toggle = $('[data-film-toggle]', main);
  const label = () => {
    const text = paused ? S('filmPlay') : S('filmPause');
    toggle.setAttribute('aria-label', text);
    toggle.title = text;
    toggle.classList.toggle('is-paused', paused);
  };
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
  io.observe(video);
  off.signal.addEventListener('abort', () => {
    io.disconnect();
    clearTimeout(swap);
  });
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
    $('[data-book-shade]', main).href = link(`afspraak/?behandeling=${treatmentForShade(shade)}&kleur=${shade.id}${shadeArt(shade)}`);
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
  // The café's stamp card in its band, once Huidly's Club answers.
  mountCafeBand(main);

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
    put(main, [hero(), facts(), menu(), values(), shades(), looks(), gift(), app(), insta(), visit(), cafeBand(), partners()].join(''));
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
