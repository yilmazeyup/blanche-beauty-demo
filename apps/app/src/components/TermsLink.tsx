import { SITE } from '@blanche/shared';
import { Linking, View } from 'react-native';

import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Tap } from './Motion';
import { Txt } from './Txt';

/**
 * A line about the order with the website's terms behind it (myblanche.nl/voorwaarden/, at the right of withdrawal for
 * an order): `text` first, then "Voorwaarden" to tap. Under an order button for something paid in the studio.
 */
export function TermsLink({ text, anchor = 'withdraw' }: { text?: string; anchor?: 'withdraw' | 'terms' }) {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 6 }}>
      {text ? (
        <Txt variant="caption" color={theme.c.muted} align="center">
          {text}
        </Txt>
      ) : null}
      <Tap onPress={() => Linking.openURL(anchor === 'withdraw' ? SITE.withdraw : SITE.terms).catch(() => {})} accessibilityRole="link" style={{ minHeight: 32, justifyContent: 'center' }}>
        <Txt variant="caption" color={theme.c.inkSoft} style={{ textDecorationLine: 'underline' }}>
          {t('settings.terms')}
        </Txt>
      </Tap>
    </View>
  );
}
