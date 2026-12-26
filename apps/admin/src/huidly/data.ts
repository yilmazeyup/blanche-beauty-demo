import { ADD_ONS, LENGTH_NL, LOOKS, POLISH, SHAPE_NL, type L10n, type Look, type PolishShade } from '@blanche/shared';
import { useEffect, useSyncExternalStore } from 'react';

import { currentTeam, jsonInit, onTeam, publicCall, teamCall } from './client';
import { reloadResources } from './resource';
import { minutesOf, studioFace, timeOf } from './time';

// What Huidly holds for Blanche: the appointments (booked online at once since 3 Dec 2026, older ones were requests the
// studio confirmed, and those the studio places itself), the waiting list, the gift card orders, who joined the app and
// the catalogue. One copy for every part of the panel: the appointments, the waiting list, the agenda, the 3D studio,
// the live feed, the week and the gift cards all read it. Only once the team has signed in with a code by e-mail
// (./client.ts): `beheer/requests`, `beheer/orders`, `beheer/waitlist` and `beheer/joined`, with the full details for
// the team (amounts only for an admin or the front desk). Loaded at once, every 30 seconds while the panel is open and
// when the tab comes back; what the team does here updates it at once.

export type Part = 'morning' | 'afternoon' | 'evening';
/**
 * A client as Huidly gives her to the team: her name, e-mail address and phone (empty when she gave none), and `key`:
 * the same for all her appointments, orders and waiting (her client file is `clients/{key}`).
 */
export type Person = { name: string | null; key?: string | null; email?: string; phone?: string };

/** How a visit was paid: cash, card at the terminal (pin), a gift card, something else; `mixed` for a split payment. */
export type PayMethod = 'cash' | 'pin' | 'giftcard' | 'other';
export type Payment = { method: PayMethod; amount: number; code?: string };
/** Paid: for a team member without amounts only when and how, never how much. */
export type Paid = { at: string; by: string; method: PayMethod | 'mixed'; amount?: number; payments?: Payment[]; note?: string };
/** What happened with a confirmed appointment on the day (Huidly since go-live, 20 Dec 2026). */
export type Visit = { arrived: { at: string; by: string } | null; noShow: { at: string; by: string } | null; paid: Paid | null };

export type LiveRequest = {
  id: string;
  status: 'requested' | 'confirmed' | 'cancelled';
  treatment: string;
  treatmentName: L10n | null;
  location: string;
  specialist: string | null;
  /** The day and part of the day asked for; once confirmed, the day of `start`. */
  date: string;
  part: Part;
  /** What the client added, in Dutch: extras, colour, look, moment and her own words, joined by " · ". */
  note: string;
  start: string | null;
  minutes: number | null;
  /** What the studio wrote with its answer. */
  message: string | null;
  /** `clash`: two clients took the same time at the same moment and Huidly gave it to the first; the panel leaves those out. */
  cancelledBy: 'customer' | 'clinic' | 'clash' | null;
  /** `online` when the client booked a free time and it was confirmed at once (when Huidly sends it; see bookedOnline). */
  confirmedBy?: string | null;
  createdAt: string;
  updatedAt?: string;
  client: Person;
  /** `studio` or `phone`: placed by the studio itself in the agenda (a walk-in, a phone call), since 8 Dec 2026. */
  channel: Channel;
  /**
   * What the booking asked for besides the treatment (booking contract of 8 Dec 2026): the nail art designs of the level
   * (ids such as "swirls", "french", "mixed"), the nails' shape and length, a drink from Blanche Café to have ready when
   * she arrives (a café menu id), and how many photos of her own nails she added (only the team sees them).
   */
  nailArt?: string[];
  shape?: string | null;
  length?: string | null;
  coffee?: string | null;
  photos?: number;
  /** Arrived, not come, paid (a confirmed appointment); absent from an older Huidly. */
  visit?: Visit;
  /** When it was cancelled. */
  cancelledAt?: string | null;
};

/** Where a booking came from: Blanche's website or app, or the studio itself (a walk-in or a phone call). */
export type Channel = 'site' | 'app' | 'studio' | 'phone';

export type WaitStatus = 'waiting' | 'offered' | 'done' | 'removed';
/** A day with the free times that fit a wish; `freed`: that time came free because an appointment was cancelled. */
export type WaitMatch = { date: string; times: { time: string; freed: boolean }[] };

