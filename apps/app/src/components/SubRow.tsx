import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api, asApiError, dayOf, isoDay, type ApiError, type ClubSub } from '@/api';
import { useI18n } from '@/i18n';
import { goToCheckout } from '@/pay';
import { serviceOf } from '@/requests';
import { useAccount } from '@/state/account';
import { patchClubCard, useClub } from '@/state/club';
import { isLive, useSubWords } from '@/subs';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { Notice } from './Field';
import { Icon } from './Icon';
import { Tap } from './Motion';
import { Tag } from './Tag';
import { useToast } from './Toast';
import { Txt } from './Txt';
import { Said, told, Withdraw } from './Withdraw';

/** One that runs, waits for its first payment, or was just taken back (it stays in its place while the app is open). */
export const isCurrent = (s: ClubSub) => isLive(s) || told.has(s.id);
/** One that is over, worth a line for its payments; a sign-up she took back before paying is not. */
export const isPast = (s: ClubSub) => !isCurrent(s) && (s.status === 'ended' || s.withdrawn);

/**
 * One of her subscriptions (Huidly since 26 Dec 2026): what is there to use and until when, the next payment, what still
 * has to be paid, and every payment so far. Stopping is one tap and a yes, as easy as taking it, and going on after all
 * the same; one that did not start yet can be cancelled, and within 14 days it can be given back.
 */
