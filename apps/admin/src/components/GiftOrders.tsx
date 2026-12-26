import { useState } from 'react';

import { seesMoney, useHuidlyTeam } from '../huidly/client';
import { moveOrder, useHuidly, type LiveOrder, type OrderChange, type OrderStatus } from '../huidly/data';
import { studioFace } from '../huidly/time';
import { useI18n, type I18n, type MessageKey } from '../i18n';
import { dayDate } from '../huidly/time';
import { Icon } from './Icon';
import { useToast } from './ui';
import { codeStatusKey } from './Visit';

/** The steps of an order: picked up at the studio, or sent by post. */
const STEPS: Record<'pickup' | 'post', OrderStatus[]> = { pickup: ['new', 'ready', 'done', 'cancelled'], post: ['new', 'shipped', 'done', 'cancelled'] };

const STATUS: Record<Exclude<OrderStatus, 'done'>, MessageKey> = { new: 'gift.st.new', ready: 'gift.st.ready', shipped: 'gift.st.shipped', cancelled: 'gift.st.cancelled' };
const statusKey = (o: LiveOrder, s: OrderStatus): MessageKey => (s === 'done' ? (o.delivery.method === 'post' ? 'gift.st.donePost' : 'gift.st.donePickup') : STATUS[s]);

/** Huidly mails the client when an order is ready, shipped or cancelled, with the studio's message when there is one. */
const MAILED: OrderStatus[] = ['ready', 'shipped', 'cancelled'];

type Card = LiveOrder['giftCards'][number];

/**
 * A gift card line's name in the panel's language, as Huidly names it: "Cadeaubon € 35", also for an amount the client
 * picked herself. For a team member without amounts Huidly sends no name or price: then simply "Cadeaubon".
 */
export const giftName = (g: Card, { say, t, eurExact }: I18n, money: boolean) =>
  money && g.price !== undefined ? say(g.name, t('gift.card', { amount: eurExact(g.price) })) : money ? say(g.name, t('gift.cardPlain')) : t('gift.cardPlain');

/** What an order holds, in one line: "1× Cadeaubon € 50 · voor Sanne, 1× …". */
export const giftLine = (o: LiveOrder, i18n: I18n, money: boolean) =>
  [
    ...o.giftCards.map((g) => `${g.qty}× ${giftName(g, i18n, money)}${g.to ? ` · ${i18n.t('gift.for', { name: g.to })}` : ''}`),
    ...(o.items ?? []).map((i) => `${i.qty}× ${i18n.say(i.name, i.product)}`),
  ].join(', ');

/**
 * The gift card orders from Blanche's website and app, as they come in at Huidly. The team moves each one along (ready
 * to pick up or shipped, then done; or cancelled), with a message for the client where Huidly mails her; an admin or the
 * front desk marks it paid when the money is in; a posted one gets its track & trace code.
 */
export function GiftOrders() {
  const { t } = useI18n();
  const hy = useHuidly();
  const waiting = hy.orders.filter((o) => o.status === 'new').length;
  return (
    <div className="gift-live">
      {waiting ? (
        <div className="gift-live-head">
          <span className="chip chip-new">{t('gift.waiting', { n: waiting })}</span>
        </div>
      ) : null}
      {hy.status === 'loading' ? <p className="muted">{t('req.loading')}</p> : null}
      {hy.status === 'ready' && !hy.orders.length ? <p className="muted">{t('gift.empty')}</p> : null}
      {hy.orders.length ? (
        <ol className="gift-orders">
          {hy.orders.map((o) => (
            <GiftOrder key={o.id} o={o} />
          ))}
        </ol>
      ) : null}
    </div>
  );
}

