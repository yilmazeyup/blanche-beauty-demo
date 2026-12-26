import { addDays, dateKey, sameDay, startOfDay } from '@blanche/shared';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { useStudioClock } from './clock';
import { Agenda } from './components/Agenda';
import { ClientDrawerHost, ClientsScreen } from './components/Clients';
import { ClubScreen } from './components/Club';
import { EmbeddedNotice, LanguageMenu, SignInScreen, WhoButton } from './components/Connect';
import { Feed } from './components/Feed';
import { GiftCodes } from './components/GiftCodes';
import { GiftOrders } from './components/GiftOrders';
import { Icon } from './components/Icon';
import { Refills, Sales } from './components/Panels';
import { PaymentsScreen } from './components/Payments';
import { Requests } from './components/Requests';
import { SettingsScreen } from './components/Settings';
import { StudioView } from './components/Studio';
import { CountUp, Head, Pills, Seats, ToastProvider, Wave } from './components/ui';
import { Waitlist, waitingCounts } from './components/Waitlist';
import { homeOf, phaseOf, stationsOf, studioViewDay } from './data/day';
import { happenedBy, type WeekBars } from './data/live';
import { EMBEDDED, isAdmin, LOCAL, refreshTeam, seesMoney, useHuidlyTeam, type Team } from './huidly/client';
import { hoursOn, useHuidly } from './huidly/data';
import { revenuePath, type Revenue } from './huidly/money';
import { fromStripe, PAYMENTS, type PaymentsAnswer } from './huidly/payments';
import { bookedOnlineOn, giftsOn, paidWeek, plannedOn, realAppts, realDay, realWeek, revenueOn } from './huidly/real';
import { useResource } from './huidly/resource';
import { Accent, I18nProvider, useI18n } from './i18n';
import { onMemberOpened } from './openMember';
import { PALETTE } from './palette';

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

/** The panel's screens: the day (one page with its sections), the clients, the Club, the online payments (an admin or the front desk) and the settings (admins). */
type View = 'today' | 'clients' | 'club' | 'payments' | 'settings';
const HASH: Record<Exclude<View, 'today'>, string> = { clients: '#klanten', club: '#club', payments: '#betalingen', settings: '#instellingen' };
/** A part of a screen with an address of its own: Huidly's mails to the studio link to it (it scrolls into view by itself). */
const PARTS: Record<string, View> = { '#abonnementen': 'club' };
/** Back from Stripe's pages the payments show, whatever was open before. */
const viewOfHash = (): View => (fromStripe() ? 'payments' : ((Object.entries(HASH).find(([, h]) => h === window.location.hash)?.[0] as View | undefined) ?? PARTS[window.location.hash] ?? 'today'));

/** Same weekday in the four weeks before, compared only once three of those four days had something. */
function usualOf(values: number[]) {
  return values.filter((v) => v > 0).length >= 3 ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;
}

/**
 * The studio's own panel, straight from Huidly, for Blanche's team once signed in (go-live, 20 Dec 2026): Hawin (admin)
 * sees everything; a team member such as Kinga sees the day, the agenda, the clients and the Club but no amounts (Huidly
 * leaves them out for her); the front desk sees amounts and takes payments; the settings are the admins'.
 */