/**
 * Someone on the waiting list: for one day (`kind: day`, that date in the parts she picked) or every week (`kind:
 * weekly`, weekdays 0 = Sunday and parts). `offer` once the studio mailed her a time. `matches` only while she waits.
 */
export type WaitEntry = {
  id: string;
  status: WaitStatus;
  treatment: string;
  treatmentName: L10n | null;
  location: string;
  specialist: string | null;
  kind: 'day' | 'weekly';
  date: string | null;
  days: number[];
  parts: Part[];
  offer: { start: string; at: string | null } | null;
  /** Her own words; only for the team. */
  note?: string;
  createdAt: string;
  updatedAt?: string;
  client: Person;
  channel: 'site' | 'app';
  matches: WaitMatch[];
};

/** An appointment cancelled in the last two weeks whose time is still to come. */
export type FreedTime = { id: string; treatment: string; start: string; minutes: number | null; specialist: string | null; cancelledBy: string | null };

export type OrderStatus = 'new' | 'ready' | 'shipped' | 'done' | 'cancelled';

/**
 * A gift card order. For a team member who is not an admin or at the front desk, Huidly leaves the money out: no
 * prices, totals or shipping, a gift card only as `{ qty, to }` (so those fields are optional here).
 */
export type LiveOrder = {
  id: string;
  number: string;
  status: OrderStatus;
  channel: 'site' | 'app';
  items?: { product: string; name: L10n | null; qty: number; price?: number; total?: number }[];
  giftCards: { id?: string; name?: L10n; qty: number; price?: number; value?: number; to?: string; message?: string }[];
  delivery: { method: 'pickup' | 'post'; location?: string; address?: { name: string; street: string; postcode: string; city: string; country: string } };
  subtotal?: number;
  shipping?: number;
  total?: number;
  /**
   * `online`: paid on the studio's own Stripe account (one still open is not listed); `refunded`: that money went back;
   * `test`: the team tried it with the pretend money of Stripe's sandbox (no codes, and not in the turnover).
   */
  payment?: { method: 'in-clinic' | 'payment-request' | 'online' | null; status: 'open' | 'paid' | 'refunded'; test?: boolean };
  /** The gift card codes Huidly issued once the order was paid or collected (an admin or the front desk only). */
  giftCodes?: { code: string; value: number; balance: number; expires: string | null; status: string; to?: string }[];
  track?: string | null;
  note?: string;
  createdAt: string;
  updatedAt?: string;
  client: Person;
};

type Hours = { open: string; close: string } | null;

/** The part of `GET /catalog` this admin uses. */
export type Catalog = {
  locations: { id: string; city: string; address?: string; phone?: string; hours: Record<string, Hours> }[];
  treatments: {
    id: string;
    category: string;
    name: L10n;
    minutes: number;
    priceFrom: number;
    locations: string[];
    addOns?: string[];
    refillDays?: number;
    /** BIAB on the hands is one treatment in four levels (0 nude, 1–3 nail art); the feet are a group of their own. */
    group?: string;
    level?: number;
    priceTo?: number;
    minutesFrom?: number;
  }[];
  addOns: { id: string; name: L10n; price: number; minutes: number; from?: boolean }[];
  specialists: { id: string; name: string; locationId: string; categories: string[] }[];
  dayParts: { id: Part; from: string; to: string }[];
  /** Blanche Café: what a client can have ready when she arrives (paid in the café). */
  cafe?: { menu?: { id: string; name: L10n | string; price?: number }[] };
};

/** Someone who joined Blanche's app (first name only), in the last 60 days. */
export type Joined = { name: string; at: string };

export type HuidlyState = {
  status: 'loading' | 'ready' | 'error';
  requests: LiveRequest[];
  orders: LiveOrder[];
  waitlist: WaitEntry[];
  freed: FreedTime[];
  joined: Joined[];
  catalog: Catalog | null;
};

// ── One copy for the whole panel ──────────────────────────────────────────

let catalog: Catalog | null = null;
const EMPTY = { requests: [], orders: [], waitlist: [], freed: [], joined: [] };
let state: HuidlyState = { status: 'loading', ...EMPTY, catalog: null };

