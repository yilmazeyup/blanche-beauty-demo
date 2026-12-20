import {
  ADD_ONS,
  CAFE,
  CAFE_DRINKS,
  CAFE_HOURS,
  CATEGORIES,
  LOCALES,
  LOCATIONS_BLANCHE,
  SERVICES,
  STUDIO,
  STYLISTS,
  type AddOnId,
  type BookingOption,
  type L10n,
  type StudioLocationId,
} from '@blanche/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { api, type Catalog, type DayPart, type GiftCardOffer, type GiftRange, type Specialist } from '../api';

// Huidly is where Blanche's menu lives: the treatments with their prices, durations and names, the nail art extras, the
// studio's place with its address and opening hours, who works there, the delivery fee, until when a client may cancel,
// and Blanche Café's hours and drinks. The app ships with its own
// copy (packages/shared, the data Huidly's catalogue was made from) so it has something to start from; at every start,
// while the splash screen still shows, it asks Huidly (GET catalog, no sign-in needed) and writes the answer onto that
// same copy by id, which is what every screen reads. Ids Huidly does not know are left alone, and Huidly's ids the app
// does not know are ignored. Again when the app comes back to the foreground, at most every five minutes.

type Hours = (typeof LOCATIONS_BLANCHE)[number]['hours'];

/** What only Huidly knows, next to the overlay on the shared data. */
export const huidly = {
  /** When Huidly last answered, or null while the app shows its built-in copy. */
  at: null as Date | null,
  /** Who works where, with Huidly's ids: Hawin (nails, lashes and brows) and Kinga (nails), both in Nijmegen. Until
   * Huidly answers, the app's own copy of the team. */
  specialists: STYLISTS.map((s): Specialist => ({ id: s.id, name: s.name, locationId: 'nijmegen', categories: [...s.crafts] })),
  dayParts: [] as { id: DayPart; from: string; to: string }[],
  delivery: null as { fee: number; days: number; countries: string[] } | null,
  /** Bumped at every answer, so screens that show the data draw again. */
  version: 0,
};

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

/** Re-renders when Huidly's catalogue lands (useI18n uses it, so every screen that shows a price or a name). */
export const useHuidlyVersion = () =>
  useSyncExternalStore(
    subscribe,
    () => huidly.version,
    () => huidly.version,
  );

/** Huidly's texts carry more languages than the app; only the app's own are taken, and only when filled in. */
function texts(own: L10n, from: Partial<Record<string, string>> | undefined): L10n {
  if (!from) return own;
  const next = { ...own };
  for (const l of LOCALES) {
    const value = from[l];
    if (typeof value === 'string' && value.trim()) next[l] = value;
  }
  return next;
}

/** "09:30" -> 9.5, as the app counts opening hours. */
const hour = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h + (m || 0) / 60;
};

