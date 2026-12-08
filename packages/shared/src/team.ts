import type { CategoryId, ServiceId } from './catalog';

/** The same ids as Huidly's specialists for Blanche. */
export type StylistId = 'hawin' | 'kinga';

export type Stylist = {
  id: StylistId;
  name: string;
  crafts: CategoryId[];
  /** Services she does not do within her crafts. */
  skips?: ServiceId[];
  /** Working days in the studio, as Date#getDay() values. */
  days: number[];
};

// The studio's real team (2 December 2026), as in Huidly's catalogue: Hawin, the owner, does nails, lashes and brows;
// Kinga does nails. Both work on every day the studio is open until the studio says otherwise. There are no portraits
// of them in the apps: they are shown by name.
export const STYLISTS: Stylist[] = [
  // Every day: the studio opens seven days a week since Hawin's "Blanche info" (6 Dec 2026).
  { id: 'hawin', name: 'Hawin', crafts: ['nails', 'lashes', 'brows'], days: [0, 1, 2, 3, 4, 5, 6] },
  { id: 'kinga', name: 'Kinga', crafts: ['nails'], days: [0, 1, 2, 3, 4, 5, 6] },
];

export function stylistById(id: StylistId): Stylist {
  return STYLISTS.find((s) => s.id === id) ?? STYLISTS[0];
}

/** Whether a stylist works on a day. */
export function worksAt(stylist: Stylist, day: Date): boolean {
  return stylist.days.includes(day.getDay());
}
