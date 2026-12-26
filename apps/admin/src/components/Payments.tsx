import { useEffect, useState } from 'react';

import { HuidlyError, isAdmin, useHuidlyTeam } from '../huidly/client';
import { cameBack, checkStripe, disconnectStripe, mayGoAgain, PAYMENTS, stripePages, switchOnline, type Connection, type OnlinePayment, type PaymentsAnswer } from '../huidly/payments';
import { useResource } from '../huidly/resource';
import { studioFace } from '../huidly/time';
import { Accent, useI18n, type MessageKey } from '../i18n';
import { openMember } from '../openMember';
import { Icon } from './Icon';
import { Head, useToast } from './ui';

// Online payment (Huidly, 26 Dec 2026): Blanche's own Stripe account, which an admin makes and completes on Stripe's own
// pages (one button here goes there and comes back); what was paid online; and what has to go back, which the studio does
// in Stripe itself. It is offered to clients once Stripe approved the account and an admin switched it on here.

const DASHBOARD = 'https://dashboard.stripe.com';
const PRICES = 'https://stripe.com/nl/pricing';

const ERRORS: Record<string, MessageKey> = {
  'stripe-offline': 'pay.err.offline',
  'account-refused': 'pay.refusedNote',
  'too-many': 'pay.err.many',
  'admin-only': 'set.err.admin',
  offline: 'hy.err.offline',
};
const errorOf = (e: unknown): MessageKey => ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic';

/** Stripe's names for ways to pay, as people know them. */
const BRANDS: Record<string, string> = { ideal: 'iDEAL | Wero', card: 'Visa/Mastercard', apple_pay: 'Apple Pay', google_pay: 'Google Pay', sepa_debit: 'SEPA', link: 'Link' };
const brand = (id: string) => BRANDS[id] ?? id;

/** The way to Stripe's pages and back. */
type Way = { busy: boolean; error: MessageKey | null; go: () => Promise<void> };

function useStripePages(admin: boolean): Way {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      // Busy until the browser has left.
      window.location.assign(await stripePages());
    } catch (e) {
      setError(errorOf(e));
      setBusy(false);
    }
  };
  useEffect(() => {
    // The back button brings this page as it was left.
    const onShow = (e: PageTransitionEvent) => e.persisted && setBusy(false);
    window.addEventListener('pageshow', onShow);
    const how = admin ? cameBack() : null;
    // Its address was used up (it works once; another language on Stripe's first page is enough): on with a new one.
    if (how === 'opnieuw' && mayGoAgain()) void go();
    else if (how === 'opnieuw') setError('pay.err.link');
    // How far the account is now. Should that not get through: Stripe tells Huidly too, and this page asks every minute.
    else if (how) void checkStripe().catch(() => undefined);
    return () => window.removeEventListener('pageshow', onShow);
  }, [admin]);
  return { busy, error, go };
}

export function PaymentsScreen() {
  const { t } = useI18n();
  const admin = isAdmin(useHuidlyTeam());
  const list = useResource<PaymentsAnswer>(PAYMENTS, 60000);
  const way = useStripePages(admin);
  const c = list.data?.connection;
  return (
    <section id="payments" className="panel">
      <Head title={<Accent text={t('pay.title')} />} sub={t('pay.sub')} />
      {list.status === 'loading' ? <p className="muted">{t('req.loading')}</p> : null}
      {list.status === 'error' ? (
        <p className="req-offline" role="alert">
          {t('hy.err.offline')}
          <button className="btn btn-soft btn-xs" onClick={list.reload}>
            {t('req.retry')}
          </button>
        </p>
      ) : null}
      {c?.connected ? <Connected c={c} admin={admin} way={way} /> : null}
      {c && !c.connected ? admin && c.available ? <Connect way={way} /> : <p className="muted">{t(c.available ? 'pay.notYet' : 'pay.soon')}</p> : null}
      {list.data?.owed.length ? <Owed owed={list.data.owed} /> : null}
      {c && (c.connected || list.data?.payments.length) ? <Received payments={list.data?.payments ?? []} /> : null}
    </section>
  );
}

function ToStripe({ way, label }: { way: Way; label: MessageKey }) {
  const { t } = useI18n();
  return (
    <button className="btn btn-primary btn-sm" disabled={way.busy} onClick={() => void way.go()}>
      <Icon name="link" size={15} /> {t(way.busy ? 'pay.going' : label)}
    </button>
  );
}

const Problem = ({ text }: { text: string }) => (
  <p className="req-error" role="alert">
    {text}
  </p>
);

