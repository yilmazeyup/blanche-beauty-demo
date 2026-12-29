import { ScrollView, View } from 'react-native';

import { addOnById, type AddOnId, type Service } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Tap } from './Motion';
import { Txt } from './Txt';

/**
 * Nail art and other extras on top of a treatment, as choices that tick on and off, each with its price: the field colour
 * with a fine outline, espresso once chosen, as on the website. `row` keeps them on one line that scrolls sideways on a
 * phone (the booking flow), so the day and time stay close.
 */
export function AddOnChips({ service, value, onChange, row }: { service: Service; value: AddOnId[]; onChange: (next: AddOnId[]) => void; row?: boolean }) {
  const theme = useTheme();
  const { wide } = useLayout();
  const { t, text, euro } = useI18n();
  if (!service.addOns?.length) return null;
  const chips = service.addOns.map((id) => {
    const addOn = addOnById(id);
    const on = value.includes(id);
    return (
      <Tap
        key={id}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        accessibilityLabel={text(addOn.name)}
        onPress={() => onChange(on ? value.filter((x) => x !== id) : [...value, id])}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          minHeight: 48,
          paddingHorizontal: 14,
          borderRadius: theme.r,
          borderWidth: 1,
          borderColor: on ? theme.c.ink : theme.c.lineStrong,
          backgroundColor: on ? theme.c.ink : theme.c.field,
        }}
      >
        <Icon name={on ? 'check' : 'plus'} size={16} color={on ? theme.c.onInk : theme.c.ink} strokeWidth={1.8} />
        <Txt variant="smallStrong" color={on ? theme.c.onInk : theme.c.ink}>
          {text(addOn.name)}
        </Txt>
        <Txt variant="small" color={on ? theme.c.onInkSoft : theme.c.muted}>
          {addOn.from ? `+ ${t('common.from', { price: euro(addOn.price) })}` : `+${euro(addOn.price)}`}
        </Txt>
      </Tap>
    );
  });
  if (row && !wide) {
    return (
      <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {chips}
      </ScrollView>
    );
  }
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{chips}</View>;
}
