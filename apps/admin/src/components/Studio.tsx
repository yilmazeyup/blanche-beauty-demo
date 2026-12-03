import { studioHours, type CategoryId } from '@blanche/shared';
import { useEffect, useMemo, useRef, useState } from 'react';

import { hourOf } from '../data/format';
import { Stage, type Tip } from '../three/stage';
import { phaseOf, stationOf, type Appt, type Station } from '../data/day';
import { inStudio, type LiveEvent } from '../data/live';
import { bookedOnline } from '../huidly/data';
import { Accent, useI18n, type I18n } from '../i18n';
import { LEGEND, OVERVIEW, StudioScene, type PlaceKind, type StationView, type Waiting } from '../three/studio';
import { ClientCard, RealClientCard } from './ClientCard';
import { Head } from './ui';

type Props = { appts: Appt[]; day: Date; now: Date; today: boolean; events: LiveEvent[]; fast: boolean; stations: Station[] };

/** Keeps a Latin name in one piece inside Arabic text. */
const isolate = (name: string) => `⁨${name}⁩`;

/** A stylist's kind of place: a nail table for nails, the bed for lashes and brows, both for all three (Hawin). */
const kindOf = (crafts: CategoryId[]): PlaceKind => (crafts.includes('nails') ? (crafts.length > 1 ? 'duo' : 'table') : 'bed');

function stationViews(appts: Appt[], day: Date, now: Date, today: boolean, i18n: I18n, stations: Station[]): StationView[] {
  const { t, text } = i18n;
  const hours = studioHours(day);
  const open = today && hours !== null && hourOf(now) >= hours.open && hourOf(now) < hours.close;
  return stations.map(({ index }) => {
    const list = appts.filter((a) => a.station === index).sort((a, b) => a.start.getTime() - b.start.getTime());
    // Each place shows only its stylist's real appointments from Huidly; without any that day she is not drawn in.
    if (!list.length) return { state: 'off', status: t('studio.hawinNone'), staffed: false, client: null };
    const current = today ? list.find((a) => phaseOf(a, now) === 'now') : undefined;
    const next = today ? list.find((a) => a.start.getTime() > now.getTime()) : list[0];
    // Lashes and brows on the bed, nails at the table (only Hawin's place has both).
    const bed = (current ?? next ?? list[list.length - 1]).service.category !== 'nails';
    if (current) {
      return {
        state: 'busy',
        status: t('studio.busy', { service: text(current.service.name), time: current.end }),
        staffed: true,
        client: { id: current.id, name: current.client, with: t('studio.with', { client: isolate(current.client) }) },
        bed,
      };
    }
    if (next) return { state: 'free', status: t('studio.next', { time: next.start }), staffed: open, client: null, bed };
    return { state: 'done', status: t('studio.done'), staffed: open, client: null, bed };
  });
}

/**
 * The studio right now as a 3D model: each stylist at her station, clients in the chair, on the lash bed or waiting on
 * the sofa. Clicking a client opens her card beside the model. Payments, bookings, shop orders and tags play in it.
 */