function GiftOrder({ o }: { o: LiveOrder }) {
  const i18n = useI18n();
  const { t, eurExact, dateShort, dateYear, clock } = i18n;
  const hy = useHuidly();
  const toast = useToast();
  const money = seesMoney(useHuidlyTeam());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  /** A step that mails the client, waiting for an optional message before it goes. */
  const [asking, setAsking] = useState<OrderStatus | null>(null);
  const [message, setMessage] = useState('');
  const [track, setTrack] = useState(o.track ?? '');
  const at = studioFace(o.createdAt);
  const city =
    o.delivery.method === 'pickup'
      ? (hy.catalog?.locations.find((l) => l.id === o.delivery.location)?.city ?? o.delivery.location ?? '')
      : (o.delivery.address?.city ?? '');
  const paid = o.payment?.status === 'paid';
  // Paid online: it is Mollie that says whether it is paid, not the desk.
  const online = o.payment?.method === 'online';

  const change = async (body: OrderChange, done: string) => {
    setBusy(true);
    setFailed(false);
    try {
      await moveOrder(o.id, body);
      toast(done);
      setAsking(null);
      setMessage('');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const pick = (status: OrderStatus) => {
    if (status === o.status) return;
    if (MAILED.includes(status)) {
      setAsking(status);
      return;
    }
    void change({ status }, t('gift.moved', { number: o.number, status: t(statusKey(o, status)) }));
  };

  return (
    <li className={`gift-order status-${o.status}`}>
      <div className="gift-main">
        <b>
          <span dir="ltr">{o.number}</span> · {o.client.name || o.client.email || '·'}
          {o.payment?.test ? <span className="chip chip-off">{t('subs.test')}</span> : null}
        </b>
        <span>{giftLine(o, i18n, money)}</span>
        {o.giftCards.some((g) => g.message) ? (
          <q className="gift-message" dir="auto">
            {o.giftCards.find((g) => g.message)?.message}
          </q>
        ) : null}
        {money && o.giftCodes?.length ? (
          <span className="gift-codes">
            {o.giftCodes.map((c) => (
              <span key={c.code} className={`gift-code is-${c.status}`}>
                <b dir="ltr">{c.code}</b> {t('codes.balanceOf', { balance: eurExact(c.balance), value: eurExact(c.value) })} · {t(codeStatusKey(c.status))}
                {c.expires ? ` · ${t('codes.expires', { day: dateYear(dayDate(c.expires)) })}` : ''}
              </span>
            ))}
          </span>
        ) : money && o.giftCards.length && o.status !== 'cancelled' && !paid && o.status !== 'done' ? (
          <small className="gift-nocode">{t('codes.afterPaid')}</small>
        ) : null}
        <small>
          {dateShort(at)} {clock(at)} · {city ? t(o.delivery.method === 'pickup' ? 'gift.pickup' : 'gift.post', { city }) : t(o.delivery.method === 'pickup' ? 'gift.pickupPlain' : 'gift.postPlain')}
          {o.payment ? <> · {o.payment.status === 'refunded' ? t('gift.refunded') : paid ? t(online ? (o.status === 'cancelled' ? 'gift.owedOnline' : 'gift.paidOnline') : 'gift.paid') : t(o.payment.method === 'payment-request' ? 'gift.payRequest' : 'gift.payStudio')}</> : null}
          {o.track ? (
            <>
              {' · '}
              {t('gift.trackShown', { code: o.track })}
            </>
          ) : null}
          {o.client.email ? (
            <>
              {' · '}
              <a href={`mailto:${o.client.email}`} dir="ltr">
                {o.client.email}
              </a>
            </>
          ) : null}
          {o.client.phone ? (
            <>
              {' · '}
              <a href={`tel:${o.client.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
                {o.client.phone}
              </a>
            </>
          ) : null}
        </small>
        {asking ? (
          <form
            className="req-form gift-ask"
            onSubmit={(e) => {
              e.preventDefault();
              if (asking === 'cancelled' && !window.confirm(t(online && paid ? 'gift.cancelOnlineAsk' : 'gift.cancelAsk', { number: o.number, amount: money && o.total !== undefined ? eurExact(o.total) : '' }))) return;
              void change({ status: asking, ...(message.trim() ? { message: message.trim() } : {}) }, t('gift.movedMail', { number: o.number, status: t(statusKey(o, asking)) }));
            }}
          >
            <label className="req-wide">
              <span>{t('req.messageLabel')}</span>
              <textarea rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t(asking === 'cancelled' ? 'gift.cancelPlaceholder' : 'gift.readyPlaceholder')} dir="auto" />
            </label>
            <div className="req-actions req-wide">
              <button className={`btn btn-sm ${asking === 'cancelled' ? 'btn-ink' : 'btn-primary'}`} type="submit" disabled={busy}>
                <Icon name="mail" size={15} /> {t('gift.moveTo', { status: t(statusKey(o, asking)) })}
              </button>
              <button className="btn btn-soft btn-sm" type="button" onClick={() => setAsking(null)} disabled={busy}>
                {t('req.back')}
              </button>
              <span className="req-mail">{t('req.mailNote')}</span>
            </div>
          </form>
        ) : null}
        {o.status !== 'cancelled' && (money || o.delivery.method === 'post') ? (
          <div className="gift-tools">
            {money && o.payment && !online ? (
              paid ? (
                <button className="btn btn-soft btn-xs" disabled={busy} onClick={() => void change({ paid: false }, t('gift.unpaidToast', { number: o.number }))}>
                  <Icon name="undo" size={13} /> {t('gift.markUnpaid')}
                </button>
              ) : (
                <button className="btn btn-primary btn-xs" disabled={busy} onClick={() => void change({ paid: true }, t('gift.paidToast', { number: o.number }))}>
                  <Icon name="coin" size={13} /> {t('gift.markPaid')}
                </button>
              )
            ) : null}
            {o.delivery.method === 'post' ? (
              <form
                className="gift-track"
                onSubmit={(e) => {
                  e.preventDefault();
                  void change({ track: track.trim() }, t('gift.trackToast', { number: o.number }));
                }}
              >
                <input value={track} maxLength={60} onChange={(e) => setTrack(e.target.value)} placeholder={t('gift.track')} aria-label={t('gift.track')} dir="ltr" />
                <button className="btn btn-soft btn-xs" type="submit" disabled={busy || track.trim() === (o.track ?? '')}>
                  {t('cal.save')}
                </button>
              </form>
            ) : null}
          </div>
        ) : null}
        {failed ? (
          <small className="gift-failed" role="alert">
            {t('gift.failed')}
          </small>
        ) : null}
      </div>
      {money && o.total !== undefined ? <b className="amount">{eurExact(o.total)}</b> : <span />}
      <select value={asking ?? o.status} disabled={o.status === 'cancelled' || busy} onChange={(e) => pick(e.target.value as OrderStatus)} aria-label={t('gift.status', { number: o.number })}>
        {STEPS[o.delivery.method].map((s) => (
          <option key={s} value={s}>
            {t(statusKey(o, s))}
          </option>
        ))}
      </select>
    </li>
  );
}