/** What happens when she links it, and the button. */
function Connect({ way }: { way: Way }) {
  const { t } = useI18n();
  return (
    <div className="club-section">
      <div className="club-section-head">
        <h3>{t('pay.start')}</h3>
      </div>
      <ol className="pay-steps">
        <li>{t('pay.step1')}</li>
        <li>{t('pay.step2')}</li>
        <li>{t('pay.step3')}</li>
      </ol>
      <p className="muted">
        {t('pay.costs')}{' '}
        <a className="req-link" href={PRICES} target="_blank" rel="noreferrer">
          {t('pay.prices')}
        </a>
      </p>
      <div className="req-actions">
        <ToStripe way={way} label="pay.connect" />
      </div>
      {way.error ? <Problem text={t(way.error)} /> : null}
    </div>
  );
}

/** How the connection stands, in one word. */
function stateOf(c: Connection): { label: MessageKey; chip: string } {
  if (c.state === 'broken') return { label: 'pay.st.broken', chip: 'chip-bad' };
  if (c.state === 'refused') return { label: 'pay.st.refused', chip: 'chip-bad' };
  if (c.state === 'started') return { label: 'pay.st.started', chip: 'chip-new' };
  if (c.state === 'checking') return { label: 'pay.st.checking', chip: 'chip-off' };
  if (c.state === 'needs') return { label: 'pay.st.needs', chip: c.repay ? 'chip-new' : 'chip-bad' };
  if (!c.on) return { label: 'pay.st.off', chip: 'chip-off' };
  return c.mode === 'test' ? { label: 'pay.st.test', chip: 'chip-new' } : { label: 'pay.st.on', chip: 'chip-mint' };
}

/** What she can do about it at Stripe. */
const AT_STRIPE: Partial<Record<Connection['state'], MessageKey>> = { started: 'pay.goOn', needs: 'pay.complete', broken: 'pay.again' };

function Connected({ c, admin, way }: { c: Connection; admin: boolean; way: Way }) {
  const { t, dateYear, clock, andList } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const run = async (job: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await job();
      toast(done);
    } catch (e) {
      setError(errorOf(e));
    } finally {
      setBusy(false);
    }
  };
  const state = stateOf(c);
  const notes = ((): string[] => {
    if (c.state === 'started') return [t('pay.startedNote')];
    if (c.state === 'checking') return [t('pay.checkingNote')];
    if (c.state === 'refused') return [t('pay.refusedNote')];
    if (c.state === 'broken') return [t('pay.brokenNote')];
    return [
      ...(c.state === 'needs' ? [c.dueBy ? t('pay.needsBy', { day: dateYear(studioFace(c.dueBy)) }) : t('pay.needsNote'), ...(c.repay ? [] : [t('pay.needsStopped')])] : []),
      ...(c.repay && !c.on ? [t('pay.offNote')] : []),
      ...(c.mode === 'test' ? [t('pay.testNote')] : []),
    ];
  })();
  const { oneoff, first, recurring } = c.methods;
  const collected = first.length ? recurring.map((m) => (m === 'sepa_debit' ? t('pay.debit') : brand(m))) : [];
  const can: { what: MessageKey; how: string; yes: boolean }[] = [
    { what: 'pay.oneoff', how: oneoff.length ? andList(oneoff.map(brand)) : t('pay.noOneoff'), yes: oneoff.length > 0 },
    { what: 'pay.collect', how: collected.length ? andList(collected) : t('pay.collectNo'), yes: collected.length > 0 },
    { what: 'pay.payouts', how: t(c.payouts ? 'pay.payoutsYes' : 'pay.payoutsNo'), yes: c.payouts },
  ];
  const next = admin ? AT_STRIPE[c.state] : undefined;
  return (
    <div className="club-section">
      <div className="club-section-head">
        <h3>Stripe</h3>
        <span className={`chip ${state.chip}`}>{t(state.label)}</span>
      </div>
      {notes.length ? <p className={state.chip === 'chip-bad' ? 'req-error' : 'muted'}>{notes.join(' ')}</p> : null}
      {next || (admin && c.repay && !c.on) ? (
        <div className="req-actions">
          {next ? <ToStripe way={way} label={next} /> : null}
          {admin && c.repay && !c.on ? (
            <button className={`btn ${next ? 'btn-soft' : 'btn-primary'} btn-sm`} disabled={busy} onClick={() => void run(() => switchOnline(true), t('pay.switchedOn'))}>
              <Icon name="check" size={15} /> {t('pay.turnOn')}
            </button>
          ) : null}
        </div>
      ) : null}
      {(way.error ?? error) ? <Problem text={t((way.error ?? error) as MessageKey)} /> : null}
      <dl className="club-facts">
        <div>
          <dt>{t('pay.account')}</dt>
          <dd>
            <bdi>{c.account.name || '–'}</bdi>
          </dd>
        </div>
        {c.connectedAt ? (
          <div>
            <dt>{t('pay.by')}</dt>
            <dd>{t('pay.byLine', { day: dateYear(studioFace(c.connectedAt)), name: c.connectedBy || '–' })}</dd>
          </div>
        ) : null}
        {c.checkedAt ? (
          <div>
            <dt>{t('pay.checked')}</dt>
            <dd>
              {dateYear(studioFace(c.checkedAt))} {clock(studioFace(c.checkedAt))}
            </dd>
          </div>
        ) : null}
      </dl>
      {c.repay ? (
        <ul className="pay-can">
          {can.map((x) => (
            <li key={x.what} className={x.yes ? 'is-yes' : ''}>
              <Icon name={x.yes ? 'check' : 'close'} size={15} />
              <span>
                <b>{t(x.what)}</b> {x.how}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {admin ? (
        <div className="req-actions">
          {c.on && c.repay ? (
            <label className="toggle-line">
              <input
                type="checkbox"
                checked
                disabled={busy}
                onChange={() => {
                  if (window.confirm(t('pay.switchOffAsk'))) void run(() => switchOnline(false), t('pay.switchedOff'));
                }}
              />
              <span>{t('pay.switch')}</span>
            </label>
          ) : null}
          <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => void run(checkStripe, t('pay.checkedToast'))}>
            <Icon name="refresh" size={15} /> {t('pay.recheck')}
          </button>
          <a className="btn btn-soft btn-sm" href={DASHBOARD} target="_blank" rel="noreferrer">
            <Icon name="globe" size={15} /> {t('pay.openStripe')}
          </a>
          <button
            className="btn btn-soft btn-sm"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t('pay.disconnectAsk'))) void run(disconnectStripe, t('pay.disconnected'));
            }}
          >
            {t('pay.disconnect')}
          </button>
        </div>
      ) : null}
    </div>
  );
}