export function SubRow({ sub: s }: { sub: ClubSub }) {
  const theme = useTheme();
  const { t, euro, huidlyText, dayFull } = useI18n();
  const words = useSubWords();
  const { me } = useAccount();
  const club = useClub();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [listed, setListed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const online = s.pay === 'online';
  /** What there is to pay can be paid here: the first payment, or a collection that failed. */
  const payable = online && Boolean(s.status === 'ordered' ? club.offer?.online : s.toPay && club.offer?.repay);
  const runs = s.status === 'active' || s.status === 'stopped';
  const day = (iso: string) => dayFull(dayOf(iso));
  // What she can still take, by the day it is good until; and what is booked already.
  const free = new Map<string, string[]>();
  for (const o of s.open) if (!o.unpaid && !o.appointment) free.set(o.until, [...(free.get(o.until) ?? []), o.treatment]);
  const booked = s.open.filter((o) => o.appointment).map((o) => o.treatment);
  const first = [...free.values()].flat().map(serviceOf).find((x) => x !== undefined);
  const lines: { text: string; strong?: boolean }[] = [];
  if (s.status === 'ordered') lines.push({ text: t(online ? 'sub.firstOnline' : 'sub.firstStudio', { p: euro(s.price) }) });
  if (s.toPay) lines.push({ text: t(payable ? 'sub.failed' : 'sub.dueStudio', { p: euro(s.toPay.amount) }), strong: true });
  for (const [until, ids] of free) lines.push({ text: t('sub.ready', { d: day(until), t: words.names(ids) }) });
  if (booked.length) lines.push({ text: t('sub.booked', { t: words.names(booked) }) });
  // Also after she stopped, while the shortest term she took it for still runs. Without the studio's payment account
  // nothing is collected any more: she pays it there.
  if (s.next) lines.push({ text: t(online && club.offer?.repay !== false ? 'sub.nextOnline' : 'sub.nextStudio', { p: euro(s.next.amount), d: day(s.next.on) }) });
  if (s.status === 'stopped' && s.endsOn) lines.push({ text: t('sub.runsOut', { d: day(s.endsOn) }) });
  const payments = s.periods.filter((p) => s.status !== 'ordered' || p.status !== 'due');

  const put = (sub: ClubSub | undefined) => {
    if (me && sub) patchClubCard(me.id, (c) => ({ ...c, subs: (c.subs ?? []).map((x) => (x.id === sub.id ? sub : x)) }));
  };
  const act = async (what: () => Promise<{ sub: ClubSub } | undefined>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      put((await what())?.sub);
      setAsking(false);
      toast(done);
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setBusy(false);
      void club.reload();
    }
  };
  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      goToCheckout(await api.paySub(s.id));
    } catch (e) {
      setError(asApiError(e));
      void club.reload();
    } finally {
      setBusy(false);
    }
  };

  // Stopping while a payment is still open ends it at the last paid day, which may be behind her: nothing more to pay.
  const stopsAt = s.stopsOn;
  const stopText = s.toPay && (!stopsAt || stopsAt < isoDay(new Date())) ? t('sub.stopNow', { p: euro(s.toPay.amount) }) : t(s.next && stopsAt && s.next.on <= stopsAt ? 'sub.stopAskMin' : 'sub.stopAsk', { d: stopsAt ? day(stopsAt) : '', e: words.every(s.every), p: euro(s.price) });
  const tag = s.status === 'active' ? { bg: theme.c.okSoft, color: theme.c.ok } : { bg: theme.c.field, color: isLive(s) ? theme.c.ink : theme.c.muted };
  return (
    <View style={{ gap: 12, padding: 16, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ width: 42, height: 42, borderRadius: theme.r, backgroundColor: theme.c.field, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="refresh" size={20} color={isLive(s) ? theme.c.ink : theme.c.muted} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant="heading">{huidlyText(s.name)}</Txt>
          <Txt variant="small" color={theme.c.muted}>
            {`${euro(s.price)} ${words.per(s.every)} · ${s.number}`}
          </Txt>
          <Tag caps label={t(s.withdrawn ? 'sub.st.withdrawn' : `sub.st.${s.status}`)} {...tag} style={{ alignSelf: 'flex-start', marginVertical: 2 }} />
        </View>
      </View>
      {lines.length ? (
        <View style={{ gap: 6 }}>
          {lines.map((line) => (
            <Txt key={line.text} variant={line.strong ? 'smallStrong' : 'small'} color={line.strong ? theme.c.ink : theme.c.inkSoft}>
              {line.text}
            </Txt>
          ))}
        </View>
      ) : null}
      <Said id={s.id} />
      {error ? <Notice error={error} /> : null}

      {asking ? (
        <View style={{ gap: 12, padding: 14, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.lineStrong }}>
          <Txt variant="small">{s.status === 'ordered' ? t('sub.cancelAsk') : stopText}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {s.status === 'ordered' ? (
              <Button label={t('me.cancelYes')} kind="ink" size="sm" disabled={busy} onPress={() => void act(() => api.cancelSub(s.id), t('sub.cancelled'))} />
            ) : (
              <Button label={t('sub.stopYes')} kind="ink" size="sm" disabled={busy} onPress={() => void act(() => api.stopSub(s.id), t('sub.stopped'))} />
            )}
            <Button label={t('me.cancelNo')} kind="outline" size="sm" onPress={() => setAsking(false)} />
          </View>
        </View>
      ) : isLive(s) ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {payable ? <Button label={t('pay.now')} size="sm" disabled={busy} onPress={() => void pay()} /> : null}
          {runs && first ? (
            <Button
              label={t('sub.bookWith')}
              kind={s.toPay ? 'outline' : 'primary'}
              size="sm"
              onPress={() => router.push({ pathname: '/afspraak/[serviceId]', params: { serviceId: first.id, abonnement: s.id } })}
            />
          ) : null}
          {s.status === 'ordered' ? <Button label={t('me.cancel')} kind="outline" size="sm" onPress={() => setAsking(true)} /> : null}
          {s.status === 'active' ? <Button label={t('sub.stop')} kind="outline" size="sm" onPress={() => setAsking(true)} /> : null}
          {s.status === 'stopped' ? (
            <Button label={t('sub.resume')} kind="outline" size="sm" disabled={busy} onPress={() => void act(() => api.resumeSub(s.id), t('sub.resumed'))} />
          ) : null}
        </View>
      ) : null}

      {payments.length ? (
        <View style={{ gap: 6 }}>
          <Tap
            onPress={() => setListed((on) => !on)}
            accessibilityState={{ expanded: listed }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44 }}
          >
            <Txt variant="smallStrong">{`${t('sub.payments')} (${payments.length})`}</Txt>
            <View style={{ transform: [{ rotate: listed ? '180deg' : '0deg' }] }}>
              <Icon name="chevronDown" size={16} />
            </View>
          </Tap>
          {listed
            ? payments.map((p) => (
                <View key={p.n} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: theme.c.line }}>
                  <Txt variant="small" color={theme.c.inkSoft}>{`${day(p.from)} – ${day(p.until)}`}</Txt>
                  <Txt variant="small">{`${euro(p.amount)} · ${t(`period.${p.status}`)}`}</Txt>
                </View>
              ))
            : null}
        </View>
      ) : null}
      {runs && s.withdraw ? (
        <Withdraw
          line={t('withdraw.sub', { p: euro(s.withdraw.back) })}
          until={s.withdraw.until}
          online={online}
          booked={booked.length > 0}
          onConfirm={async () => {
            const r = await api.withdrawSub(s.id);
            const back = r?.back ?? s.withdraw?.back ?? 0;
            told.set(s.id, back);
            put(r?.sub);
            void club.reload();
            return back;
          }}
        />
      ) : null}
    </View>
  );
}
