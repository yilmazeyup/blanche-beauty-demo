import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api, asApiError, dayOf, type ApiError, type ClubPass } from '@/api';
import { isServiceId } from '@/data';
import { useI18n } from '@/i18n';
import { useAccount } from '@/state/account';
import { patchClubCard } from '@/state/club';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { Notice } from './Field';
import { Icon } from './Icon';
import { Tag } from './Tag';
import { useToast } from './Toast';
import { Txt } from './Txt';

/** One of her passes: its number and status, what is left, until when; an ordered one can still be cancelled. */
export function PassRow({ pass }: { pass: ClubPass }) {
  const theme = useTheme();
  const { t, euro, huidlyText, dayShort } = useI18n();
  const { me } = useAccount();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const first = pass.treatments.find(isServiceId);
  const cancel = async () => {
    if (!me) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.cancelPass(pass.id);
      if (r?.pass) patchClubCard(me.id, (c) => ({ ...c, passes: c.passes.map((p) => (p.id === r.pass.id ? r.pass : p)) }));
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
              {t('pass.payInStudio', { amount: euro(pass.price) })}
            </Txt>
          ) : (
            <Txt variant="small" color={theme.c.inkSoft}>
              {[t('pass.left', { n: pass.left, total: pass.visits }), pass.validUntil ? t('pass.validUntil', { date: dayShort(dayOf(pass.validUntil)) }) : null].filter(Boolean).join(' · ')}
            </Txt>
          )}
        </View>
      </View>
      {error ? <Notice error={error} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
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
    </View>
  );
}
