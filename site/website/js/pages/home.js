// The home page: one craft at a time in the opening (True Red, the Korean lash lift, brow lamination), the menu in
// three columns with prices, the shade studio on a real hand, looks to save and book, what a visit is like, Blanche Club
// and the app, gift cards, the studio's Instagram, and the studio with its hours.
import { api } from '../api.js';
import { $, L, S, appLink, byId, categoryName, data, esc, img, inSentence, link, listOf, money, onUpdate, photoOf, reveal, saved, state, treatments, weekdayName } from '../core.js';
import { coat, trail } from '../fx.js';
import { palette, tryOn } from '../kleurstudio.js';
import { arrow, brand, placeCard } from '../shell.js';

const SLIDES = [
  { photo: 'nails-red', craft: 'nails', key: 'Nails', treatment: 'biab-color', more: 'kleurstudio/?kleur=truered' },
  { photo: 'lashes-lift', craft: 'lashes', key: 'Lash', treatment: 'lash-lift', more: 'behandeling/?id=lash-lift' },
  { photo: 'brows-lami', craft: 'brows', key: 'Brow', treatment: 'brow-lamination', more: 'behandeling/?id=brow-lamination' },
];
const STICKER = { nails: 'cherry', lashes: 'lilac', brows: 'honey' };
const OWN = ['nails-red', 'nails-peony', 'nails-sparkle', 'lashes-lift', 'brows-map', 'nails-nude'];
const TEASER_SHADES = ['truered', 'peony', 'ballet', 'milk', 'cherry', 'lilac', 'glazed', 'noir'];

let slide = 0;
let timer = null;
let off = new AbortController();

