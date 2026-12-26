import { jsonInit, teamCall } from './client';
import { reloadResources, setResource } from './resource';

// Online payment (Huidly, 26 Dec 2026): clients pay Blanche itself, on the studio's own Mollie account. An admin pastes
// the account's API key once; Huidly keeps it encrypted and never gives it back. An admin and the front desk see what was
// paid online and what has to be paid back: that is done in Mollie, Huidly never sends money.

export type Connection = {
  connected: boolean;
  /** Switched on by the studio. */
  on: boolean;
  /** `test`: only the team can pay online, with pretend money. */
  mode: 'live' | 'test';
  keyEnd: string;
  /** `status` as Mollie has it: `verified` once it checked the business. */
  account: { name: string; website: string; status: string };
  methods: { oneoff: string[]; first: string[]; recurring: string[] };
  /** Mollie refuses the key now. */
  broken: boolean;
  /** One-off payments work now; `collect`: subscriptions can be collected too. */
  pay: boolean;
  collect: boolean;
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
  /** The payment in Mollie. */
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
 * Both answer 409 `payments-pending` while a collection is on its way that only the key there is can follow; `sure`: do
 * it all the same (how it ends is then only seen in Mollie).
 */
export const connectMollie = (key: string, sure = false) => change('connect', { key, ...(sure ? { sure } : {}) });
export const checkMollie = () => change('check');
export const switchOnline = (on: boolean) => change('switch', { on });
export const disconnectMollie = (sure = false) => change('disconnect', sure ? { sure } : {});
