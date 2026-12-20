import { addDays, sameDay } from '@blanche/shared';
import { useState } from 'react';

import type { LiveEvent } from '../data/live';
import { seesMoney, useHuidlyTeam } from '../huidly/client';
import { bookedOnline, specialistFor, useHuidly, type Catalog } from '../huidly/data';
import { feedPath, type FeedDay, type FeedEvent } from '../huidly/feed';
import { useResource } from '../huidly/resource';
import { dayDate, studioFace } from '../huidly/time';
import { useI18n, type I18n } from '../i18n';
import { openClient } from './Clients';
import { giftLine } from './GiftOrders';
import { Icon, type IconName } from './Icon';
import { methodKey } from './Visit';
import { wishOf } from './Waitlist';

type Line = { id: string; at: Date; icon: IconName; tone: string; title: string; detail: string; key?: string | null };

const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** An event of Huidly's feed (`GET feed?day=`) as a line. */
function fromHuidly(e: FeedEvent, i: number, i18n: I18n, catalog: Catalog | null, money: boolean): Line {
  const { t, say, dateShort, clock, eurExact } = i18n;
  const at = studioFace(e.at);
  const client = e.client.name || '·';
  const treatment = e.appointment?.treatment ?? e.entry?.treatment ?? '';
  const service = say(catalog?.treatments.find((x) => x.id === treatment)?.name, treatment);
  const start = e.appointment?.start ? studioFace(e.appointment.start) : null;
  const who = e.appointment?.specialist ? (catalog?.specialists.find((s) => s.id === e.appointment?.specialist)?.name ?? '') : '';
  const base = { id: `f-${e.kind}-${e.at}-${i}`, at, key: e.client.key };
  switch (e.kind) {
    case 'booked': {
      const studio = e.appointment?.channel === 'studio' || e.appointment?.channel === 'phone';
      return {
        ...base,
        icon: 'calendar',
        tone: catalog?.treatments.find((x) => x.id === treatment)?.category ?? 'nails',
        title: t(studio ? 'ev.placed' : 'ev.booked', { client, service }),
        detail: start ? t('ev.bookedDetail', { day: dateShort(start), time: clock(start), name: who || '–' }) : service,
      };
    }
    case 'cancelled':
      return {
        ...base,
        icon: 'close',
        tone: 'ink',
        title: t(e.cancelledBy === 'customer' ? 'ev.cancelClient' : 'ev.cancelStudio', { client }),
        detail: start ? t('ev.cancelDetail', { service, day: dateShort(start), time: clock(start) }) : service,
      };
    case 'waitlist':
      return {
        ...base,
        icon: 'clock',
        tone: 'wait',
        title: t('ev.wait', { client }),
        detail: `${service}${e.entry?.kind === 'weekly' ? ` · ${t('ev.waitWeekly')}` : e.entry?.date ? ` · ${dateShort(dayDate(e.entry.date))}` : ''}`,
      };
    case 'joined':
      return { ...base, icon: 'user', tone: 'lashes', title: t('ev.joined', { client }), detail: t('ev.joinedDetail') };
    case 'order':
      return { ...base, icon: 'gift', tone: 'shop', title: t('ev.gift', { number: e.order?.number ?? '' }), detail: client };
    case 'arrived':
      return { ...base, icon: 'door', tone: 'wait', title: t('ev.arrived', { client }), detail: start ? `${service} · ${clock(start)}` : service };
    case 'no-show':
      return { ...base, icon: 'close', tone: 'ink', title: t('ev.noShow', { client }), detail: start ? `${service} · ${dateShort(start)} ${clock(start)}` : service };
    case 'paid':
      return {
        ...base,
        icon: 'coin',
        tone: 'mint',
        title: t('ev.paid', { client }),
        detail: [service, money && e.amount !== undefined ? eurExact(e.amount) : '', e.method ? t(methodKey(e.method)) : ''].filter(Boolean).join(' · '),
      };
    default:
      return { ...base, icon: 'sparkle', tone: 'ink', title: client, detail: '' };
  }
}

