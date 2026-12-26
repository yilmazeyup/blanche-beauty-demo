// Blanche's website talks to Huidly, the program the studio works in: client accounts (sign-in with a code by e-mail),
// appointments booked at once, the waiting list and gift card orders. The contract is docs/customer-api.md in the huidly
// repository; every address lives here. ?api=local (kept for the visit; ?api=local:7072 for another port) points at a
// Huidly running on this computer, and only when the site itself runs on this computer: on myblanche.nl it is always
// Huidly itself.

const LIVE = 'https://huidly.com/api/klant/blanche';
const LOCAL = (port) => `http://localhost:${port || 7071}/api/klant/blanche`;
const onThisComputer = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const pick = () => {
  if (!onThisComputer()) return LIVE;
  try {
    const asked = new URLSearchParams(location.search).get('api');
    if (asked) sessionStorage.setItem('blanche-api', asked);
    const local = /^local(?::(\d{2,5}))?$/.exec(sessionStorage.getItem('blanche-api') ?? '');
    return local ? LOCAL(local[1]) : LIVE;
  } catch {
    return LIVE;
  }
};
export const API = { base: pick() };

// The same names as the member app on this address (/app/), so a sign-in on the site counts there too.
const TOKEN_KEY = 'blanche-token';
export const token = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(v) {
    try {
      if (v) localStorage.setItem(TOKEN_KEY, v);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* private mode */
    }
  },
};

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `http-${status}`);
    this.status = status;
    this.code = body?.error || `http-${status}`;
    this.body = body;
  }
}

async function call(method, path, payload) {
  const headers = { Accept: 'application/json' };
  if (payload !== undefined) headers['Content-Type'] = 'application/json';
  const t = token.get();
  if (t) headers.Authorization = `Bearer ${t}`;
  let res;
  try {
    res = await fetch(`${API.base}/${path}`, {
      method,
      headers,
      body: payload === undefined ? undefined : JSON.stringify(payload),
      mode: 'cors',
      credentials: 'omit',
    });
  } catch {
    throw new ApiError(0, { error: 'offline' });
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* empty answer */
  }
  if (!res.ok) {
    if (res.status === 401) token.set(null);
    throw new ApiError(res.status, body);
  }
  return body;
}

/** A file as the raw body (a photo), with the same sign-in and errors as call(). */
async function upload(path, blob) {
  const headers = { Accept: 'application/json', 'Content-Type': blob.type || 'image/jpeg' };
  const t = token.get();
  if (t) headers.Authorization = `Bearer ${t}`;
  let res;
  try {
    res = await fetch(`${API.base}/${path}`, { method: 'POST', headers, body: blob, mode: 'cors', credentials: 'omit' });
  } catch {
    throw new ApiError(0, { error: 'offline' });
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* empty answer */
  }
  if (!res.ok) {
    if (res.status === 401) token.set(null);
    throw new ApiError(res.status, body);
  }
  return body;
}

/**
 * How an order is paid: online (Mollie's page, at the studio's own account) or in the studio. On this computer Huidly
 * sends her back to this site's own /betaald/ page; on myblanche.nl it knows the address itself.
 */
const paying = (pay) => ({ pay, channel: 'site', ...(onThisComputer() ? { back: new URL('../betaald/', import.meta.url).href } : {}) });

const q = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v != null && v !== '')).toString();

export const api = {
  // Signing up and in
  requestCode: (email, locale) => call('POST', 'auth/code', { email, locale }),
  signIn: (email, code, name) => call('POST', 'auth/token', { email, code, ...(name ? { name } : {}) }),
  logout: () => call('POST', 'auth/logout', {}).catch(() => null),
  me: () => call('GET', 'me'),
  updateMe: (fields) => call('PATCH', 'me', fields),
  deleteMe: () => call('DELETE', 'me'),
  // What the studio offers
  catalog: () => call('GET', 'catalog'),
  availability: (p) => call('GET', `availability?${q(p)}`),
  giftCards: () => call('GET', 'gift-cards'),
  // Appointments: Blanche books at once, a free time from /availability is confirmed right away (start: "HH:MM")
  appointments: () => call('GET', 'appointments'),
  requestAppointment: (a) => call('POST', 'appointments', a),
  cancelAppointment: (id) => call('POST', `appointments/${encodeURIComponent(id)}/cancel`, {}),
  /** A photo of her nails for a booked appointment (a JPEG Blob); only the studio sees it, and it goes 30 days after. */
  appointmentPhoto: (id, blob) => upload(`appointments/${encodeURIComponent(id)}/photos`, blob),
  // The waiting list: a day, or weekdays and parts of the day; the studio mails when a spot comes free
  waitlist: () => call('GET', 'waitlist'),
  joinWaitlist: (w) => call('POST', 'waitlist', w),
  leaveWaitlist: (id) => call('POST', `waitlist/${encodeURIComponent(id)}/leave`, {}),
  // Orders (gift cards), and the gift cards of her orders once paid: their codes and what is left on them
  orders: () => call('GET', 'orders'),
  placeOrder: (o, pay = 'studio') => call('POST', 'orders', { ...o, ...paying(pay) }),
  payOrder: (id) => call('POST', `orders/${encodeURIComponent(id)}/pay`, paying('online')),
  /** Within 14 days she may take back gift cards she paid online and did not use. */
  withdrawOrder: (id) => call('POST', `orders/${encodeURIComponent(id)}/withdraw`, {}),
  cancelOrder: (id) => call('POST', `orders/${encodeURIComponent(id)}/cancel`, {}),
  myGiftCards: () => call('GET', 'me/gift-cards'),
  // The Blanche Club (docs/customer-api.md "Club"): the rules, the deals that run and the passes on offer (no sign-in);
  // her card; one item on a visit (a pass, a deal, a reward or a friend's code), checked before the booking and put on it
  // right after; passes ordered online, paid online or in the studio
  clubProgram: () => call('GET', 'club/program'),
  club: () => call('GET', 'club'),
  clubCheck: (c) => call('POST', 'club/check', c),
  clubChoose: (c) => call('POST', 'club/choose', c),
  orderPass: (type, pay = 'studio') => call('POST', 'club/passes', { type, ...paying(pay) }),
  payPass: (id) => call('POST', `club/passes/${encodeURIComponent(id)}/pay`, paying('online')),
  cancelPass: (id) => call('POST', `club/passes/${encodeURIComponent(id)}/cancel`, {}),
  withdrawPass: (id) => call('POST', `club/passes/${encodeURIComponent(id)}/withdraw`, {}),
  // Subscriptions (docs/customer-api.md "Subscriptions"): taken here, collected from her account or paid in the studio;
  // stopped, resumed and (within 14 days) taken back by herself
  takeSub: (plan, pay) => call('POST', 'club/subs', { plan, agree: true, ...paying(pay) }),
  paySub: (id) => call('POST', `club/subs/${encodeURIComponent(id)}/pay`, paying('online')),
  cancelSub: (id) => call('POST', `club/subs/${encodeURIComponent(id)}/cancel`, {}),
  stopSub: (id) => call('POST', `club/subs/${encodeURIComponent(id)}/stop`, {}),
  resumeSub: (id) => call('POST', `club/subs/${encodeURIComponent(id)}/resume`, {}),
  withdrawSub: (id) => call('POST', `club/subs/${encodeURIComponent(id)}/withdraw`, {}),
  /** How a payment went, for the page she comes back to from Mollie (no sign-in). */
  payment: (id) => call('GET', `betaling/${encodeURIComponent(id)}`),
};
