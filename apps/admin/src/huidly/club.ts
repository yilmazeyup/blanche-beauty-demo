import type { L10n } from '@blanche/shared';

import { jsonInit, teamCall } from './client';
import { reloadHuidly } from './data';
import { reloadResources } from './resource';

// Blanche Club for the studio (H2 contract v1 of 20 Dec 2026, team routes under `beheer/club/…`): look a member up by
// name, e-mail, friend code or card number; her points and level; the café stamp card and its half-price fifth coffee;
// the reward, deal, friend code, pass or subscription on a visit, applied when it is paid; passes; subscriptions (since
// 26 Dec 2026) with their plans and conditions; the studio's deals. Points and amounts only for an admin or the front desk.

export type Level = { id: string; name: string; from?: number; perks?: string[]; next?: { id: string; name: string; from: number; toGo: number } | null };

export type MemberHit = {
  id: string;
  name: string;
  email: string;
  code: string;
  card: string;
  level: Level | string | null;
  stamps: number;
  /** How many half-price fifth coffees are ready. */
  ready: number | boolean;
  points?: number;
};

/** A line of her points: a paid visit, a reward spent, a friend who came, what the studio added or took off, a pass visit. */
export type ClubEvent = { id: string; at: string; kind: 'visit' | 'reward' | 'friend' | 'adjust' | 'pass' | (string & {}); points: number; reason?: string; name?: L10n | string | null; treatment?: string | null };
/** A café stamp (`n` coffees) or a half-price fifth coffee given (`cafe`); `void` once taken back. */
export type CafeEvent = { id: string; at: string; kind: 'stamp' | 'cafe' | (string & {}); n?: number; void?: boolean };

export type ClubChoice = {
  appointment: string;
  date: string;
  start: string | null;
  treatment: string;
  kind: 'reward' | 'deal' | 'code' | 'pass' | 'sub' | (string & {});
  id: string;
  name: L10n | string;
  points?: number;
  off?: number;
  price?: number;
  state: 'open' | 'done' | 'void';
};

export type Pass = {
  id: string;
  number: string;
  type: string;
  name: L10n | string;
  treatments: string[];
  visits: number;
  used: number;
  reserved: number;
  left: number;
  price?: number;
  status: 'ordered' | 'active' | 'used' | 'expired' | 'cancelled';
  /** How it was paid: in the studio (cash, pin, other) or by the client herself (online). */
  paidMethod?: string | null;
  orderedAt: string | null;
  paidAt: string | null;
  validUntil: string | null;
  uses: { at: string; appointment?: string | null; treatment?: string | null }[];
  member?: { id: string; name: string; email: string };
};

/** How a period of a subscription stands: `due` waits (for the desk, or for this morning's collection), `pending` is on its way from her account, `back` was taken back by her bank, `dropped` is skipped. */
export type PeriodStatus = 'due' | 'pending' | 'paid' | 'failed' | 'back' | 'refunded' | 'dropped';

/**
 * A subscription: a fixed amount per period for one treatment (or one of each of a combination). For a team member
 * without amounts Huidly leaves out the price, the payments, `toPay`, `next` and `withdraw`.
 */
export type Sub = {
  id: string;
  number: string;
  plan: string;
  name: L10n | string;
  treatments: string[];
  /** Every treatment it can be used for (also the ones she pays a difference for). */
  covers: string[];
  price?: number;
  /** Months in a period. */
  every: number;
  carry: number;
  pay: 'online' | 'studio';
  status: 'ordered' | 'active' | 'stopped' | 'ended' | 'cancelled';
  orderedAt: string | null;
  start: string | null;
  endsOn: string | null;
  withdrawn: boolean;
  /** The treatments she can still take. */
  open: { period: number; treatment: string; treatments: string[]; until: string; appointment: string | null; unpaid: boolean }[];
  toPay?: { n: number; from: string; until: string; amount: number; status: PeriodStatus } | null;
  next?: { on: string; amount: number } | null;
  /** Its last day if it is stopped today. */
  stopsOn: string | null;
  withdraw?: { until: string; back: number } | null;
  periods?: { n: number; from: string; until: string; amount: number; status: PeriodStatus; method: string | null; paidAt: string | null }[];
  test: boolean;
  member?: { id: string; name: string; email: string };
  soldBy?: string | null;
  stoppedBy?: string | null;
  cancelledBy?: string | null;
};

