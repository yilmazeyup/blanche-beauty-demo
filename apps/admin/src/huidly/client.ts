import { useSyncExternalStore } from 'react';

// Blanche's own admin and Huidly. Huidly (huidly.com) is where Blanche's online requests for an appointment and its gift
// card orders come in, from Blanche's website and app (docs/customer-api.md in the huidly repo). Blanche's data is not in
// Huidly's own program (Kliniek) yet, so the studio answers its requests here. The team connects this admin once per
// browser with an e-mail code, which gives a team token for 14 days; it only opens the routes under …/blanche/beheer/.
// The same way as Pure Clinics' own admin (pure-ivy apps/admin/src/huidly/client.ts).

const LIVE = 'https://huidly.com/api/klant/blanche';
const LOCAL = 'http://localhost:7071/api/klant/blanche';

/** huidly.com; ?api=local (kept for the visit, under the same key as Blanche's website) uses a Huidly on this computer. */
function pickBase(): string {
  try {
    const asked = new URLSearchParams(window.location.search).get('api');
    if (asked) window.sessionStorage.setItem('blanche-api', asked);
    return window.sessionStorage.getItem('blanche-api') === 'local' ? LOCAL : LIVE;
  } catch {
    return LIVE;
  }
}

export const BASE = pickBase();
const KEY = 'blanche-team';

/**
 * Inside another page, as on the demo site's start page that previews this panel, the panel stays the demo: no
 * connection is used there and the connect button is not shown, so no real client shows up in a preview.
 */
export const EMBEDDED = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

export type Team = { name: string; email: string; role: 'admin' | 'staff' };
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

/** Called whenever the connection starts or ends. */
export function onTeam(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const currentTeam = () => current?.team ?? null;

/** Who of Blanche's team is connected to Huidly in this browser, or null. */
export const useHuidlyTeam = () => useSyncExternalStore(onTeam, currentTeam);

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

/** What the studio offers, as Huidly has it (no token needed). */
export const publicCall = <T>(path: string) => send<T>(path, { method: 'GET' });

/** Step one: Huidly mails a six-digit code to the address (a local Huidly answers with it instead: `devCode`). */
export const askCode = (email: string, locale: string) => send<{ ok: true; devCode?: string }>('/auth/code', jsonInit('POST', { email, locale }));

/** Step two: the code gives team access, if the address belongs to Blanche's team on Huidly (`403 not-team` otherwise). */
export async function connect(email: string, code: string): Promise<Team> {
  const got = await send<{ token: string; expiresAt: string; team: Team }>('/auth/token', jsonInit('POST', { email, code, team: true }));
  keep({ token: got.token, expiresAt: got.expiresAt, team: got.team, api: BASE });
  return got.team;
}

/** Ends the team token on Huidly too, then forgets it here. */
export async function disconnect() {
  const token = current?.token;
  keep(null);
  if (token) await send('/auth/logout', jsonInit('POST', {}), token).catch(() => undefined);
}
