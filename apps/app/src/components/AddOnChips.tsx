import { ScrollView, View } from 'react-native';

import { addOnById, type AddOnId, type Service } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { categoryColors, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Squish } from './Motion';
import { Txt } from './Txt';

/**
 * Nail art and other extras on top of a treatment, as pills that tick on and off, each with its price. `row` keeps them
 * on one line that scrolls sideways on a phone (the booking flow), so the day and time stay close.
 */
export function AddOnChips({ service, value, onChange, row }: { service: Service; value: AddOnId[]; onChange: (next: AddOnId[]) => void; row?: boolean }) {
  const theme = useTheme();
  const { wide } = useLayout();
  const { t, text, euro } = useI18n();
  const colors = categoryColors(service.category);
  if (!service.addOns?.length) return null;
  const chips = service.addOns.map((id) => {
    const addOn = addOnById(id);
    const on = value.includes(id);
    return (
      <Squish
        key={id}
        scaleTo={0.92}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        accessibilityLabel={text(addOn.name)}
        onPress={() => onChange(on ? value.filter((x) => x !== id) : [...value, id])}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          height: 44,
          paddingHorizontal: 14,
          borderRadius: theme.r.pill,
          borderWidth: 1.5,
          borderColor: on ? colors.ink : theme.c.lineStrong,
          backgroundColor: on ? colors.soft : '#FFFFFF',
        }}
      >
        <Icon name={on ? 'check' : 'plus'} size={16} color={on ? colors.ink : theme.c.ink} strokeWidth={2.4} />
        <Txt variant="smallStrong">{text(addOn.name)}</Txt>
        <Txt variant="small" color={theme.c.muted}>
          {addOn.from ? `+ ${t('common.from', { price: euro(addOn.price) })}` : `+${euro(addOn.price)}`}
        </Txt>
      </Squish>
    );
  });
  if (row && !wide) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {chips}
      </ScrollView>
    );
  }
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{chips}</View>;
}
