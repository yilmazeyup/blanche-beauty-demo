import type { L10n } from '@blanche/shared';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';

import { HuidlyError } from '../huidly/client';
import {
  cancelSub,
  CLUB_SETTINGS,
  saveSubSettings,
  sellSub,
  stopSub,
  subDrop,
  subPaid,
  SUBS,
  subUnpaid,
  withdrawSub,
  type ClubSettingsAnswer,
  type PassMethod,
  type Plan,
  type Sub,
  type SubRules,
  type SubsAnswer,
} from '../huidly/club';
import { useHuidly } from '../huidly/data';
import { euros } from '../huidly/money';
import { useResource } from '../huidly/resource';
import { dayDate, studioFace } from '../huidly/time';
import { useI18n, type MessageKey } from '../i18n';
import { openMember } from '../openMember';
import { Icon } from './Icon';
import { useToast } from './ui';

// Subscriptions in the studio (Huidly, 26 Dec 2026): who has one and how its payments stand, one sold at the desk, and
// (for an admin) the plans and the conditions. A client takes one on the website or in the app: paid online the first
// time and collected from her account after that, or paid at the desk every period while online payment is not on.

type Run = (job: () => Promise<unknown>, done: string) => Promise<boolean>;

const ERRORS: Record<string, MessageKey> = {
  'sub-exists': 'subs.err.exists',
  'sub-not-active': 'subs.err.late',
  'too-late': 'subs.err.late',
  'already-paid': 'subs.err.paid',
  'not-paid': 'subs.err.late',
  'admin-only': 'visit.err.money',
  'not-found': 'req.err.gone',
  offline: 'hy.err.offline',
};
const errorOf = (e: unknown): MessageKey => ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic';

