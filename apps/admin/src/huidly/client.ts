import { useSyncExternalStore } from 'react';

// Blanche's own admin and Huidly. Huidly (huidly.com) holds everything the studio's panel shows: the appointments booked
// on Blanche's website and app and those the studio places itself, the waiting list, the gift card orders, the schedule
// and the catalogue (docs/customer-api.md in the huidly repo). Nothing shows before signing in (go-live, 20 Dec 2026):
// the team signs in once per browser with an e-mail code, which gives a team token for 14 days; it only opens the
// routes under …/blanche/beheer/. Who is signed in (`beheer/me`) also says her role, whether she works at the front desk
// and her clinic, which decide what the panel shows (amounts only for an admin or the front desk).

const LIVE = 'https://huidly.com/api/klant/blanche';
const localBase = (port: string) => `http://localhost:${port}/api/klant/blanche`;

/** Whether this page runs on this computer (the dev server or a local preview of the build). */
const ON_THIS_COMPUTER = (() => {
  try {
    return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(window.location.hostname);
  } catch {
    return false;
  }
})();

/**
 * huidly.com. Only on this computer, `?api=local` (kept for the visit, under the same key as Blanche's website) uses a
 * Huidly on this computer at port 7071, `?api=local:7072` at another port; anywhere else the panel always talks to
 * huidly.com.
 */
function pickBase(): string {
  if (!ON_THIS_COMPUTER) return LIVE;
  try {
    const asked = new URLSearchParams(window.location.search).get('api');
    if (asked) window.sessionStorage.setItem('blanche-api', asked);
    const local = /^local(?::(\d{2,5}))?$/.exec(window.sessionStorage.getItem('blanche-api') ?? '');
    return local ? localBase(local[1] ?? '7071') : LIVE;
  } catch {
    return LIVE;
  }
}

export const BASE = pickBase();
/** Whether the panel talks to a Huidly on this computer (it mails nothing; the sign-in code comes back in the answer). */
export const LOCAL = BASE !== LIVE;
const KEY = 'blanche-team';

/**
 * Inside another page (an iframe, as on the demo site's start page) the panel loads nothing and asks nobody to sign in:
 * it says to open it in its own window, so no client's data ever shows up inside someone else's page.
 */
export const EMBEDDED = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

/**
 * Who is signed in, as Huidly has it: `role` admin or staff; `desk` when a team member works at the front desk (she
 * takes the money there, so she sees amounts); `locationId` her clinic (empty when not set). Older sign-ins in this
 * browser have no `desk`/`locationId` until `beheer/me` has been read.
 */
export type Team = { name: string; email: string; role: 'admin' | 'staff'; desk?: boolean; locationId?: string };
/** The connection as this browser keeps it; `api` is the Huidly it belongs to, so a local token never goes live. */
type Stored = { token: string; expiresAt: string; team: Team; api: string };

/** What Huidly answered when it said no: the status and its short code (signin-needed, not-team, code-wrong…). */
export class HuidlyError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    /** The whole answer, for errors that say more (a time that clashes lists what is in the way). */
    readonly detail: Record<string, unknown> = {},
  ) {
    super(code);
  }
}

// ── The connection, kept in this browser ─────────────────────────────────

const listeners = new Set<() => void>();
let current: Stored | null = read();

function read(): Stored | null {
  if (EMBEDDED) return null;
  try {
    const stored = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Stored | null;
    return stored && stored.api === BASE && Date.parse(stored.expiresAt) > Date.now() ? stored : null;
  } catch {
    return null;
  }
}

function keep(next: Stored | null) {
  current = next;
  try {
    if (next) window.localStorage.setItem(KEY, JSON.stringify(next));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Without storage the connection lasts until the page is reloaded.
  }
  listeners.forEach((l) => l());
}

