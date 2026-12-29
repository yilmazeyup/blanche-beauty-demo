import { ScrollView, View } from 'react-native';

import { useLayout } from '@/layout';
import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Tap } from './Motion';
import { Txt } from './Txt';

export type PillOption<T extends string> = { value: T; label: string; icon?: IconName };

/**
 * A row of choices, as the website's: straight rectangles on the field colour with a fine outline; the chosen one turns
 * espresso with crème text. Scrolls sideways on a phone.
 */
export function Pills<T extends string>({
  options,
  value,
  onChange,
  label,
  wrap,
}: {
  options: PillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  /** Wrap onto a second line instead of scrolling sideways (for a few choices). */
  wrap?: boolean;
}) {
  const theme = useTheme();
  const { wide } = useLayout();
  const row = options.map((o) => {
    const on = o.value === value;
    const fg = on ? theme.c.onInk : theme.c.ink;
    return (
      <Tap
        key={o.value}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        onPress={() => onChange(o.value)}
        style={{
          minHeight: 44,
          paddingHorizontal: 16,
          borderRadius: theme.r,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: on ? theme.c.ink : theme.c.field,
          borderWidth: 1,
          borderColor: on ? theme.c.ink : theme.c.lineStrong,
        }}
      >
        {o.icon ? <Icon name={o.icon} size={16} color={fg} /> : null}
        <Txt variant="small" color={fg} style={{ fontFamily: on ? theme.f.strong : theme.f.medium }}>
          {o.label}
        </Txt>
      </Tap>
    );
  });
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      {wide || wrap ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{row}</View>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -20 }}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        >
          {row}
        </ScrollView>
      )}
    </View>
  );
}