function hero(was = -1) {
  const s = SLIDES[slide];
  const t = byId[s.treatment];
  return `
    <section class="hero" data-craft="${s.craft}" aria-roledescription="carousel">
      <div class="hero-text">
        <p class="eyebrow">${esc(categoryName(s.craft))}${t ? ` · ${S('from')} ${money(t.priceFrom)}` : ''}</p>
        <h1 class="display">${S(`hero${s.key}Title`)}</h1>
        <p class="lede">${S(`hero${s.key}Text`)}</p>
        <div class="actions">
          <a class="btn btn-cherry" href="${link(`afspraak/?behandeling=${s.treatment}`)}">${S('bookThis', { t: esc(L(t?.name)) })}</a>
          <a class="btn btn-line" href="${link(s.more)}">${S(`hero${s.key}More`)}</a>
        </div>
        <div class="hero-nav">
          <div class="bars">${SLIDES.map((x, i) => `<button type="button" class="bar${i === slide ? ' on' : ''}" data-slide="${i}" aria-label="${esc(categoryName(x.craft))}"><i></i></button>`).join('')}</div>
          <button type="button" class="link" data-step="-1">${S('prev')}</button>
          <button type="button" class="link" data-step="1">${S('next')}</button>
        </div>
      </div>
      <div class="hero-photo">
        ${SLIDES.map((x, i) => `<img src="${img(x.photo)}" alt="" class="${i === slide ? 'on' : i === was ? 'was' : ''}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} />`).join('')}
        <i class="hero-coat coat-${STICKER[s.craft]}" aria-hidden="true"></i>
        <span class="sticker sticker-${STICKER[s.craft]}">${esc(L(t?.name))}</span>
      </div>
    </section>`;
}

/** The studio in four numbers, like a price card: open days, the menu, the stylists, the latest hour. */
function facts() {
  const nijmegen = data.catalog.locations.find((l) => l.id === 'nijmegen');
  const open = Object.entries(nijmegen?.hours ?? {}).filter(([, h]) => h);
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

function crafts() {
  const col = (c, i) => {
    const list = treatments().filter((t) => t.category === c.id);
    const tagline = data.content.categories.find((x) => x.id === c.id)?.tagline;
    return `
      <article class="craft" data-reveal>
        <a class="craft-photo" href="${link(`behandelingen/#${c.id}`)}"><img src="${img(data.content.categoryPhotos[c.id])}" alt="" loading="lazy" /><span class="sticker sticker-${STICKER[c.id]}">${esc(L(tagline))}</span></a>
        <p class="craft-n" aria-hidden="true">0${i + 1}</p>
        <h3 class="craft-name">${esc(L(c.name))}</h3>
        <p class="craft-lede">${S(`hero${SLIDES.find((s) => s.craft === c.id)?.key ?? 'Nails'}Text`)}</p>
        <ul class="price-list">${list
          .slice(0, 4)
          .map((t) => `<li><a href="${link(`behandeling/?id=${t.id}`)}" data-photo="${photoOf(t)}"><span>${esc(L(t.name))}</span><span class="dots"></span><b>${money(t.priceFrom)}</b></a></li>`)
          .join('')}</ul>
        <a class="link" href="${link(`behandelingen/#${c.id}`)}">${S('allOf', { c: esc(inSentence(L(c.name))) })} ${arrow}</a>
      </article>`;
  };
  return `
    <section class="band crafts-band">
      <div class="band-head" data-reveal>
        <p class="eyebrow">${S('whatWeDo')}</p>
        <h2 class="title">${S('craftsTitle')}</h2>
        <p class="lede">${S('craftsText')}</p>
      </div>
      <div class="crafts">${data.catalog.categories.map(col).join('')}</div>
    </section>`;
}

/** A chapter opener: one word across the page, the studio's polish wall seen through its letters. */
function word() {
  return `<section class="word-band" aria-hidden="true"><p class="photo-word" data-fit>${esc(S('colourWord'))}</p></section>`;
}

/** The word fills the band's width, whatever its length in the visitor's language. */
function fitWords(main) {
  for (const el of main.querySelectorAll('[data-fit]')) {
    el.style.fontSize = '100px';
    const band = el.parentElement;
    const room = band.clientWidth - parseFloat(getComputedStyle(band).paddingLeft) * 2;
    el.style.fontSize = `${Math.min((100 * room * 0.96) / Math.max(1, el.scrollWidth), innerHeight * 0.62).toFixed(1)}px`;
  }
}

function shades() {
  return `
    <section class="band studio-band" id="kleurstudio">
      <div class="studio-pin">
        <div class="studio-hand" data-reveal></div>
        <div class="studio-text" data-reveal>
          <p class="eyebrow">${S('shadeStudio')}</p>
          <h2 class="title">${S('shadesTitle')}</h2>
          <p class="lede">${S('shadesText', { n: data.content.polish.length })}</p>
          <div class="studio-now" aria-hidden="true"><p class="studio-name"></p><p class="studio-count"><span></span><span class="studio-hint">${S('scrollShades')}</span></p></div>
          <div class="studio-palette"></div>
          <p class="studio-pick" aria-live="polite"></p>
          <div class="actions">
            <a class="btn btn-ink" data-book-shade href="#">${S('bookShade')}</a>
            <a class="btn btn-line" href="${link('kleurstudio/')}">${S('openStudio')} ${arrow}</a>
          </div>
        </div>
      </div>
    </section>`;
}

const pad = (n) => String(n).padStart(2, '0');

/** The shade's name in its own colour, darkened where the colour is too pale to read on the tinted band. */
function inkOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return `color-mix(in oklab, ${hex} ${lum > 0.72 ? 38 : lum > 0.5 ? 62 : 100}%, #141114)`;
}

/**
 * The shade studio stays on screen while the page scrolls on, and every stretch of scrolling paints the next colour on
 * the hand (css/motion.css pins it; only where there is room and the visitor did not ask for less motion). A swatch
 * picked by hand scrolls to where its colour sits, without painting the ones in between on the way.
 */
function scrubBand(band, steps, onStep, signal) {
  band.dataset.scrub = '';
  band.style.setProperty('--steps', steps);
  const pin = $('.studio-pin', band);
  let at = 0;
  let steer = false;
  let frame = 0;
  const head = () => parseFloat(getComputedStyle(pin).top) || 0;
  const run = () => Math.max(1, band.offsetHeight - pin.offsetHeight);
  const place = () => {
    frame = 0;
    if (steer) return;
    const p = (head() - band.getBoundingClientRect().top) / run();
    const i = Math.min(steps - 1, Math.max(0, Math.floor(p * steps)));
    if (i === at) return;
    at = i;
    onStep(i);
  };
  const soon = () => {
    if (!frame) frame = requestAnimationFrame(place);
  };
  addEventListener('scroll', soon, { passive: true, signal });
  addEventListener('resize', soon, { passive: true, signal });
  soon();
  return {
    go(i) {
      at = i;
      steer = true;
      const done = () => {
        steer = false;
      };
      addEventListener('scrollend', done, { once: true, signal });
      setTimeout(done, 1400);
      scrollTo({ top: scrollY + band.getBoundingClientRect().top - head() + (run() * (i + 0.5)) / steps, behavior: 'smooth' });
    },
  };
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
          <p>${esc(L(t?.name))}${t ? ` · ${money(t.priceFrom)}` : ''}</p>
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

/** Two strokes of polish across the page, cherry and ink, with the menu's names written along them. */
function ribbons() {
  return `<section class="ribbon-band" aria-hidden="true"><svg class="ribbons" xmlns="http://www.w3.org/2000/svg"></svg></section>`;
}

/**
 * Draws the strokes for the width of the screen (the names stay one size on a phone and a big screen) and slides the
 * names along them as the page scrolls: the cherry one forwards, the ink one back. The strokes draw themselves as the
 * band comes into view (css/motion.css).
 */
function drawRibbons(svg, signal) {
  if (!svg) return;
  const line = (names) => `${names.map((n) => esc(n)).join('   ✦   ')}   ✦   `;
  const nails = treatments().filter((t) => t.category === 'nails').map((t) => L(t.name));
  const rest = treatments().filter((t) => t.category !== 'nails').map((t) => L(t.name));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tracks = [];
  const build = () => {
    const w = Math.round(svg.getBoundingClientRect().width) || innerWidth;
    const small = w < 700;
    const h = small ? 210 : 300;
    const a = `M-80 ${h * 0.8} C${w * 0.24} ${h * -0.16} ${w * 0.62} ${h * 1.16} ${w + 80} ${h * 0.2}`;
    const b = `M-80 ${h * 0.14} C${w * 0.3} ${h * 1.14} ${w * 0.7} ${h * -0.14} ${w + 80} ${h * 0.82}`;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.style.setProperty('--stroke', `${small ? 40 : 58}px`);
    svg.style.setProperty('--names', `${small ? 13 : 17}px`);
    svg.style.height = `${h}px`;
    svg.innerHTML = [['rb-b', b, 'ink', rest, -1], ['rb-a', a, 'cherry', nails, 1]]
      .map(([id, d, tone]) => `<path id="${id}" class="rb-path rb-${tone}" d="${d}"/><text class="rb-text" dominant-baseline="central" direction="ltr"><textPath href="#${id}"></textPath></text>`)
      .join('');
    tracks = [['rb-b', rest, -1], ['rb-a', nails, 1]].map(([id, names, way]) => {
      const path = svg.querySelector(`#${id}`);
      const along = path.nextElementSibling.firstElementChild;
      const length = path.getTotalLength();
      path.style.setProperty('--len', length.toFixed(0));
      along.textContent = line(names);
      const once = Math.max(1, along.getComputedTextLength());
      along.innerHTML = line(names).repeat(Math.ceil((length * 2.4) / once) + 1);
      return { along, way, room: Math.max(0, along.getComputedTextLength() - length) };
    });
    place();
  };
  const place = () => {
    const r = svg.getBoundingClientRect();
    const p = calm ? 0.5 : Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    for (const t of tracks) t.along.setAttribute('startOffset', (-t.room * (t.way > 0 ? 1 - p : p) * 0.9).toFixed(1));
  };
  let frame = 0;
  const soon = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        place();
      });
  };
  build();
  document.fonts?.ready.then(() => !signal.aborted && build());
  if (calm) return;
  addEventListener('scroll', soon, { passive: true, signal });
  let wide = innerWidth;
  addEventListener(
    'resize',
    () => {
      if (Math.abs(innerWidth - wide) < 2) return soon();
      wide = innerWidth;
      build();
    },
    { passive: true, signal },
  );
}

