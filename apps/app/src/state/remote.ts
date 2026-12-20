import { addDays, LOCATIONS_BLANCHE, startOfDay } from '@blanche/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { api, asApiError, DAY_PARTS, isoDay, type ApiError, type DayPart } from '../api';
import { useAccount } from './account';
import { partHours } from './huidly';
import { EMPTY_MINE, loadMine, mineSnapshot, subscribeMine } from './mine';

/**
 * The signed-in client's appointments and orders from Huidly (state/mine.ts), loaded when the screen comes into view.
 * Signed out, the lists are empty and nothing is asked for.
 */
export function useMine() {
  const { me } = useAccount();
  const owner = me?.id ?? null;
  const snap = useSyncExternalStore(subscribeMine, mineSnapshot, mineSnapshot);
  useEffect(() => {
    if (owner) void loadMine(owner);
  }, [owner]);
  useFocusEffect(
    useCallback(() => {
      if (owner) void loadMine(owner);
    }, [owner]),
  );
  const mine = owner && snap.owner === owner ? snap : EMPTY_MINE;
  const reload = useCallback(() => (owner ? loadMine(owner, true) : Promise.resolve()), [owner]);
  return {
    me,
    appointments: mine.appointments,
    orders: mine.orders,
    giftCodes: mine.giftCodes,
    error: mine.error,
    /** True until the first answer for this client. */
    loading: !!owner && mine.appointments === null && !mine.error,
    reload,
  };
}

export const DAYS_AHEAD = 28;

/** When Huidly cannot be reached: the parts of the day the place is open, so the form still makes sense. */
function byOpeningHours(location: string, from: Date, days: number): Map<string, DayPart[]> {
  const place = LOCATIONS_BLANCHE.find((l) => l.id === location);
  const spans = DAY_PARTS.map((id): [DayPart, number, number] => [id, ...partHours(id)]);
  const out = new Map<string, DayPart[]>();
  for (let i = 0; i < days; i++) {
    const day = addDays(from, i);
    const h = place?.hours[day.getDay()];
    if (!h) continue;
    out.set(
      isoDay(day),
      spans.filter(([, a, b]) => h.open < b && h.close > a).map(([id]) => id),
    );
  }
  return out;
}

/** What Huidly gave for a treatment: the parts per day, the free times per part (a studio that books at once), the full days. */
type Open = {
  open: Map<string, DayPart[]>;
  times: Map<string, Partial<Record<DayPart, string[]>>>;
  full: Set<string>;
  /** A picked time is confirmed at once (Blanche); otherwise a request the studio confirms with a time. */
  instant: boolean;
};

const cache = new Map<string, Promise<Open>>();

/**
 * The days that can be booked, from tomorrow on for four weeks, as Huidly's /availability gives them: the place is
 * open and somebody who gives the treatment works there (or the one specialist the client chose), with the free start
 * times per part of the day where the studio books at once, for the whole visit (`extras`: ids, "a,b", make it longer).
 * Days the place is open but full are listed apart: there she can join the waiting list. Without an answer: the
 * opening hours, as a request.
 */
export function useAvailability(treatment: string, location: string, specialist?: string, extras = '', days = DAYS_AHEAD) {
  const from = useMemo(() => addDays(startOfDay(new Date()), 1), []);
  const key = `${treatment}|${location}|${specialist ?? ''}|${extras}|${isoDay(from)}|${days}`;
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<({ key: string; error: ApiError | null } & Open) | null>(null);

  useEffect(() => {
    let live = true;
    if (!cache.has(key)) {
      // After a reload (a time was just taken) past the browser's cache, which keeps Huidly's answer for a minute.
      const p = api.availability({ treatment, location, from: isoDay(from), to: isoDay(addDays(from, days - 1)), specialist, extras }, round > 0).then(
        (r): Open => ({
          open: new Map((r?.days ?? []).map((d) => [d.date, d.parts.filter((x) => DAY_PARTS.includes(x))])),
          times: new Map((r?.days ?? []).filter((d) => d.times).map((d) => [d.date, d.times ?? {}])),
          full: new Set(r?.full ?? []),
          instant: r?.instant === true,
        }),
      );
      cache.set(key, p);
      p.catch(() => cache.delete(key));
    }
    cache.get(key)!.then(
      (open) => live && setResult({ key, ...open, error: null }),
      (e: unknown) =>
        live && setResult({ key, open: byOpeningHours(location, from, days), times: new Map(), full: new Set(), instant: false, error: asApiError(e) }),
    );
    return () => {
      live = false;
    };
  }, [key, treatment, location, specialist, extras, from, days, round]);

  const reload = useCallback(() => {
    cache.delete(key);
    setRound((r) => r + 1);
  }, [key]);

  const current = result?.key === key ? result : null;
  return {
    from,
    /** Parts per day (YYYY-MM-DD); null while loading. */
    open: current?.open ?? null,
    /** Free start times per part, per day ("09:15"), where the studio books at once. */
    times: current?.times ?? null,
    /** Open days with nothing left. */
    full: current?.full ?? null,
    instant: current?.instant ?? false,
    /** Set when Huidly did not answer and the opening hours stand in. */
    error: current?.error ?? null,
    reload,
  };
}
