// Blanche's website: the studio's own pages on Huidly's data (huidly.com/api/klant/blanche). What every page
// shares lives here: the language, the texts, the menu (Huidly's catalogue: a copy in data/catalog.json for the first
// paint, then the live one), the site's own content (photos, steps, shades, looks) and small helpers.
import { api } from './api.js';
import { lines } from './fx.js';
import { STRINGS } from './i18n.js';
import { pathOf } from './services.js';

/** The site's root folder, wherever it is served (…/website/). */
export const ROOT = new URL('../', import.meta.url);
export const link = (path = '') => new URL(path, ROOT).href;
export const img = (key) => link(`img/${key}.webp`);
/** The member app next to the site (blanche.savastana.com/app/, myblanche.nl/app/). */
export const appLink = (path = '') => new URL(`../app/${path}`, ROOT).href;
/**
 * Whether the site leads to the member app. Off since the go-live of 20 Dec 2026 until the app's demo parts (example
 * Club points, the QR pass, the demo reset) are gone: the menu, the footer, the home page's app band and phone, Mijn
 * Blanche, the café, the subscriptions and Samenwerken then name and link the app again.
 */
export const APP_OPEN = true;
/**
 * The member app in the stores (version 1.0.0, live since 25 Dec 2026). Google Play offers it in the Netherlands only;
 * everyone else keeps the app in the browser (appLink).
 */
export const STORES = {
  apple: { name: 'App Store', href: 'https://apps.apple.com/nl/app/blanche/id6851147423' },
  google: { name: 'Google Play', href: 'https://play.google.com/store/apps/details?id=nl.myblanche.app' },
};
/** The store of the phone this page is open on ('apple' or 'google'); '' on a computer. An iPad says it is a Mac. */
export const ownStore = () => {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'google';
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1) ? 'apple' : '';
};
/**
 * Whether Huidly mails a client when her BIAB is due for a fresh set (its job "refill", 20 Dec 2026: 21 days after a BIAB
 * visit, a mail with a button to book with the same stylist). Off until the mails really go out on live: Huidly's API
 * deployed with it and the studio's client mail switched on (settings.clientMail). Then the home page, the FAQ and Mijn
 * Blanche promise it, and Mijn Blanche lets her switch it off (PATCH /me { refillReminders }).
 */
export const REFILL_MAILS = true;

export const LANGS = ['nl', 'en', 'ar', 'fr', 'de', 'it'];
export const LANG_NAMES = { nl: 'Nederlands', en: 'English', ar: 'العربية', fr: 'Français', de: 'Deutsch', it: 'Italiano' };
export const LOCALE = { nl: 'nl-NL', en: 'en-GB', ar: 'ar-u-nu-latn', fr: 'fr-FR', de: 'de-DE', it: 'it-IT' };

const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      /* private mode */
    }
  },
};
export { store };

// Dutch first, as the studio speaks; a link (?lang=) or an earlier choice wins.
const linked = new URLSearchParams(location.search).get('lang');
export const state = { lang: LANGS.includes(linked) ? linked : LANGS.includes(store.get('blanche-lang')) ? store.get('blanche-lang') : 'nl' };
if (LANGS.includes(linked)) store.set('blanche-lang', linked);

export const params = new URLSearchParams(location.search);
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** A text in the current language; {name} is filled in, *word* becomes the serif accent. Values are put in as given. */
export function S(key, vars = {}) {
  const raw = STRINGS[state.lang]?.[key] ?? STRINGS.nl[key] ?? key;
  return accent(raw.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)));
}
/** *word* becomes the serif accent; the punctuation right after it stays on its line (the accent is a box: css/motion.css). */
export const accent = (text) =>
  text.replace(/\*([^*]+)\*([.,!?;:…’”»)،؟]*)/g, (m, word, after) => (after ? `<span class="nobr"><em>${word}</em>${after}</span>` : `<em>${word}</em>`));
/** A text from the data in the current language. */
export const L = (value) => (value && typeof value === 'object' ? (value[state.lang] ?? value.nl ?? '') : String(value ?? ''));

