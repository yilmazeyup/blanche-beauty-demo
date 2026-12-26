import { addDays, sameDay, startOfDay, type CategoryId } from '@blanche/shared';

import type { Appt, Station } from '../data/day';
import type { DueClient } from '../data/clients';
import type { DaySales, LiveDay, LiveEvent, WeekBars } from '../data/live';
import type { Revenue, RevenueDay } from './money';
import { readNote, shortName, specialistFor, type Catalog, type Joined, type LiveOrder, type LiveRequest, type WaitEntry } from './data';
import { realAppt, serviceOf } from './day';
import { studioFace } from './time';

// The panel's day, week and refills from Huidly alone (user, 30 Nov 2026: "veriler her zaman Huidly'den gelmeli"):
// Hawin's and Kinga's appointments are the confirmed ones in Huidly, booked online or placed by the studio itself; the
// live feed shows what came in. A visit's amount here is the menu's price (a "from" price), never what was paid: the
// panel says so wherever it adds them up.

const confirmed = (r: LiveRequest) => r.status === 'confirmed' && Boolean(r.start);
const liveOrders = (orders: LiveOrder[]) => orders.filter((o) => o.status !== 'cancelled');
/** Booked by the client herself on the website or in the app (not placed by the studio). */
const online = (r: LiveRequest) => r.channel !== 'studio' && r.channel !== 'phone';

/** How far back the live feed goes. */
const FEED_DAYS = 7;

/**
 * A day of the studio: the confirmed appointments at its location, the refills that are due, and what happened in the
 * last week as the live feed's events.
 */
export function realDay(
  day: Date,
  now: Date,
  data: { requests: LiveRequest[]; orders: LiveOrder[]; waitlist: WaitEntry[]; joined: Joined[] },
  c: Catalog | null,
  location: string,
  stations: Station[],
): LiveDay {
  const appts = data.requests
    .filter((r) => confirmed(r) && r.location === location && sameDay(studioFace(r.start as string), day))
    .map((r) => realAppt(r, c, stations))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const since = startOfDay(addDays(now, -(FEED_DAYS - 1))).getTime();
  const recent = (at: Date) => at.getTime() >= since;
  const events: LiveEvent[] = [];
  for (const r of data.requests) {
    // What clients booked themselves; what the studio placed in the agenda is not news for the studio.
    const made = studioFace(r.createdAt);
    if (online(r) && recent(made)) events.push({ id: `hy-request-${r.id}`, at: made, kind: 'request', request: r, service: serviceOf(r, c), client: shortName(r) });
    if (r.status === 'cancelled' && (r.cancelledBy === 'customer' || r.cancelledBy === 'clinic')) {
      const at = studioFace(r.updatedAt ?? r.createdAt);
      if (recent(at)) events.push({ id: `hy-cancel-${r.id}`, at, kind: 'cancel', request: r, service: serviceOf(r, c), client: shortName(r) });
    }
  }
  for (const w of data.waitlist) {
    const at = studioFace(w.createdAt);
    if (recent(at)) events.push({ id: `hy-wait-${w.id}`, at, kind: 'wait', entry: w, client: shortName(w) });
  }
  data.joined.forEach((j, i) => {
    const at = studioFace(j.at);
    if (recent(at)) events.push({ id: `hy-joined-${j.at}-${i}`, at, kind: 'joined', client: j.name });
  });
  for (const o of data.orders) {
    const at = studioFace(o.createdAt);
    if (recent(at)) events.push({ id: `hy-gift-${o.id}`, at, kind: 'gift', order: o, client: shortName(o) });
  }
  events.sort((a, b) => a.at.getTime() - b.at.getTime());
  return { day, appts, due: realDue(now, data.requests, c), events };
}

/** Every confirmed appointment as the panel's appointments. */
export const realAppts = (requests: LiveRequest[], c: Catalog | null, stations: Station[]): Appt[] => requests.filter(confirmed).map((r) => realAppt(r, c, stations));

/** The appointments of a day at the menu's prices (with their extras): what is planned, not what was paid. */
export const plannedOn = (day: Date, appts: Appt[]) => appts.filter((a) => sameDay(a.start, day)).reduce((sum, a) => sum + a.price, 0);

/** The appointments booked online on a day (made that day on the website or in the app, whatever day they are for). */
export const bookedOnlineOn = (day: Date, requests: LiveRequest[]) => requests.filter((r) => online(r) && r.status !== 'requested' && sameDay(studioFace(r.createdAt), day)).length;

/** The gift card orders that came in on a day, up to `now`. */
export const giftsOn = (day: Date, orders: LiveOrder[], now: Date) =>
  liveOrders(orders).filter((o) => {
    const at = studioFace(o.createdAt);
    return sameDay(at, day) && at.getTime() <= now.getTime();
  });

const byCraft = (appts: Appt[]) => {
  const out: Record<CategoryId, number> = { nails: 0, lashes: 0, brows: 0 };
  for (const a of appts) out[a.service.category] += a.price;
  return out;
};

