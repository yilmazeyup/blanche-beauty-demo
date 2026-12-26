import { polishById, sameDay, type CategoryId } from '@blanche/shared';
import { useState, type CSSProperties } from 'react';

import { dueState, type DueClient } from '../data/clients';
import type { WeekBars } from '../data/live';
import { HuidlyError } from '../huidly/client';
import { useHuidly } from '../huidly/data';
import { REFILL, remindNow, type RefillDue, type RefillState } from '../huidly/refill';
import { useResource } from '../huidly/resource';
import { dayDate, studioFace } from '../huidly/time';
import { Accent, useI18n, type MessageKey } from '../i18n';
import { PALETTE } from '../palette';
import { openClient } from './Clients';
import { Icon } from './Icon';
import { Head, useToast } from './ui';

const CRAFTS: CategoryId[] = ['nails', 'lashes', 'brows'];

const BLOCKED: Record<string, MessageKey> = { booked: 'refills.b.booked', 'opted-out': 'refills.b.optedOut', 'no-email': 'refills.b.noEmail', sent: 'refills.b.sent', left: 'refills.b.left' };
const SEND_ERRORS: Record<string, MessageKey> = {
  'already-sent': 'refills.b.sent',
  booked: 'refills.b.booked',
  left: 'refills.b.left',
  'opted-out': 'refills.b.optedOut',
  'no-email': 'refills.b.noEmail',
  'email-example': 'refills.b.noEmail',
  'not-refill': 'refills.err.notRefill',
  'too-many': 'hy.err.tooMany',
  'not-found': 'req.err.gone',
  offline: 'hy.err.offline',
};

/**
 * Refill reminders, from Huidly: who is due (or nearly) for her next set, with "remind now", and who was reminded when.
 * Huidly also sends them by itself every day while client mail and the refill job are on (Instellingen). On an older
 * Huidly without the refill route, the list is worked out here from the appointments, without the button.
 */
export function Refills({ due }: { due: DueClient[] }) {
  const { t } = useI18n();
  const refill = useResource<RefillState>(REFILL, 120000);
  const fallback = refill.status === 'error' && refill.error?.status === 404;
  return (
    <section id="refills" className="panel">
      <Head title={<Accent text={t('refills.title')} />} sub={t('refills.sub')} />
      {fallback ? <LocalRefills due={due} /> : <HuidlyRefills refill={refill.data} status={refill.status} />}
    </section>
  );
}

