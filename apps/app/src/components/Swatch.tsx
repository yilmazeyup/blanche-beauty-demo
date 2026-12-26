import { View } from 'react-native';

import type { PolishShade } from '@/data';
import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Tap } from './Motion';
import { Txt } from './Txt';

/** Whether white reads better than ink on a colour (the tick on a chosen swatch). */
const isDark = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 150;
};

/** A gel colour to choose: a swatch keeps the soft shape of a bottle of gel; the chosen one gets an espresso frame and a tick. */
export function Swatch({ shade, on, onPress, named, width = 52 }: { shade: PolishShade; on: boolean; onPress: () => void; named?: boolean; width?: number }) {
  const theme = useTheme();
  return (
    <Tap onPress={onPress} haptic={false} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={shade.name}>
      <View style={{ alignItems: 'center', gap: 5, width: named ? width + 12 : width }}>
        <View
          style={{
            width,
            height: Math.round(width * 1.27),
            borderRadius: 14,
            backgroundColor: shade.hex,
            borderWidth: on ? 2 : 1,
            borderColor: on ? theme.c.ink : 'rgba(64, 39, 42, 0.18)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View style={{ position: 'absolute', top: 7, start: 9, width: 8, height: width / 2, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.45)' }} />
          {on ? <Icon name="check" size={18} color={isDark(shade.hex) ? theme.c.onInk : theme.c.ink} strokeWidth={2.2} /> : null}
        </View>
        {named ? (
          <Txt variant="caption" align="center" numberOfLines={1} color={on ? theme.c.ink : theme.c.inkSoft} style={{ fontSize: 11, lineHeight: 14, width: width + 12 }}>
            {shade.name}
          </Txt>
        ) : null}
      </View>
    </Tap>
  );
}
