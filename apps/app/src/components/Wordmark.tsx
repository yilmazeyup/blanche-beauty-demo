import { Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

type Props = { size?: number; color?: string; style?: StyleProp<ViewStyle> };

/**
 * The Blanche logo, set from type as on the website: "Blanche" in a copperplate script (since 3 Dec 2026 without the
 * BEAUTY line: the studio is called Blanche). `size` is the height of the script line.
 */
export function Wordmark({ size = 44, color, style }: Props) {
  const theme = useTheme();
  const ink = color ?? theme.c.ink;
  return (
    <View accessibilityRole="image" accessibilityLabel="Blanche" style={[{ alignItems: 'center', direction: 'ltr' }, style]}>
      <Text
        style={{
          fontFamily: 'PinyonScript_400Regular',
          fontSize: size,
          lineHeight: size * 1.32,
          color: ink,
          // The script's swash B reaches out to the left; a little room keeps it from being clipped.
          paddingHorizontal: size * 0.18,
          includeFontPadding: false,
        }}
      >
        Blanche
      </Text>
    </View>
  );
}
