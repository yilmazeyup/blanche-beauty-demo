import { LENGTH_NAMES, placeOf, SHAPE_NAMES } from '@blanche/shared';
import { useMemo, useState } from 'react';

import { HuidlyError, useHuidlyTeam } from '../huidly/client';
import {
  answerRequest,
  bookedOnline,
  minutesFor,
  partSpan,
  placeFor,
  readNote,
  reloadHuidly,
  slotsFor,
  specialistFor,
  teamFor,
  useHuidly,
  type Answer,
  type Catalog,
  type LiveRequest,
} from '../huidly/data';
import { dayDate, studioFace, studioIso } from '../huidly/time';
import { Accent, useI18n, type MessageKey } from '../i18n';
import { photoUrl } from '../photos';
import { SignInForm } from './Connect';
import { Icon, SHAPE_ICON } from './Icon';
import { Head, useToast } from './ui';

/** Keeps a Latin name or address in one piece inside Arabic text. */
const isolate = (text: string) => `⁨${text}⁩`;

const ERRORS: Record<string, MessageKey> = {
  'date-invalid': 'req.err.date',
  'not-found': 'req.err.gone',
  offline: 'hy.err.offline',
};

type View = 'open' | 'upcoming' | 'all';

/**
 * Online afspraken: what clients booked on Blanche's website and app, as it comes in at Huidly. Since 3 Dec 2026 a client
 * books a free time and it is confirmed at once ("Online geboekt"); the studio can cancel one here with a message, and
 * Huidly mails the client. A request from before, still waiting for a time, is answered here as before: confirm with the
 * exact start time within the part of the day asked for, with Hawin or Kinga, or cancel. Open requests come first when
 * there are any, otherwise the appointments still to come; one answered here stays in view with its new status.
 */
export function Requests() {
  const { t } = useI18n();
  const hy = useHuidly();
  const [picked, setPicked] = useState<View | null>(null);
  const [answered, setAnswered] = useState<Set<string>>(() => new Set());
  const open = hy.requests.filter((r) => r.status === 'requested').length;
  const now = studioFace(new Date()).getTime();
  const coming = (r: LiveRequest) => r.status === 'confirmed' && Boolean(r.start) && studioFace(r.start as string).getTime() > now;
  const upcoming = hy.requests.filter(coming).length;
  const view: View = picked ?? (open ? 'open' : 'upcoming');
  const list = useMemo(() => {
    if (view === 'upcoming') {
      const shown = hy.requests.filter((r) => coming(r) || answered.has(r.id));
      // Soonest first; what was just cancelled here stays at its place in time.
      return [...shown].sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date));
    }
    const first = (r: LiveRequest) => (r.status === 'requested' || answered.has(r.id) ? 0 : 1);
    const shown = view === 'open' ? hy.requests.filter((r) => first(r) === 0) : hy.requests;
    return [...shown].sort((a, b) => first(a) - first(b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hy.requests, view, answered]);

  const seg = (id: View, label: string) => (
    <button className={view === id ? 'is-on' : ''} aria-pressed={view === id} onClick={() => setPicked(id)}>
      {label}
    </button>
  );
  const empty: MessageKey = view === 'open' ? 'req.emptyOpen' : view === 'upcoming' ? 'req.emptyUpcoming' : 'req.empty';

  return (
    <section id="requests" className="panel requests-panel">
      <Head title={<Accent text={t('req.title')} />} sub={t('req.sub')}>
        <div className="req-seg" role="group" aria-label={t('req.title')}>
          {open || view === 'open' ? seg('open', t('req.open', { n: open })) : null}
          {seg('upcoming', t('req.upcoming', { n: upcoming }))}
          {seg('all', t('req.all'))}
        </div>
      </Head>
      {hy.status === 'loading' ? <p className="muted">{t('req.loading')}</p> : null}
      {hy.status === 'error' ? (
        <p className="req-offline" role="alert">
          {t('hy.err.offline')}
          <button className="btn btn-soft btn-xs" onClick={reloadHuidly}>
            {t('req.retry')}
          </button>
        </p>
      ) : null}
      {hy.status === 'ready' && !list.length ? <p className="muted req-empty">{t(empty)}</p> : null}
      {list.length ? (
        <ol className="req-list">
          {list.map((r) => (
            <RequestCard key={r.id} r={r} all={hy.requests} catalog={hy.catalog} onAnswered={() => setAnswered((s) => new Set(s).add(r.id))} />
          ))}
        </ol>
      ) : null}
    </section>
  );
}