/** Two clients who took the same time at the same moment: the second never had the appointment, so it is not shown. */
const shown = (requests: LiveRequest[]) => requests.filter((r) => r.cancelledBy !== 'clash');
/** The waiting list as Huidly gives it; an older Huidly without one gives nothing. */
type Waiting = { waitlist?: WaitEntry[]; freed?: FreedTime[] };
const noWaiting: Waiting = { waitlist: [], freed: [] };
/** Raised on every change made here and on every new connection: a load that started before it is thrown away. */
let version = 0;
let loading: { run: Promise<void>; version: number } | null = null;
const listeners = new Set<() => void>();

const set = (next: HuidlyState) => {
  state = next;
  listeners.forEach((l) => l());
};

function load(): Promise<void> {
  // Nothing is read before signing in (and never inside another page: there nobody is signed in).
  if (!currentTeam()) return Promise.resolve();
  if (loading && loading.version === version) return loading.run;
  const v = version;
  const run = (async () => {
    try {
      const [requests, orders, waiting, joined] = await Promise.all([
        teamCall<{ requests: LiveRequest[] }>('/requests').then((r) => r.requests),
        teamCall<{ orders: LiveOrder[] }>('/orders').then((o) => o.orders),
        teamCall<Waiting>('/waitlist').catch(() => noWaiting),
        teamCall<{ joined: Joined[] }>('/joined')
          .then((j) => j.joined)
          .catch(() => [] as Joined[]),
      ]);
      if (!catalog) catalog = await publicCall<Catalog>('/catalog').catch(() => null);
      if (v !== version) return;
      set({ status: 'ready', requests: shown(requests), orders, waitlist: waiting.waitlist ?? [], freed: waiting.freed ?? [], joined, catalog });
    } catch {
      // Keep showing what Huidly gave last; without it, say Huidly cannot be reached.
      if (v === version && state.status !== 'ready') set({ ...state, status: 'error' });
    }
  })();
  loading = { run, version: v };
  void run.then(() => {
    if (loading?.run === run) loading = null;
  });
  return run;
}

/** Who the data was loaded for: someone else signing in, or a changed role, loads it anew (amounts differ per role). */
const keyOfTeam = () => {
  const team = currentTeam();
  return team ? `${team.email}|${team.role}|${team.desk ? 'desk' : ''}` : '';
};
let teamKey = keyOfTeam();
onTeam(() => {
  const key = keyOfTeam();
  if (key === teamKey) return;
  teamKey = key;
  version += 1;
  set({ status: 'loading', ...EMPTY, catalog });
  if (users > 0) void load();
});