/** A plan as the studio offers it; `slots`: its treatments, with what may be chosen instead for the difference (`extra`: % off that difference). */
export type Plan = { id: string; name: L10n | Partial<L10n>; text: L10n | Partial<L10n> | null; price: number; every: number; slots: { treatment: string; extra: Record<string, number> }[]; active: boolean };
/** The conditions: offered or not, how many periods longer a treatment not taken stays good, the fewest periods. */
export type SubRules = { on: boolean; carry: number; min: number };
export type SubsAnswer = { subs: Sub[]; pay: 'online' | 'studio'; rules: SubRules };

export type MemberFile = {
  name: string;
  email: string;
  phone?: string;
  birthDate?: string | null;
  member: { code: string; card: string; since: string | null };
  /** For an admin or the front desk; null for the rest of the team (and `history` is empty then). */
  points: { balance: number; available: number; reserved: number; earned: number } | null;
  level: Level;
  history: ClubEvent[];
  choices: ClubChoice[];
  friends: { code: string; rewarded: number; came?: number; pending: number; canUse: boolean; off?: number; points?: number };
  passes: Pass[];
  /** Absent on a Huidly from before 26 Dec 2026. */
  subs?: Sub[];
  /** Stamps on the current card, how many fifth coffees are ready, the card's size and the discount on the last one. */
  cafe: { stamps: number; card: number; ready: number; pct: number; toGo?: number; history?: CafeEvent[] };
  moodboard: string[];
};

export type ClubItem = { kind: 'reward' | 'deal' | 'code' | 'pass' | 'sub' | (string & {}); id: string; name: L10n | string; points?: number; off?: number; price?: number };

/** The checkout helper for one visit: who she is in the Club, what is on the visit, her perks, and what to charge. */
export type Checkout = {
  appointment: { id: string; treatment: string; start: string | null } & Record<string, unknown>;
  member: { id: string; name: string; email: string; level: Level | string; code?: string; card?: string } | null;
  item: ClubItem | null;
  /** The subscription on this visit; `due`: what she still has to pay at the desk for the period it takes. */
  sub?: { id: string; number: string; pay: 'online' | 'studio'; period: number; from: string | null; until: string | null; status: PeriodStatus | 'coming'; due: number } | null;
  perks: { birthday: boolean; art5: boolean };
  moodboard: string[];
  /** For an admin or the front desk. */
  price: { regular: number; off: number; toPay: number } | null;
  earn: number | null;
};

export type Deal = {
  id: string;
  title: L10n | Partial<L10n>;
  text?: L10n | Partial<L10n> | null;
  treatments: string[];
  price?: number | null;
  off?: number | null;
  pct?: number | null;
  from: string;
  until?: string | null;
  active: boolean;
  photo?: string | null;
  used?: number;
};

export type ClubSettings = {
  on?: boolean;
  pointsPerEuro?: number;
  levels?: { id: string; name: string; from: number; perks?: string[] }[];
  rewards?: { id: string; name: L10n | string; points: number; treatments?: string[] | null }[];
  referral?: { off: number; points: number };
  cafe?: { card: number; pct: number };
  passes?: { id: string; name: L10n | string; treatments: string[]; visits: number; price: number; was?: number; validMonths?: number }[];
  plans?: Plan[];
  subs?: SubRules;
} & Record<string, unknown>;

export const memberSearchPath = (q: string) => `/club/members?q=${encodeURIComponent(q)}`;
export const memberPath = (id: string) => `/club/members/${encodeURIComponent(id)}`;
export const checkoutPath = (appointment: string) => `/club/appointments/${encodeURIComponent(appointment)}`;
export const DEALS = '/club/deals';
export const SUBS = '/club/subs';
export const passesPath = (status: 'ordered' | 'active' | 'all') => `/club/passes?status=${status}`;
/** `GET club/settings` → `{ settings, stored }`. */
export const CLUB_SETTINGS = '/club/settings';
export type ClubSettingsAnswer = { settings: ClubSettings; stored: boolean };

/** After a change: the member, the lists and the day's appointments (a pass or reward on a visit) read again. */
const fresh = () => {
  reloadResources('/club/');
  reloadHuidly();
};

/** Who: a member's id, or the card number or friend code someone shows at the desk. */
export type Who = { member: string } | { card: string } | { code: string };

export async function stamp(who: Who, count = 1) {
  const answer = await teamCall<Record<string, unknown>>('/club/cafe/stamp', jsonInit('POST', { ...who, count }));
  fresh();
  return answer;
}

export async function redeemCoffee(who: Who) {
  const answer = await teamCall<Record<string, unknown>>('/club/cafe/redeem', jsonInit('POST', who));
  fresh();
  return answer;
}

export async function adjustPoints(member: string, points: number, reason: string) {
  const answer = await teamCall<Record<string, unknown>>(`${memberPath(member)}/points`, jsonInit('POST', { points, reason }));
  fresh();
  return answer;
}