function RequestCard({ r, all, catalog, onAnswered }: { r: LiveRequest; all: LiveRequest[]; catalog: Catalog | null; onAnswered: () => void }) {
  const i18n = useI18n();
  const { t, say, eurExact, clock, dateShort } = i18n;
  const toast = useToast();
  const [mode, setMode] = useState<'view' | 'confirm' | 'cancel' | 'signin'>('view');
  // Looking needs no signing in; answering does, so a request is never changed by someone who only has the link.
  const team = useHuidlyTeam();
  const act = (next: 'confirm' | 'cancel') => setMode(team ? next : 'signin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  const treatment = catalog?.treatments.find((x) => x.id === r.treatment);
  const name = say(r.treatmentName ?? treatment?.name, r.treatment);
  // The city of the place, or nothing for a place the studio no longer has (an old request may name one).
  const place = catalog?.locations.find((l) => l.id === r.location)?.city ?? placeOf(r.location)?.city ?? '';
  const specialist = specialistFor(r, catalog);
  const note = readNote(r.note, catalog);
  const span = partSpan(catalog, r.part);
  const received = studioFace(r.createdAt);
  const start = r.start ? studioFace(r.start) : null;
  const end = start ? new Date(start.getTime() + (r.minutes ?? minutesFor(r, catalog)) * 60000) : null;
  const upcoming = start ? start.getTime() > studioFace(new Date()).getTime() : true;
  const client = r.client.name || r.client.email || '·';
  const first = client.split(/\s+/)[0];
  // Booked online at once: no request to answer, just an appointment the studio can still cancel.
  const online = bookedOnline(r);

  const send = async (body: Answer) => {
    setBusy(true);
    setError(null);
    try {
      const next = await answerRequest(r.id, body);
      onAnswered();
      setMode('view');
      if (next.status === 'confirmed' && next.start) {
        const at = studioFace(next.start);
        toast(t('req.confirmedToast', { name: isolate(first), when: `${dateShort(at)} ${clock(at)}` }));
      } else toast(t('req.cancelledToast', { name: isolate(first) }));
    } catch (e) {
      setError(ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic');
    } finally {
      setBusy(false);
    }
  };

  const tone = r.status === 'requested' ? 'chip-new' : r.status === 'confirmed' ? 'chip-mint' : 'chip-off';
  return (
    <li className={`req state-${r.status}${online ? ' is-online' : ''} craft-${treatment?.category ?? 'nails'}`}>
      <div className="req-top">
        <span className={`chip ${tone}`}>{t(online ? 'req.status.booked' : `req.status.${r.status}`)}</span>
        {r.status === 'cancelled' && r.cancelledBy === 'customer' ? <span className="req-meta">{t('req.byClient')}</span> : null}
        <span className="req-meta">
          {t(online ? 'req.booked' : 'req.received', { when: `${dateShort(received)} ${clock(received)}` })} · {t(r.channel === 'app' ? 'req.viaApp' : 'req.viaSite')}
        </span>
      </div>

      <div className="req-grid">
        <div className="req-client">
          <b className="req-name" dir="auto">
            {client}
          </b>
          {r.client.email ? (
            <a href={`mailto:${r.client.email}`} dir="ltr">
              <Icon name="mail" size={14} /> {r.client.email}
            </a>
          ) : null}
          {r.client.phone ? (
            <a href={`tel:${r.client.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
              <Icon name="phone" size={14} /> {r.client.phone}
            </a>
          ) : team ? (
            <span className="req-none">{t('req.noPhone')}</span>
          ) : (
            <span className="req-none">{t('req.contactAfterSignIn')}</span>
          )}
        </div>
        <div className="req-what">
          <b>{name}</b>
          {start && end && r.status === 'confirmed' ? (
            <span>
              <Icon name="clock" size={14} /> {dateShort(start)} · {clock(start)}–{clock(end)} · {t('req.with', { name: specialist.name })}
            </span>
          ) : (
            <span>
              <Icon name="calendar" size={14} /> {t('req.asked', { day: dateShort(dayDate(r.date)), part: t(`part.${r.part}`) })} · {span.from}–{span.to}
              {r.specialist && r.status === 'requested' ? ` · ${t('req.with', { name: specialist.name })}` : ''}
            </span>
          )}
          {place || treatment ? (
            <span>
              <Icon name="door" size={14} /> {[place, treatment ? t('req.from', { price: eurExact(treatment.priceFrom) }) : ''].filter(Boolean).join(' · ')}
            </span>
          ) : null}
        </div>
      </div>

      {note.extras.length || note.colour || note.look || note.length || note.shape || note.moment || note.words ? (
        <div className="req-note">
          {note.extras.length ? (
            <span className="note-chip">
              <Icon name="wand" size={14} />
              <em>{t('req.extras')}</em>
              {note.extras.map((x) => (x.known ? `${say(x.known.name, x.name)} (${x.known.from ? `${t('req.fromShort')} ` : ''}${eurExact(x.known.price)})` : x.name)).join(', ')}
            </span>
          ) : null}
          {note.colour ? (
            <span className="note-chip">
              <i className="swatch" style={{ background: note.colour.shade?.hex ?? 'transparent' }} />
              <em>{t('req.colour')}</em>
              {note.colour.name}
            </span>
          ) : null}
          {note.look ? (
            <span className="note-chip note-look">
              {note.look.known ? <img src={photoUrl(note.look.known.photo)} alt="" /> : <Icon name="heart" size={14} />}
              <em>{t('req.look')}</em>
              {note.look.name}
            </span>
          ) : null}
          {note.length ? (
            <span className="note-chip">
              <Icon name="ruler" size={14} />
              <em>{t('req.length')}</em>
              {note.length.id ? say(LENGTH_NAMES[note.length.id], note.length.name) : note.length.name}
            </span>
          ) : null}
          {note.shape ? (
            <span className="note-chip">
              <Icon name={note.shape.id ? SHAPE_ICON[note.shape.id] : 'polish'} size={15} stroke={1.7} />
              <em>{t('req.shape')}</em>
              {note.shape.id ? say(SHAPE_NAMES[note.shape.id], note.shape.name) : note.shape.name}
            </span>
          ) : null}
          {note.moment ? (
            <span className="note-chip">
              <Icon name={note.moment === 'quiet' ? 'moon' : 'chat'} size={14} />
              <em>{t('req.moment')}</em>
              {t(note.moment === 'quiet' ? 'req.moment.quiet' : 'req.moment.chat')}
            </span>
          ) : null}
          {note.words ? (
            <q className="req-words" dir="auto">
              {note.words}
            </q>
          ) : null}
        </div>
      ) : null}

      {r.message && r.status !== 'requested' ? (
        <p className="req-message">
          <em>{t('req.message')}</em> <span dir="auto">{r.message}</span>
        </p>
      ) : null}

      {mode === 'signin' && !team ? (
        <div className="signin-inline">
          <p>{t('req.signIn')}</p>
          <SignInForm onDone={() => setMode('view')} />
          <button className="btn btn-soft btn-sm" type="button" onClick={() => setMode('view')}>
            {t('req.back')}
          </button>
        </div>
      ) : mode === 'confirm' ? (
        <ConfirmForm r={r} all={all} catalog={catalog} busy={busy} onSend={send} onBack={() => setMode('view')} />
      ) : mode === 'cancel' ? (
        <CancelForm busy={busy} onSend={send} onBack={() => setMode('view')} />
      ) : r.status === 'requested' || (r.status === 'confirmed' && upcoming) ? (
        <div className="req-actions">
          {r.status === 'requested' ? (
            <button className="btn btn-primary btn-sm" onClick={() => act('confirm')}>
              <Icon name="check" size={15} /> {t('req.confirm')}
            </button>
          ) : null}
          <button className="btn btn-soft btn-sm" onClick={() => act('cancel')}>
            <Icon name="close" size={15} /> {t('req.cancel')}
          </button>
        </div>
      ) : null}
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
    </li>
  );
}

/**
 * Confirming: who does it (where more than one could: the client's choice first, else Hawin), the start time among her
 * free quarters within the part of the day asked for, the length and a message. A request for a place the studio no
 * longer has is confirmed at the studio's place.
 */
function ConfirmForm({
  r,
  all,
  catalog,
  busy,
  onSend,
  onBack,
}: {
  r: LiveRequest;
  all: LiveRequest[];
  catalog: Catalog | null;
  busy: boolean;
  onSend: (body: Answer) => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const own = minutesFor(r, catalog);
  const extra = readNote(r.note, catalog).extras.reduce((sum, x) => sum + (x.known?.minutes ?? 0), 0);
  const [minutes, setMinutes] = useState(own);
  const length = Number.isFinite(minutes) && minutes >= 5 ? Math.min(480, Math.round(minutes)) : own;
  const location = placeFor(r, catalog);
  const place = catalog?.locations.find((l) => l.id === location)?.city ?? placeOf(location)?.city ?? '';
  const team = teamFor(r, catalog);
  const suggested = specialistFor(r, catalog);
  const [who, setWho] = useState(() => (team.some((s) => s.id === suggested.id) ? suggested.id : (team[0]?.id ?? suggested.id)));
  const specialist = team.find((s) => s.id === who) ?? suggested;
  const slots = slotsFor(r, catalog, length, all, specialist.id);
  const free = slots.filter((s) => !s.taken && !s.past);
  const [time, setTime] = useState(() => free[0]?.time ?? '');
  const chosen = free.some((s) => s.time === time) ? time : (free[0]?.time ?? '');
  const [message, setMessage] = useState('');

  return (
    <form
      className="req-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!chosen) return;
        onSend({
          action: 'confirm',
          start: studioIso(r.date, chosen),
          location,
          specialist: specialist.id,
          minutes: length,
          ...(message.trim() ? { message: message.trim() } : {}),
        });
      }}
    >
      {team.length > 1 ? (
        <label className="req-wide">
          <span>{t('req.who')}</span>
          <select value={specialist.id} onChange={(e) => setWho(e.target.value)}>
            {team.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label>
        <span>{t('req.time')}</span>
        <select value={chosen} onChange={(e) => setTime(e.target.value)} disabled={!free.length}>
          {!free.length ? <option value="">–</option> : null}
          {slots.map((s) => (
            <option key={s.time} value={s.time} disabled={s.taken || s.past}>
              {s.time}
              {s.taken ? ` · ${t('req.taken')}` : ''}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{t('req.minutes')}</span>
        <input type="number" min={5} max={480} step={5} value={Number.isFinite(minutes) ? minutes : ''} onChange={(e) => setMinutes(e.target.valueAsNumber)} />
        {extra && minutes !== own + extra ? (
          <button type="button" className="req-link" onClick={() => setMinutes(own + extra)}>
            {t('req.withExtras', { n: own + extra })}
          </button>
        ) : null}
      </label>
      <p className="req-who">
        <Icon name="user" size={15} /> {[t('req.with', { name: specialist.name }), place].filter(Boolean).join(' · ')}
      </p>
      <label className="req-wide">
        <span>{t('req.messageLabel')}</span>
        <textarea rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('req.confirmPlaceholder')} />
      </label>
      {!free.length ? <p className="req-error req-wide">{t('req.noTimes')}</p> : null}
      <div className="req-actions req-wide">
        <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !chosen}>
          <Icon name="check" size={15} /> {chosen ? t('req.confirmAt', { time: chosen }) : t('req.confirm')}
        </button>
        <button className="btn btn-soft btn-sm" type="button" onClick={onBack} disabled={busy}>
          {t('req.back')}
        </button>
        <span className="req-mail">{t('req.mailNote')}</span>
      </div>
    </form>
  );
}

function CancelForm({ busy, onSend, onBack }: { busy: boolean; onSend: (body: Answer) => void; onBack: () => void }) {
  const { t } = useI18n();
  const [message, setMessage] = useState('');
  return (
    <form
      className="req-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSend({ action: 'cancel', ...(message.trim() ? { message: message.trim() } : {}) });
      }}
    >
      <label className="req-wide">
        <span>{t('req.messageLabel')}</span>
        <textarea rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('req.cancelPlaceholder')} />
      </label>
      <div className="req-actions req-wide">
        <button className="btn btn-ink btn-sm" type="submit" disabled={busy}>
          <Icon name="close" size={15} /> {t('req.cancelNow')}
        </button>
        <button className="btn btn-soft btn-sm" type="button" onClick={onBack} disabled={busy}>
          {t('req.back')}
        </button>
        <span className="req-mail">{t('req.mailNote')}</span>
      </div>
    </form>
  );
}
