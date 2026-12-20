import { addDays, startOfDay, type AddOnId, type CategoryId, type Service } from '@blanche/shared';

import type { Catalog, LiveRequest } from '../huidly/data';

/** Who works at a station: a specialist as Huidly's catalogue has her (Hawin, Kinga), with her crafts. */
export type Staff = { id: string; name: string; crafts: CategoryId[] };

/** One appointment in the studio, from Huidly: who, with whom, what, and its price from the menu. */
export type Appt = {
  id: string;
  stylist: Staff;
  /** The station: one per specialist, in the order of Huidly's catalogue (Hawin's place first). */
  station: number;
  service: Service;
  addOns: AddOnId[];
  shade: string | null;
  client: string;
  start: Date;
  end: Date;
  /** The menu's price for the treatment with its extras (a "from" price), not what was paid. */
  price: number;
  /** The appointment as Huidly has it. */
  huidly: LiveRequest;
};

export type Phase = 'done' | 'now' | 'later';

export type Station = { stylist: Staff; index: number };

const CRAFTS: CategoryId[] = ['nails', 'lashes', 'brows'];

/** The studio the panel shows: the signed-in person's clinic when Huidly names one, else the catalogue's first. */
export function homeOf(c: Catalog | null, locationId?: string): string {
  if (locationId && (!c || c.locations.some((l) => l.id === locationId))) return locationId;
  return c?.locations[0]?.id ?? 'nijmegen';
}

/**
 * The studio's places: one per specialist who works at the location, in the order of Huidly's catalogue (Hawin, who
 * does nails, lashes and brows, has a nail table and the lash & brow bed; Kinga, who does nails, a nail table).
 */
export function stationsOf(c: Catalog | null, location: string): Station[] {
  const all = c?.specialists ?? [];
  const here = all.filter((s) => s.locationId === location);
  return (here.length ? here : all).map((s, index) => ({ index, stylist: { id: s.id, name: s.name, crafts: CRAFTS.filter((x) => s.categories.includes(x)) } }));
}

export function phaseOf(a: Appt, now: Date): Phase {
  if (now.getTime() >= a.end.getTime()) return 'done';
  if (now.getTime() >= a.start.getTime()) return 'now';
  return 'later';
}

/** The day the studio view shows: today, or the next day the studio is open (by Huidly's opening hours). */
export function studioViewDay(now: Date, openOn: (day: Date) => boolean): Date {
  for (let d = 0; d < 7; d++) {
    const day = addDays(now, d);
    if (openOn(day)) return d === 0 ? now : startOfDay(day);
  }
  return now;
}
