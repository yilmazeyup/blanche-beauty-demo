import type { Service } from '@blanche/shared';

/**
 * A client whose set grew out and who has not booked the next one yet, from Huidly: her last treatment with a refill
 * time (BIAB, a lash lift…) was that many days ago or more. `id` is her e-mail address (or Huidly's key for her).
 */
export type DueClient = { id: string; name: string; email: string | null; last: Date; days: number; stylist: { name: string }; shade: string | null; service: Service; refillDays: number };

/** Due once her refill time has passed; late a week after that. */
export const dueState = (c: Pick<DueClient, 'days' | 'refillDays'>): 'due' | 'late' => (c.days > c.refillDays + 7 ? 'late' : 'due');
