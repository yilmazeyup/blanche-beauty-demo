import { Text, View } from 'react-native';

import type { ClubCard as Card } from '@/api';
import { useI18n } from '@/i18n';
import { useAccount } from '@/state/account';
import { useTheme } from '@/theme';

import { Txt } from './Txt';

/**
 * Her Blanche Club card, as Huidly keeps it: a plain card in deep sand with espresso type, the level in the serif's
 * italic, the logo, the points she can spend, her name and card number, and how far the next level is (counted on the
 * points she earned in the last twelve months), on a fine line.
 */
export function ClubCard({ card, big }: { card: Card; big?: boolean }) {
  const theme = useTheme();
  const { t, num } = useI18n();
  const { me } = useAccount();
  const { level, points } = card;
  const next = level.next;
  const progress = next ? Math.max(0, Math.min(1, (points.earned - level.from) / Math.max(1, next.from - level.from))) : 1;
  const height = big ? 236 : 214;
  return (
    <View style={{ minHeight: height, borderRadius: theme.r, backgroundColor: theme.c.sandDeep, padding: 20, justifyContent: 'space-between', gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ gap: 4 }}>
          <Txt variant="tag" color={theme.c.muted}>
            {t('club.card')}
          </Txt>
          <Txt variant="title" style={{ fontFamily: theme.f.italic, fontSize: 34, lineHeight: 40 }}>
            {level.name}
          </Txt>
        </View>
        <Text style={{ fontFamily: theme.f.script, fontSize: 30, lineHeight: 40, color: theme.c.ink, paddingHorizontal: 6 }}>Blanche</Text>
      </View>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Txt variant="mega" style={{ fontSize: big ? 56 : 50, lineHeight: big ? 62 : 56, fontVariant: ['tabular-nums', 'lining-nums'] }}>
              {num(points.available)}
            </Txt>
            <Txt variant="smallStrong">{t('club.points')}</Txt>
          </View>
          <View style={{ alignItems: 'flex-end', marginBottom: 6, flexShrink: 1 }}>
            {me?.name ? (
              <Txt variant="caption" color={theme.c.inkSoft} numberOfLines={1}>
                {me.name}
              </Txt>
            ) : null}
            <Txt variant="caption" color={theme.c.muted} style={{ writingDirection: 'ltr', letterSpacing: 1 }}>
              {t('club.cardNumber', { n: card.member.card.replace(/(\d{4})(?=\d)/g, '$1 ') })}
            </Txt>
          </View>
        </View>
        <View style={{ height: 2, backgroundColor: 'rgba(64, 39, 42, 0.14)' }}>
          <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: theme.c.ink }} />
        </View>
        <Txt variant="small" color={theme.c.inkSoft} numberOfLines={2}>
          {next ? t('club.toNext', { n: num(Math.max(0, next.toGo)), tier: next.name }) : t('club.top')}
        </Txt>
        {points.reserved > 0 ? (
          <Txt variant="caption" color={theme.c.muted}>
            {t('club.reserved', { n: num(points.reserved) })}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}
