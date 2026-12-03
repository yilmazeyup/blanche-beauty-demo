import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { api, asApiError, type ApiError, type WaitEntry } from '../api';
import { useAccount } from './account';

// The signed-in client's waiting list at Huidly: a full day she still hopes for, or weekdays and parts of the day that
// suit her. One copy for the booking screen and Mijn, loaded when a screen comes into view (at most every 20 seconds)
// and right after she joins or leaves. It belongs to one person: another sign-in starts it over, signed out it is empty.

type WaitState = { owner: string | null; entries: WaitEntry[] | null; error: ApiError | null; loading: boolean; at: number };

const EMPTY: WaitState = { owner: null, entries: null, error: null, loading: false, at: 0 };

let state: WaitState = EMPTY;
const listeners = new Set<() => void>();
const set = (next: Partial<WaitState>) => {
  state = { ...state, ...next };
  listeners.forEach((fn) => fn());
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const snapshot = () => state;

let seq = 0;

/** Asks Huidly for her waiting list; skipped when it did so less than 20 seconds ago. */
export function loadWaitlist(owner: string, force = false): Promise<void> {
  if (state.owner !== owner) set({ ...EMPTY, owner });
  if (!force && (state.loading || Date.now() - state.at < 20_000)) return Promise.resolve();
  const run = ++seq;
  set({ loading: true, at: Date.now() });
  return api.waitlist().then(
    (r) => {
      if (run !== seq || state.owner !== owner) return;
      set({ entries: r?.waitlist ?? [], error: null, loading: false, at: Date.now() });
    },
    (e: unknown) => {
      if (run !== seq || state.owner !== owner) return;
      set({ error: asApiError(e), loading: false, at: Date.now() });
    },
  );
}

/** Puts what Huidly just answered into the list at once: a new or changed entry, or one she left (taken out). */
export function putWait(owner: string, entry: WaitEntry) {
  if (state.owner !== owner) set({ ...EMPTY, owner, entries: [] });
  const rest = (state.entries ?? []).filter((w) => w.id !== entry.id);
  const keep = entry.status === 'waiting' || entry.status === 'offered';
  set({ entries: keep ? [entry, ...rest] : rest });
}

/** Her waiting list, loaded when the screen comes into view; empty while signed out. */
export function useWaitlist() {
  const { me } = useAccount();
  const owner = me?.id ?? null;
  const snap = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => {
    if (owner) void loadWaitlist(owner);
  }, [owner]);
  useFocusEffect(
    useCallback(() => {
      if (owner) void loadWaitlist(owner);
    }, [owner]),
  );
  const mine = owner && snap.owner === owner ? snap : EMPTY;
  const reload = useCallback(() => (owner ? loadWaitlist(owner, true) : Promise.resolve()), [owner]);
  return { me, entries: mine.entries ?? [], error: mine.error, loading: !!owner && mine.entries === null && !mine.error, reload };
}