function HuidlyRefills({ refill, status }: { refill: RefillState | null; status: 'loading' | 'ready' | 'error' }) {
  const { t, say, dateShort, clock } = useI18n();
  const { catalog } = useHuidly();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ id: string; key: MessageKey } | null>(null);
  const [showAll, setShowAll] = useState(false);
  if (status === 'loading' && !refill) return <p className="muted">{t('req.loading')}</p>;
  if (!refill) return <p className="req-offline">{t('hy.err.offline')}</p>;
  const today = new Date();
  const list = showAll ? refill.due : refill.due.filter((d) => d.status === 'due');
  const send = async (d: RefillDue) => {
    setBusy(d.appointment);
    setFailed(null);
    try {
      const answer = await remindNow(d.appointment);
      if (answer.sent) toast(t('refills.sentToast', { name: d.client.name.split(/\s+/)[0] || d.client.email }));
      else if (answer.disabled) setFailed({ id: d.appointment, key: 'refills.mailOff' });
    } catch (e) {
      setFailed({ id: d.appointment, key: SEND_ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic' });
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      {!refill.mailOn ? <p className="req-offline">{t('refills.mailOff')}</p> : !refill.on ? <p className="req-offline">{t('refills.jobOff')}</p> : <p className="muted">{t('refills.auto10')}</p>}
      <div className="req-seg refill-seg" role="group" aria-label={t('refills.title')}>
        <button className={!showAll ? 'is-on' : ''} aria-pressed={!showAll} onClick={() => setShowAll(false)}>
          {t('refills.segDue', { n: refill.due.filter((d) => d.status === 'due').length })}
        </button>
        <button className={showAll ? 'is-on' : ''} aria-pressed={showAll} onClick={() => setShowAll(true)}>
          {t('refills.segSoon', { n: refill.due.length })}
        </button>
      </div>
      {!list.length ? <p className="muted">{t('refills.empty')}</p> : null}
      <ul className="refills">
        {list.map((d) => {
          const days = Math.round((today.getTime() - dayDate(d.due).getTime()) / 86400000);
          const late = d.status === 'due' && days > 7;
          return (
            <li key={d.appointment} className={`refill state-${d.status === 'due' ? (late ? 'late' : 'due') : 'soon'}`}>
              <div>
                <b>
                  {d.client.key ? (
                    <button type="button" className="req-link" onClick={() => openClient(d.client.key)}>
                      {d.client.name || d.client.email}
                    </button>
                  ) : (
                    d.client.name || d.client.email
                  )}
                </b>
                <span>
                  {say(d.treatmentName ?? catalog?.treatments.find((x) => x.id === d.treatment)?.name, d.treatment)}
                  {d.specialist ? ` · ${catalog?.specialists.find((s) => s.id === d.specialist)?.name ?? d.specialist}` : ''} · {t(d.status === 'due' ? 'refills.dueSince' : 'refills.dueOn', { day: dateShort(dayDate(d.due)) })}
                </span>
                {failed?.id === d.appointment ? (
                  <small className="gift-failed" role="alert">
                    {t(failed.key)}
                  </small>
                ) : null}
              </div>
              {d.blocked ? (
                <span className="chip chip-off">{t(BLOCKED[d.blocked] ?? 'refills.b.sent')}</span>
              ) : (
                <button className="btn btn-soft btn-xs" disabled={busy === d.appointment || !refill.mailOn} onClick={() => void send(d)}>
                  <Icon name="mail" size={13} /> {t('refills.remindNow')}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {refill.history.length ? (
        <>
          <span className="eyebrow">{t('refills.history')}</span>
          <ul className="client-list refill-history">
            {refill.history.slice(0, 12).map((h) => (
              <li key={h.id}>
                {dateShort(studioFace(h.at))} {clock(studioFace(h.at))} · {h.name || h.to} · {say(catalog?.treatments.find((x) => x.id === h.treatment)?.name, h.treatment)} · {h.auto ? t('refills.auto') : t('refills.by', { name: h.by })}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

function LocalRefills({ due }: { due: DueClient[] }) {
  const { t, text, dateShort } = useI18n();
  if (!due.length) return <p className="muted">{t('refills.empty')}</p>;
  return (
    <ul className="refills">
      {due.map((c) => {
        const state = dueState(c);
        const shade = c.shade ? polishById(c.shade) : null;
        return (
          <li key={c.id} className={`refill state-${state}`}>
            <span className="refill-swatch" style={{ background: shade?.hex ?? 'var(--chalk)' }} />
            <div>
              <b>{c.name}</b>
              <span>
                {shade ? `${shade.name} · ` : ''}
                {text(c.service.name)} · {c.stylist.name} · {dateShort(c.last)}
              </span>
            </div>
            <span className={`days ${state === 'late' ? 'is-late' : ''}`}>{t('refills.days', { n: c.days })}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The week in money, for an admin or the front desk: what was paid per day and per craft (every visit, online, walk-in
 * or phone) and the gift cards paid, from Huidly's paid visits; what is still to come at the menu's "from" prices,
 * striped. On an older Huidly without paid visits it shows the week at the menu's prices and says so.
 */
export function Sales({ week, now }: { week: WeekBars; now: Date }) {
  const { t, eur, eurExact, weekdayShort, dayMonth } = useI18n();
  const totals = week.days.map((d) => CRAFTS.reduce((s, c) => s + d.crafts[c], 0) + d.shop + d.booked);
  const max = Math.max(...totals, 1);
  const done = week.days.reduce((s, d) => s + CRAFTS.reduce((x, c) => x + d.crafts[c], 0) + d.shop, 0);
  const booked = week.days.reduce((s, d) => s + d.booked, 0);
  // The crafts in espresso, cacao and bordeaux, the gift cards (and, paid, the Club passes and subscriptions) in latte;
  // what is still to come is drawn in fine lines.
  const colour: Record<CategoryId | 'shop', string> = { nails: PALETTE.espresso, lashes: PALETTE.cacao, brows: PALETTE.bordeaux, shop: PALETTE.latte };
  return (
    <section id="sales" className="panel">
      <Head title={<Accent text={t(week.paid ? 'sales.titlePaid' : 'sales.title')} />} sub={t(week.paid ? 'sales.subPaid' : 'sales.sub')}>
        <div className="sales-total">
          <b>{eur(done)}</b>
          <span>
            {week.paid && week.received !== null ? `${t('sales.received', { amount: eurExact(week.received) })} · ` : ''}+ {eur(booked)} {t(week.paid ? 'sales.toCome' : 'sales.booked')}
          </span>
        </div>
      </Head>
      <div className="bars">
        {week.days.map((d, i) => {
          const today = sameDay(d.date, now);
          const parts: { key: CategoryId | 'shop' | 'booked'; value: number }[] = [...CRAFTS.map((c) => ({ key: c, value: d.crafts[c] })), { key: 'shop', value: d.shop }, { key: 'booked', value: d.booked }];
          return (
            <div key={i} className={`bar-col ${today ? 'is-today' : ''}`}>
              <span className="bar-sum">{totals[i] ? eur(totals[i]) : '–'}</span>
              <div className="bar" style={{ '--h': `${(totals[i] / max) * 100}%` } as CSSProperties}>
                {parts
                  .filter((p) => p.value > 0)
                  .map((p) => (
                    <i key={p.key} className={`seg seg-${p.key}`} style={{ flexGrow: p.value, background: p.key === 'booked' ? undefined : colour[p.key] }} />
                  ))}
              </div>
              <span className="bar-day">
                <b>{weekdayShort(d.date)}</b> {dayMonth(d.date)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="legend">
        {([...CRAFTS, 'shop'] as const).map((c) => (
          <span key={c}>
            <i style={{ background: colour[c] }} /> {t(c === 'shop' && week.paid ? 'sales.shopPaid' : `sales.${c}`)}
          </span>
        ))}
        <span>
          <i className="seg-booked" /> {t(week.paid ? 'sales.toCome' : 'sales.booked')}
        </span>
      </div>
      {week.methods ? (
        <p className="sales-methods">
          {(['cash', 'pin', 'giftcard', 'other', 'online'] as const)
            .filter((m) => (week.methods?.[m] ?? 0) > 0)
            .map((m) => `${t(`visit.m.${m}`)} ${eurExact(week.methods?.[m] ?? 0)}`)
            .join(' · ') || t('sales.nothingPaid')}
        </p>
      ) : null}
      {week.paid && week.unpaid ? <p className="req-offline">{t('sales.unpaid', { n: week.unpaid })}</p> : null}
    </section>
  );
}
