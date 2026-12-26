import type { CategoryId, Service } from '@blanche/shared';

import type { LiveOrder, LiveRequest, WaitEntry } from '../huidly/data';
import { phaseOf, type Appt } from './day';
import type { DueClient } from './clients';

/** Something that happened, from Huidly; the overview's live feed lists them, newest on top. */
export type LiveEvent =
  /** An appointment booked on the website or in the app (or an older request for one). */
  | { id: string; at: Date; kind: 'request'; request: LiveRequest; service: Service; client: string }
  /** An appointment cancelled, by the client or by the studio. */
  | { id: string; at: Date; kind: 'cancel'; request: LiveRequest; service: Service; client: string }
  /** Someone signed up for the waiting list on the website or in the app. */
  | { id: string; at: Date; kind: 'wait'; entry: WaitEntry; client: string }
  /** Someone joined Blanche's app (first name only). */
  | { id: string; at: Date; kind: 'joined'; client: string }
  /** A gift card order from the website or the app. */
  | { id: string; at: Date; kind: 'gift'; order: LiveOrder; client: string };

export type LiveDay = {
  day: Date;
  appts: Appt[];
  due: DueClient[];
  events: LiveEvent[];
};

export const happenedBy = (events: LiveEvent[], now: Date) => events.filter((e) => e.at.getTime() <= now.getTime());

/** Who is in a chair right now: her appointment is going on and she did not stay away. */
export const inChair = (appts: Appt[], now: Date) => appts.filter((a) => phaseOf(a, now) === 'now' && !a.huidly.visit?.noShow);

/** Who waits on the sofa: the team marked her arrived, her time has not started yet, and she has not paid. */
export const waitingNow = (appts: Appt[], now: Date) => appts.filter((a) => phaseOf(a, now) === 'later' && a.huidly.visit?.arrived && !a.huidly.visit?.paid);

/** A day of the week in the overview's bars: per craft, the gift cards, and what is still to come (striped). */
export type DaySales = { date: Date; crafts: Record<CategoryId, number>; shop: number; booked: number };

/**
 * The week in the overview: day by day what was paid per craft (`paid`; before paying was in Huidly, what was planned at
 * the menu's prices), the gift cards, what is still to come; how the visits were paid, the new money that came in, and
 * how many appointments are over without being paid or marked as not come.
 */
export type WeekBars = {
  days: DaySales[];
  paid: boolean;
  /** The visits by how they were paid, and what clients paid online (gift cards, passes, subscriptions). */
  methods: { count: number; amount: number; cash: number; pin: number; giftcard: number; other: number; online: number } | null;
  received: number | null;
  unpaid: number;
};
