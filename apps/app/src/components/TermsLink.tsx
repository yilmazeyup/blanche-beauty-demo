import { View } from 'react-native';

import { useI18n } from '@/i18n';
import { openPage } from '@/links';
import { useTheme } from '@/theme';

import { Tap } from './Motion';
import { Txt } from './Txt';

/** The headings of the website's terms this line can open at (site/website/js/pages/terms.js). */
const PART = { withdraw: 'herroepen', subs: 'abonnementen', passes: 'passen', terms: undefined } as const;

/**
 * A line about the order with the website's terms behind it (on a sheet of the app, at the right of withdrawal for an
 * order, at the subscriptions or at the passes): `text` first, then "Voorwaarden" to tap. Under an order button, in the middle; `start`:
 * at the start of the line, under a sentence.
 */
export function TermsLink({ text, anchor = 'withdraw', start }: { text?: string; anchor?: keyof typeof PART; start?: boolean }) {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: start ? 'flex-start' : 'center', alignItems: 'center', columnGap: 6 }}>
      {text ? (
        <Txt variant="caption" color={theme.c.muted} align="center">
          {text}
        </Txt>
      ) : null}
      <Tap onPress={() => openPage('voorwaarden', PART[anchor])} accessibilityRole="link" style={{ minHeight: 32, justifyContent: 'center' }}>
        <Txt variant="caption" color={theme.c.inkSoft} style={{ textDecorationLine: 'underline' }}>
          {t('settings.terms')}
        </Txt>
      </Tap>
    </View>
  );
}
