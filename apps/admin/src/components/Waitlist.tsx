import { useEffect, useMemo, useState } from 'react';

import { HuidlyError, useHuidlyTeam } from '../huidly/client';
import { moveWaiting, reloadHuidly, useHuidly, type Catalog, type FreedTime, type WaitAction, type WaitEntry, type WaitStatus } from '../huidly/data';
import { dayDate, studioFace } from '../huidly/time';
import { Accent, useI18n, type I18n, type MessageKey } from '../i18n';
import { SignInForm } from './Connect';
import { Icon } from './Icon';
import { Head, useToast } from './ui';

/** Keeps a Latin name inside Arabic text in one piece. */
const isolate = (text: string) => `⁨${text}⁩`;

const ERRORS: Record<string, MessageKey> = {
  'date-invalid': 'wait.err.date',
  'not-found': 'req.err.gone',
  offline: 'hy.err.offline',
};

const STATUS: Record<WaitStatus, MessageKey> = { waiting: 'wait.st.waiting', offered: 'wait.st.offered', done: 'wait.st.done', removed: 'wait.st.removed' };
const TONE: Record<WaitStatus, string> = { waiting: 'chip-new', offered: 'chip-tier', done: 'chip-mint', removed: 'chip-off' };

/** Times shown per day, and days shown, until the team asks for more. A time that came free always shows. */
const TIMES = 8;
const DAYS = 3;

/**
 * A time tapped before signing in. Signing in loads the list again (with the full details), so the card is drawn anew;
 * it then opens straight on that time.
 */
let pending: { id: string; date: string; time: string } | null = null;

/** Her wish in words: "za 6 dec · ochtend of middag", "elke di en do · avond", "… · hele dag" for all three parts. */
export function wishOf(w: WaitEntry, { t, dateShort, weekdayShort, orList, andList }: I18n): string {
  const parts = w.parts.length && w.parts.length < 3 ? orList(w.parts.map((p) => t(`part.${p}`))) : t('wait.allDay');
  if (w.kind === 'day' && w.date) return `${dateShort(dayDate(w.date))} · ${parts}`;
  // 4 January 2026 was a Sunday: weekday 0.
  return `${t('wait.weekly', { days: andList(w.days.map((d) => weekdayShort(new Date(2026, 0, 4 + d)))) })} · ${parts}`;
}

/** Who still waits, and of them who fits a free time now (the overview's count). */
export function waitingCounts(list: WaitEntry[]) {
  const waiting = list.filter((w) => w.status === 'waiting');
  return { waiting: waiting.length, fit: waiting.filter((w) => w.matches.length).length, offered: list.filter((w) => w.status === 'offered').length };
}

/** First those who can be helped now, then who still waits, then the offered ones, then what is settled; oldest first. */
const rank = (w: WaitEntry) => (w.status === 'waiting' ? (w.matches.length ? 0 : 1) : w.status === 'offered' ? 2 : w.status === 'done' ? 3 : 4);

/**
 * De wachtlijst: clients who want a set day (a full one on the site or in the app) or every week the same moment, as
 * they signed up at Huidly. Each with the free times that fit her wish in the coming weeks; a time that came free
 * because someone cancelled is marked. The team taps a time and Huidly mails her that moment with a button to book it
 * (first come, first served), or takes her off the list. Looking needs no signing in; acting does, as with requests.
 */
export function Waitlist() {
  const { t } = useI18n();
  const hy = useHuidly();
  const [view, setView] = useState<'waiting' | 'all'>('waiting');
  // What the team acted on stays in view with its new status, as with requests.
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const counts = waitingCounts(hy.waitlist);
  const list = useMemo(() => {
    const open = (w: WaitEntry) => w.status === 'waiting' || w.status === 'offered' || touched.has(w.id);
    const shown = view === 'waiting' ? hy.waitlist.filter(open) : hy.waitlist;
    // What the team just acted on keeps its place at the top while the panel is open.
    const place = (w: WaitEntry) => (touched.has(w.id) ? 0 : rank(w));
    return [...shown].sort((a, b) => place(a) - place(b) || a.createdAt.localeCompare(b.createdAt));
  }, [hy.waitlist, view, touched]);

  return (
    <section id="waitlist" className="panel wait-panel">
      <Head title={<Accent text={t('wait.title')} />} sub={t('wait.sub')}>
        <div className="req-seg" role="group" aria-label={t('nav.waitlist')}>
          <button className={view === 'waiting' ? 'is-on' : ''} aria-pressed={view === 'waiting'} onClick={() => setView('waiting')}>
            {t('wait.seg', { n: counts.waiting })}
          </button>
          <button className={view === 'all' ? 'is-on' : ''} aria-pressed={view === 'all'} onClick={() => setView('all')}>
            {t('req.all')}
          </button>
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
      <div className={`wait-layout${hy.freed.length ? ' has-freed' : ''}`}>
        <div>
          {hy.status === 'ready' && !list.length ? <p className="muted req-empty">{t(hy.waitlist.length ? 'wait.emptyWaiting' : 'wait.empty')}</p> : null}
          {list.length ? (
            <ol className="wait-list">
              {list.map((w) => (
                <WaitCard key={w.id} w={w} catalog={hy.catalog} onTouched={() => setTouched((s) => new Set(s).add(w.id))} />
              ))}
            </ol>
          ) : null}
        </div>
        {hy.freed.length ? <Freed freed={hy.freed} waitlist={hy.waitlist} catalog={hy.catalog} /> : null}
      </div>
    </section>
  );
}

