import { useEffect, useSyncExternalStore } from 'react';

import { currentTeam, HuidlyError, jsonInit, onTeam, teamCall } from './client';
import { applyRequest, dropRequest, reloadHuidly, type Channel, type LiveRequest } from './data';

// The studio's week as Huidly plans it (huidly api/src/functions/rooster.js): who works when (her usual week, or the
// week planned apart from it), the agenda's blocks without a client (pauze, vrij, afwezig) and her hours off from Kliniek.
// The appointments themselves come with the rest of Huidly's data (./data.ts). Only once the team has signed in:
// `beheer/schedule`, where the team changes it too. What is changed here counts at once for the free times Blanche's
// website and app offer.

/** The studio's clock: "14:30". */
export type Clock = string;
export type Span = { from: Clock; to: Clock };
export type BlockKind = 'pauze' | 'vrij' | 'afwezig' | 'anders';
/** A block without a client as it falls on a day; `repeat` other than "none" when it is one day of a series. */
export type Block = { id: string; date: string; col: string; from: Clock; to: Clock; kind: BlockKind; title: string; repeat: string };
/** A stylist's day: when she works (null: she does not), whether that was planned for this week only, a whole day off. */
export type StaffDay = { window: Span | null; planned: boolean; off: boolean };
export type DayPlan = {
  date: string;
  /** The opening hours per place, null when it is closed. */
  hours: Record<string, { open: Clock; close: Clock } | null>;
  staff: Record<string, StaffDay>;
  blocks: Block[];
  /** Hours off from Kliniek (a doctor's visit): shown, changed only in Kliniek. */
  away: { col: string; from: Clock; to: Clock }[];
};
export type WorkSlot = { on: boolean; from: Clock; to: Clock };
export type Schedule = {
  from: string;
  to: string;
  today: string;
  now: Clock;
  locations: { id: string; city: string; hours: Record<string, { open: Clock; close: Clock } | null> }[];
  specialists: { id: string; name: string; locationId: string; categories: string[] }[];
  /** Everybody's usual week, by weekday (0 = Sunday). */
  usual: Record<string, Record<string, WorkSlot>>;
  days: DayPlan[];
};

export type ScheduleState = { status: 'loading' | 'ready' | 'error'; data: Schedule | null };

// ── One copy per range of days ────────────────────────────────────────────

const LOADING: ScheduleState = { status: 'loading', data: null };
const store = new Map<string, ScheduleState>();
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
/** Raised by every change made here: a load that started before it is thrown away. */
let version = 0;

const keyOf = (from: string, to: string) => `${from}|${to}`;
const notify = () => listeners.forEach((l) => l());

function put(key: string, next: ScheduleState) {
  store.set(key, next);
  notify();
}

const fetchRange = (from: string, to: string) => teamCall<Schedule>(`/schedule?from=${from}&to=${to}`);

