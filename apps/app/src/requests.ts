import {
  formatEuro,
  isServiceId,
  nailNote,
  serviceById,
  type CafeItem,
  type Deal,
  type NailArt,
  type Look,
  type NailLength,
  type NailShape,
  type PolishShade,
  type Reward,
  type Service,
  type ServiceId,
} from '@blanche/shared';

import { isoDay, type RemoteAppointment } from './api';

// Appointments as Huidly keeps them, read with the app's own menu (photos, colours, texts): which treatment, what is
// still ahead, what can be cancelled, when a BIAB is due again, and the note the studio reads with a request.

/** The treatment in the app's menu for Huidly's id. */
export const serviceOf = (id: string): Service | undefined => (isServiceId(id) ? serviceById(id) : undefined);

/**
 * The treatment Huidly books for a service on the app's menu. The brows-and-lashes combination is a deal of the app,
 * not a treatment in Huidly: it is asked for as a brow lamination, and the deal in the note tells the studio the rest.
 */
export function huidlyTreatment(service: Service): ServiceId {
  if (service.id === 'brow-lash-combo') return 'brow-lamination';
  return service.id;
}

const startOf = (a: RemoteAppointment) => (a.start ? new Date(a.start).getTime() : new Date(`${a.date}T12:00:00`).getTime());

/** Whether it is still to come: asked for or confirmed, and not started (or, without a time yet, not a past day). */
export const isAhead = (a: RemoteAppointment, now = new Date()) =>
  (a.status === 'requested' || a.status === 'confirmed') && (a.start ? new Date(a.start).getTime() > now.getTime() : a.date >= isoDay(now));

/** Requests and appointments still ahead, soonest first. */
export const upcoming = (list: RemoteAppointment[] | null | undefined, now = new Date()) =>
  (list ?? []).filter((a) => isAhead(a, now)).sort((a, b) => startOf(a) - startOf(b));

/** Everything else: done, or cancelled. Latest first. */
export const earlier = (list: RemoteAppointment[] | null | undefined, now = new Date()) =>
  (list ?? []).filter((a) => !isAhead(a, now)).sort((a, b) => startOf(b) - startOf(a));

/** Huidly cancels a request or an appointment until it starts. */
export const cancellable = isAhead;

/**
 * A fresh set: the last confirmed treatment that grows out (BIAB) is at least `refillDays − 7` days old, and nothing of
 * the same craft is planned. Offers the same treatment again.
 */
export function refillFrom(list: RemoteAppointment[] | null | undefined, now = new Date()) {
  const today = isoDay(now);
  const done = (list ?? [])
    .filter((a) => a.status === 'confirmed' && (a.start ? new Date(a.start).getTime() < now.getTime() : a.date < today))
    .map((a) => ({ a, service: serviceOf(a.treatment) }))
    .filter((x): x is { a: RemoteAppointment; service: Service } => !!x.service?.refill)
    .sort((x, y) => startOf(y.a) - startOf(x.a))[0];
  if (!done) return null;
  const due = done.service.refill!.days;
  const days = Math.floor((now.getTime() - startOf(done.a)) / 86400000);
  if (days < due - 7) return null;
  const planned = upcoming(list, now).some((a) => serviceOf(a.treatment)?.category === done.service.category);
  if (planned) return null;
  return { last: done.a, service: done.service, days, due };
}

export type Moment = 'quiet' | 'chat' | '';

/**
 * What the studio reads with a booking, in Dutch, the studio's language, whatever the app's language:
 * "Nail art: … · Kleur: … · Lengte: … · Vorm: … · Look: … · Deal: … · Moment: … · Koffie: … · <own note>", at most
 * 500 characters. Only what the treatment asks is passed in. A deal or a Club reward goes in here too.
 */
export function noteFor(p: {
  service: Service;
  /** The designs she picked within her nail art level. */
  art: NailArt[];
  shade?: PolishShade | null;
  /** The nails' length and shape (nail treatments only). */
  length?: NailLength | null;
  shape?: NailShape | null;
  look?: Look | null;
  deal?: Deal | null;
  reward?: Reward | null;
  moment: Moment;
  /** A drink from Blanche Café, ready when she comes in. */
  coffee?: CafeItem | null;
  own: string;
}): string {
  const lines: string[] = [];
  if (p.art.length) lines.push(`Nail art: ${p.art.map((a) => a.name.nl).join(', ')}`);
  if (p.shade) lines.push(`Kleur: ${p.shade.name}`);
  lines.push(...nailNote(p.length, p.shape));
  if (p.look) lines.push(`Look: ${p.look.name}`);
  if (p.deal) {
    const asked = huidlyTreatment(p.service) !== p.service.id ? ` (${p.service.name.nl})` : '';
    lines.push(`Deal: ${p.deal.title.nl}, ${formatEuro(p.deal.price, 'nl')}${asked}`);
  }
  if (p.reward) lines.push(`Beloning: ${p.reward.name.nl}`);
  if (p.moment) lines.push(p.moment === 'quiet' ? 'Moment: liever rustig' : 'Moment: zin in een praatje');
  if (p.coffee) lines.push(`Koffie: ${p.coffee.name.nl}, klaar bij binnenkomst`);
  const own = p.own.trim();
  if (own) lines.push(own);
  return lines.join(' · ').slice(0, 500);
}
