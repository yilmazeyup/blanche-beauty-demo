import { useEffect, useSyncExternalStore } from 'react';

import { currentTeam, HuidlyError, onTeam, teamCall } from './client';

// One copy per team route the panel reads besides the day's data (./data.ts): the client list and files, the money of
// the week, the refill list, the feed, the settings, the Club. Every part of the panel that shows the same route shares
// it; it loads when first shown, again on `every` and when the tab comes back, and is forgotten when the team signs out.

export type Resource<T> = { status: 'loading' | 'ready' | 'error'; data: T | null; error: HuidlyError | null };

const LOADING: Resource<never> = { status: 'loading', data: null, error: null };
const cache = new Map<string, Resource<unknown>>();
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
/** Raised on every local change: a load that started before it is thrown away, so it cannot undo the change. */
const versions = new Map<string, number>();

const notify = () => listeners.forEach((l) => l());
const put = (path: string, next: Resource<unknown>) => {
  cache.set(path, next);
  notify();
};

/** Loads a route once at a time; keeps what was there while it loads, and on an error. */
export function loadResource(path: string): Promise<void> {
  if (!currentTeam()) return Promise.resolve();
  const running = inflight.get(path);
  if (running) return running;
  const v = versions.get(path) ?? 0;
  const run = teamCall<unknown>(path)
    .then((data) => {
      if ((versions.get(path) ?? 0) === v) put(path, { status: 'ready', data, error: null });
    })
    .catch((error: unknown) => {
      const had = cache.get(path);
      const e = error instanceof HuidlyError ? error : new HuidlyError(0, 'offline');
      if ((versions.get(path) ?? 0) === v) put(path, had?.data ? { ...had, error: e } : { status: 'error', data: null, error: e });
    })
    .finally(() => inflight.delete(path));
  inflight.set(path, run);
  return run;
}

/** Shows a change made here at once (what Huidly answered), for every part of the panel that reads the route. */
export function setResource<T>(path: string, change: (data: T | null) => T) {
  versions.set(path, (versions.get(path) ?? 0) + 1);
  inflight.delete(path);
  const had = cache.get(path) as Resource<T> | undefined;
  put(path, { status: 'ready', data: change(had?.data ?? null), error: null });
}

/** Loads again every route that starts with `prefix` and is shown somewhere (after a change elsewhere). */
export function reloadResources(prefix: string) {
  for (const path of cache.keys()) if (path.startsWith(prefix)) void loadResource(path);
}

onTeam(() => {
  if (currentTeam()) return;
  cache.clear();
  inflight.clear();
  notify();
});

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * A team route's answer, loaded while it is shown (`path` null: nothing). `every` (ms) loads it again on a timer; it
 * also loads again when the tab comes back into view.
 */
export function useResource<T>(path: string | null, every = 0): Resource<T> & { reload: () => void } {
  const snapshot = useSyncExternalStore(subscribe, () => (path ? ((cache.get(path) as Resource<T> | undefined) ?? LOADING) : LOADING));
  useEffect(() => {
    if (!path) return;
    void loadResource(path);
    const onVisible = () => document.visibilityState === 'visible' && void loadResource(path);
    document.addEventListener('visibilitychange', onVisible);
    const timer = every ? window.setInterval(() => void loadResource(path), every) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      if (timer) window.clearInterval(timer);
    };
  }, [path, every]);
  return { ...snapshot, reload: () => path && void loadResource(path) };
}