const WHY: Record<string, MessageKey> = { withdrawn: 'pay.owe.withdrawn', double: 'pay.owe.double', cancelled: 'pay.owe.cancelled' };

function Who({ p }: { p: OnlinePayment }) {
  const name = p.who.name || p.who.email || '–';
  if (!p.who.id || name === '–') return <>{name}</>;
  return (
    <button type="button" className="req-link" onClick={() => openMember(p.who.id)}>
      {name}
    </button>
  );
}

/** Money that has to go back: done in Stripe, by the studio. */
function Owed({ owed }: { owed: OnlinePayment[] }) {
  const { t, eurExact } = useI18n();
  return (
    <div className="club-section">
      <div className="club-section-head">
        <h3>{t('pay.owed')}</h3>
      </div>
      <p className="muted">{t('pay.owedSub')}</p>
      <ul className="club-list">
        {owed.map((p) => (
          <li key={p.id} className="club-pass is-ordered">
            <div>
              <b>
                {eurExact(p.owe)} · <Who p={p} />
              </b>
              <span>
                {p.what} · {t(WHY[p.oweWhy ?? ''] ?? 'pay.owe.cancelled')}
                {p.owe < p.amount ? ` · ${t('pay.of', { amount: eurExact(p.amount) })}` : ''}
              </span>
            </div>
            <a className="btn btn-primary btn-xs" href={p.dashboard ?? DASHBOARD} target="_blank" rel="noreferrer">
              {t('pay.open')}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Received({ payments }: { payments: OnlinePayment[] }) {
  const { t, eurExact, dateShort } = useI18n();
  const [all, setAll] = useState(false);
  const shown = all ? payments : payments.slice(0, 20);
  const status = (p: OnlinePayment) => {
    if (p.back > 0) return t('pay.s.back');
    if (p.refunded > 0) return t('pay.s.refunded', { amount: eurExact(p.refunded) });
    return t(p.status === 'paid' ? 'pay.s.paid' : p.status === 'pending' ? 'pay.s.pending' : 'pay.s.failed');
  };
  return (
    <div className="club-section">
      <div className="club-section-head">
        <h3>{t('pay.list')}</h3>
      </div>
      {payments.length ? (
        <ul className="club-list">
          {shown.map((p) => (
            <li key={p.id}>
              <div>
                <b>
                  {eurExact(p.amount)} · <Who p={p} />
                  {p.test ? <span className="chip chip-off">{t('subs.test')}</span> : null}
                </b>
                <span>
                  {dateShort(studioFace(p.paidAt ?? p.createdAt))} · {p.what}
                  {p.automatic ? ` · ${t('subs.auto')}` : p.method ? ` · ${brand(p.method)}` : ''}
                </span>
              </div>
              <span className={p.status === 'failed' || p.back > 0 ? 'is-bad' : ''}>{status(p)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t('pay.none')}</p>
      )}
      {shown.length < payments.length ? (
        <button type="button" className="req-link" onClick={() => setAll(true)}>
          {t('pay.all', { n: payments.length })}
        </button>
      ) : null}
    </div>
  );
}