function Panel({ team }: { team: Team }) {
  const i18n = useI18n();
  const { t, tn, eur, eurExact, num, weekday, dayLong, clock, locale } = i18n;
  const hy = useHuidly();
  const money = seesMoney(team);
  const admin = isAdmin(team);
  const now = useStudioClock();
  const dayKey = dateKey(now);
  // The settings are the admins', the payments also the front desk's: for anyone else that address opens the day.
  const allowed = (v: View): View => ((v === 'settings' && !admin) || (v === 'payments' && !money) ? 'today' : v);
  const [view, setView] = useState<View>(() => allowed(viewOfHash()));
  useEffect(() => {
    const onHash = () => setView(allowed(viewOfHash()));
    window.addEventListener('hashchange', onHash);
    // Opening a member from a client's file shows the Club.
    const off = onMemberOpened(() => go('club'));
    return () => {
      window.removeEventListener('hashchange', onHash);
      off();
    };
    // `allowed` only changes with the role.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admin, money]);
  // A role taken away while the settings or the payments are open goes back to the day.
  useEffect(() => {
    if ((view === 'settings' && !admin) || (view === 'payments' && !money)) setView('today');
  }, [view, admin, money]);
  const go = (next: View, anchor?: string) => {
    setView(next);
    const hash = next === 'today' ? '' : HASH[next];
    if (window.location.hash !== hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`);
    window.requestAnimationFrame(() => {
      if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const location = homeOf(hy.catalog, team.locationId);
  const stations = useMemo(() => stationsOf(hy.catalog, location), [hy.catalog, location]);
  const hoursOf = (day: Date) => hoursOn(hy.catalog, location, dateKey(day));
  const viewDay = studioViewDay(now, (day) => (hy.catalog ? hoursOf(day) !== null : sameDay(day, now)));
  const today = sameDay(viewDay, now);
  const live = useMemo(
    () => realDay(viewDay, now, hy, hy.catalog, location, stations),
    // The day on show changes with the date, not with every tick of the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewDay.getTime(), dayKey, hy.requests, hy.orders, hy.waitlist, hy.joined, hy.catalog, location, stations],
  );
  const all = useMemo(() => realAppts(hy.requests, hy.catalog, stations), [hy.requests, hy.catalog, stations]);
  const happened = useMemo(() => happenedBy(live.events, now), [live, now]);
  const feed = useMemo(() => [...happened].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 50), [happened]);

  // The money, for an admin or the front desk: Huidly's paid visits and orders of the last five weeks and this week.
  const sunday = addDays(startOfDay(now), 6 - ((now.getDay() + 6) % 7));
  const revenue = useResource<Revenue>(money ? revenuePath(dateKey(addDays(now, -35)), dateKey(sunday)) : null, 60000);
  const paidMode = money && revenue.status !== 'error' && revenue.data !== null;
  const paidOn = (day: Date) => revenueOn(revenue.data, day)?.visits.amount ?? 0;
  const paidToday = revenueOn(revenue.data, now);
  const paidUsual = usualOf([7, 14, 21, 28].map((d) => paidOn(addDays(now, -d))));
  const paidHistory = Array.from({ length: 13 }, (_, i) => paidOn(addDays(now, i - 12)));

  // Before paying was in Huidly: the day on show at the menu's prices, against the same weekday in the weeks before.
  const planned = plannedOn(viewDay, all);
  const usual = usualOf([7, 14, 21, 28].map((d) => plannedOn(addDays(viewDay, -d), all)));
  const history = Array.from({ length: 12 }, (_, i) => plannedOn(addDays(viewDay, i - 12), all));
  // For the team without amounts: how many booked online today, and on each of the six days before.
  const onlineWeek = Array.from({ length: 7 }, (_, i) => bookedOnlineOn(addDays(now, i - 6), hy.requests));
  const visits = live.appts;
  const running = today ? visits.filter((a) => phaseOf(a, now) === 'now').length : 0;
  const hours = hoursOf(viewDay);
  const perHour = Array.from({ length: 13 }, (_, i) => visits.filter((a) => a.start.getHours() === 9 + i).length);
  const open = hy.requests.filter((r) => r.status === 'requested');
  const waiting = waitingCounts(hy.waitlist);
  const monday = addDays(startOfDay(now), -((now.getDay() + 6) % 7));
  const weekGifts = Array.from({ length: 7 }, (_, i) => giftsOn(addDays(monday, i), hy.orders, now));
  const giftCount = weekGifts.reduce((sum, d) => sum + d.length, 0);
  const giftTotal = weekGifts.flat().reduce((sum, o) => sum + (o.total ?? 0), 0);
  const week: WeekBars = useMemo(
    () => (paidMode ? paidWeek(now, now, all, revenue.data) : { days: realWeek(now, now, all, hy.orders), paid: false, methods: null, received: null, unpaid: 0 }),
    [paidMode, now, all, revenue.data, hy.orders],
  );

  const anchors = ['studio', 'agenda', 'requests', 'waitlist', 'refills', ...(money ? (['sales'] as const) : []), 'shop'] as const;
  // Online payments: what has to be paid back is counted on the tab.
  const online = useResource<PaymentsAnswer>(money ? PAYMENTS : null, 300000);
  const owed = online.data?.owed.length ?? 0;
  const screens = ['clients', 'club', ...(money ? (['payments'] as const) : []), ...(admin ? (['settings'] as const) : [])] as const;

  return (
    <div className="page">
      <header className="top">
        <div className="brand">
          <span className="script">Blanche</span>
          <span className="brand-chip">{t('top.studio')}</span>
          {LOCAL ? <span className="chip chip-new">{t('hy.local')}</span> : null}
        </div>
        <div className="clock">
          <span className="clock-time">{clock(now)}</span>
          <span className="clock-day">{dayLong(now)}</span>
        </div>
        <div className="top-side">
          <LanguageMenu />
          <WhoButton />
        </div>
      </header>

      <nav className="tabs" aria-label={t('nav.label')}>
        <button className={`tab ${view === 'today' ? 'is-on' : ''}`} onClick={() => go('today')}>
          {t('nav.today')}
        </button>
        {anchors.map((id) => (
          <button key={id} className="tab" onClick={() => go('today', id)}>
            {t(`nav.${id}`)}
            {id === 'requests' && open.length ? <b className="tab-count">{open.length}</b> : null}
            {id === 'waitlist' && waiting.waiting ? <b className="tab-count">{waiting.waiting}</b> : null}
          </button>
        ))}
        <span className="tabs-gap" aria-hidden="true" />
        {screens.map((id) => (
          <button key={id} className={`tab tab-screen ${view === id ? 'is-on' : ''}`} aria-current={view === id ? 'page' : undefined} onClick={() => go(id)}>
            {t(`nav.${id}`)}
            {id === 'payments' && owed ? <b className="tab-count">{owed}</b> : null}
          </button>
        ))}
      </nav>

      {view === 'clients' ? <ClientsScreen /> : null}
      {view === 'club' ? <ClubScreen /> : null}
      {view === 'payments' && money ? <PaymentsScreen /> : null}
      {view === 'settings' && admin ? <SettingsScreen /> : null}

      {view === 'today' ? (
        <>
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
            {money && paidMode ? (
              <Kpi
                tone="cherry"
                label={t('kpi.paid')}
                value={<CountUp value={paidToday?.visits.amount ?? 0} format={eur} />}
                sub={
                  paidUsual > 0
                    ? t('kpi.paidSubUsual', { n: paidToday?.visits.count ?? 0, weekday: weekday(now) })
                    : t('kpi.paidSub', { n: paidToday?.visits.count ?? 0, received: eurExact(paidToday?.received ?? 0) })
                }
                delta={paidUsual > 0 ? (paidToday?.visits.amount ?? 0) / paidUsual - 1 : undefined}
                chart={<Wave values={paidHistory} color={PALETTE.bordeaux} />}
              />
            ) : money ? (
              <Kpi
                tone="cherry"
                label={t(today ? 'kpi.planned' : 'kpi.plannedDay')}
                value={<CountUp value={planned} format={eur} />}
                sub={usual > 0 ? t('kpi.plannedSub', { weekday: weekday(viewDay) }) : t('kpi.plannedSubPlain')}
                delta={usual > 0 ? planned / usual - 1 : undefined}
                chart={<Wave values={[...history, planned]} color={PALETTE.bordeaux} />}
              />
            ) : (
              <Kpi tone="cherry" label={t('kpi.online')} value={<CountUp value={onlineWeek[6]} format={num} />} sub={t('kpi.onlineSub')} chart={<Pills values={onlineWeek} current={6} color={PALETTE.bordeaux} />} />
            )}
            <Kpi
              tone="lilac"
              label={t('kpi.appts')}
              value={<CountUp value={visits.length} format={num} />}
              sub={hours ? (today ? t('kpi.apptsSub', { n: running }) : dayLong(viewDay)) : t('kpi.closed')}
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
              value={money ? <CountUp value={giftTotal} format={eur} /> : <CountUp value={giftCount} format={num} />}
              sub={money ? t('kpi.giftsSub', { orders: tn('shop.orders', giftCount) }) : t('kpi.giftsSubCount')}
              chart={<Pills values={weekGifts.map((d) => d.length)} current={(now.getDay() + 6) % 7} color={PALETTE.espresso} />}
            />
          </div>

          <div className="grid-studio">
            <StudioView key={`studio-${locale}-${stations.map((s) => s.stylist.id).join()}`} appts={visits} day={viewDay} now={now} today={today} events={happened} stations={stations} hours={hours} arrivals={hy.requests.some((r) => r.visit !== undefined)} />
            <Feed items={feed} now={now} />
          </div>
          <Agenda now={now} />
          <Requests />
          <Waitlist />
          <div className={money ? 'grid-two' : ''}>
            <Refills due={live.due} />
            {money ? <Sales week={week} now={now} /> : null}
          </div>
          <section id="shop" className="panel">
            <Head title={<Accent text={t('gifts.title')} />} sub={t(money ? 'gifts.sub' : 'gifts.subNoMoney')} />
            <GiftOrders />
            {money ? <GiftCodes /> : null}
          </section>
        </>
      ) : null}
      <footer className="foot">{t(money ? 'footer.team' : 'footer.noMoney')}</footer>
      <ClientDrawerHost />
    </div>
  );
}

/**
 * Before anything else: no team token, no panel (go-live, 20 Dec 2026). Inside another page nothing loads at all. Once
 * signed in, who she is (role, front desk, clinic) is read again from Huidly when the panel opens.
 */
function Gate() {
  const team = useHuidlyTeam();
  const signedIn = team !== null;
  useEffect(() => {
    if (signedIn) void refreshTeam();
  }, [signedIn]);
  if (EMBEDDED) return <EmbeddedNotice />;
  if (!team) return <SignInScreen />;
  return <Panel team={team} />;
}

export function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <Gate />
      </ToastProvider>
    </I18nProvider>
  );
}