export async function voidEvent(id: string, member: string) {
  await teamCall<Record<string, unknown>>(`/club/events/${encodeURIComponent(id)}?member=${encodeURIComponent(member)}`, { method: 'DELETE' });
  fresh();
}

/** Puts a reward, deal, friend code, pass or subscription on a visit (or none). */
export async function setVisitItem(appointment: string, item: { reward: string } | { deal: string } | { code: string } | { pass: string } | { sub: string } | { none: true }) {
  const answer = await teamCall<Record<string, unknown>>(checkoutPath(appointment), jsonInit('PATCH', item));
  fresh();
  return answer;
}

/** How a pass was paid in the studio. */
export type PassMethod = 'cash' | 'pin' | 'other';

/** A pass sold in the studio: ordered (paid later), or paid at once in cash, by card or otherwise. */
export async function sellPass(member: string, type: string, paid: PassMethod | null) {
  const answer = await teamCall<{ pass: Pass }>('/club/passes', jsonInit('POST', { member, type, ...(paid ? { paid: true, method: paid } : { paid: false }) }));
  fresh();
  return answer.pass;
}

export async function passPaid(id: string, method: PassMethod) {
  const answer = await teamCall<{ pass: Pass }>(`/club/passes/${encodeURIComponent(id)}/paid`, jsonInit('POST', { method }));
  fresh();
  return answer.pass;
}

export async function usePass(id: string, appointment?: string) {
  const answer = await teamCall<{ pass: Pass }>(`/club/passes/${encodeURIComponent(id)}/use`, jsonInit('POST', appointment ? { appointment } : {}));
  fresh();
  return answer.pass;
}

export async function cancelPass(id: string) {
  const answer = await teamCall<{ pass: Pass }>(`/club/passes/${encodeURIComponent(id)}/cancel`, jsonInit('POST', {}));
  fresh();
  return answer.pass;
}

/** What is paid changes the day's money too. */
const freshMoney = () => {
  reloadResources('/revenue');
  reloadResources('/payments');
  fresh();
};

const changeSub = async (id: string, path: string, body: Record<string, unknown> = {}) => {
  const answer = await teamCall<{ sub: Sub }>(`${SUBS}/${encodeURIComponent(id)}/${path}`, jsonInit('POST', body));
  freshMoney();
  return answer.sub;
};

/** A subscription taken in the studio: paid at once (it starts today), or later. */
export async function sellSub(member: string, plan: string, paid: PassMethod | null) {
  const answer = await teamCall<{ sub: Sub }>(SUBS, jsonInit('POST', { member, plan, ...(paid ? { paid: true, method: paid } : { paid: false }) }));
  freshMoney();
  return answer.sub;
}

/** A period paid at the desk (the first one starts the subscription); `n` left out: the one that is open. */
export const subPaid = (id: string, method: PassMethod, n?: number) => changeSub(id, 'period', { action: 'paid', method, ...(n === undefined ? {} : { n }) });
/** Marked paid by mistake. */
export const subUnpaid = (id: string, n: number) => changeSub(id, 'period', { action: 'unpaid', n });
/** She skips this period: nothing to pay, nothing to take. */
export const subDrop = (id: string, n: number) => changeSub(id, 'period', { action: 'drop', n });
export const cancelSub = (id: string) => changeSub(id, 'cancel');
export const stopSub = (id: string) => changeSub(id, 'stop');
export const withdrawSub = (id: string) => changeSub(id, 'withdraw');

/** The conditions and the plans, for an admin; who already has a subscription keeps hers as it was sold. */
export async function saveSubSettings(change: { subs?: SubRules; plans?: Plan[] }) {
  const answer = await teamCall<ClubSettingsAnswer>(CLUB_SETTINGS, jsonInit('PATCH', change));
  fresh();
  return answer.settings;
}

export type DealInput = Omit<Deal, 'id' | 'used'>;

export async function addDeal(deal: DealInput) {
  const answer = await teamCall<{ deal: Deal }>(DEALS, jsonInit('POST', deal));
  fresh();
  return answer.deal;
}

export async function changeDeal(id: string, change: Partial<DealInput>) {
  const answer = await teamCall<{ deal: Deal }>(`${DEALS}/${encodeURIComponent(id)}`, jsonInit('PATCH', change));
  fresh();
  return answer.deal;
}

export async function removeDeal(id: string) {
  await teamCall<Record<string, unknown>>(`${DEALS}/${encodeURIComponent(id)}`, { method: 'DELETE' });
  fresh();
}

/** A level as the members list or the member file gives it (an object, or only its id). */
export const levelName = (level: Level | string | null | undefined) => (typeof level === 'string' ? level : (level?.name ?? ''));
