import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';

import { HuidlyError, seesMoney, useHuidlyTeam } from '../../huidly/client';
import { answerRequest, bookedOnline, partSpan, useHuidly, type Answer, type LiveRequest } from '../../huidly/data';
import { addAppointment, addBlock, Clash, removeAppointment, removeBlock, mailAppointment, type Block, type Conflict, type NewAppointment } from '../../huidly/schedule';
import { dayDate } from '../../huidly/time';
import { useI18n, type MessageKey } from '../../i18n';
import { Icon } from '../Icon';
import { openClient } from '../Clients';
import { CancelForm, ConfirmForm } from '../Requests';
import { useToast } from '../ui';
import { VisitChip, VisitPanel } from '../Visit';
import { OverPage, type Undo } from './Dialogs';
import { NoteChips } from './Extras';
import { dateOf, END, ends, range, START, STEP, toClock, toMin, treatmentName, type CalEvent } from './model';
import { CLIENTS, type ClientRow } from '../../huidly/clients';
import { useResource } from '../../huidly/resource';

type Specialist = { id: string; name: string; locationId: string; categories: string[] };
/** A stretch of a lane: what a new appointment or block is placed on, and where something moves to. */
export type Selection = { date: string; col: string; start: number; end: number };

const TIMES = Array.from({ length: (END - START) / STEP + 1 }, (_, i) => START + i * STEP);

/** A panel on the side (a sheet from the bottom on a phone), over a light veil; Escape or a click beside it closes it. */
export function Drawer({ title, chip, onClose, children }: { title: ReactNode; chip?: ReactNode; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  const close = useRef(onClose);
  close.current = onClose;
  const box = useRef<HTMLElement>(null);
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    box.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <OverPage>
      <div className="cal-veil is-side" onPointerDown={(e) => e.target === e.currentTarget && close.current()}>
        <aside className="cal-drawer" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={box}>
          <header>
            <div>
              {chip}
              <h3 id={titleId}>{title}</h3>
            </div>
            <button className="cal-icon" onClick={onClose} aria-label={t('card.close')}>
              <Icon name="close" size={18} />
            </button>
          </header>
          <div className="cal-drawer-body">{children}</div>
        </aside>
      </div>
    </OverPage>
  );
}

function TimeSelect({ value, onChange, label, min = START, max = END }: { value: number; onChange: (m: number) => void; label: string; min?: number; max?: number }) {
  // 70 minutes from 13:15 is 14:25, between two quarters. Without that time in the list the select would show its first one.
  const times = (TIMES.includes(value) ? TIMES : [...TIMES, value].sort((a, b) => a - b)).filter((m) => m >= min && m <= max);
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {times.map((m) => (
          <option key={m} value={m}>
            {toClock(m)}
          </option>
        ))}
      </select>
    </label>
  );
}

const ERRORS: Record<string, MessageKey> = {
  offline: 'hy.err.offline',
  'not-found': 'req.err.gone',
  'date-invalid': 'req.err.date',
  'specialist-unknown': 'cal.err.cannot',
  'client-unknown': 'req.err.gone',
  paid: 'visit.err.paid',
};
const errorOf = (e: unknown): MessageKey => ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic';

// ── Details ───────────────────────────────────────────────────────────────

export function DetailsPanel({
  ev,
  specialists,
  onClose,
  asTeam,
  onMove,
  onBlockMove,
  onUndo,
}: {
  ev: CalEvent;
  specialists: Specialist[];
  onClose: () => void;
  asTeam: (action: () => void) => void;
  onMove: (r: LiveRequest, to: Selection) => void;
  onBlockMove: (b: Block, to: Selection) => void;
  onUndo: (u: Undo) => void;
}) {
  const { t, dayLong } = useI18n();
  const who = specialists.find((s) => s.id === ev.col)?.name ?? ev.col;
  if (ev.type === 'away') {
    return (
      <Drawer title={t('cal.away')} onClose={onClose}>
        <p className="cal-when">
          <Icon name="clock" size={15} /> {dayLong(dateOf(ev.date))} · {range(toClock(ev.start), toClock(ev.end))} · {who}
        </p>
        <p className="muted">{t('cal.awayHelp')}</p>
      </Drawer>
    );
  }
  if (ev.type === 'block') return <BlockDetails b={ev.b} who={who} specialists={specialists} onClose={onClose} asTeam={asTeam} onBlockMove={onBlockMove} onUndo={onUndo} />;
  return <ApptDetails ev={ev} who={who} specialists={specialists} onClose={onClose} asTeam={asTeam} onMove={onMove} onUndo={onUndo} />;
}