function moment() {
  const items = ['Quiet', 'Price', 'Own', 'Refill'];
  return `
    <section class="band moment-band">
      <div class="band-head" data-reveal>
        <p class="eyebrow">${S('yourMoment')}</p>
        <h2 class="title">${S('momentTitle')}</h2>
      </div>
      <div class="moments">${items
        .map((k, i) => `<article class="moment" data-reveal><span class="moment-n">0${i + 1}</span><h3>${S(`moment${k}Title`)}</h3><p>${S(`moment${k}Text`)}</p></article>`)
        .join('')}</div>
    </section>`;
}

function club() {
  return `
    <section class="band club-band">
      <div class="club-card" data-reveal aria-hidden="true">
        <span class="club-shine"></span>
        ${brand()}
        <span class="club-tier">Rosé</span>
        <span class="club-points">380 <small>${S('points')}</small></span>
      </div>
      <div class="club-text" data-reveal>
        <p class="eyebrow">Blanche Club</p>
        <h2 class="title">${S('clubTitle')}</h2>
        <p class="lede">${S('clubText')}</p>
        <ul class="ticks">
          <li>${S('clubTick1')}</li>
          <li>${S('clubTick2')}</li>
          <li>${S('clubTick3')}</li>
        </ul>
        <a class="btn btn-ink" href="${appLink('club')}">${S('clubCta')} ${arrow}</a>
      </div>
    </section>`;
}

