import { ADD_ONS, isServiceId, sameDay, serviceById, SERVICES, type AddOnId, type Service } from '@blanche/shared';

import { stationOf, type Appt } from '../data/day';
import type { LiveDay, LiveEvent } from '../data/live';
import { readNote, shortName, specialistFor, type Catalog, type LiveRequest } from './data';
import { studioFace } from './time';

// Huidly's requests as the panel's appointments: a request the studio confirmed is an appointment of Hawin's or
// Kinga's at its exact time, at her station. withHuidly lays them, and the new requests, over a generated day; the
// panel itself shows Huidly's data alone (huidly/real.ts).

/** The studio the 3D model and the agenda show. */
const ROOM = 'nijmegen';

/** The treatment of a request as the panel knows it (the ids are the same as Blanche's menu), with Huidly's price. */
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

/**
 * A confirmed request as an appointment of the specialist on it (Hawin or Kinga; Hawin when it names none the panel
 * knows): her client, the treatment with its extras, start and length.
 */
export function realAppt(r: LiveRequest, c: Catalog | null): Appt {
  const service = serviceOf(r, c);
  const note = readNote(r.note, c);
  const start = studioFace(r.start as string);
  const minutes = r.minutes ?? service.minutes;
  const station = stationOf(specialistFor(r, c).id);
  return {
    id: `hy-${r.id}`,
    stylist: station.stylist,
    station: station.index,
    service,
    addOns: note.extras.flatMap((e) => ADD_ONS.filter((a) => a.id === e.known?.id).map((a): AddOnId => a.id)),
    shade: note.colour?.shade?.id ?? null,
    client: shortName(r),
    start,
    end: new Date(start.getTime() + minutes * 60000),
    price: service.price + note.extras.reduce((sum, e) => sum + (e.known?.price ?? 0), 0),
    firstVisit: false,
    huidly: r,
  };
}

/** A generated day with Huidly's real appointments for that day and the requests that came in today. */
export function withHuidly(base: LiveDay, today: Date, requests: LiveRequest[], c: Catalog | null): LiveDay {
  const appts = requests
    .filter((r) => r.status === 'confirmed' && r.start && r.location === ROOM && sameDay(studioFace(r.start), base.day))
    .map((r) => realAppt(r, c));
  const events: LiveEvent[] = requests
    .map((r) => ({ r, at: studioFace(r.createdAt) }))
    .filter(({ at }) => sameDay(at, today))
    .map(({ r, at }) => ({ id: `hy-request-${r.id}`, at, kind: 'request', request: r, service: serviceOf(r, c), client: shortName(r) }));
  if (!appts.length && !events.length) return base;
  return {
    ...base,
    appts: [...base.appts, ...appts].sort((a, b) => a.start.getTime() - b.start.getTime()),
    events: [...base.events, ...events].sort((a, b) => a.at.getTime() - b.at.getTime()),
  };
}