const isLocation = (id: string): id is StudioLocationId => LOCATIONS_BLANCHE.some((l) => l.id === id);
const isAddOn = (id: string): id is AddOnId => ADD_ONS.some((a) => a.id === id);
const OPTIONS: BookingOption[] = ['shape', 'length', 'colour', 'look', 'photos'];
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export function applyCatalog(c: Catalog) {
  if (c.business) {
    const phone = c.business.phone?.trim();
    if (phone) {
      STUDIO.phone = phone;
      const digits = phone.replace(/\D/g, '');
      STUDIO.phoneLink = digits.startsWith('0') ? `+31${digits.slice(1)}` : digits.startsWith('31') ? `+${digits}` : STUDIO.phoneLink;
    }
    if (c.business.email?.trim()) STUDIO.email = c.business.email.trim();
    if (c.business.kvk?.trim()) STUDIO.kvk = c.business.kvk.trim();
    if (c.business.instagram) STUDIO.instagram = c.business.instagram;
    if (c.business.inside) STUDIO.inside = c.business.inside;
  }

  for (const l of c.locations ?? []) {
    const own = LOCATIONS_BLANCHE.find((x) => x.id === l.id);
    if (!own) continue;
    if (l.city) own.city = l.city;
    if (l.address) {
      // Huidly writes "Sint Annastraat 1, 6524 EA"; the app keeps the street and the postcode apart.
      const split = /^(.*\S),\s*(\d{4}\s?[A-Za-z]{2})$/.exec(l.address.trim());
      if (split) {
        own.address = split[1];
        own.postcode = split[2];
      } else own.address = l.address;
    }
    const hours: Hours = { ...own.hours };
    for (let day = 0; day < 7; day++) {
      const h = l.hours?.[String(day)];
      if (h === undefined) continue;
      hours[day] = h ? { open: hour(h.open), close: hour(h.close) } : null;
    }
    own.hours = hours;
  }

  for (const cat of c.categories ?? []) {
    const own = CATEGORIES.find((x) => x.id === cat.id);
    if (own) own.name = texts(own.name, cat.name);
  }

  for (const tr of c.treatments ?? []) {
    const own = SERVICES.find((x) => x.id === tr.id);
    if (!own) continue;
    if (finite(tr.priceFrom)) own.price = tr.priceFrom;
    if (finite(tr.minutes) && tr.minutes > 0) own.minutes = tr.minutes;
    own.name = texts(own.name, tr.name);
    own.short = texts(own.short, tr.description);
    own.lasts = texts(own.lasts, tr.lasts);
    if (finite(tr.refillDays) && tr.refillDays > 0) own.refill = { service: own.refill?.service ?? own.id, days: tr.refillDays };
    if (Array.isArray(tr.addOns)) own.addOns = tr.addOns.filter(isAddOn);
    // Hawin's menu (8 Dec 2026): a price "from" with its top, a length range, and what booking asks for it.
    if (finite(tr.priceTo)) own.priceTo = tr.priceTo;
    if (finite(tr.minutesFrom)) own.minutesFrom = tr.minutesFrom;
    if (Array.isArray(tr.options)) own.options = tr.options.filter((o): o is BookingOption => OPTIONS.includes(o as BookingOption));
    const at = (tr.locations ?? []).filter(isLocation);
    if (at.length) own.at = at;
    if (typeof tr.popular === 'boolean') own.popular = tr.popular || undefined;
    if (typeof tr.fresh === 'boolean') own.fresh = tr.fresh || undefined;
  }

  for (const a of c.addOns ?? []) {
    const own = ADD_ONS.find((x) => x.id === a.id);
    if (!own) continue;
    if (finite(a.price)) own.price = a.price;
    if (finite(a.minutes) && a.minutes > 0) own.minutes = a.minutes;
    own.name = texts(own.name, a.name);
    own.from = a.from ? true : undefined;
  }

  // Cancelling (Kliniek › Online boeken): Huidly refuses a confirmed appointment inside these hours, so the app says so.
  const cancel = c.booking?.cancel;
  if (cancel) {
    if (typeof cancel.allowed === 'boolean') STUDIO.cancelAllowed = cancel.allowed;
    if (finite(cancel.hoursBefore) && cancel.hoursBefore >= 0) STUDIO.cancelHours = cancel.hoursBefore;
  }

  // Blanche Café: its own hours, and the drinks' names and prices (the extra espresso shot is `extra`).
  for (let day = 0; day < 7; day++) {
    const h = c.cafe?.hours?.[String(day)];
    if (h === undefined) continue;
    if (h === null) delete CAFE_HOURS[day];
    else CAFE_HOURS[day] = { open: hour(h.open), close: hour(h.close) };
  }
  for (const d of c.cafe?.menu ?? []) {
    if (d.extra) {
      if (finite(d.price)) CAFE.extraShot = d.price;
      continue;
    }
    const own = CAFE_DRINKS.find((x) => x.id === d.id);
    if (!own) continue;
    if (finite(d.price)) own.price = d.price;
    own.name = texts(own.name, d.name);
  }

  if (Array.isArray(c.specialists)) huidly.specialists = c.specialists.filter((s) => s && typeof s.name === 'string');
  if (Array.isArray(c.dayParts)) huidly.dayParts = c.dayParts;
  if (c.delivery && finite(c.delivery.fee)) huidly.delivery = c.delivery;

  huidly.at = new Date();
  huidly.version += 1;
  listeners.forEach((fn) => fn());
}

const DEFAULT_PARTS: Record<DayPart, [number, number]> = { morning: [9, 12], afternoon: [12, 17], evening: [17, 21] };

/** When a part of the day starts and ends (9.5 is half past nine): Huidly's dayParts, or 9–12, 12–17 and 17–21. */
export function partHours(part: DayPart): [number, number] {
  const p = huidly.dayParts.find((d) => d.id === part);
  return p ? [hour(p.from), hour(p.to)] : DEFAULT_PARTS[part];
}