/** An event worked out here from the day's data (an older Huidly without the feed). */
function fromLocal(e: LiveEvent, i18n: I18n, catalog: Catalog | null, money: boolean): Line {
  const { t, text, eurExact, dateShort, clock } = i18n;
  switch (e.kind) {
    case 'request': {
      const r = e.request;
      const start = r.start ? studioFace(r.start) : null;
      if (bookedOnline(r) && start) {
        return {
          id: e.id,
          at: e.at,
          key: r.client.key,
          icon: 'calendar',
          tone: e.service.category,
          title: t('ev.booked', { client: e.client, service: text(e.service.name) }),
          detail: t('ev.bookedDetail', { day: dateShort(start), time: clock(start), name: specialistFor(r, catalog).name }),
        };
      }
      return {
        id: e.id,
        at: e.at,
        key: r.client.key,
        icon: 'inbox',
        tone: e.service.category,
        title: t('ev.request', { client: e.client, service: text(e.service.name) }),
        detail:
          r.status === 'confirmed' && start
            ? t('ev.requestConfirmed', { day: dateShort(start), time: clock(start) })
            : r.status === 'cancelled'
              ? t(r.cancelledBy === 'customer' ? 'ev.requestCancelledClient' : 'ev.requestCancelled')
              : t('ev.requestDetail', { day: dateShort(dayDate(r.date)), part: t(`part.${r.part}`) }),
      };
    }
    case 'cancel': {
      const r = e.request;
      const start = r.start ? studioFace(r.start) : null;
      return {
        id: e.id,
        at: e.at,
        key: r.client.key,
        icon: 'close',
        tone: 'ink',
        title: t(r.cancelledBy === 'customer' ? 'ev.cancelClient' : 'ev.cancelStudio', { client: e.client }),
        detail: start ? t('ev.cancelDetail', { service: text(e.service.name), day: dateShort(start), time: clock(start) }) : text(e.service.name),
      };
    }
    case 'wait':
      return { id: e.id, at: e.at, key: e.entry.client.key, icon: 'clock', tone: 'wait', title: t('ev.wait', { client: e.client }), detail: `${i18n.say(e.entry.treatmentName, e.entry.treatment)} · ${wishOf(e.entry, i18n)}` };
    case 'joined':
      return { id: e.id, at: e.at, icon: 'user', tone: 'lashes', title: t('ev.joined', { client: e.client }), detail: t('ev.joinedDetail') };
    case 'gift':
      return {
        id: e.id,
        at: e.at,
        key: e.order.client.key,
        icon: 'gift',
        tone: 'shop',
        title: t('ev.gift', { number: e.order.number }),
        detail: `${t('ev.giftDetail', { client: e.client, cards: giftLine(e.order, i18n, money) })}${money && e.order.total !== undefined ? ` · ${eurExact(e.order.total)}` : ''}`,
      };
  }
}

/** One day of Huidly's feed. */
function useFeedDay(day: string | null) {
  return useResource<FeedDay>(day ? feedPath(day) : null, 30000);
}

/**
 * What came in, newest on top, from Huidly's feed: bookings, cancellations, the waiting list, new app members, gift card
 * orders, and who arrived, did not come or paid. Today first; earlier days on request. Clicking a line opens her file.
 */
export function Feed({ items, now }: { items: LiveEvent[]; now: Date }) {
  const i18n = useI18n();
  const { t, clock, dayMonth } = i18n;
  const { catalog } = useHuidly();
  const money = seesMoney(useHuidlyTeam());
  const [back, setBack] = useState(0);
  const today = useFeedDay(keyOf(now));
  const day1 = useFeedDay(back >= 1 ? keyOf(addDays(now, -1)) : null);
  const day2 = useFeedDay(back >= 2 ? keyOf(addDays(now, -2)) : null);
  const day3 = useFeedDay(back >= 3 ? keyOf(addDays(now, -3)) : null);
  // An older Huidly has no feed: then the lines are worked out here from the day's data (the last week).
  const local = today.status === 'error' && today.error?.status === 404;
  const lines: Line[] = local
    ? items.map((e) => fromLocal(e, i18n, catalog, money))
    : [today, day1, day2, day3].flatMap((d) => (d.data?.events ?? []).map((e, i) => fromHuidly(e, i, i18n, catalog, money)));
  lines.sort((a, b) => b.at.getTime() - a.at.getTime());
  return (
    <section className="panel feed-panel" aria-live="polite">
      <header className="feed-head">
        <h2>
          <i className="pulse" /> {t('feed.title')}
        </h2>
      </header>
      {!lines.length && (today.status === 'ready' || local) ? <p className="muted">{t(local ? 'feed.empty' : 'feed.emptyToday')}</p> : null}
      <ol className="feed">
        {lines.map((r) => (
          <li key={r.id} className={`tone-${r.tone}`}>
            <span className="feed-icon">
              <Icon name={r.icon} size={17} />
            </span>
            <div>
              {r.key ? (
                <button type="button" className="feed-open" onClick={() => openClient(r.key as string)}>
                  <b>{r.title}</b>
                </button>
              ) : (
                <b>{r.title}</b>
              )}
              <span>{r.detail}</span>
            </div>
            <time>{sameDay(r.at, now) ? clock(r.at) : dayMonth(r.at)}</time>
          </li>
        ))}
      </ol>
      {!local && back < 3 ? (
        <button type="button" className="req-link feed-more" onClick={() => setBack((b) => b + 1)}>
          {t('feed.earlier')}
        </button>
      ) : null}
    </section>
  );
}