/** A name inside a sentence: first letter lower-cased, except German nouns, Arabic and abbreviations (BIAB). */
export const inSentence = (s) => (state.lang === 'de' || state.lang === 'ar' || /^\p{Lu}{2}/u.test(s) ? s : s.charAt(0).toLocaleLowerCase(LOCALE[state.lang]) + s.slice(1));
/** "dinsdag en woensdag", "الثلاثاء والأربعاء": a list the way each language joins it. */
export const listOf = (items) => new Intl.ListFormat(LOCALE[state.lang], { type: 'conjunction' }).format(items);
/** The colon after a label; French puts a no-break space before it. */
export const colon = () => (state.lang === 'fr' ? ' :' : ':');

export const money = (n) =>
  new Intl.NumberFormat(LOCALE[state.lang], { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);

// ── Data ─────────────────────────────────────────────────────────────────

const json = (path) => fetch(link(path)).then((r) => r.json());
const [catalog, content] = await Promise.all([json('data/catalog.json'), json('data/content.json')]);
export const data = { catalog, content, live: false };
export const byId = {};
const index = () => {
  for (const k of Object.keys(byId)) delete byId[k];
  for (const t of data.catalog.treatments) byId[t.id] = t;
};
index();
export const treatments = () => data.catalog.treatments;
export const addOnsOf = (t) => (t?.addOns ?? []).map((id) => data.catalog.addOns.find((a) => a.id === id)).filter(Boolean);
export const locationOf = (id) => data.catalog.locations.find((l) => l.id === id);
/** The page of a service (services.js), and the one a treatment stands on. */
export const serviceLink = (s) => link(`behandelingen/${s.slug}/`);
export const treatmentLink = (id) => link(pathOf(id));
export const photoOf = (t) => img(data.content.photos[t.id] ?? data.content.categoryPhotos[t.category] ?? 'nails-red');
export const categoryName = (id) => L(data.catalog.categories.find((c) => c.id === id)?.name ?? id);
export const priceLine = (t) => `${t.priceTo ? `${S('from')} ` : ''}${money(t.priceFrom)}`;
/** A visit's length for "{m} min": "70", or "95–100" when it depends on the design (level 3 nail art). */
export const minutesOf = (t) => (t.minutesFrom ? `${t.minutesFrom}–${t.minutes}` : String(t.minutes));
/** The treatment a colour is booked with: a nude shade is BIAB nude; any other colour is nail art level 2 (gel polish). */
export const treatmentForShade = (shade) => (!shade || shade.family === 'nude' ? 'biab-nude' : 'biab-art-2');
/** The rest of a booking link for that colour: the design "gel polish" when it is level 2. */
export const shadeArt = (shade) => (shade && shade.family !== 'nude' ? '&art=gel-polish' : '');

// ── Drawing a page ───────────────────────────────────────────────────────
//
// On myblanche.nl every page arrives with its Dutch text in the HTML already: scripts/prerender.mjs runs this same code
// at build time and writes what it puts into #main, the header, the menu and the footer (each marked data-pre). Search
// engines and link previews that run no JavaScript read it there, and a visitor sees the page before the code is in.

/** Puts html into el. What came with the page stays where it is as far as it is the same, so nothing flashes. */
export function put(el, html) {
  if (el.dataset.pre === undefined) {
    el.innerHTML = html;
    return;
  }
  delete el.dataset.pre;
  const fresh = document.createElement('template');
  fresh.innerHTML = html;
  settle(el, fresh.content);
}
/** Makes `at` hold what `to` holds, replacing only the parts that differ. */
function settle(at, to) {
  const now = [...at.childNodes];
  const next = [...to.childNodes];
  next.forEach((node, i) => {
    const old = now[i];
    if (!old) return at.append(node);
    if (old.isEqualNode(node)) return;
    if (old.nodeType !== Node.ELEMENT_NODE || old.nodeName !== node.nodeName) return old.replaceWith(node);
    for (const { name } of [...old.attributes]) if (!node.hasAttribute(name)) old.removeAttribute(name);
    for (const { name, value } of [...node.attributes]) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
    settle(old, node);
  });
  for (const node of now.slice(next.length)) node.remove();
}

// ── Updates: a new language or the live menu from Huidly ─────────────────

const hooks = [];
export const onUpdate = (fn) => {
  hooks.push(fn);
  fn();
};
const update = () => hooks.forEach((fn) => fn());

export function setLang(lang) {
  if (!LANGS.includes(lang) || lang === state.lang) return;
  state.lang = lang;
  store.set('blanche-lang', lang);
  applyLang();
  update();
}
export function applyLang() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
}
applyLang();

