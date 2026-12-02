import { Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Txt } from './Txt';

/**
 * A gift card drawn as a card, as on the website: espresso with a fine crème frame inside, the script logo and the amount
 * in the serif. `null` while an amount of the client's own is still being typed.
 */
export function GiftCard({ amount, style, small }: { amount: number | null; style?: StyleProp<ViewStyle>; small?: boolean }) {
  const theme = useTheme();
  const { euro } = useI18n();
  const inset = small ? 5 : 12;
  return (
    <View
      style={[
        {
          aspectRatio: 1.58,
          borderRadius: theme.r,
          backgroundColor: theme.c.ink,
          padding: small ? 10 : 22,
          justifyContent: 'space-between',
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: inset, left: inset, right: inset, bottom: inset, borderWidth: 1, borderColor: 'rgba(246, 240, 231, 0.24)' }}
      />
      <Text
        style={{
          fontFamily: theme.f.script,
          fontSize: small ? 17 : 30,
          lineHeight: small ? 24 : 42,
          color: theme.c.onInk,
          paddingHorizontal: 4,
          direction: 'ltr',
        }}
      >
        Blanche
      </Text>
      <Txt variant="display" color={theme.c.onInk} style={{ fontSize: small ? 22 : 44, lineHeight: small ? 28 : 50 }}>
        {amount === null ? '€ …' : euro(amount)}
      </Txt>
    </View>
  );
}