/** Who gives a craft at a place, as Huidly knows it. */
export const specialistsAt = (location: string, category: string) =>
  huidly.specialists.filter((s) => s.locationId === location && (s.categories ?? []).includes(category));

/** A specialist by Huidly's id, e.g. on a confirmed appointment. */
export const specialistById = (id: string | null | undefined) => (id ? huidly.specialists.find((s) => s.id === id) : undefined);

/**
 * Who gives an appointment: the specialist Huidly put on it, or else the only one who gives that craft at that place.
 * Nobody while more than one could (a nail request the studio has not answered), or for a place the studio no longer has.
 */
export function whoGives(a: { specialist?: string | null; location: string }, category: string | undefined): Specialist | undefined {
  const named = specialistById(a.specialist);
  if (named) return named;
  const team = category ? specialistsAt(a.location, category) : [];
  return team.length === 1 ? team[0] : undefined;
}

let last = 0;
let running: Promise<boolean> | null = null;

/** Asks Huidly for the menu and writes it onto the app's copy. Resolves true when Huidly answered within `timeoutMs`;
 * otherwise false (the app then starts from its copy, and the answer is still applied when it comes). */
export function loadFromHuidly(timeoutMs = 4000): Promise<boolean> {
  if (!running) {
    running = api.catalog().then(
      (c) => {
        applyCatalog(c);
        last = Date.now();
        return true;
      },
      () => false,
    );
    running.finally(() => {
      running = null;
    });
  }
  const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs));
  return Promise.race([running, timeout]);
}

let watching = false;
/** Loads again when the app comes back to the foreground, at most every five minutes. */
export function keepFromHuidly() {
  if (watching) return;
  watching = true;
  AppState.addEventListener('change', (state) => {
    if (state === 'active' && Date.now() - last > 5 * 60 * 1000) void loadFromHuidly(10000);
  });
}

// Gift cards are worth what they cost: € 25, € 50, € 75 and € 100, or an amount of the client's own in whole euros
// (€ 10 to € 150, Hawin, 2 December 2026), ordered as `cadeaubon-<euros>`. Huidly's list and range win once it answered.
const FALLBACK_CARDS: GiftCardOffer[] = [25, 50, 75, 100].map((n) => ({ id: `cadeaubon-${n}`, price: n, value: n }));
const FALLBACK_RANGE: GiftRange = { min: 10, max: 150 };

export type GiftOffer = { cards: GiftCardOffer[]; range: GiftRange };
const FALLBACK_OFFER: GiftOffer = { cards: FALLBACK_CARDS, range: FALLBACK_RANGE };
let offer: GiftOffer | null = null;
let loadingOffer: Promise<GiftOffer> | null = null;

/** Huidly's `custom` when it is a usable range of whole euros; otherwise the studio's own € 10 to € 150. */
const rangeOf = (custom: GiftRange | null | undefined): GiftRange =>
  custom && Number.isInteger(custom.min) && Number.isInteger(custom.max) && custom.min >= 1 && custom.min <= custom.max
    ? { min: custom.min, max: custom.max }
    : FALLBACK_RANGE;

function loadGiftOffer(): Promise<GiftOffer> {
  if (offer) return Promise.resolve(offer);
  if (!loadingOffer) {
    loadingOffer = api
      .giftCards()
      .then((r) => {
        const list = (r?.giftCards ?? []).filter((g) => g && finite(g.price));
        offer = { cards: list.length ? list : FALLBACK_CARDS, range: rangeOf(r?.custom) };
        return offer;
      })
      .catch(() => FALLBACK_OFFER)
      .finally(() => {
        loadingOffer = null;
      });
  }
  return loadingOffer;
}

/** The gift cards the studio sells and the range for an amount of the client's own, from Huidly (the built-in ones
 * until it answered). */
export function useGiftOffer(): GiftOffer {
  const [value, setValue] = useState<GiftOffer>(offer ?? FALLBACK_OFFER);
  useEffect(() => {
    let live = true;
    loadGiftOffer().then((o) => live && setValue(o));
    return () => {
      live = false;
    };
  }, []);
  return value;
}

/** The gift cards the studio sells, from Huidly (the built-in four until it answered). */
export const useGiftCards = (): GiftCardOffer[] => useGiftOffer().cards;