function gift() {
  return `
    <section class="band gift-band">
      <div class="gift-text" data-reveal>
        <p class="eyebrow">${S('navGift')}</p>
        <h2 class="title">${S('giftTitle')}</h2>
        <p class="lede">${S('giftText')}</p>
        <div class="amounts" data-amounts>${[25, 50, 75, 100].map((n) => `<a class="amount" href="${link(`cadeaubon/?bedrag=${n}`)}">${money(n)}</a>`).join('')}</div>
        <a class="btn btn-cherry" href="${link('cadeaubon/')}">${S('giftCta')}</a>
      </div>
      <div class="gift-card" data-reveal aria-hidden="true">
        ${brand('on-dark')}
        <span class="gift-amount">${money(50)}</span>
        <span class="sticker sticker-cherry">${S('giftSticker')}</span>
      </div>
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
        <a class="btn btn-ink" href="${appLink('')}">${S('openApp')} ${arrow}</a>
      </div>
      <div class="app-phone" data-reveal><div class="phone"><div class="screen" data-app-frame></div></div></div>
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
      <a class="insta-stage" href="https://www.instagram.com/${esc(handle)}/" rel="noopener" tabindex="-1" aria-hidden="true"><span class="insta-handle">@${esc(handle)}</span></a>
      <div class="insta">${OWN.map((p, i) => `<a href="https://www.instagram.com/${esc(handle)}/" rel="noopener" data-reveal style="--i: ${i}"><img src="${img(p)}" alt="" loading="lazy" /></a>`).join('')}</div>
      <p class="fine">${S('instaNote')}</p>
    </section>`;
}

function visit() {
  return `
    <section class="band visit-band">
      <div class="band-head" data-reveal><p class="eyebrow">${S('visit')}</p><h2 class="title">${S('visitTitle')}</h2></div>
      <div class="places">${data.catalog.locations.map(placeCard).join('')}</div>
    </section>`;
}

// The opening: one craft at a time, on its own every few seconds (not for people who prefer less motion).
function go(n) {
  const was = slide;
  slide = (n + SLIDES.length) % SLIDES.length;
  if (slide === was) return schedule();
  $('#main .hero').outerHTML = hero(was);
  $('#main .hero').classList.add('swap');
  schedule();
}
function schedule() {
  clearTimeout(timer);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  timer = setTimeout(() => go(slide + 1), 7000);
}

/** What the page does on a click: the opening's controls and the hearts on the looks. Listened to once. */
function listen(main) {
  main.addEventListener('click', (e) => {
    const bar = e.target.closest('[data-slide]');
    if (bar) go(Number(bar.dataset.slide));
    const step = e.target.closest('[data-step]');
    if (step) go(slide + Number(step.dataset.step));
    const heart = e.target.closest('[data-save]');
    if (heart) {
      const on = saved.toggle(heart.dataset.save);
      heart.classList.toggle('on', on);
      heart.setAttribute('aria-pressed', String(on));
    }
  });
}

