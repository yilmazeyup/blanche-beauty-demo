import type { BlancheKey } from '@blanche/shared';
import { Platform } from 'react-native';

// The member app talks to Huidly, the program the studio works in (huidly.com/api/klant/blanche): Blanche's menu with
// its prices and opening hours (state/huidly.ts), client accounts (sign-in with a code by e-mail), appointment requests
// the studio confirms with an exact time, and gift card orders. The contract is docs/customer-api.md in the huidly
// repository; Blanche's website does the same calls (site/website/js/api.js), and every address lives here.

export const LIVE_API = 'https://huidly.com/api/klant/blanche';
const localApi = (port?: string) => `http://localhost:${port || 7071}/api/klant/blanche`;

const web = Platform.OS === 'web' && typeof window !== 'undefined';

/** The app itself runs on this computer (a dev server or a local copy of the site), never on a real address. */
const onThisComputer = () => web && ['localhost', '127.0.0.1', '[::1]', '::1'].includes(window.location?.hostname ?? '');

/**
 * `?api=local` (kept for the visit, as on the website; `?api=local:7072` for another port) points the app at a Huidly
 * running on this computer, but only where the app itself runs on this computer: on myblanche.nl and the demo address it
 * always talks to the real Huidly. A development build of the phone app takes the port from EXPO_PUBLIC_LOCAL_HUIDLY
 * ("7072"); a build for the stores never does.
 */
function pickBase(): string {
  const port = process.env.EXPO_PUBLIC_LOCAL_HUIDLY;
  if (__DEV__ && !web && port) return localApi(port);
  if (!onThisComputer()) return LIVE_API;
  try {
    const asked = new URLSearchParams(window.location?.search ?? '').get('api');
    if (asked) sessionStorage.setItem('blanche-api', asked);
    const local = /^local(?::(\d{2,5}))?$/.exec(sessionStorage.getItem('blanche-api') ?? '');
    return local ? localApi(local[1]) : LIVE_API;
  } catch {
    return LIVE_API;
  }
}

export const API_BASE = pickBase();
/** A local Huidly (HUIDLY_DEV=1) answers `auth/code` with the code itself, so testing needs no mail. */
export const API_IS_LOCAL = API_BASE !== LIVE_API;

// Who is signed in. On the web the token and the client live in localStorage under the website's own names: the site
// (/website/) and the app (/app/) share an address, so one sign-in counts for both.
// `pay`: the payment she is on her way with, only in the phone app (pay.ts).
export const KEYS = { token: 'blanche-token', me: 'blanche-me', pay: 'blanche-pay' } as const;

// ─── WHERE THE SIGN-IN LIVES ────────────────────────────────────────────────────────────────────────────────────────
// On the web: localStorage, under the website's own names (above). In the phone app: the phone's secure storage (the
// iOS Keychain, the Android Keystore) through expo-secure-store, read once at the start (loadDeviceStorage, before the
// first screen) and written on every change, so a client stays signed in when the app is closed. Until that package is
// installed (`npx expo install expo-secure-store`, which needs the owner's OK), the phone app keeps all of it in memory
// for as long as it runs, as before. The language and the moodboard (state/prefs.tsx) are kept the same way.
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
type SecureStoreModule = {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
};

/** expo-secure-store when it is installed; Metro leaves out a module that is missing when it is required inside a try. */
const secure: SecureStoreModule | null = (() => {
  if (web) return null;
  try {
    const mod = require('expo-secure-store') as Partial<SecureStoreModule> | undefined;
    return mod && typeof mod.getItemAsync === 'function' ? (mod as SecureStoreModule) : null;
  } catch {
    return null;
  }
})();

/** True where the sign-in survives closing the app: the web, or a phone app with secure storage. */
export const KEEPS_SIGN_IN = web || secure !== null;

/** Everything the phone app keeps between starts (secure storage takes letters, digits, ".", "-" and "_" in a key). */
const DEVICE_KEYS = ['blanche-token', 'blanche-me', 'blanche-lang', 'blanche-moodboard', 'blanche-pay'] as const;

const memory = new Map<string, string>();
const hasLocalStorage = web && typeof localStorage !== 'undefined';

/** The phone app reads what it kept from secure storage into memory, once, before the first screen draws. */
export async function loadDeviceStorage(): Promise<void> {
  if (!secure) return;
  await Promise.all(
    DEVICE_KEYS.map(async (key) => {
      try {
        const value = await secure.getItemAsync(key);
        if (value !== null && !memory.has(key)) memory.set(key, value);
      } catch {
        /* unreadable (e.g. after a restore on another phone): start without it */
      }
    }),
  );
}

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
    if (secure && (DEVICE_KEYS as readonly string[]).includes(key)) {
      void (value === null ? secure.deleteItemAsync(key) : secure.setItemAsync(key, value)).catch(() => {});
    }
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

