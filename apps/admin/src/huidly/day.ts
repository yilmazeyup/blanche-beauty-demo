import { ADD_ONS, isServiceId, sameDay, serviceById, SERVICES, type AddOnId, type Service } from '@blanche/shared';

import { HAWIN, HAWIN_STATION, type Appt } from '../data/day';
import type { LiveDay, LiveEvent } from '../data/live';
import { readNote, shortName, type Catalog, type LiveRequest } from './data';
import { studioFace } from './time';

// The studio's real day on top of the demo day. The demo team's appointments and events stay as the generator makes them
// (so the 3D studio and the agenda stay lively); the requests the studio confirmed in Huidly join them as Hawin's
// appointments at their exact time, and new requests come into the live feed. Only while the panel is connected.

/** The studio the 3D model and the agenda show; Hawin's lash lifts in Uden are not in this room. */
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

/** A confirmed request as an appointment of Hawin's: her client, the treatment with its extras, start and length. */
export function realAppt(r: LiveRequest, c: Catalog | null): Appt {
  const service = serviceOf(r, c);
  const note = readNote(r.note, c);
  const start = studioFace(r.start as string);
  const minutes = r.minutes ?? service.minutes;
  return {
    id: `hy-${r.id}`,
    stylist: HAWIN,
    station: HAWIN_STATION,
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

/** The demo day with Huidly's real appointments for that day and the requests that came in today. */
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
