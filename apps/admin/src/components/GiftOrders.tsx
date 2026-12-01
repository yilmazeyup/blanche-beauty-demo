import { useState } from 'react';

import { useHuidlyTeam } from '../huidly/client';
import { moveOrder, useHuidly, type LiveOrder, type OrderStatus } from '../huidly/data';
import { studioFace } from '../huidly/time';
import { useI18n, type I18n, type MessageKey } from '../i18n';
import { SignInForm } from './Connect';
import { useToast } from './ui';

/** The steps of an order: picked up at the studio, or sent by post. */
const STEPS: Record<'pickup' | 'post', OrderStatus[]> = { pickup: ['new', 'ready', 'done', 'cancelled'], post: ['new', 'shipped', 'done', 'cancelled'] };

const STATUS: Record<Exclude<OrderStatus, 'done'>, MessageKey> = { new: 'gift.st.new', ready: 'gift.st.ready', shipped: 'gift.st.shipped', cancelled: 'gift.st.cancelled' };
const statusKey = (o: LiveOrder, s: OrderStatus): MessageKey => (s === 'done' ? (o.delivery.method === 'post' ? 'gift.st.donePost' : 'gift.st.donePickup') : STATUS[s]);

/** Huidly mails the client when an order is ready, shipped or cancelled. */
const MAILED: OrderStatus[] = ['ready', 'shipped', 'cancelled'];

/**
 * A gift card line's name in the panel's language, as Huidly names it: "Cadeaubon € 35", also for an amount the client
 * picked herself (`cadeaubon-35`). Made from its price when Huidly sent no name, never the bare id.
 */
export const giftName = (g: LiveOrder['giftCards'][number], { say, t, eurExact }: I18n) => say(g.name, t('gift.card', { amount: eurExact(g.price) }));

/**
 * The real gift card orders from Blanche's website and app, as they come in at Huidly, in the shop panel next to the
 * demo shop. The team moves each one along (ready to pick up or shipped, then done; or cancelled), and Huidly mails the
 * client at the steps that matter to her.
 */
export function GiftOrders() {
  const i18n = useI18n();
  const { t, say, eurExact, dateShort, clock } = i18n;
  const hy = useHuidly();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const waiting = hy.orders.filter((o) => o.status === 'new').length;
  const team = useHuidlyTeam();
  const [signIn, setSignIn] = useState(false);

  const move = async (o: LiveOrder, status: OrderStatus) => {
    if (status === o.status) return;
    if (!team) {
      setSignIn(true);
      return;
    }
    if (status === 'cancelled' && !window.confirm(t('gift.cancelAsk', { number: o.number }))) return;
    setBusy(o.id);
    setFailed(null);
    try {
      const next = await moveOrder(o.id, status);
      toast(t(MAILED.includes(status) ? 'gift.movedMail' : 'gift.moved', { number: next.number, status: t(statusKey(next, status)) }));
    } catch {
      setFailed(o.id);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="gift-live">
      {waiting ? (
        <div className="gift-live-head">
          <span className="chip chip-new">{t('gift.waiting', { n: waiting })}</span>
        </div>
      ) : null}
      {signIn && !team ? (
        <div className="signin-inline">
          <p>{t('gift.signIn')}</p>
          <SignInForm onDone={() => setSignIn(false)} />
        </div>
      ) : null}
      {hy.status === 'loading' ? <p className="muted">{t('req.loading')}</p> : null}
      {hy.status === 'ready' && !hy.orders.length ? <p className="muted">{t('gift.empty')}</p> : null}
      {hy.orders.length ? (
        <ol className="gift-orders">
          {hy.orders.map((o) => {
            const at = studioFace(o.createdAt);
            const city =
              o.delivery.method === 'pickup'
                ? (hy.catalog?.locations.find((l) => l.id === o.delivery.location)?.city ?? o.delivery.location ?? '')
                : (o.delivery.address?.city ?? '');
            return (
              <li key={o.id} className={`gift-order status-${o.status}`}>
                <div className="gift-main">
                  <b>
                    <span dir="ltr">{o.number}</span> · {o.client.name || o.client.email || '·'}
                  </b>
                  <span>
                    {[
                      ...o.giftCards.map((g) => `${g.qty}× ${giftName(g, i18n)}${g.to ? ` · ${t('gift.for', { name: g.to })}` : ''}`),
                      ...(o.items ?? []).map((i) => `${i.qty}× ${say(i.name, i.product)}`),
                    ].join(', ')}
                  </span>
                  {o.giftCards.some((g) => g.message) ? (
                    <q className="gift-message" dir="auto">
                      {o.giftCards.find((g) => g.message)?.message}
                    </q>
                  ) : null}
                  <small>
                    {dateShort(at)} {clock(at)} · {city ? t(o.delivery.method === 'pickup' ? 'gift.pickup' : 'gift.post', { city }) : t(o.delivery.method === 'pickup' ? 'gift.pickupPlain' : 'gift.postPlain')}
                    {o.payment ? <> · {o.payment.status === 'paid' ? t('gift.paid') : t(o.payment.method === 'in-clinic' ? 'gift.payStudio' : 'gift.payRequest')}</> : null}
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
                  {failed === o.id ? (
                    <small className="gift-failed" role="alert">
                      {t('gift.failed')}
                    </small>
                  ) : null}
                </div>
                <b className="amount">{eurExact(o.total)}</b>
                <select value={o.status} disabled={o.status === 'cancelled' || busy === o.id} onChange={(e) => void move(o, e.target.value as OrderStatus)} aria-label={t('gift.status', { number: o.number })}>
                  {STEPS[o.delivery.method].map((s) => (
                    <option key={s} value={s}>
                      {t(statusKey(o, s))}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ol>
      ) : null}
    </div>
  );
}