function useRun() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const run: Run = async (job, done) => {
    setBusy(true);
    setError(null);
    try {
      await job();
      toast(done);
      return true;
    } catch (e) {
      setError(errorOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

const STATUS: Record<Sub['status'], MessageKey> = { ordered: 'subs.st.ordered', active: 'subs.st.active', stopped: 'subs.st.stopped', ended: 'subs.st.ended', cancelled: 'subs.st.cancelled' };
/** Waiting for money: signed up and not paid, or a period that is still open. */
const waits = (s: Sub) => s.status === 'ordered' || Boolean(s.toPay);
const over = (s: Sub) => s.status === 'ended' || s.status === 'cancelled';

/** The texts a subscription is described with. */
function useSubWords() {
  const { t, say, eurExact, dateYear } = useI18n();
  const { catalog } = useHuidly();
  const day = (d: string) => dateYear(dayDate(d));
  return {
    day,
    name: (s: { name: L10n | string; plan: string }) => (typeof s.name === 'string' ? s.name : say(s.name, s.plan)),
    per: (price: number, every: number) => t(every === 1 ? 'subs.perMonth' : every === 2 ? 'subs.perTwo' : 'subs.perMonths', { price: eurExact(price), n: every }),
    treatment: (id: string) => say(catalog?.treatments.find((x) => x.id === id)?.name, id),
  };
}

/** One subscription: how it stands, what is still to pay and to take, and what the desk can do with it. */
export function SubLine({ s, money, withMember = false }: { s: Sub; money: boolean; withMember?: boolean }) {
  const { t, eurExact } = useI18n();
  const words = useSubWords();
  const { busy, error, run } = useRun();
  const [method, setMethod] = useState<PassMethod>('pin');
  const name = words.name(s);
  const who = s.member?.name || s.member?.email || name;
  const last = s.periods?.[0];
  /** Marked paid at the desk today: can still be taken back. */
  const undo = last?.status === 'paid' && last.method !== 'online' && last.paidAt && studioFace(last.paidAt).toDateString() === studioFace(new Date()).toDateString() && !over(s) ? last : null;
  const facts = [
    t(s.withdrawn ? 'subs.st.withdrawn' : STATUS[s.status]),
    s.price !== undefined ? words.per(s.price, s.every) : '',
    over(s) ? '' : t(s.pay === 'online' ? 'subs.auto' : 'subs.desk'),
    s.start ? t('subs.since', { day: words.day(s.start) }) : '',
    s.endsOn && !s.withdrawn ? t('subs.till', { day: words.day(s.endsOn) }) : '',
    s.next && !s.toPay ? t('subs.next', { day: words.day(s.next.on) }) : '',
    last?.status === 'pending' ? t('subs.pending') : '',
  ].filter(Boolean);
  // One whose payment failed is not hers to take yet: the line about the payment says so.
  const left = s.open.filter((o) => !o.unpaid).map((o) => (o.appointment ? t('subs.leftBooked', { treatment: words.treatment(o.treatment) }) : t('subs.leftUntil', { treatment: words.treatment(o.treatment), day: words.day(o.until) })));
  return (
    <li className={`club-pass club-sub is-${waits(s) ? 'ordered' : s.status}`}>
      <div>
        <b>
          {withMember && s.member ? (
            <button type="button" className="req-link" onClick={() => s.member && openMember(s.member.id)}>
              {s.member.name || s.member.email}
            </button>
          ) : null}
          {withMember && s.member ? ' · ' : ''}
          {name} <small dir="ltr">{s.number}</small>
          {s.test ? <span className="chip chip-off">{t('subs.test')}</span> : null}
        </b>
        <span>{facts.join(' · ')}</span>
        {left.length ? <span>{t('subs.left', { list: left.join(', ') })}</span> : null}
        {s.toPay ? (
          <span className="sub-topay">
            {t(s.toPay.status === 'back' ? 'subs.back' : s.toPay.status === 'failed' ? 'subs.failed' : 'subs.toPay', { amount: eurExact(s.toPay.amount), from: words.day(s.toPay.from), until: words.day(s.toPay.until) })}
          </span>
        ) : null}
        {error ? (
          <small className="is-bad" role="alert">
            {t(error)}
          </small>
        ) : null}
      </div>
      {money ? (
        <div className="req-actions">
          {waits(s) ? (
            <span className="club-pay">
              <select value={method} onChange={(e) => setMethod(e.target.value as PassMethod)} aria-label={t('visit.method')}>
                {(['pin', 'cash', 'other'] as const).map((m) => (
                  <option key={m} value={m}>
                    {t(`visit.m.${m}`)}
                  </option>
                ))}
              </select>
              <button className="btn btn-primary btn-xs" disabled={busy} onClick={() => void run(() => subPaid(s.id, method, s.toPay?.n), t('subs.paidToast', { name: who }))}>
                <Icon name="coin" size={13} /> {t('club.passPaid')}
              </button>
            </span>
          ) : null}
          {s.toPay ? (
            <button
              className="btn btn-soft btn-xs"
              disabled={busy}
              onClick={() => {
                if (s.toPay && window.confirm(t('subs.dropAsk', { name: who }))) void run(() => subDrop(s.id, s.toPay?.n ?? 0), t('subs.dropped'));
              }}
            >
              {t('subs.drop')}
            </button>
          ) : null}
          {undo && !s.toPay ? (
            <button className="btn btn-soft btn-xs" disabled={busy} onClick={() => void run(() => subUnpaid(s.id, undo.n), t('subs.unpaidToast'))}>
              <Icon name="undo" size={13} /> {t('gift.markUnpaid')}
            </button>
          ) : null}
          {s.withdraw ? (
            <button
              className="btn btn-soft btn-xs"
              disabled={busy}
              onClick={() => {
                const back = eurExact(s.withdraw?.back ?? 0);
                if (window.confirm(t('subs.withdrawAsk', { name: who, day: words.day(s.withdraw?.until ?? ''), amount: back }))) void run(() => withdrawSub(s.id), t('subs.withdrawnToast', { amount: back }));
              }}
            >
              {t('subs.withdraw')}
            </button>
          ) : null}
          {s.status === 'active' && s.stopsOn ? (
            <button
              className="btn btn-soft btn-xs"
              disabled={busy}
              onClick={() => {
                if (window.confirm(t('subs.stopAsk', { name: who, day: words.day(s.stopsOn ?? '') }))) void run(() => stopSub(s.id), t('subs.stoppedToast', { name: who }));
              }}
            >
              {t('subs.stop')}
            </button>
          ) : null}
          {s.status === 'ordered' ? (
            <button
              className="btn btn-soft btn-xs"
              disabled={busy}
              onClick={() => {
                if (window.confirm(t('subs.cancelAsk', { name: who }))) void run(() => cancelSub(s.id), t('subs.cancelledToast'));
              }}
            >
              {t('req.cancel')}
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

/** A subscription sold at the desk to the member whose card is open: paid at once (it starts today), or later. */
export function SellSub({ member, first }: { member: string; first: string }) {
  const { t } = useI18n();
  const words = useSubWords();
  const settings = useResource<ClubSettingsAnswer>(CLUB_SETTINGS);
  const { busy, error, run } = useRun();
  const [plan, setPlan] = useState('');
  const [paid, setPaid] = useState<PassMethod | null>('pin');
  const plans = (settings.data?.settings.plans ?? []).filter((p) => p.active);
  if (!plans.length) return null;
  return (
    <>
      <div className="club-sell">
        <select value={plan} onChange={(e) => setPlan(e.target.value)} aria-label={t('subs.sell')}>
          <option value="">{t('subs.sell')}</option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {words.name({ name: p.name as L10n, plan: p.id })} · {words.per(p.price, p.every)}
            </option>
          ))}
        </select>
        <select value={paid ?? ''} onChange={(e) => setPaid((e.target.value || null) as PassMethod | null)} aria-label={t('visit.method')}>
          {(['pin', 'cash', 'other'] as const).map((m) => (
            <option key={m} value={m}>
              {t('club.paidWith', { method: t(`visit.m.${m}`) })}
            </option>
          ))}
          <option value="">{t('club.payLater')}</option>
        </select>
        <button className="btn btn-soft btn-sm" disabled={busy || !plan} onClick={() => void run(() => sellSub(member, plan, paid), t('subs.sold', { name: first })).then((ok) => ok && setPlan(''))}>
          {t('club.sell')}
        </button>
      </div>
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
    </>
  );
}

type View = 'open' | 'running' | 'past';

/** Everybody's subscriptions, for an admin or the front desk; an admin also sets the plans and the conditions here. */
export function SubsOverview({ admin }: { admin: boolean }) {
  const { t } = useI18n();
  const list = useResource<SubsAnswer>(SUBS, 60000);
  const [picked, setPicked] = useState<View | null>(null);
  const [editing, setEditing] = useState(false);
  // Opened by its own address (a mail to the studio): it scrolls into view once it is there.
  const box = useRef<HTMLDivElement>(null);
  const ready = list.status === 'ready';
  useEffect(() => {
    if (ready && window.location.hash === '#abonnementen') box.current?.scrollIntoView({ block: 'start' });
  }, [ready]);
  // A Huidly from before subscriptions: nothing to show.
  if (list.status === 'error' && list.error?.status === 404) return null;
  const subs = list.data?.subs ?? [];
  const of: Record<View, Sub[]> = { open: subs.filter(waits), running: subs.filter((s) => s.status === 'active' || s.status === 'stopped'), past: subs.filter(over) };
  const view = picked ?? (of.open.length ? 'open' : 'running');
  const rules = list.data?.rules;
  return (
    <div className="club-section" id="abonnementen" ref={box}>
      <div className="club-section-head">
        <h3>{t('subs.title')}</h3>
        <div className="req-actions">
          <div className="req-seg" role="group" aria-label={t('subs.title')}>
            {(['open', 'running', 'past'] as const).map((v) => (
              <button key={v} className={view === v ? 'is-on' : ''} aria-pressed={view === v} onClick={() => setPicked(v)}>
                {t(`subs.v.${v}`)}
                {of[v].length ? ` (${of[v].length})` : ''}
              </button>
            ))}
          </div>
          {admin && !editing ? (
            <button className="btn btn-soft btn-sm" onClick={() => setEditing(true)}>
              {t('subs.rules')}
            </button>
          ) : null}
        </div>
      </div>
      {rules ? <p className="muted">{t(!rules.on ? 'subs.offNote' : list.data?.pay === 'online' ? 'subs.onlineNote' : 'subs.studioNote')}</p> : null}
      {editing ? <PlansForm onDone={() => setEditing(false)} /> : null}
      {list.status === 'loading' ? <p className="muted">{t('req.loading')}</p> : null}
      {list.status === 'ready' && !of[view].length ? <p className="muted">{t(`subs.none.${view}`)}</p> : null}
      {of[view].length ? (
        <ul className="club-list">
          {of[view].map((s) => (
            <SubLine key={s.id} s={s} money withMember />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** The plans' prices and periods, the conditions, and whether clients can take one. */
function PlansForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const words = useSubWords();
  const settings = useResource<ClubSettingsAnswer>(CLUB_SETTINGS);
  const { busy, error, run } = useRun();
  const stored = useMemo(() => {
    const s = settings.data?.settings;
    return {
      rules: s?.subs ?? { on: false, carry: 1, min: 0 },
      plans: (s?.plans ?? []).map((p) => ({ id: p.id, price: String(p.price).replace('.', ','), every: p.every, active: p.active })),
    };
  }, [settings.data]);
  const [draft, setDraft] = useState(stored);
  useEffect(() => setDraft(stored), [stored]);
  const all = settings.data?.settings.plans ?? [];
  const dirty = JSON.stringify(draft) !== JSON.stringify(stored);
  const valid = draft.plans.every((p) => {
    const n = euros(p.price);
    return Number.isFinite(n) && n >= 1 && n <= 1000;
  });
  const setRules = (change: Partial<SubRules>) => setDraft((d) => ({ ...d, rules: { ...d.rules, ...change } }));
  const setPlan = (id: string, change: Partial<{ price: string; every: number; active: boolean }>) => setDraft((d) => ({ ...d, plans: d.plans.map((p) => (p.id === id ? { ...p, ...change } : p)) }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid || !dirty) return;
    if (draft.rules.on && !stored.rules.on && !window.confirm(t('subs.onAsk'))) return;
    const plans: Plan[] = all.map((p) => {
      const d = draft.plans.find((x) => x.id === p.id);
      return d ? { ...p, price: Math.round(euros(d.price) * 100) / 100, every: d.every, active: d.active } : p;
    });
    void run(() => saveSubSettings({ subs: draft.rules, ...(JSON.stringify(draft.plans) !== JSON.stringify(stored.plans) ? { plans } : {}) }), t('subs.savedToast')).then((ok) => ok && onDone());
  };
  return (
    <form className="set-part set-body sub-rules" onSubmit={submit}>
      <label className="toggle-line set-big">
        <input type="checkbox" checked={draft.rules.on} onChange={(e) => setRules({ on: e.target.checked })} />
        <span>{t(draft.rules.on ? 'subs.on' : 'subs.off')}</span>
      </label>
      <div className="set-fields">
        <label>
          <span>{t('subs.carry')}</span>
          <select value={draft.rules.carry} onChange={(e) => setRules({ carry: Number(e.target.value) })}>
            {([0, 1, 2, 3] as const).map((n) => (
              <option key={n} value={n}>
                {t(`subs.carry.${n}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{t('subs.min')}</span>
          <select value={draft.rules.min} onChange={(e) => setRules({ min: Number(e.target.value) })}>
            {[...new Set([0, 3, 6, 12, draft.rules.min])]
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n} value={n}>
                  {n ? t('subs.min.n', { n }) : t('subs.min.0')}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="set-table">
        <div className="set-row sub-row is-head">
          <span>{t('subs.plan')}</span>
          <span>{t('subs.price')}</span>
          <span>{t('subs.every')}</span>
          <span>{t('subs.active')}</span>
        </div>
        {all.map((p) => {
          const d = draft.plans.find((x) => x.id === p.id);
          if (!d) return null;
          const name = words.name({ name: p.name as L10n, plan: p.id });
          return (
            <div className="set-row sub-row" key={p.id}>
              <b>{name}</b>
              <input inputMode="decimal" value={d.price} onChange={(e) => setPlan(p.id, { price: e.target.value })} aria-label={`${t('subs.price')} · ${name}`} dir="ltr" />
              <select value={d.every} onChange={(e) => setPlan(p.id, { every: Number(e.target.value) })} aria-label={`${t('subs.every')} · ${name}`}>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? t('subs.every.1') : n === 2 ? t('subs.every.2') : t('subs.every.n', { n })}
                  </option>
                ))}
              </select>
              <input type="checkbox" checked={d.active} onChange={(e) => setPlan(p.id, { active: e.target.checked })} aria-label={`${t('subs.active')} · ${name}`} />
            </div>
          );
        })}
      </div>
      <p className="muted">{t('subs.keep')}</p>
      {!valid ? <p className="req-error">{t('subs.err.price')}</p> : null}
      <div className="set-save">
        <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !dirty || !valid}>
          <Icon name="check" size={15} /> {t('cal.save')}
        </button>
        <button className="btn btn-soft btn-sm" type="button" disabled={busy} onClick={onDone}>
          {t('req.back')}
        </button>
        {error ? (
          <span className="req-error" role="alert">
            {t(error)}
          </span>
        ) : null}
      </div>
    </form>
  );
}

/** Marked paid from a visit: the period that visit takes. */
export function SubDue({ due, from, until, id, period, onPaid }: { due: number; from: string | null; until: string | null; id: string; period: number; onPaid: () => void }) {
  const { t, eurExact } = useI18n();
  const words = useSubWords();
  const { busy, error, run } = useRun();
  const [method, setMethod] = useState<PassMethod>('pin');
  return (
    <div className="sub-due">
      <p>
        <Icon name="repeat" size={14} /> <b>{t('visit.subDue', { amount: eurExact(due), from: from ? words.day(from) : '–', until: until ? words.day(until) : '–' })}</b>
      </p>
      <span className="club-pay">
        <select value={method} onChange={(e) => setMethod(e.target.value as PassMethod)} aria-label={t('visit.method')}>
          {(['pin', 'cash', 'other'] as const).map((m) => (
            <option key={m} value={m}>
              {t(`visit.m.${m}`)}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-primary btn-xs" disabled={busy} onClick={() => void run(() => subPaid(id, method, period), t('visit.subPaidToast', { amount: eurExact(due) })).then((ok) => ok && onPaid())}>
          <Icon name="coin" size={13} /> {t('visit.subPaid')}
        </button>
      </span>
      {error ? (
        <small className="is-bad" role="alert">
          {t(error)}
        </small>
      ) : null}
    </div>
  );
}