function WaitCard({ w, catalog, onTouched }: { w: WaitEntry; catalog: Catalog | null; onTouched: () => void }) {
  const i18n = useI18n();
  const { t, say, dateShort, clock } = i18n;
  const toast = useToast();
  const team = useHuidlyTeam();
  const [mode, setMode] = useState<'view' | 'signin' | 'offer'>('view');
  const [pick, setPick] = useState<{ date: string; time: string } | null>(null);
  const [message, setMessage] = useState('');
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  const treatment = catalog?.treatments.find((x) => x.id === w.treatment);
  const name = say(w.treatmentName ?? treatment?.name, w.treatment);
  const client = w.client.name || w.client.email || '·';
  const first = client.split(/\s+/)[0];
  const since = studioFace(w.createdAt);
  const offer = w.offer ? studioFace(w.offer.start) : null;
  const who = w.specialist ? catalog?.specialists.find((s) => s.id === w.specialist)?.name : null;

  useEffect(() => {
    if (!team || pending?.id !== w.id) return;
    setPick({ date: pending.date, time: pending.time });
    setMode('offer');
    pending = null;
  }, [team, w.id]);

  const offerAt = (date: string, time: string) => {
    setError(null);
    setPick({ date, time });
    if (!team) pending = { id: w.id, date, time };
    setMode(team ? 'offer' : 'signin');
  };

  const send = async (body: WaitAction) => {
    if (!team) {
      setMode('signin');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await moveWaiting(w.id, body);
      onTouched();
      setMode('view');
      setMessage('');
      if (body.action === 'offer') toast(t('wait.offeredToast', { name: isolate(first), when: `${dateShort(dayDate(body.date))} ${body.time}` }));
      else toast(t(body.action === 'remove' ? 'wait.removedToast' : 'wait.againToast', { name: isolate(first) }));
    } catch (e) {
      setError(ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic');
    } finally {
      setBusy(false);
    }
  };

  const days = more ? w.matches : w.matches.slice(0, DAYS);
  const hidden = w.matches.length > DAYS || w.matches.some((m) => m.times.length > TIMES);

  return (
    <li className={`req wait state-${w.status} craft-${treatment?.category ?? 'nails'}`}>
      <div className="req-top">
        <span className={`chip ${TONE[w.status]}`}>{t(STATUS[w.status])}</span>
        <span className="req-meta">
          {t('wait.since', { when: dateShort(since) })} · {t(w.channel === 'app' ? 'req.viaApp' : 'req.viaSite')}
        </span>
      </div>

      <div className="req-grid">
        <div className="req-client">
          <b className="req-name" dir="auto">
            {client}
          </b>
          {w.client.email ? (
            <a href={`mailto:${w.client.email}`} dir="ltr">
              <Icon name="mail" size={14} /> {w.client.email}
            </a>
          ) : null}
          {w.client.phone ? (
            <a href={`tel:${w.client.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
              <Icon name="phone" size={14} /> {w.client.phone}
            </a>
          ) : team ? (
            <span className="req-none">{t('req.noPhone')}</span>
          ) : (
            <span className="req-none">{t('req.contactAfterSignIn')}</span>
          )}
        </div>
        <div className="req-what">
          <b>{name}</b>
          <span>
            <Icon name={w.kind === 'weekly' ? 'refresh' : 'calendar'} size={14} /> {wishOf(w, i18n)}
            {who ? ` · ${t('req.with', { name: who })}` : ''}
          </span>
          {offer && w.status !== 'waiting' ? (
            <span>
              <Icon name="mail" size={14} /> {t('wait.offered', { when: `${dateShort(offer)} ${clock(offer)}` })}
            </span>
          ) : null}
        </div>
      </div>

      {w.note ? (
        <div className="req-note">
          <q className="req-words" dir="auto">
            {w.note}
          </q>
        </div>
      ) : null}

      {w.status === 'waiting' ? (
        <div className="wait-matches">
          <span className="eyebrow">{t('wait.matches')}</span>
          {w.matches.length ? (
            <>
              {days.map((m) => {
                const times = more ? m.times : m.times.filter((x, i) => i < TIMES || x.freed);
                return (
                  <div className="wait-day" key={m.date}>
                    <b>{dateShort(dayDate(m.date))}</b>
                    <div className="wait-times">
                      {times.map((x) => {
                        const on = pick?.date === m.date && pick.time === x.time && mode !== 'view';
                        return (
                          <button
                            key={x.time}
                            type="button"
                            className={`wait-time${x.freed ? ' is-freed' : ''}${on ? ' is-on' : ''}`}
                            aria-pressed={on}
                            onClick={() => offerAt(m.date, x.time)}
                          >
                            <span dir="ltr">{x.time}</span>
                            {x.freed ? <em>{t('wait.freedTag')}</em> : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {hidden ? (
                <button type="button" className="req-link" onClick={() => setMore((v) => !v)}>
                  {t(more ? 'wait.less' : 'wait.more')}
                </button>
              ) : null}
            </>
          ) : (
            <p className="muted wait-none">{t('wait.noMatches')}</p>
          )}
        </div>
      ) : null}

      {mode === 'signin' && !team ? (
        <div className="signin-inline">
          <p>{t('wait.signIn')}</p>
          <SignInForm onDone={() => setMode(pick ? 'offer' : 'view')} />
          <button className="btn btn-soft btn-sm" type="button" onClick={() => setMode('view')}>
            {t('req.back')}
          </button>
        </div>
      ) : mode === 'offer' && pick ? (
        <form
          className="req-form wait-offer"
          onSubmit={(event) => {
            event.preventDefault();
            void send({ action: 'offer', date: pick.date, time: pick.time, ...(message.trim() ? { message: message.trim() } : {}) });
          }}
        >
          <p className="wait-ask req-wide">{t('wait.offerAsk', { name: isolate(first), day: dateShort(dayDate(pick.date)), time: pick.time })}</p>
          <label className="req-wide">
            <span>{t('req.messageLabel')}</span>
            <textarea rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('wait.offerPlaceholder')} />
          </label>
          <div className="req-actions req-wide">
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
              <Icon name="mail" size={15} /> {t('wait.offerSend')}
            </button>
            <button className="btn btn-soft btn-sm" type="button" onClick={() => setMode('view')} disabled={busy}>
              {t('req.back')}
            </button>
            <span className="req-mail">{t('wait.offerNote')}</span>
          </div>
        </form>
      ) : w.status !== 'done' ? (
        <div className="req-actions">
          {w.status === 'offered' || w.status === 'removed' ? (
            <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => void send({ action: 'waiting' })}>
              <Icon name="refresh" size={15} /> {t('wait.again')}
            </button>
          ) : null}
          {w.status !== 'removed' ? (
            <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => void send({ action: 'remove' })}>
              <Icon name="close" size={15} /> {t('wait.remove')}
            </button>
          ) : null}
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
 * Vrijgekomen tijden: appointments cancelled in the last two weeks whose time is still to come, with how many on the
 * waiting list fit that very time (their card marks it). The moment to give someone a place.
 */
function Freed({ freed, waitlist, catalog }: { freed: FreedTime[]; waitlist: WaitEntry[]; catalog: Catalog | null }) {
  const { t, tn, say, dateShort, clock } = useI18n();
  // One stylist's time once, however often it was booked and cancelled.
  const times = freed.filter((f, i) => freed.findIndex((x) => x.start === f.start && x.specialist === f.specialist) === i);
  return (
    <aside className="wait-freed" aria-label={t('wait.freedTitle')}>
      <h3>{t('wait.freedTitle')}</h3>
      <p className="muted">{t('wait.freedText')}</p>
      <ol>
        {times.map((f) => {
          const start = studioFace(f.start);
          const end = f.minutes ? new Date(start.getTime() + f.minutes * 60000) : null;
          const day = f.start.slice(0, 10);
          const time = f.start.slice(11, 16);
          const fits = waitlist.filter((w) => w.status === 'waiting' && w.matches.some((m) => m.date === day && m.times.some((x) => x.freed && x.time === time))).length;
          const treatment = catalog?.treatments.find((x) => x.id === f.treatment);
          const who = catalog?.specialists.find((s) => s.id === f.specialist)?.name;
          return (
            <li key={f.id} className={fits ? 'has-fit' : ''}>
              <b>
                {dateShort(start)} · <span dir="ltr">{clock(start)}{end ? `–${clock(end)}` : ''}</span>
              </b>
              <span>
                {say(treatment?.name, f.treatment)}
                {who ? ` · ${t('req.with', { name: who })}` : ''}
              </span>
              <small>
                {t(f.cancelledBy === 'customer' ? 'wait.byClient' : 'wait.byStudio')} · {fits ? tn('wait.fits', fits) : t('wait.fitsNone')}
              </small>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