/** Loads a range (once at a time); keeps what was there while it loads, and on an error. Nothing before signing in. */
function load(from: string, to: string): Promise<void> {
  if (!currentTeam()) return Promise.resolve();
  const key = keyOf(from, to);
  const running = inflight.get(key);
  if (running) return running;
  const v = version;
  const run = fetchRange(from, to)
    .then((data) => {
      if (v === version) put(key, { status: 'ready', data });
    })
    .catch(() => {
      const had = store.get(key);
      if (v === version && !had?.data) put(key, { status: 'error', data: null });
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, run);
  return run;
}

/** Every range shown again from Huidly: after a change, and when someone signs in or out. */
export function reloadSchedule() {
  version += 1;
  inflight.clear();
  // Signed out: what was read for the team goes; the next one to sign in reads it anew.
  if (!currentTeam()) {
    store.clear();
    notify();
    return;
  }
  for (const key of store.keys()) {
    const [from, to] = key.split('|');
    void load(from, to);
  }
}

onTeam(() => reloadSchedule());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The days from `from` to `to` (YYYY-MM-DD), loaded now, every minute and when the tab comes back into view. */
export function useSchedule(from: string, to: string): ScheduleState {
  const key = keyOf(from, to);
  const snapshot = useSyncExternalStore(subscribe, () => store.get(key) ?? LOADING);
  useEffect(() => {
    void load(from, to);
    const timer = window.setInterval(() => void load(from, to), 60000);
    const onVisible = () => document.visibilityState === 'visible' && void load(from, to);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [from, to]);
  return snapshot;
}

/** Changes every loaded range at once (shown before Huidly answers); a reload follows. */
function patch(change: (s: Schedule) => Schedule) {
  version += 1;
  for (const [key, entry] of store) if (entry.data) store.set(key, { ...entry, data: change(entry.data) });
  notify();
}

// ── Changes (team only) ───────────────────────────────────────────────────

/** Something is in the way of a time: another appointment or a block, outside her hours, or the studio is closed. */
export type Conflict = {
  code: 'busy' | 'outside-hours' | 'closed';
  kind?: 'appointment' | 'off' | 'block';
  id?: string;
  from?: Clock;
  to?: Clock;
  window?: Span | null;
};

/** Huidly said no because the time clashes; `force` places it all the same. */
export class Clash extends Error {
  constructor(
    readonly code: string,
    readonly conflicts: Conflict[],
  ) {
    super(code);
  }
}

function rethrow(error: unknown): never {
  if (error instanceof HuidlyError && error.status === 409 && Array.isArray(error.detail.conflicts)) throw new Clash(error.code, error.detail.conflicts as Conflict[]);
  throw error;
}

export type MoveBody = { date: string; time: Clock; minutes?: number; specialist?: string; force?: boolean };

/** Moves an appointment, or makes it longer or shorter; shown at once, put back when Huidly says no. */
export async function moveAppointment(before: LiveRequest, body: MoveBody, shown: LiveRequest): Promise<LiveRequest> {
  applyRequest(shown, false);
  try {
    const { request } = await teamCall<{ request: LiveRequest }>(`/schedule/appointments/${encodeURIComponent(before.id)}`, jsonInit('PATCH', body));
    applyRequest(request);
    reloadSchedule();
    return request;
  } catch (error) {
    applyRequest(before);
    rethrow(error);
  }
}

export type NewAppointment = {
  specialist: string;
  treatment: string;
  date: string;
  time: Clock;
  minutes?: number;
  name: string;
  phone?: string;
  email?: string;
  note?: string;
  channel: Extract<Channel, 'studio' | 'phone'>;
  /** A client Huidly knows (her file's key): her name, phone and e-mail come from it, and her account is linked. */
  client?: string;
  force?: boolean;
};

/** A walk-in or a phone call, placed by the studio itself. */
export async function addAppointment(body: NewAppointment): Promise<LiveRequest> {
  try {
    const { request } = await teamCall<{ request: LiveRequest }>('/schedule/appointments', jsonInit('POST', body));
    applyRequest(request);
    reloadSchedule();
    return request;
  } catch (error) {
    rethrow(error);
  }
}

/** Takes out an appointment the studio placed itself (an online one is cancelled instead, and the client hears so). */
export async function removeAppointment(r: LiveRequest): Promise<void> {
  dropRequest(r.id, false);
  try {
    await teamCall(`/schedule/appointments/${encodeURIComponent(r.id)}`, { method: 'DELETE' });
    reloadSchedule();
  } catch (error) {
    applyRequest(r);
    throw error;
  }
}

/** Mails the client her appointment as it is now (after it was moved). */
export const mailAppointment = (id: string) => teamCall<{ ok: true }>(`/schedule/appointments/${encodeURIComponent(id)}/mail`, jsonInit('POST', {}));

export type NewBlock = { col: string; date: string; from: Clock; to: Clock; kind: Exclude<BlockKind, 'anders'>; title?: string; repeat?: 'none' | 'weekly' };

const withBlock =
  (b: Block) =>
  (s: Schedule): Schedule => ({ ...s, days: s.days.map((d) => (d.date === b.date ? { ...d, blocks: [...d.blocks.filter((x) => x.id !== b.id), b] } : d)) });
const withoutBlock =
  (id: string, date: string | null) =>
  (s: Schedule): Schedule => ({
    ...s,
    days: s.days.map((d) => (date === null || d.date === date ? { ...d, blocks: d.blocks.filter((x) => x.id !== id) } : d)),
  });

export async function addBlock(body: NewBlock): Promise<Block> {
  const { block } = await teamCall<{ block: Block }>('/schedule/blocks', jsonInit('POST', body));
  patch(withBlock(block));
  reloadSchedule();
  return block;
}

/** Moves or resizes a block: one day of a series leaves the series, unless `series` changes them all. */
export async function changeBlock(b: Block, next: { date: string; from: Clock; to: Clock; col: string; series?: boolean }): Promise<Block> {
  patch((s) => withBlock({ ...b, ...next })(withoutBlock(b.id, b.date)(s)));
  try {
    const { block } = await teamCall<{ block: Block }>(`/schedule/blocks/${encodeURIComponent(b.id)}`, jsonInit('PATCH', { ...next, was: b.date }));
    reloadSchedule();
    return block;
  } catch (error) {
    reloadSchedule();
    throw error;
  }
}

export async function removeBlock(b: Block, series = false): Promise<void> {
  patch(withoutBlock(b.id, series ? null : b.date));
  try {
    await teamCall(`/schedule/blocks/${encodeURIComponent(b.id)}?date=${b.date}${series ? '&series=1' : ''}`, { method: 'DELETE' });
  } finally {
    reloadSchedule();
  }
}

export type HoursBody =
  { specialist: string; scope: 'week' | 'always'; week: string; days: Record<string, WorkSlot> } | { specialist: string; scope: 'week'; week: string; reset: true; days?: Record<string, WorkSlot> };

/** Working hours for one stylist: for the week on screen only, or as her usual week. */
export async function saveHours(body: HoursBody): Promise<void> {
  await teamCall<Schedule>('/schedule/hours', jsonInit('POST', body));
  reloadSchedule();
  // The free times on the waiting list follow the new hours.
  reloadHuidly();
}
