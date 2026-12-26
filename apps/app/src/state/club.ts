import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { api, asApiError, type ApiError, type ClubCard, type ClubProgram, type Offer } from '../api';
import { useAccount } from './account';

// Blanche Club, as Huidly keeps it (customer routes club…, 20 Dec 2026): the rules everybody may read (points per euro,
// the levels and their perks, the rewards, the friend code's discount, the café's stamp card, the deals that run and the
// passes on offer, and since 26 Dec 2026 what can be paid online and the subscriptions) and, signed in, her own card
// (points, level, history, the items on her visits, friends, passes, subscriptions, café stamps, saved looks). Nothing of
// it is made up here: while Huidly has no Club for Blanche (`club/program` answers club-off, or not at all), `live` is
// false and the app shows no Club, no points and no deals.

type ProgramState = { status: 'unknown' | 'on' | 'off'; program: ClubProgram | null; at: number };
type CardState = { owner: string | null; card: ClubCard | null; error: ApiError | null; loading: boolean; at: number };

let program: ProgramState = { status: 'unknown', program: null, at: 0 };
let card: CardState = { owner: null, card: null, error: null, loading: false, at: 0 };
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

let loadingProgram: Promise<void> | null = null;

/** Asks Huidly for the Club's rules (no sign-in; Huidly lets a browser keep them five minutes). */
export function loadClubProgram(force = false): Promise<void> {
  if (!force && Date.now() - program.at < 5 * 60 * 1000 && program.status !== 'unknown') return Promise.resolve();
  if (!loadingProgram) {
    loadingProgram = api
      .clubProgram()
      .then(
        (p) => {
          const ok = !!p?.program && Array.isArray(p.program.levels);
          program = { status: ok ? 'on' : 'off', program: ok ? { ...p, deals: p.deals ?? [], passes: p.passes ?? [] } : null, at: Date.now() };
        },
        (e: unknown) => {
          const err = asApiError(e);
          // Not reachable right now: keep what we knew (the Club stays as it was); a clear answer turns it off.
          program = err.code === 'offline' && program.status === 'on' ? { ...program, at: Date.now() } : { status: 'off', program: null, at: Date.now() };
        },
      )
      .finally(() => {
        loadingProgram = null;
        notify();
      });
  }
  return loadingProgram;
}

let watching = false;
/** Loads the rules at the start and again when the app comes back to the front, at most every five minutes. */
export function keepClubProgram() {
  void loadClubProgram();
  if (watching) return;
  watching = true;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void loadClubProgram();
  });
}

let seq = 0;

/** Asks Huidly for her card; skipped when it did so less than 20 seconds ago. */
export function loadClubCard(owner: string, force = false): Promise<void> {
  if (card.owner !== owner) {
    card = { owner, card: null, error: null, loading: false, at: 0 };
    notify();
  }
  if (program.status !== 'on') return Promise.resolve();
  if (!force && (card.loading || Date.now() - card.at < 20_000)) return Promise.resolve();
  const run = ++seq;
  card = { ...card, loading: true, at: Date.now() };
  notify();
  return api.club().then(
    (c) => {
      if (run !== seq || card.owner !== owner) return;
      card = { ...card, card: c ?? null, error: null, loading: false, at: Date.now() };
      notify();
    },
    (e: unknown) => {
      if (run !== seq || card.owner !== owner) return;
      const err = asApiError(e);
      // The studio switched the Club off in the meantime: no Club at all.
      if (err.code === 'club-off') program = { status: 'off', program: null, at: Date.now() };
      card = { ...card, error: err, loading: false, at: Date.now() };
      notify();
    },
  );
}

/** Puts what Huidly just answered (points after a choice, a pass) into her card at once. */
export function patchClubCard(owner: string, change: (c: ClubCard) => ClubCard) {
  if (card.owner !== owner || !card.card) return;
  card = { ...card, card: change(card.card) };
  notify();
}

/** Forgets her card, e.g. after signing out. */
export function clearClubCard() {
  seq += 1;
  card = { owner: null, card: null, error: null, loading: false, at: 0 };
  notify();
}

type Snapshot = { program: ProgramState; card: CardState };
let snap: Snapshot = { program, card };
const snapshot = () => {
  if (snap.program !== program || snap.card !== card) snap = { program, card };
  return snap;
};

export type ClubState = {
  /** Huidly runs Blanche's Club: only then does the app show any of it. */
  live: boolean;
  /** Huidly has answered whether it does. */
  known: boolean;
  program: ClubProgram['program'] | null;
  deals: ClubProgram['deals'];
  passTypes: ClubProgram['passes'];
  /** Paying online and the subscriptions, as the studio has them on; the team sees them before clients do. */
  offer: Offer | null;
  /** Her own card, signed in; null while loading, signed out or without the Club. */
  card: ClubCard | null;
  loading: boolean;
  error: ApiError | null;
  reload: () => Promise<void>;
};

/** The Club's rules and, signed in, her card; asked for again when a screen with it comes into view. */
export function useClub(): ClubState {
  const { me } = useAccount();
  const owner = me?.id ?? null;
  const s = useSyncExternalStore(subscribe, snapshot, snapshot);
  const live = s.program.status === 'on';
  useEffect(() => {
    if (owner && live) void loadClubCard(owner);
  }, [owner, live]);
  useFocusEffect(
    useCallback(() => {
      void loadClubProgram();
      if (owner && live) void loadClubCard(owner);
    }, [owner, live]),
  );
  const reload = useCallback(() => (owner ? loadClubCard(owner, true) : Promise.resolve()), [owner]);
  const mine = owner && s.card.owner === owner ? s.card : null;
  return {
    live,
    known: s.program.status !== 'unknown',
    program: s.program.program?.program ?? null,
    deals: s.program.program?.deals ?? [],
    passTypes: s.program.program?.passes ?? [],
    offer: live ? (mine?.card?.offer ?? s.program.program?.offer ?? null) : null,
    card: live ? (mine?.card ?? null) : null,
    loading: !!owner && live && !!mine && !mine.card && !mine.error,
    error: mine?.error ?? null,
    reload,
  };
}

/** Her card for code outside a screen (no asking again on focus): loaded once per sign-in while the Club runs. */
export function useClubCardQuiet(owner: string | null): ClubCard | null {
  const s = useSyncExternalStore(subscribe, snapshot, snapshot);
  const live = s.program.status === 'on';
  useEffect(() => {
    if (owner && live) void loadClubCard(owner);
  }, [owner, live]);
  return live && owner && s.card.owner === owner ? s.card.card : null;
}

/** Only whether the Club runs (for the tab bar and the header, outside a screen); no card is asked for. */
export function useClubLive(): boolean {
  return useSyncExternalStore(subscribe, snapshot, snapshot).program.status === 'on';
}

/** Whether a deal runs on a day ("YYYY-MM-DD"): from its first day, until its last (if it has one). */
export const dealRuns = (d: { from: string; until?: string | null }, day: string) => d.from <= day && (!d.until || day <= d.until);
