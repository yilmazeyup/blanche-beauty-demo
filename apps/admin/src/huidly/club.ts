import type { L10n } from '@blanche/shared';

import { jsonInit, teamCall } from './client';
import { reloadHuidly } from './data';
import { reloadResources } from './resource';

// Blanche Club for the studio (H2 contract v1 of 20 Dec 2026, team routes under `beheer/club/…`): look a member up by
// name, e-mail, friend code or card number; her points and level; the café stamp card and its half-price fifth coffee;
// the reward, deal, friend code or pass on a visit, applied when it is paid; passes ordered online and paid in the
// studio; the studio's deals. Points and amounts only for an admin or the front desk.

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
  kind: 'reward' | 'deal' | 'code' | 'pass' | (string & {});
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
  /** How it was paid in the studio (cash, pin, other). */
  paidMethod?: string | null;
  orderedAt: string | null;
  paidAt: string | null;
  validUntil: string | null;
  uses: { at: string; appointment?: string | null; treatment?: string | null }[];
  member?: { id: string; name: string; email: string };
};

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
  /** Stamps on the current card, how many fifth coffees are ready, the card's size and the discount on the last one. */
  cafe: { stamps: number; card: number; ready: number; pct: number; toGo?: number; history?: CafeEvent[] };
  moodboard: string[];
};

export type ClubItem = { kind: 'reward' | 'deal' | 'code' | 'pass' | (string & {}); id: string; name: L10n | string; points?: number; off?: number; price?: number };

/** The checkout helper for one visit: who she is in the Club, what is on the visit, her perks, and what to charge. */
export type Checkout = {
  appointment: { id: string; treatment: string; start: string | null } & Record<string, unknown>;
  member: { id: string; name: string; email: string; level: Level | string; code?: string; card?: string } | null;
  item: ClubItem | null;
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
} & Record<string, unknown>;

export const memberSearchPath = (q: string) => `/club/members?q=${encodeURIComponent(q)}`;
export const memberPath = (id: string) => `/club/members/${encodeURIComponent(id)}`;
export const checkoutPath = (appointment: string) => `/club/appointments/${encodeURIComponent(appointment)}`;
export const DEALS = '/club/deals';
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

/** Puts a reward, deal, friend code or pass on a visit (or none). */
export async function setVisitItem(appointment: string, item: { reward: string } | { deal: string } | { code: string } | { pass: string } | { none: true }) {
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
