import { jsonInit, LOCAL, teamCall } from './client';
import { reloadResources, setResource } from './resource';

// Online payment (Huidly, 26 Dec 2026): clients pay Blanche itself, on the studio's own Stripe account. An admin presses
// one button here and gives Stripe on Stripe's own pages what it asks (who she is, where the money goes); Huidly only
// hears how far the account is. An admin and the front desk see what was paid online and what has to be paid back: that is
// done in Stripe, Huidly never sends money.

export type Connection = {
  /** Whether it can be linked here at all (Huidly is ready for it). */
  available: boolean;
  /**
   * `started`: not finished on Stripe's pages; `checking`: Stripe looks at it; `needs`: Stripe asks for more (it may work
   * meanwhile); `refused` by Stripe; `broken`: closed, or taken away from Huidly.
   */
  state: 'none' | 'started' | 'checking' | 'needs' | 'ready' | 'refused' | 'broken';
  connected: boolean;
  /** Switched on by the studio. */
  on: boolean;
  /** `test`: Stripe's sandbox, where only the team can pay online, with pretend money. */
  mode: 'live' | 'test';
  account: { id: string; name: string };
  methods: { oneoff: string[]; first: string[]; recurring: string[] };
  /** By when Stripe wants what it still asks. */
  dueBy: string | null;
  /** Stripe pays out to the studio's bank account. */
  payouts: boolean;
  /** Clients can pay one-off payments now; `collect`: subscriptions can be collected too. */
  pay: boolean;
  collect: boolean;
  /** The account works, whether it is switched on or not. */
  repay: boolean;
  checkedAt: string | null;
  connectedAt: string | null;
  connectedBy: string;
};

export type OnlinePayment = {
  id: string;
  /** What it was for: a subscription's first period, a later one, a Club pass, a shop order. */
  kind: 'sub' | 'period' | 'pass' | 'order';
  ref: string;
  what: string;
  who: { id: string; name: string; email: string };
  amount: number;
  status: 'pending' | 'paid' | 'failed' | (string & {});
  method: string;
  /** Collected by Huidly, not paid by her at that moment. */
  automatic: boolean;
  createdAt: string;
  paidAt: string | null;
  refunded: number;
  /** Taken back by her bank. */
  back: number;
  /** What the studio still has to pay back, and why. */
  owe: number;
  oweWhy: 'withdrawn' | 'double' | 'cancelled' | (string & {}) | null;
  /** The payment in Stripe. */
  dashboard: string | null;
  test: boolean;
};

export type PaymentsAnswer = { connection: Connection; payments: OnlinePayment[]; owed: OnlinePayment[] };

/** For an admin or the front desk. */
export const PAYMENTS = '/payments';

const change = async (path: string, body: Record<string, unknown> = {}) => {
  const answer = await teamCall<{ connection: Connection }>(`${PAYMENTS}/${path}`, jsonInit('POST', body));
  setResource<PaymentsAnswer>(PAYMENTS, (had) => ({ payments: [], owed: [], ...had, connection: answer.connection }));
  // What clients are offered follows from it.
  reloadResources('/club/');
  return answer.connection;
};

/**
 * The address of Stripe's own pages, to make the account or complete it: good for one visit, within five minutes. They
 * end at this panel again, with `?stripe=terug`, or `?stripe=opnieuw` when a new address is needed (cameBack).
 */
export const stripePages = async () =>
  (await teamCall<{ url: string }>(`${PAYMENTS}/connect`, jsonInit('POST', LOCAL ? { back: `${window.location.origin}${window.location.pathname}` } : {}))).url;
export const checkStripe = () => change('check');
export const switchOnline = (on: boolean) => change('switch', { on });
export const disconnectStripe = () => change('disconnect');

/** Whether Stripe sent the browser back here (then the payments are what to show). */
export const fromStripe = () => new URLSearchParams(window.location.search).has('stripe');

/** How Stripe sent the browser back, once: the address bar forgets it, so loading the page again asks nothing anew. */
export function cameBack(): 'terug' | 'opnieuw' | null {
  const url = new URL(window.location.href);
  const how = url.searchParams.get('stripe');
  if (!how) return null;
  url.searchParams.delete('stripe');
  window.history.replaceState(null, '', `${url.pathname}${url.search}#betalingen`);
  return how === 'opnieuw' ? 'opnieuw' : 'terug';
}

/** Whether to go to Stripe again by itself; not for ever, should Stripe send the browser back every time. */
export function mayGoAgain(): boolean {
  try {
    const recent = (JSON.parse(window.sessionStorage.getItem('blanche-stripe') ?? '[]') as number[]).filter((at) => Date.now() - at < 120000);
    if (recent.length >= 3) return false;
    window.sessionStorage.setItem('blanche-stripe', JSON.stringify([...recent, Date.now()]));
    return true;
  } catch {
    return false;
  }
}
