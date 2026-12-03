import { addDays, dateKey, LOCALE_NAMES, LOCALES, sameDay, startOfDay, studioHours, type Locale } from '@blanche/shared';
import { useMemo, type ReactNode } from 'react';

import { useDemoClock } from './clock';
import { Agenda } from './components/Agenda';
import { HuidlyButton } from './components/Connect';
import { Feed, type FeedEntry } from './components/Feed';
import { GiftOrders } from './components/GiftOrders';
import { Icon } from './components/Icon';
import { Refills, Sales } from './components/Panels';
import { Requests } from './components/Requests';
import { StudioView } from './components/Studio';
import { CountUp, Head, Pills, Seats, ToastProvider, Wave } from './components/ui';
import { Waitlist, waitingCounts } from './components/Waitlist';
import { phaseOf, STATIONS, studioViewDay } from './data/day';
import { happenedBy } from './data/live';
import { useHuidlyTeam } from './huidly/client';
import { useHuidly } from './huidly/data';
import { bookedOn, giftsOn, realAppts, realDay, realWeek } from './huidly/real';
import { Accent, I18nProvider, useI18n, useSetLocale } from './i18n';
import { PALETTE } from './palette';

/** Where the member app lives on the demo site, next to this panel. */
const APP_URL = '../app/';

function Kpi({ label, value, sub, tone, chart, delta }: { label: string; value: ReactNode; sub: string; tone: string; chart: ReactNode; delta?: number }) {
  return (
    <div className={`kpi tone-${tone}`}>
      <span className="kpi-label">{label}</span>
      <b className="kpi-value">{value}</b>
      <div className="kpi-foot">
        <span>
          {delta !== undefined ? (
            <em className={delta >= 0 ? 'up' : 'down'}>
              <Icon name={delta >= 0 ? 'up' : 'down'} size={13} stroke={2.4} /> {Math.round(Math.abs(delta) * 100)}%
            </em>
          ) : null}
          {sub}
        </span>
        {chart}
      </div>
    </div>
  );
}

/**
 * The studio's own page, straight from Huidly (user, 30 Nov 2026): no demo team, clients or money, and no signing in to
 * look. Without signing in, Huidly gives first names only; answering a request or moving a gift card order asks the
 * team to sign in with a code by e-mail, right where it is needed.
 */
