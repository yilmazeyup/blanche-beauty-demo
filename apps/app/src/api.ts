import type { BlancheKey } from '@blanche/shared';
import { Platform } from 'react-native';

// The member app talks to Huidly, the program the studio works in (huidly.com/api/klant/blanche): Blanche's menu with
// its prices and opening hours (state/huidly.ts), client accounts (sign-in with a code by e-mail), appointment requests
// the studio confirms with an exact time, and gift card orders. The contract is docs/customer-api.md in the huidly
// repository; Blanche's website does the same calls (site/website/js/api.js), and every address lives here.

export const LIVE_API = 'https://huidly.com/api/klant/blanche';
export const LOCAL_API = 'http://localhost:7071/api/klant/blanche';

const web = Platform.OS === 'web' && typeof window !== 'undefined';

/** On the web, `?api=local` (kept for the visit, as on the website) points the app at a Huidly running on this computer. */
function pickBase(): string {
  if (!web) return LIVE_API;
  try {
    const asked = new URLSearchParams(window.location?.search ?? '').get('api');
    if (asked) sessionStorage.setItem('blanche-api', asked);
    return sessionStorage.getItem('blanche-api') === 'local' ? LOCAL_API : LIVE_API;
  } catch {
    return LIVE_API;
  }
}

export const API_BASE = pickBase();
/** A local Huidly (HUIDLY_DEV=1) answers `auth/code` with the code itself, so testing needs no mail. */
export const API_IS_LOCAL = API_BASE === LOCAL_API;

// Who is signed in. On the web the token and the client live in localStorage under the website's own names: the site
// (/website/) and the app (/app/) share an address, so one sign-in counts for both.
export const KEYS = { token: 'blanche-token', me: 'blanche-me' } as const;

// ─── NATIVE STORAGE ──────────────────────────────────────────────────────────────────────────────────────────────────
// On a phone the token is kept in memory only, so the app forgets the sign-in when it is closed. The contract asks for
// secure storage there, but expo-secure-store is not installed and adding it needs the owner's OK. Once it is in,
// read and write KEYS.token and KEYS.me through SecureStore in `storage` below (and nowhere else).
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const memory = new Map<string, string>();
const hasLocalStorage = web && typeof localStorage !== 'undefined';

