// Where Blanche works and how to reach it, from blanchebeauty.nl and pureclinics.nl (October 2026) and the studio's
// own answers (2 December 2026): one place, inside Pure Clinics in Nijmegen.

export type StudioLocationId = 'nijmegen';

type WeekHours = Record<number, { open: number; close: number } | null>;

export type StudioLocation = { id: StudioLocationId; city: string; address: string; postcode: string; hours: WeekHours };

export const LOCATIONS_BLANCHE: StudioLocation[] = [
  {
    id: 'nijmegen',
    city: 'Nijmegen',
    address: 'Sint Annastraat 1',
    postcode: '6524 EA',
    // Opening hours from Hawin's own "Blanche info" (6 Dec 2026); they replace the Salonized hours of 3 Dec.
    hours: {
      0: { open: 9, close: 17 },
      1: { open: 9, close: 17 },
      2: { open: 9, close: 21 },
      3: { open: 9, close: 17 },
      4: { open: 9, close: 21 },
      5: { open: 9, close: 17 },
      6: { open: 9, close: 17 },
    },
  },
];

export const STUDIO = {
  name: 'Blanche',
  /** Inside Pure Clinics, the skin clinic of the same family. */
  inside: 'Pure Clinics',
  phone: '06 39 04 95 60',
  phoneLink: '+31639049560',
  /** The studio's own address for clients (2 December 2026). */
  email: 'klantenserviceblanche@gmail.com',
  /** Chamber of Commerce (KvK) number. */
  kvk: '42230051',
  instagram: 'blanche.nl',
  /** Blanche's own domain since 19 Dec 2026: the website at the root, the app at /app/. */
  website: 'myblanche.nl',
  /**
   * A public score with a link to the reviews themselves, shown on Home as only that (never quoted reviews). None for
   * now (20 Dec 2026): the studio's old Salonized page (5.0 from 82) is no longer used, offers booking in the old
   * system, and part of its reviews are for a former hairdresser, not for nails, lashes or brows; the website dropped
   * it too. Set `{ score, count, url }` again once there is a source that is Blanche's own.
   */
  reviews: null as { score: number; count: number; url: string } | null,
  /** Free to cancel until this many hours before (Hawin, 3 Dec 2026: 24 hours); Huidly's catalogue (booking.cancel) wins. */
  cancelHours: 24,
  /** Whether a client may cancel a confirmed appointment herself at all (Huidly's booking.cancel.allowed). */
  cancelAllowed: true,
};

/** Pages of Blanche's website that the app links to (myblanche.nl, Blanche's own domain since 19 Dec 2026). */
export const SITE = {
  home: 'https://myblanche.nl/',
  /** Booking on the website, for a friend she shares her appointment with. */
  booking: 'https://myblanche.nl/afspraak/',
  privacy: 'https://myblanche.nl/privacy/',
  /** Terms (cancelling, gift cards, passes, the Club) and, at #herroepen, the 14 days to withdraw from an order. */
  terms: 'https://myblanche.nl/voorwaarden/',
  withdraw: 'https://myblanche.nl/voorwaarden/#herroepen',
  /** Mijn Blanche on the website: signed in, a client can also end her account there. */
  account: 'https://myblanche.nl/account/',
  /** A treatment's page: `${SITE.treatment}?id=biab-nude`. */
  treatment: 'https://myblanche.nl/behandeling/',
  /** "Live op je hand": the nail try-on with the phone's camera, which runs in the browser. */
  tryOnLive: 'https://myblanche.nl/kleurstudio/live/',
  /** The member app on the web. */
  app: 'https://myblanche.nl/app/',
};

export function locationBlanche(id: StudioLocationId): StudioLocation {
  return LOCATIONS_BLANCHE.find((l) => l.id === id) ?? LOCATIONS_BLANCHE[0];
}

/**
 * The place an appointment from Huidly names, or undefined for a place the studio no longer has (an old request may
 * still name one): screens then show no place rather than the wrong one.
 */
export const placeOf = (id: string | null | undefined): StudioLocation | undefined => LOCATIONS_BLANCHE.find((l) => l.id === id);

export function studioHours(day: Date, location: StudioLocationId = 'nijmegen'): { open: number; close: number } | null {
  return locationBlanche(location).hours[day.getDay()] ?? null;
}