function Panel() {
  const i18n = useI18n();
  const { t, tn, eur, num, locale, weekday, dayLong, clock } = i18n;
  const setLocale = useSetLocale();
  const team = useHuidlyTeam();
  const hy = useHuidly();
  // The studio's own clock in Nijmegen, wherever the panel is opened; "play the day" runs it fast.
  const demo = useDemoClock(true);
  const now = demo.now;
  const dayKey = dateKey(now);
  const viewDay = studioViewDay(now);
  const today = sameDay(viewDay, now);
  const live = useMemo(() => realDay(viewDay, now, hy.requests, hy.orders, hy.catalog), [viewDay.getTime(), dayKey, hy.requests, hy.orders, hy.catalog]);
  const all = useMemo(() => realAppts(hy.requests, hy.catalog), [hy.requests, hy.catalog]);
  const happened = useMemo(() => happenedBy(live.events, now), [live, now]);
  const appts = live.appts;
  const feed: FeedEntry[] = useMemo(() => [...happened].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 50), [happened]);

  // Booked through the site and the app for the day on show, against the same weekday in the four weeks before.
  const booked = bookedOn(viewDay, all, hy.orders);
  const past = [7, 14, 21, 28].map((d) => bookedOn(addDays(viewDay, -d), all, hy.orders));
  // Compared only once there is something to compare with: at least three of those four days had bookings.
  const usual = past.filter((v) => v > 0).length >= 3 ? past.reduce((sum, v) => sum + v, 0) / past.length : 0;
  const history = Array.from({ length: 12 }, (_, i) => bookedOn(addDays(viewDay, i - 12), all, hy.orders));
  const visits = all.filter((a) => sameDay(a.start, viewDay));
  const running = today ? appts.filter((a) => phaseOf(a, now) === 'now').length : 0;
  const hours = studioHours(viewDay);
  const perHour = Array.from({ length: 13 }, (_, i) => visits.filter((a) => a.start.getHours() === 9 + i).length);
  const open = hy.requests.filter((r) => r.status === 'requested');
  // The waiting list: who waits, and who of them fits a free time right now (since 3 Dec 2026 clients book at once, so
  // this takes the overview's place of the open requests; those still show in the menu and in their section).
  const waiting = waitingCounts(hy.waitlist);
  const monday = addDays(startOfDay(now), -((now.getDay() + 6) % 7));
  const weekGifts = Array.from({ length: 7 }, (_, i) => giftsOn(addDays(monday, i), hy.orders, now));
  const giftCount = weekGifts.reduce((sum, d) => sum + d.length, 0);
  const giftTotal = weekGifts.flat().reduce((sum, o) => sum + o.total, 0);
  const week = useMemo(() => realWeek(now, now, all, hy.orders), [dayKey, now, all, hy.orders]);

  const nav = ['studio', 'agenda', 'requests', 'waitlist', 'refills', 'sales', 'shop'] as const;

  return (
    <div className="page">
      <header className="top">
        <div className="brand">
          <span className="script">Blanche</span>
          <span className="brand-chip">{t('top.studio')}</span>
        </div>
        <div className="clock">
          <span className="clock-time">{clock(now)}</span>
          <span className="clock-day">{dayLong(now)}</span>
          {demo.playing ? (
            <button className="btn btn-ink btn-sm" onClick={demo.stop}>
              <Icon name="stop" size={14} /> {t('top.stop')}
              <i className="play-bar">
                <i style={{ width: `${demo.progress * 100}%` }} />
              </i>
            </button>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={demo.play}>
              <Icon name="play" size={14} /> {t('top.play')}
            </button>
          )}
        </div>
        <div className="top-side">
          <label className="lang">
            <Icon name="globe" size={17} />
            <select value={locale} aria-label={t('top.language')} onChange={(e) => setLocale(e.target.value as Locale)}>
              {LOCALES.map((code) => (
                <option key={code} value={code}>
                  {LOCALE_NAMES[code]}
                </option>
              ))}
            </select>
          </label>
          {team ? <HuidlyButton /> : null}
          <a className="btn btn-soft btn-sm" href={APP_URL} target="_blank" rel="noopener">
            {t('top.app')} <Icon name="arrow" size={14} />
          </a>
        </div>
      </header>

      <nav className="tabs" aria-label={t('nav.label')}>
        <button className="tab is-on" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          {t('nav.today')}
        </button>
        {nav.map((id) => (
          <button key={id} className="tab" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            {t(`nav.${id}`)}
            {id === 'requests' && open.length ? <b className="tab-count">{open.length}</b> : null}
            {id === 'waitlist' && waiting.waiting ? <b className="tab-count">{waiting.waiting}</b> : null}
          </button>
        ))}
      </nav>

      <section className="hello">
        <h1>
          <Accent text={i18n.greeting(now)} />
        </h1>
        <p>
          {t('top.sub')}
          <span className="chip chip-live">
            <i className="hy-dot" aria-hidden="true" /> {t('top.huidly')}
          </span>
        </p>
      </section>

      <div className="kpis">
        <Kpi
          tone="cherry"
          label={t('kpi.booked')}
          value={<CountUp value={booked} format={eur} />}
          sub={usual > 0 ? t('kpi.bookedSub', { weekday: weekday(viewDay) }) : t('kpi.bookedSubPlain')}
          delta={usual > 0 ? booked / usual - 1 : undefined}
          chart={<Wave values={[...history, booked]} color={PALETTE.bordeaux} />}
        />
        <Kpi
          tone="lilac"
          label={t('kpi.appts')}
          value={<CountUp value={visits.length} format={num} />}
          sub={hours ? t('kpi.apptsSub', { n: running }) : t('kpi.closed')}
          chart={<Pills values={perHour} current={today ? now.getHours() - 9 : -1} color={PALETTE.espresso} />}
        />
        <Kpi
          tone="honey"
          label={t('kpi.wait')}
          value={<CountUp value={waiting.waiting} format={num} />}
          sub={
            waiting.fit
              ? t('kpi.waitFit', { n: waiting.fit })
              : waiting.offered
                ? t('kpi.waitOffered', { n: waiting.offered })
                : waiting.waiting
                  ? t('kpi.waitWaiting')
                  : t('kpi.waitNone')
          }
          chart={<Seats total={Math.min(Math.max(waiting.waiting, 1), 8)} busy={Math.min(waiting.fit, 8)} color={PALETTE.cacao} />}
        />
        <Kpi
          tone="mint"
          label={t('kpi.gifts')}
          value={<CountUp value={giftTotal} format={eur} />}
          sub={t('kpi.giftsSub', { orders: tn('shop.orders', giftCount) })}
          chart={<Pills values={weekGifts.map((d) => d.length)} current={(now.getDay() + 6) % 7} color={PALETTE.espresso} />}
        />
      </div>

      <div className="grid-studio">
        <StudioView key={`studio-${locale}`} appts={appts} day={viewDay} now={now} today={today} events={happened} fast={demo.playing} stations={STATIONS} />
        <Feed items={feed} />
      </div>
      <Agenda appts={appts} day={viewDay} now={now} today={today} stations={STATIONS} />
      <Requests />
      <Waitlist />
      <div className="grid-two">
        <Refills due={live.due} />
        <Sales week={week} now={now} />
      </div>
      <section id="shop" className="panel">
        <Head title={<Accent text={t('gifts.title')} />} sub={t('gifts.sub')} />
        <GiftOrders />
      </section>
      <footer className="foot">{t(team ? 'footer.team' : 'footer.live')}</footer>
    </div>
  );
}

export function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <Panel />
      </ToastProvider>
    </I18nProvider>
  );
}