// Loads while some part of the panel shows the data: at once, every 30 seconds and when the tab comes back into view.
let users = 0;
let timer: number | undefined;
const onVisible = () => {
  if (document.visibilityState === 'visible') void load();
};
function watch() {
  users += 1;
  if (users === 1) {
    void load();
    timer = window.setInterval(() => void load(), 30000);
    document.addEventListener('visibilitychange', onVisible);
  }
  return () => {
    users -= 1;
    if (users === 0) {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    }
  };
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Blanche's appointments, waiting list, gift card orders, new app members and catalogue from Huidly (signed in). */
export function useHuidly(): HuidlyState {
  const snapshot = useSyncExternalStore(subscribe, () => state);
  useEffect(watch, []);
  return snapshot;
}

export const reloadHuidly = () => void load();

/** The catalogue read again (after the settings changed hours, minutes or prices), with the rest. */
export function reloadCatalog() {
  catalog = null;
  version += 1;
  void load();
}

/**
 * An appointment as Huidly answered it after a change made here (moved, made longer, placed by the studio): shown at
 * once everywhere in the panel, then loaded again with the rest.
 */
export function applyRequest(next: LiveRequest, reload = true) {
  version += 1;
  const known = state.requests.some((r) => r.id === next.id);
  set({ ...state, requests: known ? state.requests.map((r) => (r.id === next.id ? { ...r, ...next } : r)) : [next, ...state.requests] });
  // A load that was under way is thrown away above (it could undo this); the rest comes from Huidly again. A change shown
  // before Huidly answered (`reload` false) waits for that answer.
  if (reload) void load();
}

/** An appointment the studio took out of the agenda (one it had placed itself). */
export function dropRequest(id: string, reload = true) {
  version += 1;
  set({ ...state, requests: state.requests.filter((r) => r.id !== id) });
  if (reload) void load();
}

// ── Answers from the team ─────────────────────────────────────────────────

export type Answer =
  | { action: 'confirm'; start: string; location?: string; specialist?: string; minutes?: number; message?: string }
  | { action: 'cancel'; message?: string };

/** Confirms or cancels a request (Huidly mails the client); the panel shows the new status at once. */
export async function answerRequest(id: string, body: Answer): Promise<LiveRequest> {
  const { request } = await teamCall<{ request: LiveRequest }>(`/requests/${encodeURIComponent(id)}`, jsonInit('POST', body));
  version += 1;
  set({ ...state, requests: state.requests.map((r) => (r.id === id ? request : r)) });
  return request;
}

/** What the team marks on a visit: arrived, not come, paid (with the amount and how), or taking one of those back. */
export type VisitAction =
  | { action: 'arrived' }
  | { action: 'no-show' }
  | { action: 'paid'; amount: number; method: Exclude<PayMethod, 'giftcard'>; note?: string }
  | { action: 'paid'; amount: number; method: 'giftcard'; code: string; note?: string }
  | { action: 'paid'; payments: Payment[]; note?: string }
  | { action: 'clear'; what: 'arrived' | 'no-show' | 'paid' };

/** Marks a visit; the panel shows the new state at once everywhere (agenda, studio, client file, the day's money). */
export async function markVisit(id: string, body: VisitAction): Promise<LiveRequest> {
  const { request } = await teamCall<{ request: LiveRequest }>(`/appointments/${encodeURIComponent(id)}/visit`, jsonInit('POST', body));
  applyRequest(request);
  // The day's money, the feed, her file, her Club points and the gift card balances follow a visit's state.
  for (const path of ['/revenue', '/feed', '/clients', '/club/', '/refill', '/giftcards']) reloadResources(path);
  return request;
}

export type WaitAction = { action: 'offer'; date: string; time: string; message?: string } | { action: 'remove' } | { action: 'waiting' };

/**
 * Offers someone on the waiting list a time (Huidly mails it to her with a button to book it; whoever books it first
 * gets it), takes her off the list, or lets an offered one wait again. The panel shows the new status at once and loads
 * the list again for the free times that fit.
 */
export async function moveWaiting(id: string, body: WaitAction): Promise<WaitEntry> {
  const { entry } = await teamCall<{ entry: Omit<WaitEntry, 'matches'> & { matches?: WaitMatch[] } }>(`/waitlist/${encodeURIComponent(id)}`, jsonInit('POST', body));
  const next: WaitEntry = { ...entry, matches: entry.matches ?? [] };
  version += 1;
  set({ ...state, waitlist: state.waitlist.map((w) => (w.id === id ? { ...w, ...next } : w)) });
  void load();
  return next;
}

/**
 * A change to a gift card order: its status (Huidly mails the client when it is ready, shipped or cancelled, with the
 * studio's `message` when there is one), paid or not (an admin or the front desk only), the track & trace code.
 */
export type OrderChange = { status?: OrderStatus; paid?: boolean; track?: string; message?: string };

/** Moves a gift card order along; the panel shows the new state at once. */
export async function moveOrder(id: string, change: OrderChange): Promise<LiveOrder> {
  const { order } = await teamCall<{ order: LiveOrder }>(`/orders/${encodeURIComponent(id)}`, jsonInit('POST', change));
  version += 1;
  set({ ...state, orders: state.orders.map((o) => (o.id === id ? order : o)) });
  // Paid or collected issues the gift card codes; the money of the day and the feed count it.
  for (const path of ['/giftcards', '/revenue', '/feed', '/clients']) reloadResources(path);
  return order;
}

// ── Reading a request ─────────────────────────────────────────────────────

/**
 * Booked online at once: the client picked a free time and Huidly confirmed it straight away (Blanche since 3 Dec 2026).
 * Huidly says so with `confirmedBy: online` where it sends that; otherwise such an appointment is the one that was
 * confirmed when it was made (made and last changed at the same moment), while the studio confirms a request later.
 */
export const bookedOnline = (r: LiveRequest) =>
  r.status === 'confirmed' && Boolean(r.start) && (r.confirmedBy ? r.confirmedBy === 'online' : Boolean(r.updatedAt) && r.updatedAt === r.createdAt);

/**
 * Who gives a request: the specialist on it (the client's choice, or the one the studio confirmed it with), else the
 * first who gives its craft at its place (Hawin, who does nails, lashes and brows), else Hawin. An old request may name
 * a place or a specialist the studio no longer has; it is Hawin's then too.
 */
export function specialistFor(r: LiveRequest, c: Catalog | null): { id: string; name: string } {
  const treatment = c?.treatments.find((x) => x.id === r.treatment);
  const found =
    c?.specialists.find((s) => s.id === r.specialist) ??
    c?.specialists.find((s) => s.locationId === r.location && (!treatment || s.categories.includes(treatment.category))) ??
    c?.specialists.find((s) => s.locationId === r.location);
  return found ? { id: found.id, name: found.name } : { id: 'hawin', name: 'Hawin' };
}

/** Where a request is confirmed: its own place, or the studio's place when it names one the studio no longer has. */
export function placeFor(r: LiveRequest, c: Catalog | null): string {
  if (!c?.locations.length || c.locations.some((l) => l.id === r.location)) return r.location;
  return c.locations[0].id;
}

/** Who can give a request at the place it is confirmed: everyone there who does its craft (Kinga does nails only). */
export function teamFor(r: LiveRequest, c: Catalog | null): { id: string; name: string }[] {
  const treatment = c?.treatments.find((x) => x.id === r.treatment);
  const place = placeFor(r, c);
  return (c?.specialists ?? [])
    .filter((s) => s.locationId === place && (!treatment || s.categories.includes(treatment.category)))
    .map((s) => ({ id: s.id, name: s.name }));
}

/** The treatment's own length, from Huidly's catalogue. */
export const minutesFor = (r: LiveRequest, c: Catalog | null) => c?.treatments.find((x) => x.id === r.treatment)?.minutes ?? 60;

/** The opening hours of the place on that day, in minutes since midnight, or null when it is closed. */
export function hoursOn(c: Catalog | null, location: string, day: string): { open: number; close: number } | null {
  const place = c?.locations.find((l) => l.id === location);
  if (!place) return null;
  const hours = place.hours[String(new Date(`${day}T12:00:00Z`).getUTCDay())];
  return hours ? { open: minutesOf(hours.open), close: minutesOf(hours.close) } : null;
}

const PARTS: Record<Part, { from: string; to: string }> = { morning: { from: '09:00', to: '12:00' }, afternoon: { from: '12:00', to: '17:00' }, evening: { from: '17:00', to: '21:00' } };

/** The part of the day as Huidly defines it, e.g. 12:00–17:00 for the afternoon. */
export function partSpan(c: Catalog | null, part: Part): { from: string; to: string } {
  const found = c?.dayParts.find((p) => p.id === part);
  return found ? { from: found.from, to: found.to } : PARTS[part];
}

export type Slot = { time: string; taken: boolean; past: boolean };

/**
 * The start times to offer for a request, every quarter of an hour within its part of the day: the place must be open
 * then and the treatment must end by closing time. `taken` when the specialist it is for (Hawin or Kinga) already has a
 * confirmed appointment then; `past` when the moment has gone by (Huidly does not take a start in the past).
 */
export function slotsFor(r: LiveRequest, c: Catalog | null, minutes: number, all: LiveRequest[], specialist = specialistFor(r, c).id, now = Date.now()): Slot[] {
  const span = partSpan(c, r.part);
  const place = placeFor(r, c);
  const hours = hoursOn(c, place, r.date) ?? { open: minutesOf(span.from), close: minutesOf(span.to) };
  const from = Math.max(minutesOf(span.from), hours.open);
  const to = Math.min(minutesOf(span.to), hours.close);
  const busy = all
    .filter(
      (x) =>
        x.id !== r.id &&
        x.status === 'confirmed' &&
        x.start &&
        x.location === place &&
        x.start.slice(0, 10) === r.date &&
        specialistFor(x, c).id === specialist,
    )
    .map((x) => {
      const start = studioFace(x.start as string);
      const begin = start.getHours() * 60 + start.getMinutes();
      return { begin, end: begin + (x.minutes ?? 60) };
    });
  const today = studioFace(new Date(now));
  const isToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}` === r.date;
  const nowMinute = today.getHours() * 60 + today.getMinutes();
  const out: Slot[] = [];
  for (let m = Math.ceil(from / 15) * 15; m < to; m += 15) {
    if (m + minutes > hours.close) break;
    out.push({ time: timeOf(m), taken: busy.some((b) => m < b.end && m + minutes > b.begin), past: (isToday && m <= nowMinute) || r.date < todayKey(today) });
  }
  return out;
}

const todayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export type NoteParts = {
  /** Nail art and taking off an old set, as the catalogue knows them (with price and minutes), or just the name. */
  extras: { name: string; known: { id: string; name: L10n; price: number; minutes: number; from?: boolean } | null }[];
  colour: { name: string; shade: PolishShade | null } | null;
  look: { name: string; known: Look | null } | null;
  /** Nail length and shape as the site and app write them ("Lengte: kort", "Vorm: square"); `id` null for a word the panel does not know. */
  length: { name: string; id: string | null } | null;
  shape: { name: string; id: string | null } | null;
  moment: 'quiet' | 'chat' | null;
  /** The nail art designs, the drink from the café and the number of photos, as the site and app write them (8 Dec 2026). */
  art: string[];
  coffee: string | null;
  photos: number;
  /** The client's own words. */
  words: string;
};

/** The Dutch words for a length and a shape, back to their ids; "kort rond" and "coffin" are how the live try-on wrote them. */
const LENGTH_OF: Record<string, string> = {
  ...Object.fromEntries(Object.entries(LENGTH_NL).map(([id, word]) => [String(word).toLowerCase(), id])),
  kort: 'short',
  medium: 'medium',
  lang: 'long',
};
const SHAPE_OF: Record<string, string> = {
  ...Object.fromEntries(Object.entries(SHAPE_NL).map(([id, word]) => [String(word).toLowerCase(), id])),
  'kort rond': 'round',
  coffin: 'coffin',
  // Hawin's own words for her four shapes (8 Dec 2026).
  vierkant: 'square',
  rond: 'round',
  ovaal: 'oval',
  amandel: 'almond',
};

/**
 * Splits a request's note as Blanche's website writes it ("Extra’s: Chrome · Kleur: Peony · Look: True Red · Lengte:
 * kort · Vorm: square · Moment: liever rustig · her own words") into its parts, so the panel can show the colour as a
 * swatch, the look as a photo and the nails' length and shape as chips.
 */
export function readNote(note: string, c: Catalog | null): NoteParts {
  const out: NoteParts = { extras: [], colour: null, look: null, length: null, shape: null, moment: null, art: [], coffee: null, photos: 0, words: '' };
  const words: string[] = [];
  for (const raw of note.split(' · ')) {
    const part = raw.trim();
    if (!part) continue;
    const m = /^(Extra[’']s|Kleur|Look|Lengte|Vorm|Moment|Nail art|Koffie|Foto[’']s):\s*(.+)$/i.exec(part);
    if (!m) {
      words.push(part);
      continue;
    }
    const label = m[1].toLowerCase();
    const value = m[2].trim();
    if (label === 'nail art') {
      out.art = value.split(/,\s*/).filter(Boolean);
    } else if (label === 'koffie') {
      out.coffee = value;
    } else if (label.startsWith('foto')) {
      out.photos = Number.parseInt(value, 10) || 0;
    } else if (label.startsWith('extra')) {
      for (const name of value.split(/,\s*/).filter(Boolean)) {
        const known = c?.addOns.find((a) => a.name.nl.toLowerCase() === name.toLowerCase()) ?? ADD_ONS.find((a) => a.name.nl.toLowerCase() === name.toLowerCase()) ?? null;
        out.extras.push({ name, known });
      }
    } else if (label === 'kleur') {
      out.colour = { name: value, shade: POLISH.find((p) => p.name.toLowerCase() === value.toLowerCase()) ?? null };
    } else if (label === 'look') {
      out.look = { name: value, known: LOOKS.find((l) => l.name.toLowerCase() === value.toLowerCase()) ?? null };
    } else if (label === 'lengte') {
      out.length = { name: value, id: LENGTH_OF[value.toLowerCase()] ?? null };
    } else if (label === 'vorm') {
      out.shape = { name: value, id: SHAPE_OF[value.toLowerCase()] ?? null };
    } else if (/rustig/i.test(value)) out.moment = 'quiet';
    else if (/praat/i.test(value)) out.moment = 'chat';
    else words.push(part);
  }
  out.words = words.join(' · ');
  return out;
}

/** "Lisa de Vries" → "Lisa de V.", as the panel shows clients; the full name stays in the Aanvragen panel. */
export function shortName(r: { client: Person }): string {
  const parts = (r.client.name || r.client.email?.split('@')[0] || '·').trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? '';
  const rest = parts.slice(1);
  return [parts[0], ...rest.map((w, i) => (i === rest.length - 1 ? `${w[0].toUpperCase()}.` : w.toLowerCase()))].join(' ');
}
