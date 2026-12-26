import { useState, type FormEvent } from 'react';

import { HuidlyError, isAdmin, useHuidlyTeam } from '../huidly/client';
import { checkMollie, connectMollie, disconnectMollie, PAYMENTS, switchOnline, type Connection, type OnlinePayment, type PaymentsAnswer } from '../huidly/payments';
import { useResource } from '../huidly/resource';
import { studioFace } from '../huidly/time';
import { Accent, useI18n, type MessageKey } from '../i18n';
import { openMember } from '../openMember';
import { Icon } from './Icon';
import { Head, useToast } from './ui';

// Online payment (Huidly, 26 Dec 2026): Blanche's own Mollie account, connected here by an admin with its API key; what
// was paid online; and what has to go back, which the studio does in Mollie itself. The key goes straight to Huidly and
// is never shown again.

const MOLLIE = 'https://my.mollie.com/dashboard';

const ERRORS: Record<string, MessageKey> = {
  'key-invalid': 'pay.err.key',
  'key-refused': 'pay.err.refused',
  'mollie-offline': 'pay.err.offline',
  'too-many': 'pay.err.many',
  'admin-only': 'set.err.admin',
  offline: 'hy.err.offline',
};
const errorOf = (e: unknown): MessageKey => ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic';

/**
 * Money still on its way (collections take the bank days) can only be followed with the key there is: asks whether to go
 * on all the same. False when she would rather wait.
 */
async function unlessPending(job: (sure: boolean) => Promise<unknown>, question: string): Promise<boolean> {
  try {
    await job(false);
  } catch (e) {
    if (!(e instanceof HuidlyError) || e.code !== 'payments-pending') throw e;
    if (!window.confirm(question)) return false;
    await job(true);
  }
  return true;
}

/** Mollie's names for ways to pay, as people know them. */
const BRANDS: Record<string, string> = { ideal: 'iDEAL', creditcard: 'Visa/Mastercard', bancontact: 'Bancontact', applepay: 'Apple Pay', googlepay: 'Google Pay', paypal: 'PayPal', banktransfer: 'SEPA', directdebit: 'SEPA', klarna: 'Klarna', in3: 'iDEAL in3', eps: 'EPS', trustly: 'Trustly' };
const brand = (id: string) => BRANDS[id] ?? id;

export function PaymentsScreen() {
  const { t } = useI18n();
  const admin = isAdmin(useHuidlyTeam());
  const list = useResource<PaymentsAnswer>(PAYMENTS, 60000);
  const [newKey, setNewKey] = useState(false);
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
      {c?.connected ? <Connected c={c} admin={admin} onNewKey={() => setNewKey(true)} /> : null}
      {c && !c.connected && !admin ? <p className="muted">{t('pay.notYet')}</p> : null}
      {c && admin && (!c.connected || newKey) ? <Connect again={c.connected} onDone={() => setNewKey(false)} /> : null}
      {list.data?.owed.length ? <Owed owed={list.data.owed} /> : null}
      {c && (c.connected || list.data?.payments.length) ? <Received payments={list.data?.payments ?? []} /> : null}
    </section>
  );
}