/** Called whenever the connection starts or ends, and when what Huidly says about the signed-in person changes. */
export function onTeam(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const currentTeam = () => current?.team ?? null;

/** Who of Blanche's team is signed in in this browser, or null. */
export const useHuidlyTeam = () => useSyncExternalStore(onTeam, currentTeam);

/**
 * Whether someone sees money on a single item (an order's total, a gift card's value, a visit's price to charge): an
 * admin, or the front desk, who takes the money. Huidly leaves amounts out for everyone else.
 */
export const seesMoney = (team: Team | null) => Boolean(team && (team.role === 'admin' || team.desk));
/** Whether someone sees what came in over a day or a week (revenue), and the settings: the admins only. */
export const isAdmin = (team: Team | null) => team?.role === 'admin';

// ── Calls ─────────────────────────────────────────────────────────────────

async function send<T>(path: string, init: RequestInit, token?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      headers: { ...(init.headers ?? {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  } catch {
    throw new HuidlyError(0, 'offline');
  }
  if (!res.ok) {
    const detail = await res
      .json()
      .then((b: unknown) => (b && typeof b === 'object' ? (b as Record<string, unknown>) : {}))
      .catch(() => ({}) as Record<string, unknown>);
    const code = typeof detail.error === 'string' ? detail.error : '';
    throw new HuidlyError(res.status, code || `http-${res.status}`, detail);
  }
  return (await res.json()) as T;
}

export const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

/** A call for the team. When Huidly no longer knows the token, the connection is dropped and the panel asks again. */
export async function teamCall<T>(path: string, init: RequestInit = {}): Promise<T> {
  const stored = current;
  if (!stored) throw new HuidlyError(401, 'signin-needed');
  try {
    return await send<T>(`/beheer${path}`, init, stored.token);
  } catch (error) {
    if (error instanceof HuidlyError && error.status === 401 && current === stored) keep(null);
    throw error;
  }
}

/** A file for the team (a booking's photo): fetched with the team token, as a blob. */
export async function teamBlob(path: string): Promise<Blob> {
  const stored = current;
  if (!stored) throw new HuidlyError(401, 'signin-needed');
  let res: Response;
  try {
    res = await fetch(`${BASE}/beheer${path}`, { mode: 'cors', credentials: 'omit', cache: 'no-store', headers: { Authorization: `Bearer ${stored.token}` } });
  } catch {
    throw new HuidlyError(0, 'offline');
  }
  if (!res.ok) throw new HuidlyError(res.status, `http-${res.status}`);
  return res.blob();
}

/** What the studio offers, as Huidly has it (no token needed; the panel reads it only once someone is signed in). */
export const publicCall = <T>(path: string) => send<T>(path, { method: 'GET' });

/** Step one: Huidly mails a six-digit code to the address (a local Huidly answers with it instead: `devCode`). */
export const askCode = (email: string, locale: string) => send<{ ok: true; devCode?: string }>('/auth/code', jsonInit('POST', { email, locale }));

/** Step two: the code gives team access, if the address belongs to Blanche's team on Huidly (`403 not-team` otherwise). */
export async function connect(email: string, code: string): Promise<Team> {
  const got = await send<{ token: string; expiresAt: string; team: Team }>('/auth/token', jsonInit('POST', { email, code, team: true }));
  keep({ token: got.token, expiresAt: got.expiresAt, team: got.team, api: BASE });
  return got.team;
}

const sameTeam = (a: Team, b: Team) => a.name === b.name && a.email === b.email && a.role === b.role && Boolean(a.desk) === Boolean(b.desk) && (a.locationId ?? '') === (b.locationId ?? '');

/**
 * Reads who is signed in from Huidly again (`beheer/me`): her role, front desk and clinic as they are now (an admin may
 * have changed them), and whether the token still works (a 401 signs out here too). Called when the panel opens.
 */
export async function refreshTeam(): Promise<void> {
  const stored = current;
  if (!stored) return;
  try {
    const { team } = await send<{ team: Team }>('/beheer/me', { method: 'GET' }, stored.token);
    if (current === stored && !sameTeam(team, stored.team)) keep({ ...stored, team });
  } catch (error) {
    if (error instanceof HuidlyError && error.status === 401 && current === stored) keep(null);
  }
}

/** Ends the team token on Huidly too, then forgets it here. */
export async function disconnect() {
  const token = current?.token;
  keep(null);
  if (token) await send('/auth/logout', jsonInit('POST', {}), token).catch(() => undefined);
}
