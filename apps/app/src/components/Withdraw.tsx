import { useState } from 'react';
import { View } from 'react-native';

import { asApiError, dayOf, type ApiError } from '@/api';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { Notice } from './Field';
import { Icon } from './Icon';
import { Tap } from './Motion';
import { Txt } from './Txt';

/**
 * What giving something back told her, by its id, for as long as the app is open: that long the pass or subscription
 * stays in its place with the message, instead of vanishing from her list with the money still to come.
 */
export const told = new Map<string, string>();

/**
 * Taking back what she bought, within 14 days: the law's own button ("Overeenkomst herroepen"), and after it what
 * happens and the button that confirms. `line`: what stops and what she gets back; `online`: the money goes back to the
 * account she paid with, otherwise in the studio; `booked`: something is booked with it, which stays booked.
 */
export function Withdraw({ line, until, online = true, booked, onConfirm }: { line: string; until: string; online?: boolean; booked?: boolean; onConfirm: () => Promise<void> }) {
  const theme = useTheme();
  const { t, dayFull } = useI18n();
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
      await onConfirm();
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

/** What just happened to something of hers, kept in its place: a green line with a tick. */
export function Said({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 14, borderRadius: theme.r, backgroundColor: theme.c.okSoft }}>
      <Icon name="check" size={18} color={theme.c.ok} strokeWidth={2} />
      <Txt variant="small" style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}