export const storage = {
  get(key: string): string | null {
    if (!hasLocalStorage) return memory.get(key) ?? null;
    try {
      return localStorage.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  },
  set(key: string, value: string | null) {
    if (value === null) memory.delete(key);
    else memory.set(key, value);
    if (!hasLocalStorage) return;
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      /* private mode: memory only */
    }
  },
  getJson<T>(key: string): T | null {
    const raw = this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  setJson(key: string, value: unknown) {
    this.set(key, value == null ? null : JSON.stringify(value));
  },
};

/** Calls fn when the website or another tab signs in or out on this address (web only). */
export function onStorage(fn: (key: string) => void): () => void {
  if (!hasLocalStorage) return () => {};
  const handler = (e: StorageEvent) => {
    if (e.key) fn(e.key);
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

export const token = {
  get: () => storage.get(KEYS.token),
  set: (value: string | null) => storage.set(KEYS.token, value),
};

// ─── What Huidly sends ───────────────────────────────────────────────────────────────────────────────────────────────

/** Texts in several languages (`nl en ar fr de it es tr`); Dutch is always filled. */
export type HuidlyText = Partial<Record<string, string>>;

export type Me = { id: string; email: string; name: string; phone: string; birthDate: string | null; locale: string };

export type DayPart = 'morning' | 'afternoon' | 'evening';
export const DAY_PARTS: DayPart[] = ['morning', 'afternoon', 'evening'];

export type Specialist = { id: string; name: string; locationId: string; categories: string[] };

export type Catalog = {
  business?: { slug: string; name: string; phone?: string; email?: string; kvk?: string; instagram?: string; inside?: string };
  locations?: {
    id: string;
    city?: string;
    address?: string;
    phone?: string;
    inside?: string;
    hours?: Record<string, { open: string; close: string } | null>;
  }[];
  categories?: { id: string; name?: HuidlyText }[];
  treatments?: {
    id: string;
    category?: string;
    name?: HuidlyText;
    description?: HuidlyText;
    minutes?: number;
    priceFrom?: number;
    locations?: string[];
    lasts?: HuidlyText;
    addOns?: string[];
    refillDays?: number | null;
    popular?: boolean;
    fresh?: boolean;
    /** Level 3 nail art: "from" this price up to `priceTo`, 95 to 100 minutes. */
    priceTo?: number;
    minutesFrom?: number;
    /** What booking asks for it: shape, length, colour, look, photos. */
    options?: string[];
  }[];
  /** Nail art and taking off an old set: booked on top of a BIAB treatment, never on their own. */
  addOns?: { id: string; name?: HuidlyText; price?: number; minutes?: number; from?: boolean }[];
  specialists?: Specialist[];
  dayParts?: { id: DayPart; from: string; to: string }[];
  delivery?: { fee: number; days: number; countries: string[] };
};

/**
 * A day that can be booked: its parts, and (for a studio that books at once, as Blanche does since 3 Dec 2026) the free
 * start times per part, every quarter of an hour, for the whole visit.
 */
export type AvailableDay = { date: string; parts: DayPart[]; times?: Partial<Record<DayPart, string[]>> };
export type Availability = {
  days: AvailableDay[];
  /** Days the studio is open but nothing is left: there she can join the waiting list. */
  full?: string[];
  /** True: a picked time is confirmed at once. False or missing: a request the studio confirms with a time. */
  instant?: boolean;
  /** How long the visit takes, with the extras asked for. */
  minutes?: number;
  closed?: boolean;
};

export type WaitStatus = 'waiting' | 'offered' | 'done' | 'removed';
/**
 * Her place on the waiting list: one day (`kind: 'day'`, with the parts she ticked, all three when none) or every week
 * on chosen weekdays and parts (`kind: 'weekly'`, 0 = Sunday). `offer` once the studio mailed her a time.
 */
export type WaitEntry = {
  id: string;
  status: WaitStatus;
  treatment: string;
  treatmentName?: HuidlyText | null;
  location: string;
  specialist?: string | null;
  kind: 'day' | 'weekly';
  date: string | null;
  days: number[];
  parts: DayPart[];
  offer: { start: string; at?: string | null } | null;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
};
export type WaitRequest = {
  treatment: string;
  location: string;
  kind: 'day' | 'weekly';
  date?: string;
  days?: number[];
  parts: DayPart[];
  specialist?: string;
  note?: string;
};

export type GiftCardOffer = { id: string; price: number; value: number; name?: HuidlyText };
/** An amount of the client's own, in whole euros: ordered as `cadeaubon-<euros>` and worth what it costs. */
export type GiftRange = { min: number; max: number };

export type AppointmentStatus = 'requested' | 'confirmed' | 'cancelled';
export type RemoteAppointment = {
  id: string;
  status: AppointmentStatus;
  treatment: string;
  treatmentName?: HuidlyText;
  location: string;
  specialist?: string | null;
  date: string;
  part: DayPart;
  note?: string;
  /** Set once the studio confirmed: the exact time, which may differ from what was asked. */
  start?: string | null;
  minutes?: number | null;
  /** What the studio wrote with its answer. */
  message?: string | null;
  cancelledBy?: string | null;
  /** What she chose so the studio can prepare (Huidly since 8 Dec 2026): her nail art designs, shape, length, a drink
   * from the café ready when she comes in, and how many photos of her nails came with it. */
  nailArt?: string[];
  shape?: string | null;
  length?: string | null;
  coffee?: string | null;
  photos?: number;
  createdAt?: string;
  updatedAt?: string;
};

export type OrderStatus = 'new' | 'ready' | 'shipped' | 'done' | 'cancelled';
export type Address = { name: string; street: string; postcode: string; city: string; country: string };
export type RemoteOrder = {
  id: string;
  number?: string;
  status: OrderStatus;
  channel?: string;
  items?: { product: string; name?: HuidlyText; qty: number; price: number; total: number }[];
  giftCards?: { id: string; qty: number; price: number; value: number; to?: string; message?: string }[];
  delivery?: { method: 'pickup'; location?: string } | { method: 'post'; address?: Address };
  subtotal?: number;
  shipping?: number;
  total?: number;
  payment?: { method: 'in-clinic' | 'payment-request'; status: 'open' | 'paid' };
  track?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type OrderRequest = {
  items: { product: string; qty: number }[];
  giftCards: { id: string; qty: number; to?: string; message?: string }[];
  delivery: { method: 'pickup'; location: string } | { method: 'post'; address: Address };
  channel: 'app';
  note?: string;
};

export class ApiError extends Error {
  status: number;
  code: string;
  body: { error?: string; products?: string[] } | null;
  constructor(status: number, body: { error?: string } | null) {
    const code = body?.error || (status === 0 ? 'offline' : `http-${status}`);
    super(code);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Any failure as an ApiError, so screens can show one calm sentence for it. */
export const asApiError = (e: unknown) => (e instanceof ApiError ? e : new ApiError(0, { error: 'offline' }));

const signedOutHooks = new Set<() => void>();
/** Runs fn when Huidly says the token is no longer valid (401), after the token was cleared. */
export function onSignedOut(fn: () => void) {
  signedOutHooks.add(fn);
  return () => {
    signedOutHooks.delete(fn);
  };
}

/** `fresh`: past the browser's cache (Huidly lets it keep free times for a minute), e.g. right after a time was taken. */
async function call<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, payload?: unknown, fresh = false): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (payload !== undefined) headers['Content-Type'] = 'application/json';
  const t = token.get();
  if (t) headers.Authorization = `Bearer ${t}`;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/${path}`, {
      method,
      headers,
      body: payload === undefined ? undefined : JSON.stringify(payload),
      credentials: 'omit',
      ...(fresh ? { cache: 'reload' as const } : {}),
    });
  } catch {
    throw new ApiError(0, { error: 'offline' });
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* an empty answer */
  }
  if (!res.ok) {
    const err = new ApiError(res.status, (body as { error?: string } | null) ?? null);
    // A missing business or an API that is down reads as "not reachable right now".
    if (res.status === 404 && err.code === 'business-unknown') err.code = 'offline';
    if (res.status >= 500 && err.code.startsWith('http-')) err.code = 'offline';
    // The token ran out or was ended elsewhere: forget it, and who it was.
    if (res.status === 401 && t) {
      token.set(null);
      storage.set(KEYS.me, null);
      signedOutHooks.forEach((fn) => fn());
    }
    throw err;
  }
  return body as T;
}

const query = (params: Record<string, string | undefined>) =>
  Object.entries(params)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v as string)}`)
    .join('&');

export const api = {
  // Signing up and in: one flow for both.
  requestCode: (email: string, locale: string) => call<{ ok: true; devCode?: string }>('POST', 'auth/code', { email, locale }),
  signIn: (email: string, code: string) => call<{ token: string; expiresAt: string; isNew: boolean; me: Me }>('POST', 'auth/token', { email, code }),
  logout: () => call<{ ok: true }>('POST', 'auth/logout', {}).catch(() => null),
  me: () => call<{ me: Me }>('GET', 'me'),
  updateMe: (fields: Partial<Pick<Me, 'name' | 'phone' | 'birthDate' | 'locale'>>) => call<{ me: Me }>('PATCH', 'me', fields),
  deleteMe: () => call<{ ok: true }>('DELETE', 'me'),
  // What the studio offers (no sign-in needed).
  catalog: () => call<Catalog>('GET', 'catalog'),
  // `specialist`: only the days that one works (Hawin or Kinga), when the client chose who. `extras` (ids, "a,b") make
  // the visit longer, so the free times fit it.
  availability: (p: { treatment: string; location: string; from: string; to: string; specialist?: string; extras?: string }, fresh = false) =>
    call<Availability>('GET', `availability?${query(p)}`, undefined, fresh),
  // `custom`: the range for an amount of the client's own, where the studio sells those (Blanche: € 10 to € 150).
  giftCards: () => call<{ giftCards: GiftCardOffer[]; custom?: GiftRange | null }>('GET', 'gift-cards'),
  // Appointments: booked at once for a free time (`start`, "HH:MM", with the `extras`), or requests the studio
  // confirms with an exact time.
  appointments: () => call<{ appointments: RemoteAppointment[] }>('GET', 'appointments'),
  // `channel` tells the studio the request came from the app (Huidly stores it; the website sends nothing, which is "site").
  requestAppointment: (a: {
    treatment: string;
    location: string;
    date: string;
    part: DayPart;
    start?: string;
    extras?: string[];
    specialist?: string;
    note?: string;
    art?: string[];
    shape?: string;
    length?: string;
    coffee?: string;
  }) => call<{ appointment: RemoteAppointment }>('POST', 'appointments', { ...a, channel: 'app' }),
  /** A photo of her nails for a booked appointment (a JPEG Blob, the web build); only the studio sees it, 30 days long. */
  appointmentPhoto: async (id: string, photo: Blob) => {
    const headers: Record<string, string> = { Accept: 'application/json', 'Content-Type': photo.type || 'image/jpeg' };
    const t = token.get();
    if (t) headers.Authorization = `Bearer ${t}`;
    let res: Response;
    try {
      res = await fetch(`${API_BASE}/appointments/${encodeURIComponent(id)}/photos`, { method: 'POST', headers, body: photo, credentials: 'omit' });
    } catch {
      throw new ApiError(0, { error: 'offline' });
    }
    const body = (await res.json().catch(() => null)) as { photos?: number; error?: string } | null;
    if (!res.ok) throw new ApiError(res.status, body);
    return body;
  },
  cancelAppointment: (id: string) => call<{ appointment: RemoteAppointment }>('POST', `appointments/${encodeURIComponent(id)}/cancel`, {}),
  // The waiting list: a full day, or a moment that suits her better; the studio mails her when a time comes free.
  waitlist: () => call<{ waitlist: WaitEntry[] }>('GET', 'waitlist'),
  joinWaitlist: (w: WaitRequest) => call<{ entry: WaitEntry }>('POST', 'waitlist', { ...w, channel: 'app' }),
  leaveWaitlist: (id: string) => call<{ entry: WaitEntry }>('POST', `waitlist/${encodeURIComponent(id)}/leave`, {}),
  // Orders: gift cards, picked up and paid at the studio, or posted after a payment request.
  orders: () => call<{ orders: RemoteOrder[] }>('GET', 'orders'),
  placeOrder: (o: OrderRequest) => call<{ order: RemoteOrder }>('POST', 'orders', o),
  cancelOrder: (id: string) => call<{ order: RemoteOrder }>('POST', `orders/${encodeURIComponent(id)}/cancel`, {}),
};

/** The sentence for each error Huidly can give, as on the website; anything else gets the general one. */
export const ERROR_KEY: Record<string, BlancheKey> = {
  'email-invalid': 'err.email',
  'code-wrong': 'err.code',
  'code-expired': 'err.codeExpired',
  'too-many': 'err.tooMany',
  'name-invalid': 'err.name',
  'phone-invalid': 'err.phone',
  'date-invalid': 'err.date',
  'too-late': 'err.tooLate',
  'address-invalid': 'err.address',
  'signin-needed': 'err.signIn',
  'slot-taken': 'err.slotTaken',
  'time-needed': 'err.timeNeeded',
  'days-needed': 'err.daysNeeded',
  'parts-needed': 'err.partsNeeded',
  offline: 'err.offline',
};

export const PART_KEY: Record<DayPart, BlancheKey> = { morning: 'book.morning', afternoon: 'book.afternoon', evening: 'book.evening' };
export const STATUS_KEY: Record<AppointmentStatus, BlancheKey> = {
  requested: 'status.requested',
  confirmed: 'status.confirmed',
  cancelled: 'status.cancelled',
};

/** YYYY-MM-DD in the device's own calendar. */
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** A Huidly day as a Date at noon, so it never slips to the day before in another time zone. */
export const dayOf = (iso: string) => new Date(`${iso}T12:00:00`);

/**
 * A confirmed time as the studio's own clock reads it: "2026-12-04T14:30:00+01:00" is 14:30 on 4 December, also on a
 * phone set to another time zone (a countdown uses the real moment instead).
 */
export const studioTime = (start: string) => /T(\d{2}:\d{2})/.exec(start)?.[1] ?? '';
/** The part of the day a start time ("14:30") falls in, as Huidly names it. */
export const partAt = (time: string): DayPart => {
  const m = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  return m < 12 * 60 ? 'morning' : m < 17 * 60 ? 'afternoon' : 'evening';
};
export const studioDay = (start: string) => dayOf(start.slice(0, 10));
