import { api, asApiError, type ApiError, type GiftCode, type RemoteAppointment, type RemoteOrder } from '../api';

// The signed-in client's own appointments, gift card orders and gift card codes, as Huidly keeps them: one copy for
// every screen (Home, Mijn, the confirmation, the booking flow), loaded when a screen comes into view (at most every
// 20 seconds) and right after the app sends or cancels something. It belongs to one person: a sign-out or another
// sign-in empties it.

export type MineState = {
  /** The client the lists belong to (Huidly's id), or null when nobody is signed in. */
  owner: string | null;
  /** Newest first, as Huidly sends them; null until the first answer. */
  appointments: RemoteAppointment[] | null;
  orders: RemoteOrder[] | null;
  /** The codes of her gift cards with what is left on them (Huidly since 20 Dec 2026; empty where it has none yet). */
  giftCodes: GiftCode[] | null;
  error: ApiError | null;
  loading: boolean;
  /** When the lists were last asked for. */
  at: number;
};

export const EMPTY_MINE: MineState = { owner: null, appointments: null, orders: null, giftCodes: null, error: null, loading: false, at: 0 };

let state: MineState = EMPTY_MINE;
const listeners = new Set<() => void>();
const set = (next: Partial<MineState>) => {
  state = { ...state, ...next };
  listeners.forEach((fn) => fn());
};

export const subscribeMine = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const mineSnapshot = () => state;

let seq = 0;

/** Asks Huidly for the client's appointments and orders; skipped when it did so less than 20 seconds ago. */
export function loadMine(owner: string, force = false): Promise<void> {
  if (state.owner !== owner) set({ ...EMPTY_MINE, owner });
  if (!force && (state.loading || Date.now() - state.at < 20_000)) return Promise.resolve();
  const run = ++seq;
  set({ loading: true, at: Date.now() });
  // A Huidly without gift card codes yet (or one that cannot find them) leaves the list empty; the rest still loads.
  const codes = api.giftCodes().then(
    (g) => g?.giftCards ?? [],
    () => [] as GiftCode[],
  );
  return Promise.all([api.appointments(), api.orders(), codes]).then(
    ([a, o, g]) => {
      if (run !== seq || state.owner !== owner) return;
      set({ appointments: a?.appointments ?? [], orders: o?.orders ?? [], giftCodes: g, error: null, loading: false, at: Date.now() });
    },
    (e: unknown) => {
      if (run !== seq || state.owner !== owner) return;
      set({ error: asApiError(e), loading: false, at: Date.now() });
    },
  );
}

/** Forgets everything, e.g. after signing out. */
export function clearMine() {
  seq += 1;
  state = EMPTY_MINE;
  listeners.forEach((fn) => fn());
}

/** Puts what Huidly just answered into the list at once, before the next load confirms it. */
export function putAppointment(owner: string, appointment: RemoteAppointment) {
  if (state.owner !== owner) return;
  const rest = (state.appointments ?? []).filter((a) => a.id !== appointment.id);
  const known = state.appointments?.some((a) => a.id === appointment.id);
  set({ appointments: known ? (state.appointments ?? []).map((a) => (a.id === appointment.id ? appointment : a)) : [appointment, ...rest] });
}

export function putOrder(owner: string, order: RemoteOrder) {
  if (state.owner !== owner) return;
  const known = state.orders?.some((o) => o.id === order.id);
  set({ orders: known ? (state.orders ?? []).map((o) => (o.id === order.id ? order : o)) : [order, ...(state.orders ?? [])] });
}