export type Me = {
  id: string;
  email: string;
  name: string;
  phone: string;
  birthDate: string | null;
  locale: string;
  /** Blanche: whether she wants the mail when her set is due again (true unless she said no). */
  refillReminders?: boolean;
};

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
  /** How clients book online (Kliniek › Online boeken): whether, and until how many hours before, she may cancel. */
  booking?: { open?: boolean; cancel?: { allowed?: boolean; hoursBefore?: number } };
  /** Blanche Café: its own hours (0 = Sunday) and the drinks with their prices; `extra` is the extra espresso shot. */
  cafe?: {
    hours?: Record<string, { open: string; close: string } | null>;
    menu?: { id: string; name?: HuidlyText; price?: number; extra?: boolean }[];
  };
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
  /** `back`: paid online and not used yet, the last day ("YYYY-MM-DD") she can take the order back herself. */
  payment?: { method: 'in-clinic' | 'payment-request' | 'online'; status: 'open' | 'paid' | 'refunded'; back?: string };
  track?: string | null;
  /** The codes of its gift cards, once the order is paid (Huidly since 20 Dec 2026). */
  giftCodes?: GiftCode[];
  createdAt?: string;
  updatedAt?: string;
};

export type GiftCodeStatus = 'active' | 'used' | 'expired' | 'void';
/** A gift card's own code (8 digits): what it was worth, what is left on it and until when it can be used. */
export type GiftCode = { code: string; value: number; balance: number; expires: string; status: GiftCodeStatus; issued?: string; to?: string | null; orderNumber?: string };

// ─── Blanche Club (Huidly's customer routes club…, since 20 Dec 2026) ───────────────────────────────────────────────

export type ClubLevel = { id: string; name: string; from: number; perks: string[] };
export type ClubReward = { id: string; name: HuidlyText; points: number; treatments: string[] | null };
/** A deal the studio runs: its own price, an amount off or a percentage off, for some treatments, between two days. */
export type ClubDeal = {
  id: string;
  title: HuidlyText;
  text?: HuidlyText | null;
  treatments: string[];
  price: number | null;
  off: number | null;
  pct: number | null;
  from: string;
  until?: string | null;
  photo?: string | null;
};
export type PassType = { id: string; name: HuidlyText; text?: HuidlyText | null; treatments: string[]; visits: number; price: number; was: number | null; validMonths: number };
export type ClubProgram = {
  program: {
    pointsPerEuro: number;
    windowMonths: number;
    levels: ClubLevel[];
    rewards: ClubReward[];
    referral: { off: number; points: number };
    cafe: { card: number; pct: number };
  };
  deals: ClubDeal[];
  passes: PassType[];
  /** Missing at a Huidly from before 26 Dec 2026. */
  offer?: Offer;
};

// ─── Paying online and subscriptions (Huidly since 26 Dec 2026) ──────────────────────────────────────────────────────

/** How she pays: online through Stripe, on the studio's own account, or in the studio. */
export type PayHow = 'online' | 'studio';
/** A subscription on offer: these treatments every `every` months for `price`; `was`: the menu's price for them. */
export type SubPlan = {
  id: string;
  name: HuidlyText;
  text: HuidlyText | null;
  price: number;
  every: number;
  /** The fewest periods she takes (0 or 1: she can stop at any time). */
  min: number;
  was: number | null;
  treatments: string[];
  /** Everything it can be used for: the treatments, and the ones where she only pays the difference (nail art). */
  covers: string[];
};
/**
 * What can be bought online and how. `online`: passes, gift cards and periods are paid through Stripe; `repay`: a
 * collection that failed can be paid online, also while nothing new can; `subs`: null while the studio has
 * subscriptions off, else how they are paid, how many periods an unused treatment stays good (`carry`) and the plans.
 * `trial`: only the team sees it, to try it with a test key.
 */
export type Offer = { online: boolean; repay: boolean; trial: boolean; subs: { pay: PayHow; carry: number; min: number; plans: SubPlan[] } | null };

