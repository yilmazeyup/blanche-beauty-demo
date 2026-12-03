import { Text, View } from 'react-native';

import { REWARDS } from '@/data';
import { useI18n } from '@/i18n';
import { memberName, useAccount } from '@/state/account';
import { useStudio } from '@/studio';
import { useTheme } from '@/theme';

import { Txt } from './Txt';

/**
 * The Blanche Club card, as on the website: a plain card in deep sand with espresso type, the level in the serif's italic,
 * the logo, the points and how far the next level or reward is, on a fine line.
 */
export function ClubCard({ big }: { big?: boolean }) {
  const theme = useTheme();
  const { t, num } = useI18n();
  const { points, level } = useStudio();
  const { me } = useAccount();
  const next = REWARDS.filter((r) => r.points > points).sort((a, b) => a.points - b.points)[0];
  const goal = level.next?.from ?? points;
  const progress = level.next ? Math.min(1, (points - level.tier.from) / (goal - level.tier.from)) : 1;
  const height = big ? 224 : 204;

  return (
    <View style={{ height, borderRadius: theme.r, backgroundColor: theme.c.sandDeep, padding: 20, justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ gap: 4 }}>
          <Txt variant="tag" color={theme.c.muted}>
            {t('club.card')}
          </Txt>
          <Txt variant="title" style={{ fontFamily: theme.f.italic, fontSize: 34, lineHeight: 40 }}>
            {level.tier.name}
          </Txt>
        </View>
        <Text style={{ fontFamily: theme.f.script, fontSize: 30, lineHeight: 40, color: theme.c.ink, paddingHorizontal: 6 }}>Blanche</Text>
      </View>
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Txt variant="mega" style={{ fontSize: big ? 56 : 50, lineHeight: big ? 62 : 56 }}>
              {num(points)}
            </Txt>
            <Txt variant="smallStrong">{t('club.points')}</Txt>
          </View>
          <Txt variant="caption" color={theme.c.inkSoft} style={{ marginBottom: 8 }}>{memberName(me)}</Txt>
        </View>
        <View style={{ height: 2, backgroundColor: 'rgba(64, 39, 42, 0.14)' }}>
          <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: theme.c.ink }} />
        </View>
        <Txt variant="small" color={theme.c.inkSoft} numberOfLines={1}>
          {level.next
            ? t('club.toNext', { n: num(level.next.from - points), tier: level.next.name })
            : next
              ? t('club.toReward', { n: num(next.points - points) })
              : t('club.top')}
        </Txt>
      </View>
    </View>
  );
}
