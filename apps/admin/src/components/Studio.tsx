import type { CategoryId } from '@blanche/shared';
import { useEffect, useMemo, useRef, useState } from 'react';

import { hourOf } from '../data/format';
import { phaseOf, type Appt, type Station } from '../data/day';
import { inChair, waitingNow, type LiveEvent } from '../data/live';
import { seesMoney, useHuidlyTeam } from '../huidly/client';
import { bookedOnline } from '../huidly/data';
import { Accent, useI18n, type I18n } from '../i18n';
import { Stage, type Tip } from '../three/stage';
import { LEGEND, OVERVIEW, StudioScene, type PlaceKind, type StationView, type Waiting } from '../three/studio';
import { RealClientCard } from './ClientCard';
import { Head } from './ui';
import { visitState } from './Visit';

type Props = {
  appts: Appt[];
  day: Date;
  now: Date;
  today: boolean;
  events: LiveEvent[];
  stations: Station[];
  /** The studio's opening hours on the day on show, in minutes since midnight (null: closed), from Huidly. */
  hours: { open: number; close: number } | null;
  /** Huidly knows who arrived (visit state): only then the sofa and its legend mean something. */
  arrivals: boolean;
};

/** Keeps a Latin name in one piece inside Arabic text. */
const isolate = (name: string) => `⁨${name}⁩`;

/** A stylist's kind of place: a nail table for nails, the bed for lashes and brows, both for all three (Hawin). */
const kindOf = (crafts: CategoryId[]): PlaceKind => (crafts.includes('nails') ? (crafts.length > 1 ? 'duo' : 'table') : 'bed');

function stationViews(appts: Appt[], now: Date, today: boolean, open: boolean, i18n: I18n, stations: Station[]): StationView[] {
  const { t, text } = i18n;
  return stations.map(({ index }) => {
    const list = appts.filter((a) => a.station === index).sort((a, b) => a.start.getTime() - b.start.getTime());
    // Each place shows only its stylist's appointments from Huidly; without any that day she is not drawn in.
    if (!list.length) return { state: 'off', status: t('studio.none'), staffed: false, client: null };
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
 * The studio right now as a 3D model, from Huidly: each stylist at her station while she has appointments, the client
 * of the appointment going on now in the chair or on the lash bed, and on the sofa whoever the team marked arrived
 * before her time. Clicking a client opens her card beside the model. A booking that just came in lights her station
 * up; a visit marked paid sends a coin to the desk.
 */
export function StudioView({ appts, day, now, today, events, stations, hours, arrivals }: Props) {
  const i18n = useI18n();
  const { t, tn, eurExact, dayLong } = i18n;
  const money = seesMoney(useHuidlyTeam());
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<StudioScene | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const describe = useRef<(station: number) => Tip | null>(() => null);
  const select = useRef<(id: string | null) => void>(() => {});
  const isOpen = today && hours !== null && hourOf(now) * 60 >= hours.open && hourOf(now) * 60 < hours.close;
  const views = useMemo(() => stationViews(appts, now, today, isOpen, i18n, stations), [appts, now, today, isOpen, i18n, stations]);
  const busy = useMemo(() => (today ? inChair(appts, now) : []), [appts, now, today]);
  // On the sofa: who the team marked arrived and whose time has not started yet (Huidly since 20 Dec 2026).
  const sofa = useMemo(() => (today ? waitingNow(appts, now) : []), [appts, now, today]);
  const waiting: Waiting[] = sofa.slice(0, 3).map((a) => ({ id: a.id, name: a.client }));

  describe.current = (station) => {
    const list = appts.filter((a) => a.station === station);
    const current = today ? list.find((a) => phaseOf(a, now) === 'now') : undefined;
    const stylist = stations[station]?.stylist;
    if (!stylist) return null;
    if (current) {
      return {
        title: `${current.client} · ${i18n.text(current.service.name)}`,
        detail: [`${i18n.clock(current.start)}–${i18n.clock(current.end)}`, stylist.name, money ? t('req.from', { price: eurExact(current.price) }) : ''].filter(Boolean).join(' · '),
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
    // Built once per mount; the parent remounts this view when the language or the team changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scene.current?.update(views, waiting);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [views, waiting.map((w) => w.id).join()]);

  // A visit just marked paid: a coin flies from her station to the desk (with the amount for those who see money).
  const paidSeen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const paid = appts.filter((a) => visitState(a.huidly) === 'paid');
    const before = paidSeen.current;
    paidSeen.current = new Set(paid.map((a) => a.id));
    if (!before || !scene.current) return;
    for (const a of paid) {
      if (before.has(a.id)) continue;
      const at = a.huidly.visit?.paid?.at;
      if (!at || Date.now() - Date.parse(at) > 10 * 60000) continue;
      const amount = a.huidly.visit?.paid?.amount;
      scene.current.pay(a.station, money && amount !== undefined ? `+ ${eurExact(amount)}` : '✓', false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appts]);

  // A booking that just came in lights its station up; the moments before the page opened do not.
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = new Set(events.map((e) => e.id));
    if (!before || !scene.current) return;
    const fresh = events.filter((e) => !before.has(e.id));
    if (fresh.length > 10) return;
    for (const e of fresh) {
      if (e.kind !== 'request' || now.getTime() - e.at.getTime() > 10 * 60000) continue;
      if (e.request.status !== 'requested' && !bookedOnline(e.request)) continue;
      const index = stations.findIndex((s) => s.stylist.id === e.request.specialist);
      scene.current.booked(Math.max(0, index), t(bookedOnline(e.request) ? 'ev.bookedFloat' : 'ev.requestFloat'));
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
        <span className={`live-pill ${busy.length ? 'is-live' : ''}`}>
          <i />
          {sofa.length ? tn('studio.waiting', sofa.length) : `${busy.length} / ${stations.length}`}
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
            {arrivals ? (
              <span>
                <i style={{ background: LEGEND.wait }} /> {t('studio.legend.wait')}
              </span>
            ) : null}
          </div>
        </div>
        {card ? <RealClientCard key={card.id} appt={card} request={card.huidly} onClose={() => setOpen(null)} /> : null}
      </div>
    </section>
  );
}
