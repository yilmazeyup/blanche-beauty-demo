import { ADD_ONS, isServiceId, serviceById, SERVICES, type AddOnId, type CategoryId, type Service } from '@blanche/shared';

import type { Appt, Station } from '../data/day';
import { readNote, shortName, specialistFor, type Catalog, type LiveRequest } from './data';
import { studioFace } from './time';

// Huidly's appointments as the panel's appointments: a confirmed one is an appointment of Hawin's or Kinga's at its
// exact time, at her station.

/** The treatment of an appointment as the panel knows it (the ids are the same as Blanche's menu), with Huidly's price. */
export function serviceOf(r: LiveRequest, c: Catalog | null): Service {
  const listed = c?.treatments.find((x) => x.id === r.treatment);
  const base = isServiceId(r.treatment) ? serviceById(r.treatment) : (SERVICES.find((s) => s.category === listed?.category) ?? serviceById('biab-nude'));
  return {
    ...base,
    name: isServiceId(r.treatment) ? base.name : (r.treatmentName ?? listed?.name ?? base.name),
    minutes: listed?.minutes ?? base.minutes,
    price: listed?.priceFrom ?? base.price,
  };
}

const CRAFTS: CategoryId[] = ['nails', 'lashes', 'brows'];

/**
 * A confirmed appointment as one of the specialist on it (Hawin or Kinga; Hawin when it names none the panel knows):
 * her client, the treatment with its extras, start and length, at her station.
 */
export function realAppt(r: LiveRequest, c: Catalog | null, stations: Station[]): Appt {
  const service = serviceOf(r, c);
  const note = readNote(r.note, c);
  const start = studioFace(r.start as string);
  const minutes = r.minutes ?? service.minutes;
  const who = specialistFor(r, c);
  const index = stations.findIndex((s) => s.stylist.id === who.id);
  const known = c?.specialists.find((s) => s.id === who.id);
  return {
    id: `hy-${r.id}`,
    stylist: index >= 0 ? stations[index].stylist : { id: who.id, name: who.name, crafts: CRAFTS.filter((x) => known?.categories.includes(x) ?? true) },
    station: Math.max(0, index),
    service,
    addOns: note.extras.flatMap((e) => ADD_ONS.filter((a) => a.id === e.known?.id).map((a): AddOnId => a.id)),
    shade: note.colour?.shade?.id ?? null,
    client: shortName(r),
    start,
    end: new Date(start.getTime() + minutes * 60000),
    price: service.price + note.extras.reduce((sum, e) => sum + (e.known?.price ?? 0), 0),
    huidly: r,
  };
}
