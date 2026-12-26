import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api, asApiError, dayOf, PART_KEY, STATUS_KEY, studioDay, studioTime, type ApiError, type ClubSub, type GiftCode, type Me, type RemoteAppointment, type RemoteOrder, type WaitEntry } from '@/api';
import { Button, IconButton } from '@/components/Button';
import { Field, Notice } from '@/components/Field';
import { Icon, type IconName } from '@/components/Icon';
import { ClubChoiceLine } from '@/components/ClubChoiceLine';
import { LookCard } from '@/components/LookCard';
import { PassRow, shownPasses } from '@/components/PassRow';
import { Tap } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Rail, Screen, Section } from '@/components/Screen';
import { AccountActions, Initial, SignIn } from '@/components/SignIn';
import { isCurrent, isPast, SubRow } from '@/components/SubRow';
import { Tag } from '@/components/Tag';
import { Ticket } from '@/components/Ticket';
import { useToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { Said, told, Withdraw } from '@/components/Withdraw';
import { locationBlanche, LOOKS, STUDIO, type StudioLocationId } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { call, mail, openWhatsApp } from '@/links';
import { goToCheckout } from '@/pay';
import { cancellable, earlier, serviceOf, upcoming } from '@/requests';
import { useAccount } from '@/state/account';
import { useNow } from '@/state/clock';
import { useClub } from '@/state/club';
import { useGiftCards, whoGives } from '@/state/huidly';
import { putAppointment, putOrder } from '@/state/mine';
import { useMine } from '@/state/remote';
import { usePrefs } from '@/state/prefs';
import { putWait, useWaitlist } from '@/state/waitlist';
import { useTheme } from '@/theme';

type Mine = ReturnType<typeof useMine>;

/**
 * Everything that is the member's own. Signed in: her subscription while she has one, her requests and appointments and
 * her gift card orders from Huidly, with their status and a way to pay or cancel, her details, and signing out. Signed
 * out: a card to sign in. The moodboard (kept on this phone) and the studio's details are there either way.
 */
export default function MineScreen() {
  const theme = useTheme();
  const { t, num } = useI18n();
  const { wide } = useLayout();
  const mine = useMine();
  const club = useClub();
  const me = mine.me;
  return (
    <Screen tabs width="page" gap={32}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Initial me={me} size={64} />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="title" numberOfLines={1}>
            {me ? me.name || me.email : t('tab.me')}
          </Txt>
          {me ? (
            <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
              {me.email}
            </Txt>
          ) : null}
          {club.card ? (
            <Tap onPress={() => router.navigate('/club')} accessibilityLabel={t('tab.club')} style={{ alignSelf: 'flex-start' }}>
              <Tag label={`${club.card.level.name} · ${num(club.card.points.available)} ${t('club.pts')}`} icon="crown" />
            </Tap>
          ) : null}
        </View>
        <IconButton icon="settings" label={t('settings.title')} tone="line" onPress={() => router.push('/instellingen')} />
      </View>

      {me ? (
        <View style={wide ? { flexDirection: 'row', gap: 28, alignItems: 'flex-start' } : { gap: 32 }}>
          <View style={{ flex: wide ? 1 : undefined, gap: 32 }}>
            <MySubs which={isCurrent} />
            <Upcoming mine={mine} />
            <Waiting />
            <History mine={mine} />
            <GiftCodes codes={mine.giftCodes} />
            <Orders mine={mine} />
            <MyPasses />
            <MySubs which={isPast} />
          </View>
          <View style={{ flex: wide ? 1 : undefined, gap: 32 }}>
            <Moodboard />
            <Details me={me} />
            <ContactCard />
            <AccountActions />
          </View>
        </View>
      ) : (
        <View style={wide ? { flexDirection: 'row', gap: 28, alignItems: 'flex-start' } : { gap: 32 }}>
          <View style={{ flex: wide ? 1 : undefined }}>
            <SignInCard />
          </View>
          <View style={{ flex: wide ? 1 : undefined, gap: 32 }}>
            <Moodboard />
            <ContactCard />
          </View>
        </View>
      )}
    </Screen>
  );
}

/** Signed out: what an account gives, and the sign-in itself. */
function SignInCard() {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <View style={{ padding: 22, gap: 18, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
      <Txt variant="display">{t('me.signInTitle')}</Txt>
      <SignIn intro={t('me.signInText')} />
      <View style={{ gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: theme.c.lineStrong }}>
        {(['me.why.requests', 'me.why.refill', 'me.why.gift', 'me.why.app'] as const).map((key) => (
          <View key={key} style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
            {/* The website's tick: a short espresso line. */}
            <View style={{ width: 14, height: 1, marginTop: 11, backgroundColor: theme.c.ink }} />
            <Txt variant="small" color={theme.c.inkSoft} style={{ flex: 1 }}>
              {t(key)}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

const whoOf = (a: RemoteAppointment) => whoGives(a, serviceOf(a.treatment)?.category)?.name;

/** Requests and appointments still ahead, as tickets, each with its status and a cancel button. */
function Upcoming({ mine }: { mine: Mine }) {
  const theme = useTheme();
  const { t, text, huidlyText } = useI18n();
  const now = useNow();
  const toast = useToast();
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ id: string; error: ApiError } | null>(null);
  const ahead = upcoming(mine.appointments, now);

  const cancel = async (a: RemoteAppointment) => {
    if (!mine.me) return;
    setBusy(a.id);
    setFailed(null);
    try {
      const r = await api.cancelAppointment(a.id);
      if (r?.appointment) putAppointment(mine.me.id, r.appointment);
      toast(t('me.cancelled'));
      void mine.reload();
    } catch (e) {
      setFailed({ id: a.id, error: asApiError(e) });
    } finally {
      setBusy(null);
      setAsking(null);
    }
  };

  return (
    <Section title={t('me.upcoming')}>
      {mine.loading ? (
        <Txt variant="body" color={theme.c.muted}>
          {t('common.loading')}
        </Txt>
      ) : mine.error && !mine.appointments ? (
        <Notice error={mine.error} />
      ) : ahead.length === 0 ? (
        <View style={{ gap: 14, padding: 20, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
          <Txt variant="body">{t('me.noUpcoming')}</Txt>
          <Button label={t('cta.bookNow')} size="md" style={{ alignSelf: 'flex-start' }} onPress={() => router.navigate('/boeken')} />
        </View>
      ) : (
        ahead.map((a) => {
          const service = serviceOf(a.treatment);
          const name = service ? text(service.name) : huidlyText(a.treatmentName, a.treatment);
          return (
            <View key={a.id} style={{ gap: 10 }}>
              <Tap onPress={() => router.push({ pathname: '/bevestiging/[id]', params: { id: a.id } })} accessibilityLabel={name}>
                <Ticket appointment={a} label={a.status === 'confirmed' ? t(STATUS_KEY.confirmed) : undefined} />
              </Tap>
              {a.message ? (
                <View style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.line }}>
                  <Icon name="chat" size={18} />
                  <Txt variant="small" style={{ flex: 1 }}>{`${t('confirm.studio')}: “${a.message}”`}</Txt>
                </View>
              ) : null}
              <ClubChoiceLine appointment={a.id} />
              {a.status === 'requested' ? (
                <Txt variant="caption" color={theme.c.muted}>
                  {t('book.confirmLater')}
                </Txt>
              ) : null}
              {failed?.id === a.id ? <Notice error={failed.error} /> : null}
              {late(a, now) ? (
                <LateNotice />
              ) : asking === a.id ? (
                <View style={{ padding: 16, borderRadius: theme.r, backgroundColor: theme.c.sand, gap: 12 }}>
                  <Txt variant="bodyStrong">{t('me.cancelAsk', { service: name })}</Txt>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <Button label={t('me.cancelYes')} kind="ink" size="sm" disabled={busy === a.id} onPress={() => void cancel(a)} />
                    <Button label={t('me.cancelNo')} size="sm" kind="outline" onPress={() => setAsking(null)} />
                  </View>
                </View>
              ) : cancellable(a) ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label={t('me.cancel')} kind="outline" size="sm" onPress={() => setAsking(a.id)} />
                </View>
              ) : null}
            </View>
          );
        })
      )}
      <Txt variant="caption" color={theme.c.muted}>
        {STUDIO.cancelAllowed ? t('book.policy', { hours: STUDIO.cancelHours }) : t('book.policyStudio')}
      </Txt>
    </Section>
  );
}

/**
 * A confirmed appointment Huidly no longer lets her cancel herself: inside the studio's hours before it starts (24, Kliniek
 * › Online boeken), or when the studio takes cancellations only itself. A request it has not answered may always go.
 */
const late = (a: RemoteAppointment, now: Date) =>
  a.status === 'confirmed' && !!a.start && (!STUDIO.cancelAllowed || new Date(a.start).getTime() - now.getTime() < STUDIO.cancelHours * 3600000);

/** Instead of the cancel button, inside the studio's hours: say so, and the way to reach the studio. */
function LateNotice() {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <View style={{ gap: 12, padding: 14, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.lineStrong }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <Icon name="clock" size={18} />
        <Txt variant="small" style={{ flex: 1 }}>
          {STUDIO.cancelAllowed ? t('me.cancelLate', { hours: STUDIO.cancelHours }) : t('me.cancelStudio')}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button label={t('contact.call')} kind="outline" size="sm" icon="phone" onPress={call} />
        <Button label={t('contact.whatsapp')} kind="outline" size="sm" icon="chat" onPress={() => void openWhatsApp()} />
      </View>
    </View>
  );
}

/** Her gift cards' codes (once an order is paid): what is left on each and until when, to name when she pays. */
function GiftCodes({ codes }: { codes: GiftCode[] | null }) {
  const theme = useTheme();
  const { t, euro, dayFull } = useI18n();
  const shown = (codes ?? []).filter((g) => g.status !== 'void');
  if (!shown.length) return null;
  return (
    <Section title={t('me.giftCards')} sub={t('me.giftHow')}>
      {shown.map((g) => (
        <View key={g.code} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
          <View style={{ width: 42, height: 42, borderRadius: theme.r, backgroundColor: theme.c.field, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="gift" size={20} color={g.status === 'active' ? theme.c.ink : theme.c.muted} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="bodyStrong" style={{ writingDirection: 'ltr', letterSpacing: 1.5 }}>
              {g.code.replace(/(\d{4})(?=\d)/g, '$1 ')}
            </Txt>
            <Txt variant="small" color={theme.c.inkSoft}>
              {[t('me.giftBalance', { amount: euro(g.balance), value: euro(g.value) }), g.to ? t('gift.forName', { n: g.to }) : null].filter(Boolean).join(' · ')}
            </Txt>
            <Txt variant="caption" color={theme.c.muted}>
              {g.status === 'active' ? t('me.giftUntil', { date: dayFull(dayOf(g.expires.slice(0, 10))) }) : t(`gift.status.${g.status}`)}
            </Txt>
          </View>
        </View>
      ))}
    </Section>
  );
}

/** Her subscriptions: the ones that run at the top of the page, the ones that are over at the end of it. */
function MySubs({ which }: { which: (sub: ClubSub) => boolean }) {
  const { t } = useI18n();
  const { card } = useClub();
  const subs = card?.subs?.filter(which) ?? [];
  if (!subs.length) return null;
  return (
    <Section title={t(subs.length > 1 ? 'me.subs' : 'me.sub')}>
      {subs.map((s) => (
        <SubRow key={s.id} sub={s} />
      ))}
    </Section>
  );
}

/** Her passes from the Club (ordered, active, used up), once Huidly runs it. */
function MyPasses() {
  const { t } = useI18n();
  const { card } = useClub();
  const passes = shownPasses(card?.passes);
  if (!passes.length) return null;
  return (
    <Section title={t('me.passes')} action={t('tab.club')} onAction={() => router.navigate('/club')}>
      {passes.map((p) => (
        <PassRow key={p.id} pass={p} />
      ))}
    </Section>
  );
}

/**
 * Her waiting list: a full day she hopes for, or weekdays and parts of the day that suit her, as she left them on the
 * booking screen. A time the studio offered her shows with a button to book exactly that; she can leave the list.
 */
function Waiting() {
  const theme = useTheme();
  const { t, text, huidlyText, dayShort, weekday } = useI18n();
  const toast = useToast();
  const { me, entries } = useWaitlist();
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ id: string; error: ApiError } | null>(null);
  if (!me || !entries.length) return null;
  // 4 January 2026 is a Sunday: the short weekday names in her language, Monday first as the studio's week reads.
  const dayName = (d: number) => weekday(new Date(2026, 0, 4 + d));
  const week = [1, 2, 3, 4, 5, 6, 0];
  const partsOf = (w: WaitEntry) =>
    w.parts.length === 0 || w.parts.length === 3 ? t('me.waitAllDay') : w.parts.map((p) => t(PART_KEY[p]).toLowerCase()).join(' / ');
  const wishOf = (w: WaitEntry) =>
    w.kind === 'day' && w.date
      ? `${dayShort(dayOf(w.date))} · ${partsOf(w)}`
      : `${t('me.waitEvery', { days: week.filter((d) => w.days.includes(d)).map(dayName).join(', ') })} · ${partsOf(w)}`;

  const leave = async (w: WaitEntry) => {
    setBusy(w.id);
    setFailed(null);
    try {
      const r = await api.leaveWaitlist(w.id);
      if (r?.entry) putWait(me.id, r.entry);
      toast(t('me.waitLeft'));
    } catch (e) {
      setFailed({ id: w.id, error: asApiError(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section title={t('me.waitlist')} sub={t('me.waitlistSub')}>
      {entries.map((w) => {
        const service = serviceOf(w.treatment);
        const name = service ? text(service.name) : huidlyText(w.treatmentName ?? undefined, w.treatment);
        const offer = w.status === 'offered' && w.offer?.start ? w.offer.start : null;
        return (
          <View key={w.id} style={{ gap: 12, padding: 16, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
              <View style={{ width: 42, height: 42, borderRadius: theme.r, backgroundColor: theme.c.field, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="clock" size={20} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Txt variant="bodyStrong" numberOfLines={1}>
                  {name}
                </Txt>
                <Txt variant="small" color={theme.c.inkSoft}>
                  {wishOf(w)}
                </Txt>
                <Tag
                  caps
                  label={offer ? t('me.waitOffered', { when: `${dayShort(studioDay(offer))} ${studioTime(offer)}` }) : t('me.waitWaiting')}
                  bg={offer ? theme.c.okSoft : theme.c.field}
                  color={offer ? theme.c.ok : theme.c.ink}
                  style={{ marginTop: 4, alignSelf: 'flex-start' }}
                />
              </View>
            </View>
            {failed?.id === w.id ? <Notice error={failed.error} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {offer && service ? (
                <Button
                  label={t('me.waitBook')}
                  size="sm"
                  onPress={() =>
                    router.push({
                      pathname: '/afspraak/[serviceId]',
                      params: { serviceId: service.id, locatie: w.location, datum: offer.slice(0, 10), tijd: studioTime(offer) },
                    })
                  }
                />
              ) : null}
              <Button label={t('me.waitLeave')} kind="outline" size="sm" disabled={busy === w.id} onPress={() => void leave(w)} />
            </View>
          </View>
        );
      })}
    </Section>
  );
}

function HistoryRow({ a }: { a: RemoteAppointment }) {
  const theme = useTheme();
  const { t, text, huidlyText, dayShort, ago } = useI18n();
  const service = serviceOf(a.treatment);
  const when = a.start ? studioDay(a.start) : dayOf(a.date);
  const cancelled = a.status === 'cancelled';
  const who = whoOf(a);
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.c.line }}>
      <Tap
        onPress={() => router.push({ pathname: '/bevestiging/[id]', params: { id: a.id } })}
        style={{ flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center' }}
      >
        <Photo photo={service?.photo ?? 'polish-wall'} style={{ width: 56, height: 70, opacity: cancelled ? 0.6 : 1 }} />
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {service ? text(service.name) : huidlyText(a.treatmentName, a.treatment)}
          </Txt>
          <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
            {[dayShort(when), cancelled ? null : who, cancelled ? null : ago(when)].filter(Boolean).join(' · ')}
          </Txt>
          {cancelled ? (
            <Tag label={t('status.cancelled')} caps outline color={theme.c.muted} />
          ) : a.note ? (
            <Txt variant="caption" color={theme.c.inkSoft} numberOfLines={1}>
              {a.note}
            </Txt>
          ) : service ? (
            <Txt variant="caption" color={theme.c.inkSoft} numberOfLines={1}>
              {text(service.lasts)}
            </Txt>
          ) : null}
        </View>
      </Tap>
      {service ? (
        <Tap
          onPress={() => router.push({ pathname: '/afspraak/[serviceId]', params: { serviceId: service.id, location: a.location } })}
          accessibilityLabel={t('me.again')}
          style={{ paddingHorizontal: 14, minHeight: 44, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.book, alignItems: 'center', justifyContent: 'center' }}
        >
          <Txt variant="button" color={theme.c.book} style={{ fontSize: 11.5 }}>
            {t('me.again')}
          </Txt>
        </Tap>
      ) : null}
    </View>
  );
}

/** What is done or cancelled, latest first, with a way to book the same again. */
function History({ mine }: { mine: Mine }) {
  const theme = useTheme();
  const { t } = useI18n();
  const past = earlier(mine.appointments);
  if (!past.length) return null;
  return (
    <Section title={t('me.history')} sub={t('me.historySub')}>
      <View style={{ borderTopWidth: 1, borderTopColor: theme.c.ink }}>
        {past.map((a) => (
          <HistoryRow key={a.id} a={a} />
        ))}
      </View>
    </Section>
  );
}

const orderStatusKey = (o: RemoteOrder) =>
  o.status === 'done' && o.delivery?.method === 'post' ? ('order.status.delivered' as const) : (`order.status.${o.status}` as const);

function OrderRow({ order: o, mine }: { order: RemoteOrder; mine: Mine }) {
  const theme = useTheme();
  const { t, euro, dayShort, huidlyText } = useI18n();
  const toast = useToast();
  const cards = useGiftCards();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const lines = (o.giftCards ?? []).map((g) => {
    const offer = cards.find((c) => c.id === g.id);
    const name = huidlyText(offer?.name, t('gift.name', { amount: euro(g.value ?? g.price) }));
    return `${g.qty}× ${name}${g.to ? ` · ${t('gift.forName', { n: g.to })}` : ''}`;
  });
  const where = o.delivery?.method === 'post' ? t('gift.post') : t('gift.pickup');
  // How it stands with the money: paid online says so (and what comes back of an order that was cancelled after).
  const { offer } = useClub();
  const off = o.status === 'cancelled';
  const online = o.payment?.method === 'online';
  const paid = o.payment?.status === 'paid';
  const owing = !off && o.status !== 'done' && !!o.payment && o.payment.status !== 'paid' && o.payment.status !== 'refunded';
  const pay =
    online && o.payment?.status === 'refunded'
      ? t('pay.backDone')
      : online && paid
        ? off
          ? t('pay.backSoon', { p: euro(o.total ?? 0) })
          : t('pay.doneOnline')
        : off
          ? null
          : paid
            ? t('me.paid')
            : online
              ? t('pay.notYet')
              : o.payment?.method === 'payment-request'
                ? t('me.payRequest')
                : t('me.payInStudio');
  const key = o.status in { new: 1, ready: 1, shipped: 1, done: 1, cancelled: 1 } ? orderStatusKey(o) : 'order.status.new';

  const cancel = async () => {
    if (!mine.me) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.cancelOrder(o.id);
      if (r?.order) putOrder(mine.me.id, r.order);
      toast(t('me.orderCancelled'));
      void mine.reload();
      setAsking(false);
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const payOnline = async () => {
    setBusy(true);
    setError(null);
    try {
      goToCheckout(await api.payOrder(o.id));
    } catch (e) {
      setError(asApiError(e));
      void mine.reload();
    } finally {
      setBusy(false);
    }
  };
  const payNow = owing && offer?.online ? <Button label={t('pay.now')} size="sm" disabled={busy} onPress={() => void payOnline()} /> : null;

  return (
    <View style={{ gap: 12, padding: 16, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ width: 42, height: 42, borderRadius: theme.r, backgroundColor: theme.c.field, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="gift" size={20} color={o.status === 'cancelled' ? theme.c.muted : theme.c.ink} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
            <Txt variant="bodyStrong" style={{ flexShrink: 1 }}>
              {t('order.number', { number: o.number ?? o.id })}
            </Txt>
            <Txt variant="price" style={{ fontSize: 22, lineHeight: 28 }}>
              {euro(o.total ?? 0)}
            </Txt>
          </View>
          <Tag
            caps
            label={t(key)}
            bg={o.status === 'ready' ? theme.c.okSoft : theme.c.field}
            color={o.status === 'cancelled' ? theme.c.muted : o.status === 'ready' ? theme.c.ok : theme.c.ink}
            style={{ marginVertical: 4 }}
          />
          <Txt variant="small" color={theme.c.muted}>
            {[o.createdAt ? dayShort(new Date(o.createdAt)) : null, where].filter(Boolean).join(' · ')}
          </Txt>
          {lines.map((line, i) => (
            <Txt key={i} variant="small" numberOfLines={2}>
              {line}
            </Txt>
          ))}
          {pay ? (
            <Txt variant="caption" color={theme.c.muted}>
              {pay}
            </Txt>
          ) : null}
          {o.track ? (
            <Txt variant="caption" color={theme.c.muted}>
              {t('me.track', { code: o.track })}
            </Txt>
          ) : null}
          {(o.giftCodes ?? []).length ? (
            <Txt variant="caption" color={theme.c.muted} style={{ writingDirection: 'ltr' }}>
              {(o.giftCodes ?? []).map((g) => t('me.giftCode', { code: g.code })).join(' · ')}
            </Txt>
          ) : null}
        </View>
      </View>
      {told.has(o.id) ? <Said text={told.get(o.id)!} /> : null}
      {error ? <Notice error={error} /> : null}
      {o.status === 'new' && !paid ? (
        asking ? (
          <View style={{ gap: 12, padding: 14, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.lineStrong }}>
            <Txt variant="bodyStrong">{t('me.cancelOrderAsk')}</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Button label={t('me.cancelYes')} kind="ink" size="sm" disabled={busy} onPress={() => void cancel()} />
              <Button label={t('me.cancelNo')} size="sm" kind="outline" onPress={() => setAsking(false)} />
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {payNow}
            <Button label={t('me.cancel')} kind="outline" size="sm" onPress={() => setAsking(true)} />
          </View>
        )
      ) : payNow ? (
        <View style={{ flexDirection: 'row' }}>{payNow}</View>
      ) : null}
      {paid && o.payment?.back ? (
        <Withdraw
          line={t('withdraw.order', { p: euro(o.total ?? 0) })}
          until={o.payment.back}
          onConfirm={async () => {
            const r = await api.withdrawOrder(o.id);
            told.set(o.id, t('withdraw.done', { p: euro(o.total ?? 0) }));
            if (mine.me && r?.order) putOrder(mine.me.id, r.order);
            void mine.reload();
          }}
        />
      ) : null}
    </View>
  );
}

/** Gift card orders from the app and the website, as Huidly has them. */
function Orders({ mine }: { mine: Mine }) {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <Section title={t('me.orders')}>
      {mine.loading ? null : !mine.orders?.length ? (
        <View style={{ gap: 14, padding: 20, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
          <Txt variant="body">{t('me.noOrders')}</Txt>
          <Button label={t('me.giftCta')} size="md" kind="ink" icon="gift" style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/cadeaukaart')} />
        </View>
      ) : (
        mine.orders.map((o) => <OrderRow key={o.id} order={o} mine={mine} />)
      )}
    </Section>
  );
}

/** Name and phone number, editable; the e-mail address is how she signs in, so it stays as it is. */
function Details({ me }: { me: Me }) {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const { update } = useAccount();
  const [name, setName] = useState(me.name ?? '');
  const [phone, setPhone] = useState(me.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<ApiError | { code: string } | null>(null);
  useEffect(() => {
    setName(me.name ?? '');
    setPhone(me.phone ?? '');
  }, [me.name, me.phone]);

  const save = async () => {
    if (name.trim().length < 2) return setError({ code: 'name-invalid' });
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const r = await api.updateMe({ name: name.trim(), phone: phone.trim(), locale });
      update(r?.me ?? { name: name.trim(), phone: phone.trim() });
      setSaved(true);
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={t('account.details')}>
      <View style={{ padding: 20, gap: 14, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
        <Field label={t('account.name')} value={name} onChangeText={(v) => (setName(v), setSaved(false))} autoComplete="name" />
        <Field label={t('account.email')} value={me.email} editable={false} ltr />
        <Field
          label={t('account.phone')}
          hint={t('account.optional')}
          value={phone}
          onChangeText={(v) => (setPhone(v), setSaved(false))}
          autoComplete="tel"
          inputMode="tel"
          keyboardType="phone-pad"
          ltr
        />
        <Notice error={error} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Button label={t('account.save')} size="md" kind="ink" disabled={busy} onPress={save} />
          {saved ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="check" size={16} color={theme.c.ok} strokeWidth={2} />
              <Txt variant="smallStrong" color={theme.c.ok}>
                {t('account.saved')}
              </Txt>
            </View>
          ) : null}
        </View>
      </View>
    </Section>
  );
}

function Moodboard() {
  const theme = useTheme();
  const { t } = useI18n();
  const { saved } = usePrefs();
  const { card } = useClub();
  const looks = LOOKS.filter((l) => saved.includes(l.id));
  return (
    <Section title={t('me.moodboard')} sub={t('me.moodboardSub', { n: looks.length })} action={t('me.addLooks')} onAction={() => router.push('/inspiratie')}>
      {looks.length ? (
        <Rail gap={12} wrap={false}>
          {looks.map((look) => (
            <LookCard key={look.id} look={look} width={150} />
          ))}
        </Rail>
      ) : (
        <View style={{ padding: 18, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
          <Txt variant="small" color={theme.c.inkSoft}>
            {t('me.moodboardEmpty')}
          </Txt>
        </View>
      )}
      {/* Signed in with the Club on, her saved looks go to Huidly (state/moodsync.ts), where the studio sees them. */}
      {card && looks.length ? (
        <Txt variant="caption" color={theme.c.muted}>
          {t('me.moodboardShared')}
        </Txt>
      ) : null}
    </Section>
  );
}

/** The studio's contact details (address, e-mail, Instagram) with its KvK number, and the language. */
function ContactCard() {
  const theme = useTheme();
  const { t } = useI18n();
  const home = locationBlanche('nijmegen' as StudioLocationId);
  const items: { icon: IconName; label: string; sub: string; go: () => void }[] = [
    { icon: 'pin', label: t('contact.title'), sub: `${home.address}, ${home.city}`, go: () => router.push('/contact') },
    { icon: 'mail', label: t('contact.mail'), sub: STUDIO.email, go: mail },
    { icon: 'instagram', label: 'Instagram', sub: `@${STUDIO.instagram}`, go: () => router.push('/contact') },
    { icon: 'globe', label: t('settings.language'), sub: t('settings.languageSub'), go: () => router.push('/instellingen') },
  ];
  return (
    <View style={{ gap: 8 }}>
      <View style={{ borderRadius: theme.r, backgroundColor: theme.c.sand, paddingHorizontal: 16 }}>
        {items.map((item, i) => (
          <Tap
            key={item.label}
            onPress={item.go}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: theme.c.line }}
          >
            <View style={{ width: 40, height: 40, borderRadius: theme.r, backgroundColor: theme.c.field, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={item.icon} size={19} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{item.label}</Txt>
              <Txt variant="small" color={theme.c.muted} style={{ fontSize: 14, lineHeight: 20 }}>
                {item.sub}
              </Txt>
            </View>
            <Icon name="arrow" size={16} color={theme.c.muted} />
          </Tap>
        ))}
      </View>
      <Txt variant="caption" color={theme.c.muted} align="center">
        {`${STUDIO.name} · ${t('contact.kvk', { n: STUDIO.kvk })}`}
      </Txt>
    </View>
  );
}
