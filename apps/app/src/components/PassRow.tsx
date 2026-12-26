import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api, asApiError, dayOf, type ApiError, type ClubPass } from '@/api';
import { isServiceId } from '@/data';
import { useI18n } from '@/i18n';
import { goToCheckout } from '@/pay';
import { useAccount } from '@/state/account';
import { patchClubCard, useClub } from '@/state/club';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { Notice } from './Field';
import { Icon } from './Icon';
import { Tag } from './Tag';
import { useToast } from './Toast';
import { Txt } from './Txt';
import { Said, told, Withdraw } from './Withdraw';

/** Her passes as they are listed: a cancelled one is gone, one she just gave back stays with what it told her. */
export const shownPasses = (passes: ClubPass[] | null | undefined) => (passes ?? []).filter((p) => p.status !== 'cancelled' || told.has(p.id));

/**
 * One of her passes: its number and status, what is left, until when; an ordered one can be paid online (once the studio
 * has that on) or cancelled, and one she paid online can be given back within 14 days.
 */
export function PassRow({ pass }: { pass: ClubPass }) {
  const theme = useTheme();
  const { t, euro, huidlyText, dayFull } = useI18n();
  const { me } = useAccount();
  const club = useClub();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const first = pass.treatments.find(isServiceId);
  const canPay = pass.status === 'ordered' && !!club.offer?.online;
  const put = (next: ClubPass | undefined) => {
    if (me && next) patchClubCard(me.id, (c) => ({ ...c, passes: c.passes.map((p) => (p.id === next.id ? next : p)) }));
  };
  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      goToCheckout(await api.payPass(pass.id));
    } catch (e) {
      setError(asApiError(e));
      void club.reload();
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    if (!me) return;
    setBusy(true);
    setError(null);
    try {
      put((await api.cancelPass(pass.id))?.pass);
      toast(t('me.orderCancelled'));
      setAsking(false);
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setBusy(false);
    }
  };
  const status = t(`pass.${pass.status}`);
  return (
    <View style={{ gap: 10, padding: 16, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ width: 42, height: 42, borderRadius: theme.r, backgroundColor: theme.c.field, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="ticket" size={20} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
            <Txt variant="bodyStrong" style={{ flexShrink: 1 }}>
              {huidlyText(pass.name)}
            </Txt>
            <Txt variant="small" color={theme.c.muted}>
              {pass.number}
            </Txt>
          </View>
          <Tag
            caps
            label={status}
            bg={pass.status === 'active' ? theme.c.okSoft : theme.c.field}
            color={pass.status === 'active' ? theme.c.ok : pass.status === 'ordered' ? theme.c.ink : theme.c.muted}
            style={{ alignSelf: 'flex-start', marginVertical: 2 }}
          />
          {pass.status === 'ordered' ? (
            <Txt variant="small" color={theme.c.inkSoft}>
              {t(canPay ? 'pass.toPay' : 'pass.payInStudio', { amount: euro(pass.price) })}
            </Txt>
          ) : pass.status === 'cancelled' ? null : (
            <Txt variant="small" color={theme.c.inkSoft}>
              {[t('pass.left', { n: pass.left, total: pass.visits }), pass.validUntil ? t('pass.validUntil', { date: dayFull(dayOf(pass.validUntil)) }) : null].filter(Boolean).join(' · ')}
            </Txt>
          )}
        </View>
      </View>
      {told.has(pass.id) ? <Said text={told.get(pass.id)!} /> : null}
      {error ? <Notice error={error} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {canPay && !asking ? <Button label={t('pay.now')} size="sm" disabled={busy} onPress={() => void pay()} /> : null}
        {pass.status === 'active' && pass.left > pass.reserved && first ? (
          <Button label={t('pass.book')} size="sm" onPress={() => router.push({ pathname: '/afspraak/[serviceId]', params: { serviceId: first, pas: pass.id } })} />
        ) : null}
        {pass.status === 'ordered' ? (
          asking ? (
            <>
              <Button label={t('me.cancelYes')} kind="ink" size="sm" disabled={busy} onPress={() => void cancel()} />
              <Button label={t('me.cancelNo')} kind="outline" size="sm" onPress={() => setAsking(false)} />
            </>
          ) : (
            <Button label={t('me.cancel')} kind="outline" size="sm" onPress={() => setAsking(true)} />
          )
        ) : null}
      </View>
      {pass.withdraw ? (
        <Withdraw
          line={t('withdraw.pass', { p: euro(pass.withdraw.back) })}
          until={pass.withdraw.until}
          booked={pass.reserved > 0}
          onConfirm={async () => {
            const r = await api.withdrawPass(pass.id);
            told.set(pass.id, t('withdraw.done', { p: euro(r?.back ?? pass.withdraw?.back ?? 0) }));
            put(r?.pass);
            void club.reload();
          }}
        />
      ) : null}
    </View>
  );
}
