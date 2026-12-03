import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { NailShape } from '@/data';
import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Tap } from './Motion';
import { Txt } from './Txt';

export type ChipOption<T extends string | number> = {
  value: T;
  label: string;
  icon?: IconName;
  /** A small drawn nail in this shape before the label. */
  shape?: NailShape;
  disabled?: boolean;
};

/** One nail seen from above, base at the bottom, tip at the top: the outline that names each shape. */
const NAIL_PATH: Record<NailShape, string> = {
  square: 'M2 19 L2 3 L12 3 L12 19',
  squoval: 'M2 19 L2 5.5 Q2 3 4.5 3 L9.5 3 Q12 3 12 5.5 L12 19',
  round: 'M2 19 L2 8 A5 5 0 0 1 12 8 L12 19',
  oval: 'M2 19 L2 8.5 Q2 1.5 7 1.5 Q12 1.5 12 8.5 L12 19',
  almond: 'M2 19 L2 10 Q2 5 7 1 Q12 5 12 10 L12 19',
  coffin: 'M2 19 L2 10 L4.6 2 L9.4 2 L12 10 L12 19',
  stiletto: 'M2 19 L2 11 L7 0.8 L12 11 L12 19',
};

export function NailShapeMark({ shape, color, size = 18 }: { shape: NailShape; color: string; size?: number }) {
  return (
    <Svg width={(size * 14) / 20} height={size} viewBox="0 0 14 20" fill="none">
      <Path d={NAIL_PATH[shape]} stroke={color} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

/**
 * Choices as straight rectangles, like Pills, but to pick several (weekdays, parts of the day) or one that can be taken
 * back (a nail length or shape, a time): tap to choose, tap again to let go. The chosen ones turn espresso with crème
 * text. They wrap onto the next line. `compact` keeps them small and even, for a grid of times.
 */
export function Chips<T extends string | number>({
  options,
  value,
  onToggle,
  label,
  multi,
  compact,
}: {
  options: ChipOption<T>[];
  value: T[];
  onToggle: (value: T) => void;
  label: string;
  /** Several can be chosen (checkboxes); otherwise one (radio). */
  multi?: boolean;
  compact?: boolean;
}) {
  const theme = useTheme();
  return (
    <View accessibilityRole={multi ? undefined : 'radiogroup'} accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = value.includes(o.value);
        const fg = on ? theme.c.onInk : theme.c.ink;
        return (
          <Tap
            key={String(o.value)}
            disabled={o.disabled}
            accessibilityRole={multi ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: on, disabled: o.disabled }}
            accessibilityLabel={o.label}
            onPress={() => onToggle(o.value)}
            style={{
              minHeight: 44,
              minWidth: compact ? 74 : undefined,
              paddingHorizontal: compact ? 10 : 14,
              borderRadius: theme.r,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: on ? theme.c.ink : theme.c.field,
              borderWidth: 1,
              borderColor: on ? theme.c.ink : theme.c.lineStrong,
              opacity: o.disabled ? 0.4 : 1,
            }}
          >
            {o.shape ? <NailShapeMark shape={o.shape} color={fg} /> : o.icon ? <Icon name={o.icon} size={16} color={fg} /> : null}
            <Txt variant="small" color={fg} style={{ fontFamily: on ? theme.f.strong : theme.f.medium, fontVariant: compact ? ['tabular-nums'] : undefined }}>
              {o.label}
            </Txt>
          </Tap>
        );
      })}
    </View>
  );
}