export type SubStatus = 'ordered' | 'active' | 'stopped' | 'ended' | 'cancelled';
export type PeriodStatus = 'due' | 'pending' | 'paid' | 'failed' | 'back' | 'refunded' | 'dropped';
/** One of her subscriptions, with what is there to use, what is to be paid and every payment so far. */
export type ClubSub = {
  id: string;
  number: string;
  plan: string;
  name: HuidlyText;
  treatments: string[];
  covers: string[];
  price: number;
  every: number;
  carry: number;
  pay: PayHow;
  status: SubStatus;
  orderedAt: string | null;
  start: string | null;
  /** The last day it runs, once she stopped it. */
  endsOn: string | null;
  withdrawn: boolean;
  /** Treatments she can still take, oldest first; `appointment` when it is booked. */
  open: { period: number; treatment: string; treatments: string[]; until: string; appointment: string | null; unpaid: boolean }[];
  /** A payment that did not go through, or (in the studio) the period that started. */
  toPay: { n: number; from: string; until: string; amount: number; status: PeriodStatus } | null;
  next: { on: string; amount: number } | null;
  /** Its last day if she stops today. */
  stopsOn: string | null;
  /** Within 14 days: until when she can take it back, and what she then gets back. */
  withdraw: { until: string; back: number } | null;
  periods: { n: number; from: string; until: string; amount: number; status: PeriodStatus; method: string | null; paidAt: string | null }[];
  test: boolean;
};
/** Where to go and pay: Stripe's page, and Huidly's id for the payment to ask how it went; without a page nothing is to be paid now. */
export type PayPage = { checkoutUrl?: string | null; payment?: string };
/** How a payment went, for the screen she comes back to (GET betaling/{id}, no sign-in). */
export type Payment = { kind: 'sub' | 'period' | 'pass' | 'order'; status: 'open' | 'pending' | 'paid' | 'failed' | 'canceled' | 'expired' | 'refunded'; amount: number; test: boolean };
export type PassStatus = 'ordered' | 'active' | 'used' | 'expired' | 'cancelled';
export type ClubPass = {
  id: string;
  number: string;
  type: string;
  name: HuidlyText;
  text?: HuidlyText | null;
  treatments: string[];
  visits: number;
  used: number;
  reserved: number;
  left: number;
  price: number;
  status: PassStatus;
  orderedAt: string | null;
  paidAt: string | null;
  validUntil: string | null;
  cancelledAt?: string | null;
  /** Paid online: until when she can give it back, and what she then gets back. */
  withdraw?: { until: string; back: number } | null;
};
export type ClubItemKind = 'reward' | 'deal' | 'code' | 'pass' | 'sub';
/** One Club item on a visit: a reward, a deal, a friend's code, a pass or her subscription. */
export type ClubItem = { kind: ClubItemKind; id: string; name: HuidlyText | null; points?: number; off?: number; price?: number; code?: string };
export type ClubChoice = ClubItem & { appointment: string; date: string | null; start: string | null; treatment: string | null; state: 'open' | 'done' | 'void' };
export type ClubHistory = { id: string; at: string; kind: 'visit' | 'reward' | 'friend' | 'adjust' | 'pass'; points: number; treatment?: string | null; name?: HuidlyText | string | null; reason?: string };
export type ClubCard = {
  member: { code: string; card: string; since: string | null };
  points: { balance: number; available: number; reserved: number; earned: number };
  level: ClubLevel & { next: { id: string; name: string; from: number; toGo: number } | null };
  history: ClubHistory[];
  choices: ClubChoice[];
  friends: { code: string; rewarded: number; came?: number; pending: number; canUse: boolean; off?: number; points?: number };
  passes: ClubPass[];
  cafe: { stamps: number; ready: number; card: number; pct: number; toGo?: number };
  moodboard: string[];
  /** Newest first (Huidly since 26 Dec 2026), and what she can buy online: the team sees that before clients do. */
  subs?: ClubSub[];
  offer?: Offer;
};
/** What may go on a visit: one of these, as the id (a reward, deal, pass or subscription) or the friend's code. */
export type ClubPick = Partial<Record<ClubItemKind, string>>;

export type OrderRequest = {
  items: { product: string; qty: number }[];
  giftCards: { id: string; qty: number; to?: string; message?: string }[];
  delivery: { method: 'pickup'; location: string } | { method: 'post'; address: Address };
  note?: string;
};

/**
 * How an order from the app is paid. After Stripe's page she comes back to the website's /betaald/ (Huidly knows its
 * address), which brings her to the app's own screen for it (app/(studio)/betaald.tsx). Only with a Huidly on this
 * computer the app names the page itself, which Huidly takes on a development machine alone: its own screen in a
 * browser, or the website EXPO_PUBLIC_LOCAL_SITE ("http://localhost:8188/website") for a development build on a phone.
 */