export function StudioView({ appts, day, now, today, events, fast, stations }: Props) {
  const i18n = useI18n();
  const { t, tn, eur, dayLong } = i18n;
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<StudioScene | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const describe = useRef<(station: number) => Tip | null>(() => null);
  const select = useRef<(id: string | null) => void>(() => {});
  const views = useMemo(() => stationViews(appts, day, now, today, i18n, stations), [appts, day, now, today, i18n, stations]);
  const presence = useMemo(() => (today ? inStudio(appts, events, now) : { busy: [], waiting: [] }), [appts, events, now, today]);
  const waiting: Waiting[] = presence.waiting.slice(0, 3).map((a) => ({ id: a.id, name: a.client }));

  describe.current = (station) => {
    const list = appts.filter((a) => a.station === station);
    const current = today ? list.find((a) => phaseOf(a, now) === 'now') : undefined;
    const stylist = stations[station].stylist;
    if (current) {
      return {
        title: `${current.client} · ${i18n.text(current.service.name)}`,
        detail: `${i18n.clock(current.start)}–${i18n.clock(current.end)} · ${stylist.name} · ${eur(current.price)}`,
        hint: t('studio.hint'),
      };
    }
    return { title: stylist.name, detail: views[station]?.status ?? '' };
  };
  select.current = (id) => setOpen(id);

  useEffect(() => {
    const stage = new Stage(host.current!, {
      camera: OVERVIEW.camera,
      target: OVERVIEW.target,
      intro: [12, 15, 20],
      minDistance: 7,
      maxDistance: 30,
      maxPolarAngle: 1.25,
      fitAspect: 1.45,
      sway: 0.16,
    });
    const studio = new StudioScene(
      stage,
      {
        stylists: stations.map(({ stylist }) => {
          const kind = kindOf(stylist.crafts);
          return { id: stylist.id, name: stylist.name, kind, crafts: t(kind === 'duo' ? 'studio.all' : kind === 'table' ? 'studio.nails' : 'studio.lashes') };
        }),
        real: t('studio.real'),
        desk: t('studio.desk'),
        wall: t('studio.wall'),
        sofa: t('studio.sofa'),
        hint: t('studio.hint'),
      },
      (station) => describe.current(station),
      (id) => select.current(id),
    );
    scene.current = studio;
    return () => {
      studio.dispose();
      stage.dispose();
      scene.current = null;
    };
    // Built once per mount; the parent remounts this view when the language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scene.current?.update(views, waiting);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [views, waiting.map((w) => w.id).join()]);

  // What just happened plays in the model; the moments before the page opened do not.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = new Set(events.map((e) => e.id));
    if (!before || !scene.current) return;
    const fresh = events.filter((e) => !before.has(e.id));
    if (fresh.length > 10) return;
    for (const e of fresh) {
      if (e.kind === 'payment') scene.current.pay(e.appt.station, `+ ${eur(e.appt.price)}`, fast);
      else if (e.kind === 'booking') scene.current.booked(e.appt.station, t('agenda.new'));
      else if (e.kind === 'order') scene.current.order(`+ ${eur(e.order.total)}`);
      else if (e.kind === 'tag' && e.appt) scene.current.tagged(e.appt.station);
      else if (e.kind === 'request' && (e.request.status === 'requested' || bookedOnline(e.request)) && now.getTime() - e.at.getTime() < 10 * 60000)
        scene.current.booked(stationOf(e.request.specialist).index, t(bookedOnline(e.request) ? 'ev.bookedFloat' : 'ev.requestFloat'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const card = open ? appts.find((a) => a.id === open) : undefined;
  return (
    <section id="studio" className="panel studio-panel">
      <Head title={<Accent text={t('studio.title')} />} sub={today ? t('studio.sub') : t('studio.closedToday', { day: dayLong(day) })}>
        <span className={`live-pill ${presence.busy.length ? 'is-live' : ''}`}>
          <i />
          {presence.waiting.length ? tn('studio.waiting', presence.waiting.length) : `${presence.busy.length} / ${stations.length}`}
        </span>
        <button className="btn btn-soft btn-sm" onClick={() => scene.current?.flyHome()}>
          {t('studio.reset')}
        </button>
      </Head>
      <div className="scene-wrap">
        <div className="scene-host" ref={host} role="group" aria-label={t('studio.sub')}>
          <div className="scene-legend">
            <span>
              <i style={{ background: LEGEND.busy }} /> {t('studio.legend.busy')}
            </span>
            <span>
              <i style={{ background: LEGEND.free }} /> {t('studio.legend.free')}
            </span>
            <span>
              <i style={{ background: LEGEND.wait }} /> {t('studio.legend.wait')}
            </span>
          </div>
        </div>
        {card ? card.huidly ? <RealClientCard key={card.id} appt={card} request={card.huidly} onClose={() => setOpen(null)} /> : <ClientCard key={card.id} appt={card} onClose={() => setOpen(null)} /> : null}
      </div>
    </section>
  );
}
