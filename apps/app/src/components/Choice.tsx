import { View } from 'react-native';

import type { PayHow } from '@/api';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Tap } from './Motion';
import { Txt } from './Txt';

/** One of a few ways to go, as a row: an icon, what it is, a line about it and a square that is ticked when chosen. */
export function Choice({ on, icon, title, note, onPress }: { on: boolean; icon: IconName; title: string; note?: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Tap
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      style={{
        flexDirection: 'row',
        gap: 14,
        alignItems: 'center',
        padding: 16,
        borderRadius: theme.r,
        borderWidth: 1,
        borderColor: on ? theme.c.ink : theme.c.lineStrong,
        backgroundColor: on ? theme.c.ink : theme.c.field,
      }}
    >
      <Icon name={icon} size={22} color={on ? theme.c.onInk : theme.c.ink} />
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong" color={on ? theme.c.onInk : theme.c.ink}>
          {title}
        </Txt>
        {note ? (
          <Txt variant="small" color={on ? theme.c.onInkSoft : theme.c.muted}>
            {note}
          </Txt>
        ) : null}
      </View>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: theme.r,
          borderWidth: 1,
          borderColor: on ? theme.c.onInk : theme.c.taupe,
          backgroundColor: on ? theme.c.onInk : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {on ? <Icon name="check" size={15} color={theme.c.ink} strokeWidth={2} /> : null}
      </View>
    </Tap>
  );
}

/** Paying online now (Mollie) or in the studio; `studio`: the words for the second one, `trial`: only the team sees it. */
export function PayChoice({ value, onChange, studio, trial }: { value: PayHow; onChange: (value: PayHow) => void; studio: string; trial?: boolean }) {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel={t('pay.how')}>
      <Choice on={value === 'online'} icon="card" title={t('pay.online')} note={t('pay.onlineHint')} onPress={() => onChange('online')} />
      <Choice on={value === 'studio'} icon="store" title={studio} onPress={() => onChange('studio')} />
      {trial ? (
        <Txt variant="caption" color={theme.c.muted}>
          {t('pay.trial')}
        </Txt>
      ) : null}
    </View>
  );
}

/** A box to tick with a sentence beside it, for something she has to agree to herself. */
export function TickLine({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  const theme = useTheme();
  return (
    <Tap
      onPress={() => onChange(!on)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 44, paddingVertical: 4 }}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: theme.r,
          borderWidth: 1,
          borderColor: on ? theme.c.ink : theme.c.taupe,
          backgroundColor: on ? theme.c.ink : theme.c.field,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {on ? <Icon name="check" size={15} color={theme.c.onInk} strokeWidth={2} /> : null}
      </View>
      <Txt variant="small" color={theme.c.inkSoft} style={{ flex: 1 }}>
        {label}
      </Txt>
    </Tap>
  );
}
