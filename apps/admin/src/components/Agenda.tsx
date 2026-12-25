import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

import { specialistFor, useHuidly, type LiveRequest } from '../huidly/data';
import { changeBlock, Clash, moveAppointment, saveHours, useSchedule, type Block, type Conflict, type DayPlan, type WorkSlot } from '../huidly/schedule';
import { studioIso } from '../huidly/time';
import { Accent, useI18n } from '../i18n';
import { ClashDialog, UndoBar, type Undo } from './agenda/Dialogs';
import {
  apptEvent,
  clamp,
  END,
  keyOf,
  laneEvents,
  mondayOf,
  openRequests,
  plusDays,
  range,
  sideBySide,
  snap,
  START,
  STEP,
  toClock,
  toMin,
  weekdayOf,
  weekNumber,
  dateOf,
  treatmentName,
  type CalEvent,
} from './agenda/model';
import { CreatePanel, DetailsPanel, type Selection } from './agenda/Panels';
import { Icon } from './Icon';
import { Head } from './ui';
import { visitState } from './Visit';
import { useResource } from '../huidly/resource';

/**
 * The studio's agenda, like a paper diary that answers back (user, 8 Dec 2026: "haftalık düzenlenebilmeli, Google
 * Calendar gibi, esnek"): a week (or a day; a phone opens on the day) from 07:00 to 22:00 in quarters of an hour, with a
 * lane per stylist in every day. Appointments from Huidly in her colour, open requests above their day, blocks without
 * a client, her working hours as the open paper and the rest shaded. With a mouse an appointment or a block is dragged
 * to another time, day or stylist and made longer at its lower edge; dragging over open time places a walk-in, a phone
 * booking or a block; a click opens the details. "Werktijden" turns the same grid into her working hours, for this week
 * only or for every week.
 */

type View = 'week' | 'day';
type Mode = 'appts' | 'hours';
/** A working window being edited, per "date|col": on, from and to in minutes. */
type HoursDraft = Record<string, { on: boolean; from: number; to: number }>;

type Gesture =
  | { kind: 'move' | 'resize'; ev: Extract<CalEvent, { type: 'appt' | 'block' }>; grab: number }
  | { kind: 'create'; anchor: number }
  | { kind: 'hours-top' | 'hours-bottom' | 'hours-paint'; anchor: number };

/** Where a gesture is now: the lane under the pointer and the minutes it covers. */
type Ghost = { date: string; col: string; start: number; end: number };

const STYLE_OF: Record<string, string> = { hawin: 'col-hawin', kinga: 'col-kinga' };
/** Every quarter of an hour the grid shows, for the hour pickers. */
const QUARTERS = Array.from({ length: (END - START) / STEP + 1 }, (_, i) => START + i * STEP);
const colClass = (col: string) => STYLE_OF[col] ?? 'col-other';

function useMedia(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}