/** What to do in Mollie, step by step, and the key at the end. `again`: another key instead of the one there is. */
function Connect({ again, onDone }: { again: boolean; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;
    setBusy(true);
    setError(null);
    try {
      if (!(await unlessPending((sure) => connectMollie(key.trim(), sure), t('pay.pendingAsk')))) return;
      setKey('');
      toast(t('pay.connected'));
      onDone();
    } catch (err) {
      setError(errorOf(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="club-section pay-connect">
      <div className="club-section-head">
        <h3>{t(again ? 'pay.newKey' : 'pay.start')}</h3>
        <a className="btn btn-soft btn-sm" href={MOLLIE} target="_blank" rel="noreferrer">
          <Icon name="globe" size={15} /> {t('pay.openMollie')}
        </a>
      </div>
      {again ? (
        <p className="muted">{t('pay.step3')}</p>
      ) : (
        <ol className="pay-steps">
          <li>{t('pay.step1')}</li>
          <li>{t('pay.step2')}</li>
          <li>{t('pay.step3')}</li>
        </ol>
      )}
      <form className="set-body pay-key" onSubmit={(e) => void submit(e)}>
        <label>
          <span>{t('pay.key')}</span>
          <input type="password" name="mollie-api-key" autoComplete="off" spellCheck={false} data-1p-ignore data-lpignore="true" value={key} onChange={(e) => setKey(e.target.value)} placeholder="live_…" dir="ltr" />
        </label>
        <p className="muted">{t('pay.keySafe')}</p>
        <p className="muted">{t('pay.keyTest')}</p>
        <div className="set-save">
          <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !key.trim()}>
            <Icon name="link" size={15} /> {t(busy ? 'req.loading' : 'pay.connect')}
          </button>
          {again ? (
            <button className="btn btn-soft btn-sm" type="button" disabled={busy} onClick={onDone}>
              {t('req.back')}
            </button>
          ) : null}
          {error ? (
            <span className="req-error" role="alert">
              {t(error)}
            </span>
          ) : null}
        </div>
      </form>
    </div>
  );
}

/** How the connection stands, in one word. */
function stateOf(c: Connection): { label: MessageKey; chip: string } {
  if (c.broken) return { label: 'pay.st.broken', chip: 'chip-bad' };
  if (!c.on) return { label: 'pay.st.off', chip: 'chip-off' };
  if (c.mode === 'test') return { label: 'pay.st.test', chip: 'chip-new' };
  if (!c.pay) return { label: 'pay.st.check', chip: 'chip-off' };
  return { label: 'pay.st.on', chip: 'chip-mint' };
}

function Connected({ c, admin, onNewKey }: { c: Connection; admin: boolean; onNewKey: () => void }) {
  const { t, dateYear, clock, andList } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const run = async (job: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      if ((await job()) !== false) toast(done);
    } catch (e) {
      setError(errorOf(e));
    } finally {
      setBusy(false);
    }
  };
  const state = stateOf(c);
  const oneoff = c.methods.oneoff;
  const direct = c.methods.first.length > 0 && c.methods.recurring.includes('directdebit');
  const note: MessageKey | null = c.broken ? 'pay.brokenNote' : !c.on ? 'pay.offNote' : c.mode === 'test' ? 'pay.testNote' : c.account.status !== 'verified' ? 'pay.unverified' : null;
  return (
    <div className="club-section">
      <div className="club-section-head">
        <h3>Mollie</h3>
        <span className={`chip ${state.chip}`}>{t(state.label)}</span>
      </div>
      {note ? <p className={c.broken ? 'req-error' : 'muted'}>{t(note)}</p> : null}
      <dl className="club-facts">
        <div>
          <dt>{t('pay.account')}</dt>
          <dd>
            <bdi>{c.account.name || '–'}</bdi>
            {c.account.website ? ' · ' : ''}
            {c.account.website ? <bdi>{c.account.website.replace(/^https?:\/\//, '')}</bdi> : null}
          </dd>
        </div>
        <div>
          <dt>{t('pay.keyEnd')}</dt>
          <dd dir="ltr">
            {c.mode}_…{c.keyEnd}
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
      <ul className="pay-can">
        <li className={oneoff.length ? 'is-yes' : ''}>
          <Icon name={oneoff.length ? 'check' : 'close'} size={15} />
          <span>
            <b>{t('pay.oneoff')}</b> {oneoff.length ? andList(oneoff.map(brand)) : t('pay.noOneoff')}
          </span>
        </li>
        <li className={direct ? 'is-yes' : ''}>
          <Icon name={direct ? 'check' : 'close'} size={15} />
          <span>
            <b>{t('pay.collect')}</b> {t(direct ? 'pay.collectYes' : 'pay.collectNo')}
          </span>
        </li>
      </ul>
      {admin ? (
        <div className="req-actions">
          <label className="toggle-line">
            <input
              type="checkbox"
              checked={c.on}
              disabled={busy}
              onChange={(e) => {
                const on = e.target.checked;
                if (!on && !window.confirm(t('pay.switchOffAsk'))) return;
                void run(() => switchOnline(on), t(on ? 'pay.switchedOn' : 'pay.switchedOff'));
              }}
            />
            <span>{t('pay.switch')}</span>
          </label>
          <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => void run(checkMollie, t('pay.checkedToast'))}>
            <Icon name="refresh" size={15} /> {t('pay.recheck')}
          </button>
          <button className="btn btn-soft btn-sm" disabled={busy} onClick={onNewKey}>
            {t('pay.newKey')}
          </button>
          <button
            className="btn btn-soft btn-sm"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t('pay.disconnectAsk'))) void run(() => unlessPending(disconnectMollie, t('pay.pendingAsk')), t('pay.disconnected'));
            }}
          >
            {t('pay.disconnect')}
          </button>
        </div>
      ) : null}
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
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

/** Money that has to go back: done in Mollie, by the studio. */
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
            <a className="btn btn-primary btn-xs" href={p.dashboard ?? MOLLIE} target="_blank" rel="noreferrer">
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
