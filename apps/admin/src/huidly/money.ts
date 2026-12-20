import { teamCall } from './client';

// The studio's money as Huidly counts it (H1 contract of 20 Dec 2026), for an admin or the front desk only: what visits
// were paid and how, the gift card orders that were paid, the Club passes that were paid, and the gift card codes with
// their balance.

export type MethodTotals = { count: number; amount: number; cash: number; pin: number; giftcard: number; other: number };
export type OrderTotals = { count: number; amount: number; giftCards: number; products: number };
/** Club passes paid that day (online or in the studio), by how they were paid; absent on a Huidly from before 20 Dec 2026. */
export type PassTotals = { count: number; amount: number; cash: number; pin: number; other: number };
/**
 * One day: `received` is new money (cash, pin and other of the visits, the paid orders and the paid passes); a gift card
 * or a pass spent on a visit is not.
 */
export type RevenueDay = { date: string; visits: MethodTotals; orders: OrderTotals; passes?: PassTotals; received: number };
export type Revenue = { from: string; to: string; days: RevenueDay[]; total: { visits: MethodTotals; orders: OrderTotals; passes?: PassTotals; received: number } };

export const revenuePath = (from: string, to: string) => `/revenue?from=${from}&to=${to}`;

export type GiftCardUse = { at: string; amount: number; appointment: string | null; invoice?: string | null; by: string };
/** `status`: active, used (balance 0), expired (older than two years), void (order cancelled or unpaid); pending until it is final. */
export type GiftCard = {
  code: string;
  value: number;
  balance: number;
  expires: string | null;
  status: 'active' | 'used' | 'expired' | 'void' | 'pending' | string;
  issued: string | null;
  buyer: { name: string; email: string; key?: string };
  to: string;
  order: { id: string; number: string } | null;
  uses: GiftCardUse[];
};

export const GIFTCARDS = '/giftcards';

/** The balance check at the desk: one code. */
export const giftCardOf = (code: string) => teamCall<{ giftCard: GiftCard }>(`/giftcards/${encodeURIComponent(code.replace(/\s/g, ''))}`).then((r) => r.giftCard);
