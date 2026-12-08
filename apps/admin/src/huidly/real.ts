import { addDays, sameDay, startOfDay, type CategoryId } from '@blanche/shared';

import type { Appt } from '../data/day';
import type { DueClient } from '../data/clients';
import type { DaySales, LiveDay, LiveEvent } from '../data/live';
import { readNote, shortName, specialistFor, type Catalog, type LiveOrder, type LiveRequest } from './data';
import { realAppt, serviceOf } from './day';
import { studioFace } from './time';

// The panel's day, week and refills from Huidly alone (user, 30 Nov 2026: "veriler her zaman Huidly'den gelmeli"). There
// is no demo team, no made-up client and no made-up money any more. Hawin's and Kinga's appointments are the requests
// the studio confirmed; the live feed shows the requests and gift card orders that came in. Huidly holds what was booked
// through the website and the app, not walk-ins or phone bookings, so the panel calls this "booked via site and app", not
// turnover.

/** The studio the 3D model and the agenda show. */
const ROOM = 'nijmegen';

const confirmed = (r: LiveRequest) => r.status === 'confirmed' && Boolean(r.start);
const liveOrders = (orders: LiveOrder[]) => orders.filter((o) => o.status !== 'cancelled');

/** A day of the studio: the confirmed appointments there, and today's requests and gift card orders as events. */
export function realDay(day: Date, today: Date, requests: LiveRequest[], orders: LiveOrder[], c: Catalog | null): LiveDay {
  const appts = requests
    .filter((r) => confirmed(r) && r.location === ROOM && sameDay(studioFace(r.start as string), day))
    .map((r) => realAppt(r, c))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  // What clients booked themselves; what the studio placed in the agenda is not news for the studio.
  const asked: LiveEvent[] = requests
    .filter((r) => r.channel !== 'studio' && r.channel !== 'phone')
    .map((r) => ({ r, at: studioFace(r.createdAt) }))
    .filter(({ at }) => sameDay(at, today))
    .map(({ r, at }) => ({ id: `hy-request-${r.id}`, at, kind: 'request', request: r, service: serviceOf(r, c), client: shortName(r) }));
  const gifts: LiveEvent[] = orders
    .map((o) => ({ o, at: studioFace(o.createdAt) }))
    .filter(({ at }) => sameDay(at, today))
    .map(({ o, at }) => ({ id: `hy-gift-${o.id}`, at, kind: 'gift', order: o, client: shortName(o) }));
  return { day, appts, orders: [], due: realDue(today, requests, c), events: [...asked, ...gifts].sort((a, b) => a.at.getTime() - b.at.getTime()) };
}

/** Every confirmed appointment as the panel's appointments. */
export const realAppts = (requests: LiveRequest[], c: Catalog | null): Appt[] => requests.filter(confirmed).map((r) => realAppt(r, c));

/** Placed by the studio itself (a walk-in, a phone call): in the agenda and the studio, but not booked online. */
const byStudio = (a: Appt) => a.huidly?.channel === 'studio' || a.huidly?.channel === 'phone';

/** What was booked through the site and the app on a day: the appointments' prices and the gift cards sold that day. */
export function bookedOn(day: Date, appts: Appt[], orders: LiveOrder[]): number {
  const visits = appts.filter((a) => sameDay(a.start, day) && !byStudio(a)).reduce((sum, a) => sum + a.price, 0);
  const cards = liveOrders(orders)
    .filter((o) => sameDay(studioFace(o.createdAt), day))
    .reduce((sum, o) => sum + o.total, 0);
  return visits + cards;
}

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

/** This week day by day: what was done (by craft), the gift cards sold, and what is still booked (striped). */
export function realWeek(today: Date, now: Date, appts: Appt[], orders: LiveOrder[]): DaySales[] {
  const monday = addDays(startOfDay(today), -((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const day = appts.filter((a) => sameDay(a.start, date));
    return {
      date,
      crafts: byCraft(day.filter((a) => a.end.getTime() <= now.getTime())),
      shop: giftsOn(date, orders, now).reduce((sum, o) => sum + o.total, 0),
      booked: day.filter((a) => a.end.getTime() > now.getTime()).reduce((sum, a) => sum + a.price, 0),
    };
  });
}

/** How long a treatment holds before its refill, from Huidly's catalogue (0 when it has none). */
const refillDaysOf = (r: LiveRequest, c: Catalog | null) => c?.treatments.find((x) => x.id === r.treatment)?.refillDays ?? 0;

/**
 * Clients whose set grew out: their last treatment with a refill time was that many days ago or more, and nothing new is
 * asked for or planned. A client is her key from Huidly (or her e-mail address once the team signed in).
 */
export function realDue(now: Date, requests: LiveRequest[], c: Catalog | null): DueClient[] {
  const byClient = new Map<string, LiveRequest[]>();
  for (const r of requests) {
    const key = r.client.key ?? r.client.email ?? null;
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
    if (days < refillDaysOf(last.r, c)) continue;
    out.push({
      id: key,
      name: shortName(last.r),
      last: last.at,
      days,
      stylist: { name: specialistFor(last.r, c).name },
      shade: readNote(last.r.note, c).colour?.shade?.id ?? null,
      service: serviceOf(last.r, c),
    });
  }
  return out.sort((a, b) => b.days - a.days);
}