const localBack = !API_IS_LOCAL ? null : web ? `${window.location.origin}${window.location.pathname.startsWith('/app/') ? '/app' : ''}/betaald` : process.env.EXPO_PUBLIC_LOCAL_SITE ? `${process.env.EXPO_PUBLIC_LOCAL_SITE}/betaald/` : null;
const paying = (pay: PayHow) => ({ pay, channel: 'app' as const, ...(localBack ? { back: localBack } : {}) });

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
    /** One Club item for the visit (Huidly's Club): Huidly checks it and keeps it on the appointment. */
    club?: ClubPick;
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
  // Paid online (`pay`): the answer has Stripe's page to go to; Huidly mails her once it is paid.
  placeOrder: (o: OrderRequest, pay: PayHow = 'studio') => call<{ order: RemoteOrder } & PayPage>('POST', 'orders', { ...o, ...paying(pay) }),
  payOrder: (id: string) => call<PayPage>('POST', `orders/${encodeURIComponent(id)}/pay`, paying('online')),
  withdrawOrder: (id: string) => call<{ order: RemoteOrder }>('POST', `orders/${encodeURIComponent(id)}/withdraw`, {}),
  cancelOrder: (id: string) => call<{ order: RemoteOrder }>('POST', `orders/${encodeURIComponent(id)}/cancel`, {}),
  // Her gift cards' codes and balances (the cards of her own orders, once paid).
  giftCodes: () => call<{ giftCards: GiftCode[] }>('GET', 'me/gift-cards'),
  // Blanche Club: the rules (no sign-in), her card, an item for a visit, passes and her saved looks.
  clubProgram: () => call<ClubProgram>('GET', 'club/program'),
  club: () => call<ClubCard>('GET', 'club'),
  clubCheck: (visit: { treatment: string; date: string } & ClubPick) => call<{ item: ClubItem }>('POST', 'club/check', visit),
  clubChoose: (appointment: string, pick: ClubPick | null) =>
    call<{ choice: ClubChoice | null; points: ClubCard['points'] }>('POST', 'club/choose', pick ? { appointment, ...pick } : { appointment, none: true }),
  orderPass: (type: string, pay: PayHow = 'studio') => call<{ pass: ClubPass } & PayPage>('POST', 'club/passes', { type, ...paying(pay) }),
  payPass: (id: string) => call<PayPage>('POST', `club/passes/${encodeURIComponent(id)}/pay`, paying('online')),
  cancelPass: (id: string) => call<{ pass: ClubPass }>('POST', `club/passes/${encodeURIComponent(id)}/cancel`, {}),
  withdrawPass: (id: string) => call<{ pass: ClubPass; back: number }>('POST', `club/passes/${encodeURIComponent(id)}/withdraw`, {}),
  // Subscriptions: taken here (she ticked the terms), collected from her account or paid in the studio; paid by hand
  // when a collection failed; stopped, gone on with after all, or taken back within 14 days, all by herself.
  takeSub: (plan: string, pay: PayHow) => call<{ sub: ClubSub } & PayPage>('POST', 'club/subs', { plan, agree: true, ...paying(pay) }),
  paySub: (id: string) => call<PayPage>('POST', `club/subs/${encodeURIComponent(id)}/pay`, paying('online')),
  cancelSub: (id: string) => call<{ sub: ClubSub }>('POST', `club/subs/${encodeURIComponent(id)}/cancel`, {}),
  stopSub: (id: string) => call<{ sub: ClubSub }>('POST', `club/subs/${encodeURIComponent(id)}/stop`, {}),
  resumeSub: (id: string) => call<{ sub: ClubSub }>('POST', `club/subs/${encodeURIComponent(id)}/resume`, {}),
  withdrawSub: (id: string) => call<{ sub: ClubSub; back: number }>('POST', `club/subs/${encodeURIComponent(id)}/withdraw`, {}),
  payment: (id: string) => call<{ payment: Payment }>('GET', `betaling/${encodeURIComponent(id)}`, undefined, true),
  clubMoodboard: (looks: string[]) => call<{ moodboard: string[] }>('POST', 'club/moodboard', { looks }),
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
  'points-short': 'err.pointsShort',
  'not-for-treatment': 'err.notForTreatment',
  'deal-ended': 'err.dealEnded',
  'deal-unknown': 'err.dealEnded',
  'reward-unknown': 'err.clubItem',
  'pass-unknown': 'err.clubItem',
  'item-missing': 'err.clubItem',
  'one-item': 'err.clubItem',
  'code-unknown': 'err.codeUnknown',
  'code-own': 'err.codeOwn',
  'code-not-new': 'err.codeNotNew',
  'pass-not-active': 'err.passNotActive',
  'pass-empty': 'err.passEmpty',
  'pass-expired': 'err.passExpired',
  'payment-offline': 'err.payOffline',
  'payment-off': 'err.payOff',
  'payment-changed': 'err.payChanged',
  'nothing-to-pay': 'err.nothingToPay',
  'giftcard-used': 'err.giftUsed',
  'agree-missing': 'err.agree',
  'subs-off': 'err.subsOff',
  'plan-unknown': 'err.subsOff',
  'sub-exists': 'err.subExists',
  'sub-unknown': 'err.subNotActive',
  'sub-not-active': 'err.subNotActive',
  'sub-ended': 'err.subEnded',
  'sub-used': 'err.subUsed',
  'sub-unpaid': 'err.subUnpaid',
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
