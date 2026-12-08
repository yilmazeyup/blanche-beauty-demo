import { addDays } from '@blanche/shared';

import type { L10n } from '@blanche/shared';

import { minutesFor, specialistFor, type Catalog, type LiveRequest, type Part } from '../../huidly/data';
import type { Block, Clock, DayPlan } from '../../huidly/schedule';
import { studioFace } from '../../huidly/time';

// The agenda's arithmetic: days as "YYYY-MM-DD" in the studio's time, times as minutes since midnight, and what goes
// where in the grid. Nothing here draws.

/** The grid runs from 07:00 to 22:00, in quarters of an hour. */
export const START = 7 * 60;
export const END = 22 * 60;
export const STEP = 15;

export const toMin = (clock: Clock) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
export const toClock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
/** "14:00–15:10", kept left to right inside Arabic text (else it would read 15:10–14:00). */
export const range = (from: string, to: string) => `\u2066${from}–${to}\u2069`;
/** The two ends of a range for a sentence that puts the dash itself ("({from}–{to})"): the same isolation, split. */
export const ends = (from: string, to: string) => ({ from: `\u2066${from}`, to: `${to}\u2069` });
export const snap = (minutes: number) => Math.round(minutes / STEP) * STEP;
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** "YYYY-MM-DD" of a day on this computer's clock (the panel draws the studio's clock face on it). */
export const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** A "YYYY-MM-DD" as midnight on this computer's clock. */
export const dateOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const plusDays = (key: string, n: number) => keyOf(addDays(dateOf(key), n));
/** The Monday of a day's week. */
export const mondayOf = (key: string) => plusDays(key, -((dateOf(key).getDay() + 6) % 7));
export const weekdayOf = (key: string) => dateOf(key).getDay();

/** ISO week number, for the range label. */
export function weekNumber(key: string): number {
  const d = dateOf(key);
  // The week's Thursday decides the year; week 1 is the week with 4 January.
  const thursday = addDays(d, 3 - ((d.getDay() + 6) % 7));
  const jan4 = new Date(thursday.getFullYear(), 0, 4);
  const firstThursday = addDays(jan4, 3 - ((jan4.getDay() + 6) % 7));
  return 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 86400000));
}

/** Treatments that changed id with Hawin's menu of 8 Dec 2026 (booking contract): older bookings still name the old one. */
const RENAMED: Record<string, string> = { 'biab-color': 'biab-art-2' };

/** A booking's treatment by name: as Huidly named it, else from the catalogue (also under its new id), else its id in words. */
export function treatmentName(r: LiveRequest, c: Catalog | null, say: (value: L10n | null | undefined, fallback?: string) => string): string {
  const listed = c?.treatments.find((x) => x.id === r.treatment) ?? c?.treatments.find((x) => x.id === RENAMED[r.treatment]);
  const words = r.treatment.replace(/-/g, ' ');
  return say(r.treatmentName ?? listed?.name, words.charAt(0).toUpperCase() + words.slice(1));
}

/** Something in the grid: an appointment, a block without a client, or hours off from Kliniek. */
export type CalEvent =
  | { type: 'appt'; id: string; r: LiveRequest; date: string; col: string; start: number; end: number }
  | { type: 'block'; id: string; b: Block; date: string; col: string; start: number; end: number }
  | { type: 'away'; id: string; date: string; col: string; start: number; end: number };

/** A request still waiting for a time: shown above its day, in its part of the day. */
export type OpenRequest = { r: LiveRequest; date: string; col: string; part: Part };

/** Where an appointment sits: its day and minutes on the studio's clock, and whose lane. */
export function apptEvent(r: LiveRequest, c: Catalog | null): CalEvent | null {
  if (r.status !== 'confirmed' || !r.start) return null;
  const at = studioFace(r.start);
  const start = at.getHours() * 60 + at.getMinutes();
  const minutes = r.minutes ?? minutesFor(r, c);
  return { type: 'appt', id: r.id, r, date: keyOf(at), col: specialistFor(r, c).id, start, end: start + minutes };
}

/** Everything in the grid for a set of days, per lane ("date|col"). */
export function laneEvents(requests: LiveRequest[], c: Catalog | null, plans: DayPlan[], days: string[]): Map<string, CalEvent[]> {
  const shown = new Set(days);
  const out = new Map<string, CalEvent[]>();
  const add = (ev: CalEvent) => {
    if (!shown.has(ev.date)) return;
    const key = `${ev.date}|${ev.col}`;
    out.set(key, [...(out.get(key) ?? []), ev]);
  };
  for (const r of requests) {
    const ev = apptEvent(r, c);
    if (ev) add(ev);
  }
  for (const d of plans) {
    for (const b of d.blocks) add({ type: 'block', id: `${b.id}@${d.date}`, b, date: d.date, col: b.col, start: toMin(b.from), end: toMin(b.to) });
    d.away.forEach((a, i) => add({ type: 'away', id: `away-${a.col}-${d.date}-${i}`, date: d.date, col: a.col, start: toMin(a.from), end: toMin(a.to) }));
  }
  for (const list of out.values()) list.sort((a, b) => a.start - b.start || b.end - a.end);
  return out;
}

/** The requests that still wait for a time, by day. */
export function openRequests(requests: LiveRequest[], c: Catalog | null, days: string[]): OpenRequest[] {
  const shown = new Set(days);
  return requests.filter((r) => r.status === 'requested' && shown.has(r.date)).map((r) => ({ r, date: r.date, col: specialistFor(r, c).id, part: r.part }));
}

/**
 * Events that overlap in one lane stand side by side, as in a paper diary: each gets its column and the number of
 * columns of its cluster.
 */
export function sideBySide(events: CalEvent[]): Map<string, { i: number; n: number }> {
  const out = new Map<string, { i: number; n: number }>();
  let cluster: CalEvent[] = [];
  let clusterEnd = -1;
  const columns: number[] = [];
  const flush = () => {
    const n = Math.max(1, ...cluster.map((e) => out.get(e.id)?.i ?? 0).map((i) => i + 1));
    for (const e of cluster) out.set(e.id, { i: out.get(e.id)?.i ?? 0, n });
    cluster = [];
    columns.length = 0;
  };
  for (const e of events) {
    if (cluster.length && e.start >= clusterEnd) flush();
    let col = columns.findIndex((end) => end <= e.start);
    if (col === -1) {
      col = columns.length;
      columns.push(e.end);
    } else columns[col] = e.end;
    out.set(e.id, { i: col, n: 1 });
    cluster.push(e);
    clusterEnd = Math.max(clusterEnd, e.end);
  }
  if (cluster.length) flush();
  return out;
}
