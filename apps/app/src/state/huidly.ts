import { ADD_ONS, CATEGORIES, LOCALES, LOCATIONS_BLANCHE, SERVICES, STUDIO, type AddOnId, type L10n, type StudioLocationId } from '@blanche/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { api, type Catalog, type DayPart, type GiftCardOffer, type Specialist } from '../api';

// Huidly is where Blanche's menu lives: the treatments with their prices, durations and names, the nail art extras, the
// two places with their addresses and opening hours, who works where, and the delivery fee. The app ships with its own
// copy (packages/shared, the data Huidly's catalogue was made from) so it has something to start from; at every start,
// while the splash screen still shows, it asks Huidly (GET catalog, no sign-in needed) and writes the answer onto that
// same copy by id, which is what every screen reads. Ids Huidly does not know are left alone, and Huidly's ids the app
// does not know are ignored. Again when the app comes back to the foreground, at most every five minutes.

type Hours = (typeof LOCATIONS_BLANCHE)[number]['hours'];

/** What only Huidly knows, next to the overlay on the shared data. */
export const huidly = {
  /** When Huidly last answered, or null while the app shows its built-in copy. */
  at: null as Date | null,
  /** Who works where: Hawin in Nijmegen, and `hawin-uden` for the lash lifts in Uden. */
  specialists: [] as Specialist[],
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
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export function applyCatalog(c: Catalog) {
  if (c.business) {
    const phone = c.business.phone?.trim();
    if (phone) {
      STUDIO.phone = phone;
      const digits = phone.replace(/\D/g, '');
      STUDIO.phoneLink = digits.startsWith('0') ? `+31${digits.slice(1)}` : digits.startsWith('31') ? `+${digits}` : STUDIO.phoneLink;
    }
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

// Gift cards are worth what they cost: € 25, € 50, € 75 and € 100. Huidly's list wins once it answered.
const FALLBACK_CARDS: GiftCardOffer[] = [25, 50, 75, 100].map((n) => ({ id: `cadeaubon-${n}`, price: n, value: n }));
let cards: GiftCardOffer[] | null = null;
let loadingCards: Promise<GiftCardOffer[]> | null = null;

function loadGiftCards(): Promise<GiftCardOffer[]> {
  if (cards) return Promise.resolve(cards);
  if (!loadingCards) {
    loadingCards = api
      .giftCards()
      .then((r) => {
        const list = (r?.giftCards ?? []).filter((g) => g && finite(g.price));
        cards = list.length ? list : FALLBACK_CARDS;
        return cards;
      })
      .catch(() => FALLBACK_CARDS)
      .finally(() => {
        loadingCards = null;
      });
  }
  return loadingCards;
}

/** The gift cards the studio sells, from Huidly (the built-in four until it answered). */
export function useGiftCards(): GiftCardOffer[] {
  const [list, setList] = useState<GiftCardOffer[]>(cards ?? FALLBACK_CARDS);
  useEffect(() => {
    let live = true;
    loadGiftCards().then((l) => live && setList(l));
    return () => {
      live = false;
    };
  }, []);
  return list;
}