// The live menu: prices and hours as the studio keeps them in Huidly. The pages are drawn again only when something
// they show differs from the copy they were drawn with: a redraw would replay their entrance animations for nothing.
const DRAWN = ['business', 'locations', 'categories', 'treatments', 'addOns', 'deals', 'delivery', 'stock', 'products'];
api
  .catalog()
  .then((live) => {
    if (!live?.treatments?.length) return;
    const changed = DRAWN.some((k) => k in live && JSON.stringify(live[k]) !== JSON.stringify(data.catalog[k]));
    data.catalog = { ...data.catalog, ...live };
    data.live = true;
    index();
    if (changed) update();
  })
  .catch(() => {});

// ── Small things pages share ─────────────────────────────────────────────

/** Today's opening hours of a place, or null when closed. */
export const hoursOn = (place, date = new Date()) => place?.hours?.[String(date.getDay())] ?? null;
export const weekdayName = (day, style = 'long') =>
  new Intl.DateTimeFormat(LOCALE[state.lang], { weekday: style }).format(new Date(2026, 10, 1 + day)); // 1 Nov 2026 is a Sunday

/**
 * A place's week in one line, Monday first, days with the same hours together: "ma–vr 08:00–16:00, za en zo
 * 08:00–17:00" (three or more days in a row become a range). From the hours in Huidly's catalogue.
 */
export function hoursLine(place) {
  const week = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ d, h: place?.hours?.[String(d)] ?? null }));
  const runs = [];
  for (const day of week) {
    const key = day.h ? `${day.h.open}–${day.h.close}` : '';
    const last = runs[runs.length - 1];
    if (last && last.key === key) last.days.push(day.d);
    else runs.push({ key, days: [day.d] });
  }
  const name = (d) => weekdayName(d, 'short').replace(/\.$/, '');
  return runs
    .filter((r) => r.key)
    .map((r) => `${r.days.length > 2 ? `${name(r.days[0])}–${name(r.days[r.days.length - 1])}` : listOf(r.days.map(name))} ${r.key}`)
    .join(', ');
}
/** Whether a place is open on every day of the week. */
export const openDaily = (place) => [0, 1, 2, 3, 4, 5, 6].every((d) => place?.hours?.[String(d)]);

/**
 * How a client may cancel online, as the studio set it in Huidly (Kliniek › Online boeken; /catalog "booking"):
 * allowed or not, and until how many hours before. The site's copy of the menu has no such part: Huidly's default then
 * (allowed, 24 hours), which is also Blanche's rule.
 */
export const cancelRule = () => {
  const c = data.catalog.booking?.cancel;
  return { allowed: c?.allowed !== false, hours: Number.isFinite(c?.hoursBefore) ? c.hoursBefore : 24 };
};

/** Fades sections in as they come into view, their titles rising line by line (none for people who prefer less motion). */
export function reveal(root = document) {
  lines(root);
  const items = $$('[data-reveal]', root).filter((el) => !el.classList.contains('in'));
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      }),
    { rootMargin: '0px 0px -8% 0px' },
  );
  items.forEach((el) => io.observe(el));
}

/** The looks the visitor hearted (kept in this browser). */
export const saved = {
  all: () => {
    try {
      return JSON.parse(store.get('blanche-saved') ?? '[]');
    } catch {
      return [];
    }
  },
  toggle(id) {
    const now = saved.all();
    const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
    store.set('blanche-saved', JSON.stringify(next));
    return next.includes(id);
  },
};

/**
 * Under a look: its colour (a swatch and the shade's name), and the length and shape of the nails in its photo, e.g.
 * "● True Red · Kort · Ovaal" (data/content.json looks; the app shows the same, packages/shared/src/nails.ts).
 */
export function lookSpec(l) {
  const shade = data.content.polish.find((p) => p.id === l.shade);
  const bits = [shade ? L(shade.name) : '', l.length ? S(`length_${l.length}`) : '', l.shape ? S(`shape_${l.shape}`) : ''].filter(Boolean);
  return `<p class="look-spec">${shade ? `<i style="background:${esc(shade.hex)}" aria-hidden="true"></i>` : ''}<span>${esc(bits.join(' · '))}</span></p>`;
}
