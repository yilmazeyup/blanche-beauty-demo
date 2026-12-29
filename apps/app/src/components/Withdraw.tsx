import { useState } from 'react';
import { View } from 'react-native';

import { asApiError, dayOf, type ApiError } from '@/api';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { Notice } from './Field';
import { Icon } from './Icon';
import { Tap } from './Motion';
import { useToast } from './Toast';
import { Txt } from './Txt';

/**
 * What she just gave back, by its id, with the amount that comes back, for as long as the app is open: that long the pass
 * or subscription stays in its place with the message, instead of vanishing from her list with the money still to come.
 */
export const told = new Map<string, number>();

/**
 * Taking back what she bought, within 14 days: the law's own button ("Overeenkomst herroepen"), and after it what
 * happens and the button that confirms. `line`: what stops and what she gets back; `online`: the money goes back to the
 * account she paid with, otherwise in the studio; `booked`: something is booked with it, which stays booked.
 * `onConfirm` answers with the amount that comes back: the row gets shorter by it, so its own line may be off the screen,
 * and the same words come up at the top.
 */
export function Withdraw({ line, until, online = true, booked, onConfirm }: { line: string; until: string; online?: boolean; booked?: boolean; onConfirm: () => Promise<number> }) {
  const theme = useTheme();
  const { t, euro, dayFull } = useI18n();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  if (!asking) {
    return (
      <Tap onPress={() => setAsking(true)} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
        <Txt variant="small" color={theme.c.muted} style={{ fontSize: 14, textDecorationLine: 'underline' }}>
          {t('withdraw.do')}
        </Txt>
      </Tap>
    );
  }
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      toast(t('withdraw.done', { p: euro(await onConfirm()) }));
      setAsking(false);
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 12, padding: 14, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.lineStrong }}>
      <Txt variant="small">
        {[line, booked ? t('withdraw.booked') : null, t(online ? 'withdraw.how' : 'withdraw.howStudio', { d: dayFull(dayOf(until)) })].filter(Boolean).join(' ')}
      </Txt>
      <Notice error={error} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button label={t('withdraw.yes')} kind="ink" size="sm" disabled={busy} onPress={() => void confirm()} />
        <Button label={t('me.cancelNo')} kind="outline" size="sm" onPress={() => setAsking(false)} />
      </View>
    </View>
  );
}

/** What she just gave back, said in its own place: a green line with a tick, and nothing for anything else. */
export function Said({ id }: { id: string }) {
  const theme = useTheme();
  const { t, euro } = useI18n();
  const back = told.get(id);
  if (back === undefined) return null;
  return (
    <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 14, borderRadius: theme.r, backgroundColor: theme.c.okSoft }}>
      <Icon name="check" size={18} color={theme.c.ok} strokeWidth={2} />
      <Txt variant="small" style={{ flex: 1 }}>
        {t('withdraw.done', { p: euro(back) })}
      </Txt>
    </View>
  );
}