/** The live parts of a freshly drawn page. */
function mount(main) {
  // A new drawing (another language, a newer menu) takes over from the last one's listeners.
  off.abort();
  off = new AbortController();
  const { signal } = off;
  schedule();
  // The shade studio's teaser: a real hand, eight shades.
  const shadesOf = TEASER_SHADES.map((id) => data.content.polish.find((p) => p.id === id)).filter(Boolean);
  const band = $('#kleurstudio', main);
  const hand = tryOn($('.studio-hand', main), { photo: img('nails-hand'), alt: S('handAlt') });
  let first = true;
  const pick = (shade) => {
    hand.set(shade);
    $('.studio-pick', main).innerHTML = `${S('shadeIs')} <b>${esc(shade.name)}</b>`;
    $('[data-book-shade]', main).href = link(`afspraak/?behandeling=biab-color&kleur=${shade.id}`);
    // The colour's name, big, rises into its line; the band takes a breath of the colour.
    $('.studio-name', main).innerHTML = `<span>${esc(shade.name)}</span>`;
    $('.studio-count span', main).textContent = `${pad(shadesOf.indexOf(shade) + 1)} / ${pad(shadesOf.length)} · ${S(`fin_${shade.finish}`)}`;
    band.style.setProperty('--shade', shade.hex);
    band.style.setProperty('--shade-ink', inkOn(shade.hex));
    if (!first) band.classList.add('scrubbed');
    first = false;
  };
  let scrub = null;
  // One row of eight: the teaser shows them as a single family.
  const wall = palette($('.studio-palette', main), {
    shades: shadesOf.map((s) => ({ ...s, family: 'teaser' })),
    selected: shadesOf[0].id,
    // The visitor's own pick also becomes the colour that paints the next page.
    onPick: (shade) => {
      pick(shade);
      coat(shade.hex);
      scrub?.go(shadesOf.findIndex((s) => s.id === shade.id));
    },
    familyLabel: () => '',
    finishLabel: (f) => S(`fin_${f}`),
    groupLabel: S('shadeStudio'),
  });
  pick(shadesOf[0]);
  if (matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 560px)').matches) {
    scrub = scrubBand(
      band,
      shadesOf.length,
      (i) => {
        pick(shadesOf[i]);
        wall.select(shadesOf[i].id);
      },
      signal,
    );
  }

  // The app in a phone, loaded once it comes near.
  const frame = $('[data-app-frame]', main);
  if (frame && 'IntersectionObserver' in window && matchMedia('(min-width: 700px)').matches) {
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      frame.innerHTML = `<iframe title="Blanche Beauty app" src="${appLink(`?intro=0&lang=${state.lang}`)}" loading="lazy"></iframe>`;
      io.disconnect();
    }, { rootMargin: '400px' });
    io.observe(frame);
  }

  drawRibbons($('.ribbons', main), signal);

  // The studio's own photos and the looks, dealt across the Instagram stage.
  const prints = [...OWN, ...data.content.looks.map((l) => l.photo)].filter((p, i, all) => p && all.indexOf(p) === i);
  trail($('.insta-stage', main), prints.map(img), signal);

  // Gift card amounts as Huidly sells them.
  api
    .giftCards()
    .then(({ giftCards }) => {
      const box = $('[data-amounts]', main);
      if (box && giftCards?.length) box.innerHTML = giftCards.map((g) => `<a class="amount" href="${link(`cadeaubon/?bedrag=${g.price}`)}">${money(g.price)}</a>`).join('');
    })
    .catch(() => {});
}

/** The first time the site opens (not from another of its pages, which was itself just painted over): the opening
 *  photo is painted on once it has loaded, and the words rise. */
function paintIntro(h) {
  const photo = $('.hero-photo img.on', h);
  if (!photo) return;
  h.classList.add('intro');
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    h.classList.remove('intro');
    h.classList.add('swap');
  };
  setTimeout(go, 1800);
  (photo.decode?.() ?? Promise.resolve()).then(go, go);
}

export function start() {
  const main = $('#main');
  listen(main);
  addEventListener('resize', () => fitWords(main), { passive: true });
  document.fonts?.ready.then(() => fitWords(main));
  let intro = !document.referrer.startsWith(link('')) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  onUpdate(() => {
    main.innerHTML = [hero(), facts(), crafts(), word(), shades(), looks(), ribbons(), moment(), club(), gift(), app(), insta(), visit()].join('');
    mount(main);
    fitWords(main);
    reveal(main);
    if (intro) paintIntro($('.hero', main));
    intro = false;
  });
}
