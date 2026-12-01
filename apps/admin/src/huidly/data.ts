import { ADD_ONS, LOOKS, POLISH, type L10n, type Look, type PolishShade } from '@blanche/shared';
import { useEffect, useSyncExternalStore } from 'react';

import { currentTeam, jsonInit, onTeam, publicCall, teamCall } from './client';
import { minutesOf, studioFace, timeOf } from './time';

// What Huidly holds for Blanche: the online requests for an appointment, the gift card orders and the catalogue. One copy
// for every part of the panel: the Aanvragen panel, the agenda, the 3D studio, the live feed, the week and the gift cards
// all read it. The panel opens straight on the studio's page without signing in (user, 30 Nov 2026): then it reads
// `GET paneel`, where every client has only her first name and a key that stays the same for her. Once the team has
// signed in with a code by e-mail (./client.ts), it reads `beheer/requests` and `beheer/orders` with the full details
// and can answer. Loaded at once, every 30 seconds while the panel is open and when the tab comes back; an answer the
// team gives here updates it at once.

export type Part = 'morning' | 'afternoon' | 'evening';
/** Without signing in only `name` (the first name) and `key`; signed in, the e-mail address and phone too. */
export type Person = { name: string | null; key?: string | null; email?: string; phone?: string };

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
  cancelledBy: 'customer' | 'clinic' | null;
  createdAt: string;
  updatedAt?: string;
  client: Person;
  channel: 'site' | 'app';
};

export type OrderStatus = 'new' | 'ready' | 'shipped' | 'done' | 'cancelled';

export type LiveOrder = {
  id: string;
  number: string;
  status: OrderStatus;
  channel: 'site' | 'app';
  items?: { product: string; name: L10n | null; qty: number; price: number; total: number }[];
  giftCards: { id: string; name: L10n; qty: number; price: number; value: number; to?: string; message?: string }[];
  /** Without signing in only the method. */
  delivery: { method: 'pickup' | 'post'; location?: string; address?: { name: string; street: string; postcode: string; city: string; country: string } };
  subtotal: number;
  shipping: number;
  total: number;
  payment?: { method: 'in-clinic' | 'payment-request'; status: 'open' | 'paid' };
  track?: string | null;
  note?: string;
  createdAt: string;
  updatedAt?: string;
  client: Person;
};

type Hours = { open: string; close: string } | null;

/** The part of `GET /catalog` this admin uses. */
export type Catalog = {
  locations: { id: string; city: string; hours: Record<string, Hours> }[];
  treatments: { id: string; category: string; name: L10n; minutes: number; priceFrom: number; locations: string[]; addOns?: string[]; refillDays?: number }[];
  addOns: { id: string; name: L10n; price: number; minutes: number; from?: boolean }[];
  specialists: { id: string; name: string; locationId: string; categories: string[] }[];
  dayParts: { id: Part; from: string; to: string }[];
};

export type HuidlyState = {
  status: 'loading' | 'ready' | 'error';
  requests: LiveRequest[];
  orders: LiveOrder[];
  catalog: Catalog | null;
};

// ── One copy for the whole panel ──────────────────────────────────────────

let catalog: Catalog | null = null;
let state: HuidlyState = { status: 'loading', requests: [], orders: [], catalog: null };
/** Raised on every change made here and on every new connection: a load that started before it is thrown away. */
let version = 0;
let loading: { run: Promise<void>; version: number } | null = null;
const listeners = new Set<() => void>();

const set = (next: HuidlyState) => {
  state = next;
  listeners.forEach((l) => l());
};

function load(): Promise<void> {
  if (loading && loading.version === version) return loading.run;
  const v = version;
  const run = (async () => {
    try {
      const signedIn = currentTeam() !== null;
      const [requests, orders] = signedIn
        ? await Promise.all([teamCall<{ requests: LiveRequest[] }>('/requests'), teamCall<{ orders: LiveOrder[] }>('/orders')]).then(([r, o]) => [r.requests, o.orders] as const)
        : await publicCall<{ requests: LiveRequest[]; orders: LiveOrder[] }>('/paneel').then((p) => [p.requests, p.orders] as const);
      if (!catalog) catalog = await publicCall<Catalog>('/catalog').catch(() => null);
      if (v !== version) return;
      set({ status: 'ready', requests, orders, catalog });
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

let teamKey = currentTeam()?.email ?? '';
onTeam(() => {
  const key = currentTeam()?.email ?? '';
  if (key === teamKey) return;
  teamKey = key;
  version += 1;
  set({ status: 'loading', requests: [], orders: [], catalog });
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

/** Blanche's requests, gift card orders and catalogue from Huidly, with or without the team signed in. */
export function useHuidly(): HuidlyState {
  const snapshot = useSyncExternalStore(subscribe, () => state);
  useEffect(watch, []);
  return snapshot;
}

export const reloadHuidly = () => void load();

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

/** Moves a gift card order along (Huidly mails the client when it is ready, shipped or cancelled). */
export async function moveOrder(id: string, status: OrderStatus): Promise<LiveOrder> {
  const { order } = await teamCall<{ order: LiveOrder }>(`/orders/${encodeURIComponent(id)}`, jsonInit('POST', { status }));
  version += 1;
  set({ ...state, orders: state.orders.map((o) => (o.id === id ? order : o)) });
  return order;
}

// ── Reading a request ─────────────────────────────────────────────────────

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
  moment: 'quiet' | 'chat' | null;
  /** The client's own words. */
  words: string;
};

/**
 * Splits a request's note as Blanche's website writes it ("Extra’s: Chrome · Kleur: Peony · Look: True Red · Moment:
 * liever rustig · her own words") into its parts, so the panel can show the colour as a swatch and the look as a photo.
 */
export function readNote(note: string, c: Catalog | null): NoteParts {
  const out: NoteParts = { extras: [], colour: null, look: null, moment: null, words: '' };
  const words: string[] = [];
  for (const raw of note.split(' · ')) {
    const part = raw.trim();
    if (!part) continue;
    const m = /^(Extra[’']s|Kleur|Look|Moment):\s*(.+)$/i.exec(part);
    if (!m) {
      words.push(part);
      continue;
    }
    const label = m[1].toLowerCase();
    const value = m[2].trim();
    if (label.startsWith('extra')) {
      for (const name of value.split(/,\s*/).filter(Boolean)) {
        const known = c?.addOns.find((a) => a.name.nl.toLowerCase() === name.toLowerCase()) ?? ADD_ONS.find((a) => a.name.nl.toLowerCase() === name.toLowerCase()) ?? null;
        out.extras.push({ name, known });
      }
    } else if (label === 'kleur') {
      out.colour = { name: value, shade: POLISH.find((p) => p.name.toLowerCase() === value.toLowerCase()) ?? null };
    } else if (label === 'look') {
      out.look = { name: value, known: LOOKS.find((l) => l.name.toLowerCase() === value.toLowerCase()) ?? null };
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