/** This week day by day, at the menu's prices: what took place (by craft), the gift cards ordered, and what is still to come (striped). */
export function realWeek(today: Date, now: Date, appts: Appt[], orders: LiveOrder[]): DaySales[] {
  const monday = addDays(startOfDay(today), -((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const day = appts.filter((a) => sameDay(a.start, date));
    return {
      date,
      crafts: byCraft(day.filter((a) => a.end.getTime() <= now.getTime())),
      shop: giftsOn(date, orders, now).reduce((sum, o) => sum + (o.total ?? 0), 0),
      booked: day.filter((a) => a.end.getTime() > now.getTime()).reduce((sum, a) => sum + a.price, 0),
    };
  });
}

/** "YYYY-MM-DD" of a day on this computer's clock (the panel draws the studio's clock face on it). */
const keyOfDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** A day of Huidly's money, or nothing that day. */
export const revenueOn = (revenue: Revenue | null, day: Date): RevenueDay | null => revenue?.days.find((d) => d.date === keyOfDay(day)) ?? null;

const paidOf = (a: Appt) => a.huidly.visit?.paid ?? null;

/**
 * This week day by day as it was paid (H1, 20 Dec 2026): per craft what the visits were paid (every channel), the gift
 * card orders paid that day, and what is still to come at the menu's prices (striped). `unpaid`: appointments of this
 * week that are over but neither paid nor marked as not come.
 */
export function paidWeek(today: Date, now: Date, appts: Appt[], revenue: Revenue | null): WeekBars {
  const monday = addDays(startOfDay(today), -((today.getDay() + 6) % 7));
  const days: DaySales[] = [];
  let unpaid = 0;
  const methods = { count: 0, amount: 0, cash: 0, pin: 0, giftcard: 0, other: 0, online: 0 };
  let received = 0;
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i);
    const list = appts.filter((a) => sameDay(a.start, date));
    const crafts: Record<CategoryId, number> = { nails: 0, lashes: 0, brows: 0 };
    let booked = 0;
    for (const a of list) {
      const paid = paidOf(a);
      if (paid) crafts[a.service.category] += paid.amount ?? 0;
      else if (a.huidly.visit?.noShow) continue;
      else if (a.end.getTime() > now.getTime()) booked += a.price;
      else unpaid += 1;
    }
    const money = revenueOn(revenue, date);
    if (money) {
      for (const k of ['count', 'amount', 'cash', 'pin', 'giftcard', 'other'] as const) methods[k] += money.visits[k] ?? 0;
      methods.online += (money.orders.online ?? 0) + (money.passes?.online ?? 0) + (money.subs?.online ?? 0);
      received += money.received ?? 0;
    }
    // The gift cards, Club passes and subscriptions paid that day, in one segment (the legend says so).
    days.push({ date, crafts, shop: (money?.orders.amount ?? 0) + (money?.passes?.amount ?? 0) + (money?.subs?.amount ?? 0), booked });
  }
  return { days, paid: true, methods: revenue ? methods : null, received: revenue ? Math.round(received * 100) / 100 : null, unpaid };
}

/** How long a treatment holds before its refill, from Huidly's catalogue (0 when it has none). */
const refillDaysOf = (r: LiveRequest, c: Catalog | null) => c?.treatments.find((x) => x.id === r.treatment)?.refillDays ?? 0;

/**
 * Clients whose set grew out: their last treatment with a refill time was that many days ago or more, and nothing new is
 * asked for or planned. A client is her e-mail address (or Huidly's key for her).
 */
export function realDue(now: Date, requests: LiveRequest[], c: Catalog | null): DueClient[] {
  const byClient = new Map<string, LiveRequest[]>();
  for (const r of requests) {
    const key = r.client.email?.toLowerCase() || r.client.key || null;
    if (!key) continue;
    byClient.set(key, [...(byClient.get(key) ?? []), r]);
  }
  const out: DueClient[] = [];
  for (const [key, list] of byClient) {
    const planned = list.some((r) => r.status === 'requested' || (confirmed(r) && studioFace(r.start as string).getTime() > now.getTime()));
    if (planned) continue;
    const done = list
      .filter((r) => confirmed(r) && refillDaysOf(r, c) > 0)
      .map((r) => ({ r, at: studioFace(r.start as string) }))
      .filter(({ at }) => at.getTime() <= now.getTime())
      .sort((a, b) => b.at.getTime() - a.at.getTime());
    const last = done[0];
    if (!last) continue;
    const days = Math.round((startOfDay(now).getTime() - startOfDay(last.at).getTime()) / 86400000);
    const refillDays = refillDaysOf(last.r, c);
    if (days < refillDays) continue;
    out.push({
      id: key,
      name: shortName(last.r),
      email: last.r.client.email || null,
      last: last.at,
      days,
      refillDays,
      stylist: { name: specialistFor(last.r, c).name },
      shade: readNote(last.r.note, c).colour?.shade?.id ?? null,
      service: serviceOf(last.r, c),
    });
  }
  return out.sort((a, b) => b.days - a.days);
}