export function Agenda({ now }: { now: Date }) {
  const i18n = useI18n();
  const { t, weekdayShort, dayMonth, monthYear, dayLong, say } = i18n;
  const hy = useHuidly();
  const phone = useMedia('(max-width: 760px)');
  // A phone shows one day; a tablet opens on one day too (seven days of two lanes are narrow there), and can switch.
  const narrow = useMedia('(max-width: 1023px)');
  const todayKey = keyOf(now);
  const [view, setView] = useState<View>(() => (window.matchMedia('(max-width: 1023px)').matches ? 'day' : 'week'));
  useEffect(() => {
    if (phone || narrow) setView('day');
  }, [phone, narrow]);
  const [anchor, setAnchor] = useState(todayKey);
  const [mode, setMode] = useState<Mode>('appts');
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());

  const days = useMemo(() => (view === 'week' ? Array.from({ length: 7 }, (_, i) => plusDays(mondayOf(anchor), i)) : [anchor]), [view, anchor]);
  const sched = useSchedule(days[0], days[days.length - 1]);
  const plans = useMemo(() => new Map<string, DayPlan>((sched.data?.days ?? []).map((d) => [d.date, d])), [sched.data]);
  const specialists = useMemo(
    () => sched.data?.specialists ?? hy.catalog?.specialists ?? [{ id: 'hawin', name: 'Hawin', locationId: 'nijmegen', categories: ['nails', 'lashes', 'brows'] }],
    [sched.data, hy.catalog],
  );
  const lanes = specialists.filter((s) => !hidden.has(s.id));
  const nameOf = useCallback((col: string) => specialists.find((s) => s.id === col)?.name ?? col, [specialists]);
  const location = specialists[0]?.locationId ?? 'nijmegen';

  // What the grid shows: Huidly's appointments and requests, the schedule's blocks and hours off.
  const events = useMemo(() => laneEvents(hy.requests, hy.catalog, [...plans.values()], days), [hy.requests, hy.catalog, plans, days]);
  const open = useMemo(() => openRequests(hy.requests, hy.catalog, days), [hy.requests, hy.catalog, days]);
  // Which visits carry a Club item (a reward, deal, friend's code or pass), for a crown on them; nothing without the Club.
  const club = useResource<{ items: { appointment: string }[] }>(`/club/items?from=${days[0]}&to=${days[days.length - 1]}`, 120000);
  const withClub = useMemo(() => new Set((club.data?.items ?? []).map((x) => x.appointment)), [club.data]);

  // Panels, dialogs and the bar at the bottom.
  const [details, setDetails] = useState<{ type: 'appt' | 'block' | 'away'; id: string } | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [clash, setClash] = useState<{ conflicts: Conflict[]; who: string; retry: () => void } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  /** Runs a change: the panel only opens for Blanche's team, signed in (App.tsx). */
  const asTeam = useCallback((action: () => void) => action(), []);

  // ── Working hours, while they are being edited ─────────────────────────
  const [draft, setDraft] = useState<HoursDraft>({});
  const [scope, setScope] = useState<'week' | 'always'>('week');
  const [saving, setSaving] = useState(false);
  const windowOf = useCallback(
    (date: string, col: string): { on: boolean; from: number; to: number } => {
      const own = draft[`${date}|${col}`];
      if (own) return own;
      const w = plans.get(date)?.staff[col]?.window;
      return w ? { on: true, from: toMin(w.from), to: toMin(w.to) } : { on: false, from: 9 * 60, to: 17 * 60 };
    },
    [draft, plans],
  );
  const changes = Object.keys(draft).length;
  useEffect(() => setDraft({}), [days[0], view]);

  const saveDraft = async () => {
    setSaving(true);
    setFailed(null);
    try {
      const bySpecialist = new Map<string, Record<string, WorkSlot>>();
      for (const [key, w] of Object.entries(draft)) {
        const [date, col] = key.split('|');
        const slots = bySpecialist.get(col) ?? {};
        slots[String(weekdayOf(date))] = { on: w.on, from: toClock(w.from), to: toClock(w.to) };
        bySpecialist.set(col, slots);
      }
      for (const [specialist, slots] of bySpecialist) await saveHours({ specialist, scope, week: mondayOf(days[0]), days: slots });
      setDraft({});
      setUndo({ text: t(scope === 'always' ? 'cal.h.savedAlways' : 'cal.h.saved') });
    } catch {
      setFailed(t('hy.err.generic'));
    } finally {
      setSaving(false);
    }
  };

  // ── The grid's geometry ─────────────────────────────────────────────────
  const scroller = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // Opens on the morning, or on now when today is on screen.
  useLayoutEffect(() => {
    const el = scroller.current;
    const grid = body.current;
    if (!el || !grid) return;
    const ppm = grid.offsetHeight / (END - START);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const at = days.includes(todayKey) && nowMin > 9 * 60 + 30 && nowMin < END ? nowMin - 90 : 8 * 60 + 30;
    el.scrollTop = Math.max(0, (at - START) * ppm);
    // Only when the days on screen change, not with every minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0], view]);

  const [ghost, setGhost] = useState<(Ghost & { kind: Gesture['kind']; id?: string }) | null>(null);
  const gesture = useRef<{
    g: Gesture;
    pointer: number;
    x0: number;
    y0: number;
    moved: boolean;
    lanes: { rect: DOMRect; date: string; col: string }[];
    origin: Ghost;
  } | null>(null);

  const minuteAt = (clientY: number) => {
    const grid = body.current;
    if (!grid) return START;
    const rect = grid.getBoundingClientRect();
    return START + ((clientY - rect.top) / rect.height) * (END - START);
  };
  const laneAt = (clientX: number, fallback: { date: string; col: string }) => {
    const lanesNow = gesture.current?.lanes ?? [];
    return lanesNow.find((l) => clientX >= l.rect.left && clientX <= l.rect.right) ?? fallback;
  };
  /** Whether a stylist does an appointment's treatment (Kinga does nails only). */
  const canGive = useCallback(
    (col: string, r: LiveRequest) => {
      const category = hy.catalog?.treatments.find((x) => x.id === r.treatment)?.category;
      const s = specialists.find((x) => x.id === col);
      return Boolean(s && (!category || s.categories.includes(category)));
    },
    [hy.catalog, specialists],
  );

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const laneEl = target.closest<HTMLElement>('[data-lane]');
    if (!laneEl || target.closest('button:not([data-ev]), a, input, select')) return;
    const date = laneEl.dataset.date as string;
    const col = laneEl.dataset.col as string;
    const evEl = target.closest<HTMLElement>('[data-ev]');
    const handle = target.closest<HTMLElement>('[data-handle]')?.dataset.handle;
    const at = minuteAt(e.clientY);
    let g: Gesture;
    let origin: Ghost;
    if (mode === 'hours') {
      const w = windowOf(date, col);
      if (handle === 'top' || handle === 'bottom') g = { kind: handle === 'top' ? 'hours-top' : 'hours-bottom', anchor: at };
      else if (!w.on || at < w.from || at > w.to) g = { kind: 'hours-paint', anchor: snap(at) };
      else return;
      origin = { date, col, start: w.on ? w.from : snap(at), end: w.on ? w.to : snap(at) + 60 };
    } else if (evEl) {
      const ev = [...(events.get(`${date}|${col}`) ?? [])].find((x) => x.id === evEl.dataset.ev);
      if (!ev || ev.type === 'away') {
        if (ev) setDetails({ type: 'away', id: ev.id });
        return;
      }
      g = { kind: handle === 'end' ? 'resize' : 'move', ev, grab: at - ev.start };
      origin = { date: ev.date, col: ev.col, start: ev.start, end: ev.end };
    } else {
      g = { kind: 'create', anchor: snap(at) };
      origin = { date, col, start: snap(at), end: snap(at) + 60 };
    }
    // A finger scrolls the agenda; it taps to open or to place something (no dragging by touch).
    const lanesNow = [...(body.current?.querySelectorAll<HTMLElement>('[data-lane]') ?? [])].map((el) => ({
      rect: el.getBoundingClientRect(),
      date: el.dataset.date as string,
      col: el.dataset.col as string,
    }));
    gesture.current = { g, pointer: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, lanes: lanesNow, origin };
    if (e.pointerType !== 'touch') {
      e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const cur = gesture.current;
    if (!cur || cur.pointer !== e.pointerId) return;
    if (!cur.moved && Math.hypot(e.clientX - cur.x0, e.clientY - cur.y0) < 5) return;
    if (e.pointerType === 'touch') {
      // The finger is scrolling.
      gesture.current = null;
      return;
    }
    cur.moved = true;
    // Near the top or bottom of the visible hours, the grid scrolls along.
    const el = scroller.current;
    if (el) {
      const r = el.getBoundingClientRect();
      if (e.clientY < r.top + 36) el.scrollTop -= 14;
      else if (e.clientY > r.bottom - 36) el.scrollTop += 14;
    }
    const at = minuteAt(e.clientY);
    const { g, origin } = cur;
    if (g.kind === 'move') {
      const length = origin.end - origin.start;
      const start = clamp(snap(at - g.grab), START, END - length);
      const lane = laneAt(e.clientX, origin);
      // An appointment only goes to someone who gives its treatment; a block may go to anyone.
      const col = g.ev.type === 'appt' && !canGive(lane.col, g.ev.r) ? origin.col : lane.col;
      setGhost({ kind: 'move', id: g.ev.id, date: lane.date, col, start, end: start + length });
    } else if (g.kind === 'resize') {
      const end = clamp(snap(at), origin.start + STEP, END);
      setGhost({ kind: 'resize', id: g.ev.id, ...origin, end });
    } else if (g.kind === 'create' || g.kind === 'hours-paint') {
      const a = g.anchor;
      const b = clamp(snap(at), START, END);
      const start = Math.min(a, b);
      const end = Math.max(a, b, start + STEP);
      setGhost({ kind: g.kind, date: origin.date, col: origin.col, start, end: Math.min(end, END) });
    } else if (g.kind === 'hours-top') {
      setGhost({ kind: g.kind, ...origin, start: clamp(snap(at), START, origin.end - STEP) });
    } else if (g.kind === 'hours-bottom') {
      setGhost({ kind: g.kind, ...origin, end: clamp(snap(at), origin.start + STEP, END) });
    }
  };

  const finish = (e: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const cur = gesture.current;
    if (!cur || cur.pointer !== e.pointerId) return;
    gesture.current = null;
    const shown = ghost;
    setGhost(null);
    if (cancelled) return;
    const { g, origin } = cur;
    if (!cur.moved) {
      // A click (or a tap): open what was clicked, or place something at that quarter.
      if (g.kind === 'move' || g.kind === 'resize') setDetails({ type: g.ev.type, id: g.ev.id });
      else if (g.kind === 'create') setSelection({ date: origin.date, col: origin.col, start: origin.start, end: origin.end });
      else if (g.kind === 'hours-paint') editWindow(origin.date, origin.col, { on: true, from: origin.start, to: origin.end });
      return;
    }
    if (!shown) return;
    if (g.kind === 'move' || g.kind === 'resize') {
      if (shown.date === origin.date && shown.col === origin.col && shown.start === origin.start && shown.end === origin.end) return;
      if (g.ev.type === 'appt') place(g.ev.r, shown);
      else moveBlock(g.ev.b, shown);
    } else if (g.kind === 'create') setSelection({ date: shown.date, col: shown.col, start: shown.start, end: shown.end });
    else editWindow(shown.date, shown.col, { on: true, from: shown.start, to: shown.end });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (gesture.current) {
        gesture.current = null;
        setGhost(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const editWindow = (date: string, col: string, w: { on: boolean; from: number; to: number }) => setDraft((d) => ({ ...d, [`${date}|${col}`]: w }));

  // ── Changes ─────────────────────────────────────────────────────────────

  /** Moves or resizes an appointment; shown at once, with undo, or the clash when Huidly says it does not fit. */
  const place = (r: LiveRequest, to: Ghost, force = false, undoing = false) =>
    asTeam(async () => {
      setFailed(null);
      const time = toClock(to.start);
      const shownAs: LiveRequest = { ...r, date: to.date, start: studioIso(to.date, time), minutes: to.end - to.start, specialist: to.col };
      const from = apptEvent(r, hy.catalog);
      try {
        const next = await moveAppointment(r, { date: to.date, time, minutes: to.end - to.start, specialist: to.col, force }, shownAs);
        const first = (next.client.name || '').split(/\s+/)[0] || t('cal.client');
        if (undoing) {
          setUndo({ text: t('cal.u.undone') });
          return;
        }
        setUndo({
          text: t('cal.u.moved', { name: first, when: `${dayMonth(dateOf(to.date))} ${time}`, who: nameOf(to.col) }),
          undo: from ? () => place(next, { date: from.date, col: from.col, start: from.start, end: from.end }, true, true) : undefined,
          mail: next.client.email ? { id: next.id, name: first } : undefined,
        });
      } catch (error) {
        if (error instanceof Clash) setClash({ conflicts: error.conflicts, who: nameOf(to.col), retry: () => place(r, to, true) });
        else setFailed(t('hy.err.generic'));
      }
    });

  const moveBlock = (b: Block, to: Ghost) =>
    asTeam(async () => {
      setFailed(null);
      try {
        await changeBlock(b, { date: to.date, from: toClock(to.start), to: toClock(to.end), col: to.col });
        setUndo({
          text: t('cal.u.block', { kind: t(`cal.kind.${b.kind}`), when: `${dayMonth(dateOf(to.date))} ${toClock(to.start)}` }),
          undo: () => void changeBlock({ ...b, date: to.date, col: to.col, from: toClock(to.start), to: toClock(to.end) }, { date: b.date, from: b.from, to: b.to, col: b.col }),
        });
      } catch {
        setFailed(t('hy.err.generic'));
      }
    });

  // ── Drawing ─────────────────────────────────────────────────────────────

  const hours = Array.from({ length: (END - START) / 60 + 1 }, (_, i) => START / 60 + i);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const showNow = days.includes(todayKey) && nowMin >= START && nowMin <= END;
  const pct = (m: number) => `${((m - START) / (END - START)) * 100}%`;
  const span = (a: number, b: number): CSSProperties => ({ top: pct(a), height: `${((b - a) / (END - START)) * 100}%` });
  const label = view === 'week' ? `${dayMonth(dateOf(days[0]))} – ${dayMonth(dateOf(days[6]))}` : `${dayLong(dateOf(anchor)).replace(/^./, (c) => c.toUpperCase())}`;
  const step = (dir: number) => setAnchor((a) => plusDays(a, dir * (view === 'week' ? 7 : 1)));
  const openCount = open.length;

  const detailsEvent = useMemo(() => {
    if (!details) return null;
    for (const list of events.values()) {
      const found = list.find((x) => x.id === details.id);
      if (found) return found;
    }
    // An open request is not in the grid.
    const r = hy.requests.find((x) => x.id === details.id);
    return r ? ({ type: 'appt', id: r.id, r, date: r.date, col: specialistFor(r, hy.catalog).id, start: 0, end: 0 } as CalEvent) : null;
  }, [details, events, hy.requests, hy.catalog]);

  return (
    <section id="agenda" className={`panel cal-panel mode-${mode}`}>
      <Head title={<Accent text={t('agenda.title')} />} sub={t(mode === 'hours' ? 'cal.h.sub' : phone ? 'cal.tipTouch' : 'cal.sub')} />

      <div className="cal-bar">
        <div className="cal-nav">
          <button className="btn btn-soft btn-xs" onClick={() => setAnchor(todayKey)} disabled={days.includes(todayKey)}>
            {t('cal.today')}
          </button>
          <button className="cal-icon" onClick={() => step(-1)} aria-label={t('cal.prev')}>
            <Icon name="prev" size={18} />
          </button>
          <button className="cal-icon" onClick={() => step(1)} aria-label={t('cal.next')}>
            <Icon name="next" size={18} />
          </button>
          <h3 className="cal-range">
            {label}
            <small>{view === 'week' ? `${monthYear(dateOf(days[3]))} · ${t('cal.weekNo', { n: weekNumber(days[0]) })}` : monthYear(dateOf(anchor))}</small>
          </h3>
        </div>
        <div className="cal-tools">
          <div className="cal-who" role="group" aria-label={t('cal.who')}>
            {specialists.map((s) => {
              const on = !hidden.has(s.id);
              return (
                <button
                  key={s.id}
                  className={`${colClass(s.id)} ${on ? 'is-on' : ''}`}
                  aria-pressed={on}
                  onClick={() =>
                    setHidden((h) => {
                      const next = new Set(h);
                      if (next.has(s.id)) next.delete(s.id);
                      else if (specialists.length - next.size > 1) next.add(s.id);
                      return next;
                    })
                  }
                >
                  <i aria-hidden="true" />
                  {s.name}
                </button>
              );
            })}
          </div>
          {!phone ? (
            <div className="req-seg" role="group" aria-label={t('cal.view')}>
              <button className={view === 'day' ? 'is-on' : ''} aria-pressed={view === 'day'} onClick={() => setView('day')}>
                {t('cal.day')}
              </button>
              <button className={view === 'week' ? 'is-on' : ''} aria-pressed={view === 'week'} onClick={() => setView('week')}>
                {t('cal.week')}
              </button>
            </div>
          ) : null}
          <div className="req-seg" role="group" aria-label={t('cal.mode')}>
            <button className={mode === 'appts' ? 'is-on' : ''} aria-pressed={mode === 'appts'} onClick={() => setMode('appts')}>
              {t('cal.appts')}
            </button>
            <button className={mode === 'hours' ? 'is-on' : ''} aria-pressed={mode === 'hours'} onClick={() => setMode('hours')}>
              {t('cal.hours')}
            </button>
          </div>
        </div>
      </div>

      {mode === 'hours' ? (
        <div className="cal-hoursbar" role="region" aria-label={t('cal.hours')}>
          <p>{changes ? t(changes === 1 ? 'cal.h.changes.one' : 'cal.h.changes.other', { n: changes }) : t('cal.h.help')}</p>
          <div className="cal-hoursbar-side">
            <span>{t('cal.h.for')}</span>
            <div className="req-seg" role="radiogroup" aria-label={t('cal.h.for')}>
              <button role="radio" aria-checked={scope === 'week'} className={scope === 'week' ? 'is-on' : ''} onClick={() => setScope('week')}>
                {t('cal.h.week')}
              </button>
              <button role="radio" aria-checked={scope === 'always'} className={scope === 'always' ? 'is-on' : ''} onClick={() => setScope('always')}>
                {t('cal.h.always')}
              </button>
            </div>
            <button className="btn btn-primary btn-sm" disabled={!changes || saving} onClick={() => asTeam(() => void saveDraft())}>
              <Icon name="check" size={15} /> {t('cal.h.save')}
            </button>
            <button className="btn btn-soft btn-sm" disabled={!changes || saving} onClick={() => setDraft({})}>
              {t('cal.h.discard')}
            </button>
          </div>
        </div>
      ) : null}

      {failed ? (
        <p className="req-error" role="alert">
          {failed}
        </p>
      ) : null}
      {sched.status === 'error' && !sched.data ? (
        <p className="req-offline" role="alert">
          {t('cal.error')}
        </p>
      ) : null}

      <div className={`cal view-${view}`} style={{ '--days': days.length, '--lanes': lanes.length } as CSSProperties}>
        <div className="cal-scroll" ref={scroller}>
          <div className="cal-head">
            <div className="cal-corner">{openCount ? <span className="cal-open-count">{t('cal.openCount', { n: openCount })}</span> : null}</div>
            {days.map((date) => {
              const plan = plans.get(date);
              const closed = plan ? !plan.hours[location] : false;
              const isToday = date === todayKey;
              return (
                <div key={date} className={`cal-dayhead ${isToday ? 'is-today' : ''} ${closed ? 'is-closed' : ''}`}>
                  <button
                    className="cal-daytitle"
                    onClick={() => {
                      setAnchor(date);
                      setView('day');
                    }}
                    disabled={view === 'day'}
                    aria-label={dayLong(dateOf(date))}
                    aria-current={isToday ? 'date' : undefined}
                  >
                    <span>{weekdayShort(dateOf(date))}</span>
                    <b>{dateOf(date).getDate()}</b>
                  </button>
                  <div className="cal-lanes-head">
                    {lanes.map((s) => {
                      const staff = plan?.staff[s.id];
                      const w = mode === 'hours' ? windowOf(date, s.id) : null;
                      const changed = Boolean(draft[`${date}|${s.id}`]);
                      return (
                        <div key={s.id} className={`cal-lanehead ${colClass(s.id)} ${changed ? 'is-changed' : ''}`}>
                          <b>{lanes.length > 1 || view === 'day' ? s.name : ''}</b>
                          <small>
                            {closed
                              ? t('cal.closed')
                              : mode === 'hours' && w
                                ? w.on
                                  ? range(toClock(w.from), toClock(w.to))
                                  : t('cal.off')
                                : staff?.window
                                  ? range(staff.window.from, staff.window.to)
                                  : t('cal.off')}
                          </small>
                          {mode === 'hours' && view === 'day' && !closed && w?.on ? (
                            <span className="cal-hours-pick">
                              <select
                                aria-label={`${s.name} · ${t('cal.from')}`}
                                value={w.from}
                                onChange={(e) => editWindow(date, s.id, { ...w, from: Math.min(Number(e.target.value), w.to - STEP) })}
                              >
                                {QUARTERS.filter((m) => m < END).map((m) => (
                                  <option key={m} value={m}>
                                    {toClock(m)}
                                  </option>
                                ))}
                              </select>
                              <span aria-hidden="true">–</span>
                              <select aria-label={`${s.name} · ${t('cal.to')}`} value={w.to} onChange={(e) => editWindow(date, s.id, { ...w, to: Math.max(Number(e.target.value), w.from + STEP) })}>
                                {QUARTERS.filter((m) => m > START).map((m) => (
                                  <option key={m} value={m}>
                                    {toClock(m)}
                                  </option>
                                ))}
                              </select>
                            </span>
                          ) : null}
                          {mode === 'hours' && !closed && w ? (
                            <button
                              className="cal-dayoff"
                              onClick={() =>
                                editWindow(
                                  date,
                                  s.id,
                                  w.on ? { ...w, on: false } : { on: true, from: toMin(plan?.hours[location]?.open ?? '09:00'), to: toMin(plan?.hours[location]?.close ?? '17:00') },
                                )
                              }
                            >
                              {w.on ? t('cal.h.dayOff') : t('cal.h.work')}
                            </button>
                          ) : null}
                          {mode === 'hours' && staff?.planned && !changed ? (
                            <button
                              className="cal-reset"
                              title={t('cal.h.reset')}
                              onClick={() =>
                                asTeam(
                                  () =>
                                    void saveHours({
                                      specialist: s.id,
                                      scope: 'week',
                                      week: mondayOf(date),
                                      reset: true,
                                      days: { [String(weekdayOf(date))]: { on: true, from: '09:00', to: '17:00' } },
                                    }).catch(() => setFailed(t('hy.err.generic'))),
                                )
                              }
                            >
                              <Icon name="undo" size={13} /> {t('cal.h.planned')}
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                  {mode === 'appts' ? (
                    <div className="cal-allday">
                      {open
                        .filter((o) => o.date === date && !hidden.has(o.col))
                        .map((o) => (
                          <button key={o.r.id} className={`cal-request ${colClass(o.col)}`} onClick={() => setDetails({ type: 'appt', id: o.r.id })}>
                            <em>{t('cal.request')}</em> {(o.r.client.name || '').split(/\s+/)[0]} · {t(`part.${o.part}`)}
                          </button>
                        ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="cal-body" ref={body} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={(e) => finish(e)} onPointerCancel={(e) => finish(e, true)}>
            <div className="cal-gutter" aria-hidden="true">
              {hours.map((h) => (
                <span key={h} style={{ top: pct(h * 60) }}>
                  {String(h).padStart(2, '0')}:00
                </span>
              ))}
              {showNow ? (
                <b className="cal-now-label" style={{ top: pct(nowMin) }}>
                  {toClock(nowMin)}
                </b>
              ) : null}
            </div>
            {days.map((date) => {
              const plan = plans.get(date);
              const hoursToday = plan?.hours[location] ?? null;
              const isToday = date === todayKey;
              return (
                <div key={date} className={`cal-day ${isToday ? 'is-today' : ''}`}>
                  {lanes.map((s) => {
                    const key = `${date}|${s.id}`;
                    const list = events.get(key) ?? [];
                    const placed = sideBySide(list.filter((x) => x.type !== 'away'));
                    const staff = plan?.staff[s.id];
                    const w = mode === 'hours' ? windowOf(date, s.id) : staff?.window ? { on: true, from: toMin(staff.window.from), to: toMin(staff.window.to) } : { on: false, from: 0, to: 0 };
                    const openFrom = hoursToday ? toMin(hoursToday.open) : END;
                    const openTo = hoursToday ? toMin(hoursToday.close) : END;
                    const drawing = ghost && ghost.date === date && ghost.col === s.id ? ghost : null;
                    return (
                      <div key={s.id} className={`cal-lane ${colClass(s.id)}`} data-lane="" data-date={date} data-col={s.id}>
                        {/* The paper: closed time, time she does not work, and her working hours left open. */}
                        {!hoursToday ? (
                          <div className="cal-shade is-closed" style={span(START, END)} />
                        ) : (
                          <>
                            {openFrom > START ? <div className="cal-shade is-closed" style={span(START, openFrom)} /> : null}
                            {openTo < END ? <div className="cal-shade is-closed" style={span(openTo, END)} /> : null}
                            {!w.on ? (
                              <div className="cal-shade is-off" style={span(openFrom, openTo)}>
                                <span>{t('cal.off')}</span>
                              </div>
                            ) : (
                              <>
                                {w.from > openFrom ? <div className="cal-shade is-off" style={span(openFrom, Math.min(w.from, openTo))} /> : null}
                                {w.to < openTo ? <div className="cal-shade is-off" style={span(Math.max(w.to, openFrom), openTo)} /> : null}
                              </>
                            )}
                          </>
                        )}
                        {mode === 'hours' && w.on ? (
                          <div className={`cal-window ${draft[key] ? 'is-changed' : ''}`} style={span(w.from, w.to)}>
                            {/* While an edge is dragged only the new time is read; the old one would lie under it. */}
                            {drawing ? null : <span className="cal-window-time">{range(toClock(w.from), toClock(w.to))}</span>}
                            <i className="cal-handle is-top" data-handle="top" aria-hidden="true" />
                            <i className="cal-handle is-bottom" data-handle="bottom" aria-hidden="true" />
                          </div>
                        ) : null}

                        {list.map((ev) => {
                          const moving = ghost && ghost.id === ev.id;
                          const side = placed.get(ev.id) ?? { i: 0, n: 1 };
                          const style: CSSProperties = {
                            ...span(ev.start, ev.end),
                            insetInlineStart: `calc(${(side.i / side.n) * 100}% + 2px)`,
                            width: `calc(${100 / side.n}% - 4px)`,
                          };
                          return (
                            <EventBox
                              key={ev.id}
                              ev={ev}
                              style={style}
                              now={now}
                              todayKey={todayKey}
                              faded={Boolean(moving)}
                              mode={mode}
                              who={nameOf(ev.col)}
                              catalogName={(r) => treatmentName(r, hy.catalog, say)}
                              club={ev.type === 'appt' && withClub.has(ev.r.id)}
                              onOpen={() => setDetails({ type: ev.type, id: ev.id })}
                            />
                          );
                        })}

                        {drawing ? (
                          <div className={`cal-ghost kind-${drawing.kind}`} style={span(drawing.start, drawing.end)}>
                            <b>{range(toClock(drawing.start), toClock(drawing.end))}</b>
                            {drawing.kind === 'move' && drawing.col !== gesture.current?.origin.col ? <span>{nameOf(drawing.col)}</span> : null}
                          </div>
                        ) : null}
                        {selection && selection.date === date && selection.col === s.id ? <div className="cal-ghost kind-create is-held" style={span(selection.start, selection.end)} /> : null}
                      </div>
                    );
                  })}
                  {isToday && showNow ? <div className="cal-now" style={{ top: pct(nowMin) }} aria-hidden="true" /> : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <ul className="cal-legend" aria-label={t('cal.legend')}>
        {specialists.map((s) => (
          <li key={s.id} className={colClass(s.id)}>
            <i className="dot" /> {s.name}
          </li>
        ))}
        <li>
          <i className="sw sw-request" /> {t('cal.legend.request')}
        </li>
        <li>
          <i className="sw sw-studio" /> {t('cal.legend.studio')}
        </li>
        <li>
          <i className="sw sw-block" /> {t('cal.legend.block')}
        </li>
        <li>
          <i className="sw sw-off" /> {t('cal.legend.off')}
        </li>
        {!phone ? <li className="cal-legend-tip">{t('cal.tip')}</li> : null}
      </ul>

      {detailsEvent ? (
        <DetailsPanel
          ev={detailsEvent}
          specialists={specialists}
          onClose={() => setDetails(null)}
          asTeam={asTeam}
          onMove={(r, to) => place(r, to)}
          onBlockMove={(b, to) => moveBlock(b, to)}
          onUndo={setUndo}
        />
      ) : null}
      {selection ? (
        <CreatePanel
          selection={selection}
          specialists={specialists}
          onChange={setSelection}
          onClose={() => setSelection(null)}
          onDone={(u) => {
            setSelection(null);
            setUndo(u);
          }}
        />
      ) : null}
      {clash ? (
        <ClashDialog
          conflicts={clash.conflicts}
          who={clash.who}
          onForce={() => {
            const retry = clash.retry;
            setClash(null);
            retry();
          }}
          onClose={() => setClash(null)}
        />
      ) : null}
      {undo ? <UndoBar undo={undo} onClose={() => setUndo(null)} /> : null}
    </section>
  );
}

/** One appointment, block or hour off in the grid: a button, so the keyboard opens it too. */
function EventBox({
  ev,
  style,
  now,
  todayKey,
  faded,
  mode,
  who,
  catalogName,
  club = false,
  onOpen,
}: {
  ev: CalEvent;
  style: CSSProperties;
  now: Date;
  todayKey: string;
  faded: boolean;
  mode: Mode;
  who: string;
  catalogName: (r: LiveRequest) => string;
  /** The visit carries a Club item. */
  club?: boolean;
  onOpen: () => void;
}) {
  const { t } = useI18n();
  // The pointer opens it on release (see Agenda); Enter or Space on the keyboard click it without a pointer.
  const onClick = (e: { detail: number }) => {
    if (e.detail === 0) onOpen();
  };
  const minutes = ev.end - ev.start;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const past = ev.date < todayKey || (ev.date === todayKey && ev.end <= nowMin);
  const running = ev.date === todayKey && ev.start <= nowMin && nowMin < ev.end;
  // What fits: only the name, time and name on one line, three lines (the marks beside the time), or all four.
  const size = minutes <= 20 ? 'is-tiny' : minutes <= 45 ? 'is-short' : minutes < 75 ? 'is-mid' : '';
  const time = range(toClock(ev.start), toClock(ev.end));
  if (ev.type === 'appt') {
    const r = ev.r;
    const first = (r.client.name || '').split(/\s+/)[0] || t('cal.client');
    const studio = r.channel === 'studio' || r.channel === 'phone';
    const state = visitState(r);
    const extras = [state === 'paid' ? 'coin' : state === 'arrived' ? 'door' : null, club ? 'crown' : null, r.coffee ? 'cup' : null, r.photos ? 'image' : null].filter(Boolean) as ('coin' | 'door' | 'crown' | 'cup' | 'image')[];
    return (
      <button
        type="button"
        className={`cal-ev is-appt ${colClass(ev.col)} ${studio ? 'is-studio' : 'is-online'} ${past ? 'is-past' : ''} ${running ? 'is-now' : ''} ${faded ? 'is-moving' : ''} ${size} visit-${state}`}
        style={style}
        data-ev={ev.id}
        onClick={onClick}
        tabIndex={mode === 'hours' ? -1 : 0}
        aria-label={`${time}, ${first}, ${catalogName(r)}, ${t('req.with', { name: who })}${state === 'none' ? '' : `, ${t(state === 'paid' ? 'visit.paid' : state === 'noShow' ? 'visit.noShow' : 'visit.arrived')}`}`}
      >
        <span className="cal-ev-time">{toClock(ev.start)}</span>
        <b>{first}</b>
        <span className="cal-ev-what">{catalogName(r)}</span>
        {extras.length || studio ? (
          <span className="cal-ev-marks">
            {studio ? <em>{t(r.channel === 'phone' ? 'cal.channel.phone' : 'cal.channel.studio')}</em> : null}
            {extras.map((name) => (
              <Icon key={name} name={name} size={12} />
            ))}
          </span>
        ) : null}
        <i className="cal-resize" data-handle="end" aria-hidden="true" />
      </button>
    );
  }
  if (ev.type === 'block') {
    const b = ev.b;
    return (
      <button
        type="button"
        className={`cal-ev is-block kind-${b.kind} ${past ? 'is-past' : ''} ${faded ? 'is-moving' : ''} ${size}`}
        style={style}
        data-ev={ev.id}
        onClick={onClick}
        tabIndex={mode === 'hours' ? -1 : 0}
        aria-label={`${time}, ${t(`cal.kind.${b.kind}`)}${b.title && b.kind === 'anders' ? `: ${b.title}` : ''}, ${who}`}
      >
        <b>
          {b.kind === 'anders' && b.title ? b.title : t(`cal.kind.${b.kind}`)}
          {b.repeat !== 'none' ? <Icon name="repeat" size={11} /> : null}
        </b>
        <span className="cal-ev-time">{time}</span>
        <i className="cal-resize" data-handle="end" aria-hidden="true" />
      </button>
    );
  }
  return (
    <button type="button" className={`cal-ev is-away ${size}`} style={style} data-ev={ev.id} tabIndex={-1} aria-label={`${time}, ${t('cal.away')}, ${who}`}>
      <b>{t('cal.away')}</b>
      <span className="cal-ev-time">{time}</span>
    </button>
  );
}