function ApptDetails({
  ev,
  who,
  specialists,
  onClose,
  asTeam,
  onMove,
  onUndo,
}: {
  ev: Extract<CalEvent, { type: 'appt' }>;
  who: string;
  specialists: Specialist[];
  onClose: () => void;
  asTeam: (action: () => void) => void;
  onMove: (r: LiveRequest, to: Selection) => void;
  onUndo: (u: Undo) => void;
}) {
  const i18n = useI18n();
  const { t, say, dayLong, dateShort, clock, eurExact } = i18n;
  const hy = useHuidly();
  const money = seesMoney(useHuidlyTeam());
  const toast = useToast();
  // The latest copy from Huidly (it changes when it is moved or answered while the panel is open).
  const r = hy.requests.find((x) => x.id === ev.r.id) ?? ev.r;
  const [mode, setMode] = useState<'view' | 'move' | 'confirm' | 'cancel'>('view');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const treatment = hy.catalog?.treatments.find((x) => x.id === r.treatment);
  const name = treatmentName(r, hy.catalog, say);
  const studio = r.channel === 'studio' || r.channel === 'phone';
  const online = bookedOnline(r);
  const start = r.start ? ev.start : null;
  const end = r.start ? ev.end : null;
  const upcoming = r.start ? new Date(r.start).getTime() > Date.now() - 3600000 : true;
  const chip: MessageKey =
    r.status === 'requested'
      ? 'cal.request'
      : r.status === 'cancelled'
        ? 'req.status.cancelled'
        : studio
          ? r.channel === 'phone'
            ? 'cal.channel.phone'
            : 'cal.channel.studio'
          : online
            ? 'req.status.booked'
            : 'req.status.confirmed';
  const act = (next: 'move' | 'confirm' | 'cancel') => asTeam(() => setMode(next));

  const send = async (body: Answer) => {
    setBusy(true);
    setError(null);
    try {
      const next = await answerRequest(r.id, body);
      setMode('view');
      const first = (next.client.name || '').split(/\s+/)[0];
      if (next.status === 'confirmed' && next.start) toast(t('req.confirmedToast', { name: first, when: `${dateShort(new Date(next.start))} ${clock(new Date(next.start))}` }));
      else toast(t('req.cancelledToast', { name: first }));
    } catch (e) {
      setError(errorOf(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    asTeam(async () => {
      setBusy(true);
      try {
        await removeAppointment(r);
        onUndo({ text: t('cal.u.removed') });
        onClose();
      } catch (e) {
        setError(errorOf(e));
      } finally {
        setBusy(false);
      }
    });

  return (
    <Drawer
      title={r.client.name || t('cal.client')}
      chip={
        <span className="cal-chips">
          <span className={`chip ${r.status === 'requested' ? 'chip-new' : r.status === 'cancelled' ? 'chip-off' : 'chip-mint'}`}>{t(chip)}</span>
          <VisitChip r={r} />
        </span>
      }
      onClose={onClose}
    >
      <p className="cal-what">
        <b>{name}</b>
        {treatment && money ? <span>{t('req.from', { price: eurExact(treatment.priceFrom) })}</span> : null}
      </p>
      {start !== null && end !== null ? (
        <p className="cal-when">
          <Icon name="clock" size={15} /> {dayLong(dateOf(ev.date))} · {range(toClock(start), toClock(end))} · {t('cal.minutes', { n: end - start })} · {t('req.with', { name: who })}
        </p>
      ) : (
        <p className="cal-when">
          <Icon name="calendar" size={15} /> {t('req.asked', { day: dateShort(dayDate(r.date)), part: t(`part.${r.part}`) })} ·{' '}
          {range(partSpan(hy.catalog, r.part).from, partSpan(hy.catalog, r.part).to)}
        </p>
      )}
      <div className="cal-contact">
        {r.client.email ? (
          <a href={`mailto:${r.client.email}`} dir="ltr">
            <Icon name="mail" size={14} /> {r.client.email}
          </a>
        ) : null}
        {r.client.phone ? (
          <a href={`tel:${r.client.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
            <Icon name="phone" size={14} /> {r.client.phone}
          </a>
        ) : null}
        <span className="req-none">{t(studio ? 'cal.placedByStudio' : r.channel === 'app' ? 'req.viaApp' : 'req.viaSite')}</span>
      </div>

      <NoteChips r={r} catalog={hy.catalog} />
      {r.message && r.status !== 'requested' ? (
        <p className="req-message">
          <em>{t('req.message')}</em> <span dir="auto">{r.message}</span>
        </p>
      ) : null}
      {r.client.key ? (
        <button type="button" className="req-link" onClick={() => openClient(r.client.key as string)}>
          <Icon name="user" size={14} /> {t('clients.open')}
        </button>
      ) : null}
      {r.status === 'confirmed' ? <VisitPanel r={r} /> : null}

      {mode === 'move' ? (
        <MoveForm
          r={r}
          ev={ev}
          specialists={specialists}
          onBack={() => setMode('view')}
          onSave={(to) => {
            setMode('view');
            onMove(r, to);
          }}
        />
      ) : mode === 'confirm' ? (
        <ConfirmForm r={r} all={hy.requests} catalog={hy.catalog} busy={busy} onSend={send} onBack={() => setMode('view')} />
      ) : mode === 'cancel' ? (
        <CancelForm busy={busy} onSend={send} onBack={() => setMode('view')} />
      ) : r.status !== 'cancelled' && upcoming && !r.visit?.paid ? (
        <div className="req-actions">
          {r.status === 'requested' ? (
            <button className="btn btn-primary btn-sm" onClick={() => act('confirm')}>
              <Icon name="check" size={15} /> {t('req.confirm')}
            </button>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={() => act('move')}>
              <Icon name="clock" size={15} /> {t('cal.move')}
            </button>
          )}
          {studio ? (
            <button className="btn btn-soft btn-sm" onClick={remove} disabled={busy}>
              <Icon name="close" size={15} /> {t('cal.remove')}
            </button>
          ) : (
            <button className="btn btn-soft btn-sm" onClick={() => act('cancel')}>
              <Icon name="close" size={15} /> {t('req.cancel')}
            </button>
          )}
          {r.status === 'confirmed' && r.client.email ? (
            <button
              className="btn btn-soft btn-sm"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                mailAppointment(r.id)
                  .then(() => toast(t('cal.mailed', { name: (r.client.name || '').split(/\s+/)[0] })))
                  .catch((e) => setError(errorOf(e)))
                  .finally(() => setBusy(false));
              }}
            >
              <Icon name="mail" size={15} /> {t('cal.mailTime')}
            </button>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
    </Drawer>
  );
}

/** Moving with the keyboard or on a phone: another day, time, stylist or length. */
function MoveForm({ r, ev, specialists, onBack, onSave }: { r: LiveRequest; ev: CalEvent; specialists: Specialist[]; onBack: () => void; onSave: (to: Selection) => void }) {
  const { t } = useI18n();
  const hy = useHuidly();
  const category = hy.catalog?.treatments.find((x) => x.id === r.treatment)?.category;
  const givers = specialists.filter((s) => !category || s.categories.includes(category));
  const [date, setDate] = useState(ev.date);
  const [start, setStart] = useState(ev.start);
  const [minutes, setMinutes] = useState(ev.end - ev.start);
  const [col, setCol] = useState(givers.some((s) => s.id === ev.col) ? ev.col : (givers[0]?.id ?? ev.col));
  const length = Number.isFinite(minutes) && minutes >= 5 ? Math.min(480, Math.round(minutes)) : ev.end - ev.start;
  return (
    <form
      className="req-form"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSave({ date, col, start, end: start + length });
      }}
    >
      <label>
        <span>{t('cal.date')}</span>
        <input type="date" value={date} required onChange={(e) => e.target.value && setDate(e.target.value)} />
      </label>
      <TimeSelect label={t('req.time')} value={start} onChange={setStart} max={END - STEP} />
      <label>
        <span>{t('req.minutes')}</span>
        <input type="number" min={5} max={480} step={5} value={Number.isFinite(minutes) ? minutes : ''} onChange={(e) => setMinutes(e.target.valueAsNumber)} />
      </label>
      {givers.length > 1 ? (
        <label>
          <span>{t('req.who')}</span>
          <select value={col} onChange={(e) => setCol(e.target.value)}>
            {givers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="req-actions req-wide">
        <button className="btn btn-primary btn-sm" type="submit">
          <Icon name="check" size={15} /> {t('cal.moveTo', { time: toClock(start) })}
        </button>
        <button className="btn btn-soft btn-sm" type="button" onClick={onBack}>
          {t('req.back')}
        </button>
      </div>
    </form>
  );
}

function BlockDetails({
  b,
  who,
  specialists,
  onClose,
  asTeam,
  onBlockMove,
  onUndo,
}: {
  b: Block;
  who: string;
  specialists: Specialist[];
  onClose: () => void;
  asTeam: (action: () => void) => void;
  onBlockMove: (b: Block, to: Selection) => void;
  onUndo: (u: Undo) => void;
}) {
  const { t, dayLong } = useI18n();
  const [edit, setEdit] = useState(false);
  const [from, setFrom] = useState(toMin(b.from));
  const [to, setTo] = useState(toMin(b.to));
  const [col, setCol] = useState(b.col);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const series = b.repeat !== 'none';
  const title = b.kind === 'anders' && b.title ? b.title : t(`cal.kind.${b.kind}`);
  const drop = (whole: boolean) =>
    asTeam(async () => {
      setBusy(true);
      try {
        await removeBlock(b, whole);
        onUndo({ text: t('cal.u.removed') });
        onClose();
      } catch (e) {
        setError(errorOf(e));
      } finally {
        setBusy(false);
      }
    });
  return (
    <Drawer title={title} chip={<span className="chip chip-off">{t('cal.legend.block')}</span>} onClose={onClose}>
      <p className="cal-when">
        <Icon name="clock" size={15} /> {dayLong(dateOf(b.date))} · {range(b.from, b.to)} · {who}
        {series ? (
          <>
            {' '}
            · <Icon name="repeat" size={13} /> {t('cal.weekly')}
          </>
        ) : null}
      </p>
      {b.title && b.kind !== 'anders' ? <p className="muted">{b.title}</p> : null}
      {edit ? (
        <form
          className="req-form"
          onSubmit={(e) => {
            e.preventDefault();
            setEdit(false);
            onBlockMove(b, { date: b.date, col, start: from, end: Math.max(to, from + STEP) });
          }}
        >
          <TimeSelect label={t('cal.from')} value={from} onChange={setFrom} max={END - STEP} />
          <TimeSelect label={t('cal.to')} value={to} onChange={setTo} min={from + STEP} />
          <label>
            <span>{t('req.who')}</span>
            <select value={col} onChange={(e) => setCol(e.target.value)}>
              {specialists.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          {series ? <p className="req-who req-wide">{t('cal.onlyThisDay')}</p> : null}
          <div className="req-actions req-wide">
            <button className="btn btn-primary btn-sm" type="submit">
              <Icon name="check" size={15} /> {t('cal.save')}
            </button>
            <button className="btn btn-soft btn-sm" type="button" onClick={() => setEdit(false)}>
              {t('req.back')}
            </button>
          </div>
        </form>
      ) : (
        <div className="req-actions">
          <button className="btn btn-primary btn-sm" onClick={() => asTeam(() => setEdit(true))}>
            <Icon name="clock" size={15} /> {t('cal.change')}
          </button>
          <button className="btn btn-soft btn-sm" onClick={() => drop(false)} disabled={busy}>
            <Icon name="close" size={15} /> {series ? t('cal.removeDay') : t('cal.remove')}
          </button>
          {series ? (
            <button className="btn btn-soft btn-sm" onClick={() => drop(true)} disabled={busy}>
              {t('cal.removeSeries')}
            </button>
          ) : null}
        </div>
      )}
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
    </Drawer>
  );
}

// ── Placing something new ────────────────────────────────────────────────

/**
 * Clients Huidly already knows whose name, e-mail or phone matches what is typed: one tap fills her name, phone and
 * e-mail, so a walk-in or phone booking lands on her own file (and, for a Club member, counts for her points).
 */
function KnownClients({ query, onPick }: { query: string; onPick: (c: ClientRow) => void }) {
  const { t } = useI18n();
  const list = useResource<{ clients: ClientRow[] }>(CLIENTS);
  const q = query.trim().toLowerCase();
  const hits = q.length < 2 ? [] : (list.data?.clients ?? []).filter((c) => `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(q)).slice(0, 5);
  if (!hits.length || hits.some((c) => c.name.toLowerCase() === q)) return null;
  return (
    <div className="req-wide known-clients" role="listbox" aria-label={t('cal.known')}>
      <span>{t('cal.known')}</span>
      {hits.map((c) => (
        <button key={c.key} type="button" role="option" aria-selected={false} onClick={() => onPick(c)}>
          <b dir="auto">{c.name || c.email}</b>
          <small dir="ltr">{[c.email, c.phone].filter(Boolean).join(' · ')}</small>
        </button>
      ))}
    </div>
  );
}

export function CreatePanel({
  selection,
  specialists,
  onChange,
  onClose,
  onDone,
}: {
  selection: Selection;
  specialists: Specialist[];
  onChange: (s: Selection) => void;
  onClose: () => void;
  onDone: (u: Undo) => void;
}) {
  const { t, say, dayLong } = useI18n();
  const hy = useHuidly();
  const [tab, setTab] = useState<'appt' | 'block'>('appt');
  const s = specialists.find((x) => x.id === selection.col) ?? specialists[0];
  const treatments = useMemo(() => (hy.catalog?.treatments ?? []).filter((x) => !s || s.categories.includes(x.category)), [hy.catalog, s]);
  const [treatment, setTreatment] = useState('');
  const chosen = treatments.find((x) => x.id === treatment) ?? null;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  /** The known client picked for this booking, while her name is left as it was. */
  const [known, setKnown] = useState<{ key: string; name: string } | null>(null);
  const [channel, setChannel] = useState<'studio' | 'phone'>('studio');
  const [note, setNote] = useState('');
  const [kind, setKind] = useState<'pauze' | 'vrij' | 'afwezig'>('pauze');
  const [label, setLabel] = useState('');
  const [repeat, setRepeat] = useState<'none' | 'weekly'>('none');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [conflicts, setConflicts] = useState<Conflict[] | null>(null);

  const pickTreatment = (id: string) => {
    setTreatment(id);
    const x = treatments.find((y) => y.id === id);
    if (x) onChange({ ...selection, end: Math.min(END, selection.start + x.minutes) });
  };
  /** An appointment keeps its length when its start changes: the treatment's own minutes, or what the studio made of it. A block keeps its end. */
  const length = chosen && selection.end === Math.min(END, selection.start + chosen.minutes) ? chosen.minutes : selection.end - selection.start;
  const moveStart = (start: number) => onChange({ ...selection, start, end: tab === 'appt' ? Math.min(END, start + length) : Math.max(selection.end, start + STEP) });

  const submit = async (force = false) => {
    setBusy(true);
    setError(null);
    try {
      if (tab === 'appt') {
        if (!chosen) return;
        const body: NewAppointment = {
          specialist: selection.col,
          treatment: chosen.id,
          date: selection.date,
          time: toClock(selection.start),
          minutes: selection.end - selection.start,
          name: name.trim(),
          channel,
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          ...(email.trim() ? { email: email.trim() } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(known && known.name === name.trim() ? { client: known.key } : {}),
          ...(force ? { force: true } : {}),
        };
        const made = await addAppointment(body);
        onDone({ text: t('cal.u.added', { name: name.trim().split(/\s+/)[0], when: toClock(selection.start) }), undo: () => void removeAppointment(made) });
      } else {
        const block = await addBlock({
          col: selection.col,
          date: selection.date,
          from: toClock(selection.start),
          to: toClock(selection.end),
          kind,
          repeat,
          ...(label.trim() ? { title: label.trim() } : {}),
        });
        onDone({
          text: t('cal.u.blocked', { kind: t(`cal.kind.${kind}`), when: toClock(selection.start) }),
          undo: () => void removeBlock(block, repeat === 'weekly'),
        });
      }
    } catch (e) {
      if (e instanceof Clash) setConflicts(e.conflicts);
      else setError(errorOf(e));
    } finally {
      setBusy(false);
    }
  };

  const who = s?.name ?? selection.col;
  return (
    <Drawer title={t('cal.new')} onClose={onClose}>
      <p className="cal-when">
        <Icon name="calendar" size={15} /> {dayLong(dateOf(selection.date))}
      </p>
      <div className="req-seg cal-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'appt'} className={tab === 'appt' ? 'is-on' : ''} onClick={() => setTab('appt')}>
          {t('cal.newAppt')}
        </button>
        <button role="tab" aria-selected={tab === 'block'} className={tab === 'block' ? 'is-on' : ''} onClick={() => setTab('block')}>
          {t('cal.newBlock')}
        </button>
      </div>
      <form
        className="req-form cal-create"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <TimeSelect label={t('cal.from')} value={selection.start} onChange={moveStart} max={END - STEP} />
        <TimeSelect label={t('cal.to')} value={selection.end} onChange={(m) => onChange({ ...selection, end: m })} min={Math.min(selection.end, selection.start + STEP)} />
        <label className="req-wide">
          <span>{t('req.who')}</span>
          <select value={selection.col} onChange={(e) => onChange({ ...selection, col: e.target.value })}>
            {specialists.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        {tab === 'appt' ? (
          <>
            <label className="req-wide">
              <span>{t('cal.name')}</span>
              <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" dir="auto" />
            </label>
            <KnownClients
              query={name}
              onPick={(c) => {
                setName(c.name);
                setPhone(c.phone);
                setEmail(c.email);
                setKnown({ key: c.key, name: c.name });
              }}
            />
            <label>
              <span>{t('cal.phone')}</span>
              <input type="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" />
            </label>
            <label>
              <span>{t('cal.email')}</span>
              <input type="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />
            </label>
            <label className="req-wide">
              <span>{t('cal.treatment')}</span>
              <select required value={treatment} onChange={(e) => pickTreatment(e.target.value)}>
                <option value="" disabled>
                  {t('cal.pick')}
                </option>
                {treatments.map((x) => (
                  <option key={x.id} value={x.id}>
                    {say(x.name, x.id)} · {x.minutes} min
                  </option>
                ))}
              </select>
            </label>
            <div className="req-wide cal-choice" role="radiogroup" aria-label={t('cal.how')}>
              <span>{t('cal.how')}</span>
              <div className="req-seg">
                <button type="button" role="radio" aria-checked={channel === 'studio'} className={channel === 'studio' ? 'is-on' : ''} onClick={() => setChannel('studio')}>
                  {t('cal.channel.studio')}
                </button>
                <button type="button" role="radio" aria-checked={channel === 'phone'} className={channel === 'phone' ? 'is-on' : ''} onClick={() => setChannel('phone')}>
                  {t('cal.channel.phone')}
                </button>
              </div>
            </div>
            <label className="req-wide">
              <span>{t('cal.note')}</span>
              <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} dir="auto" />
            </label>
          </>
        ) : (
          <>
            <div className="req-wide cal-choice" role="radiogroup" aria-label={t('cal.kind')}>
              <span>{t('cal.kind')}</span>
              <div className="req-seg">
                {(['pauze', 'vrij', 'afwezig'] as const).map((k) => (
                  <button type="button" key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>
                    {t(`cal.kind.${k}`)}
                  </button>
                ))}
              </div>
            </div>
            <label className="req-wide">
              <span>{t('cal.label')}</span>
              <input maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t('cal.labelHint')} dir="auto" />
            </label>
            <div className="req-wide cal-choice" role="radiogroup" aria-label={t('cal.repeat')}>
              <span>{t('cal.repeat')}</span>
              <div className="req-seg">
                <button type="button" role="radio" aria-checked={repeat === 'none'} className={repeat === 'none' ? 'is-on' : ''} onClick={() => setRepeat('none')}>
                  {t('cal.once')}
                </button>
                <button type="button" role="radio" aria-checked={repeat === 'weekly'} className={repeat === 'weekly' ? 'is-on' : ''} onClick={() => setRepeat('weekly')}>
                  {t('cal.weekly')}
                </button>
              </div>
            </div>
          </>
        )}
        {conflicts ? (
          <div className="cal-clash-inline req-wide" role="alert">
            <ul className="cal-clash">
              {conflicts.map((c, i) => (
                <li key={i}>
                  {c.code === 'busy'
                    ? t(c.kind === 'appointment' ? 'cal.x.busy' : 'cal.x.busyBlock', { name: who, ...ends(c.from ?? '', c.to ?? '') })
                    : c.code === 'outside-hours'
                      ? c.window
                        ? t('cal.x.outside', { name: who, ...ends(c.window.from, c.window.to) })
                        : t('cal.x.notWorking', { name: who })
                      : t('cal.x.closed')}
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-ink btn-sm" disabled={busy} onClick={() => void submit(true)}>
              {t('cal.x.force')}
            </button>
          </div>
        ) : null}
        <div className="req-actions req-wide">
          <button className="btn btn-primary btn-sm" type="submit" disabled={busy || (tab === 'appt' && (!chosen || !name.trim()))}>
            <Icon name="plus" size={15} /> {tab === 'appt' ? t('cal.place', { time: toClock(selection.start) }) : t('cal.block')}
          </button>
          <button className="btn btn-soft btn-sm" type="button" onClick={onClose}>
            {t('req.back')}
          </button>
        </div>
        {error ? (
          <p className="req-error req-wide" role="alert">
            {t(error)}
          </p>
        ) : null}
      </form>
    </Drawer>
  );
}
