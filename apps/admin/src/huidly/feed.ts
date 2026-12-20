// The live feed as Huidly keeps it (H1 contract of 20 Dec 2026, `GET beheer/feed?day=`): what happened on a day, newest
// first. Amounts (a paid visit) only for an admin or the front desk.

export type FeedEvent = {
  kind: 'booked' | 'cancelled' | 'waitlist' | 'joined' | 'order' | 'arrived' | 'no-show' | 'paid' | (string & {});
  at: string;
  client: { name: string; key?: string | null };
  appointment?: { id: string; treatment: string; start: string | null; specialist: string | null; channel?: string };
  cancelledBy?: string | null;
  entry?: { id: string; treatment: string; kind: 'day' | 'weekly'; date: string | null };
  order?: { id: string; number: string };
  amount?: number;
  method?: string;
};

export type FeedDay = { day: string; events: FeedEvent[] };

export const feedPath = (day: string) => `/feed?day=${day}`;
