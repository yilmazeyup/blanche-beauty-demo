import { router } from 'expo-router';
import { View } from 'react-native';

import type { Deal } from '@/data';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Tap } from './Motion';
import { Photo } from './Photo';
import { Tag } from './Tag';
import { Txt } from './Txt';

/** A deal as a plain card: the photo on top, then when it runs, what it is, and the price with the old one struck through. */
export function DealTile({ deal }: { deal: Deal }) {
  const theme = useTheme();
  const { text, euro, t } = useI18n();
  return (
    <Tap onPress={() => router.push({ pathname: '/afspraak/[serviceId]', params: { serviceId: deal.service, deal: deal.id } })} accessibilityLabel={text(deal.title)}>
      <View style={{ width: 248, minHeight: 372, borderRadius: theme.r, backgroundColor: theme.c.sand, overflow: 'hidden' }}>
        <Photo photo={deal.photo} style={{ height: 156 }} />
        <View style={{ flex: 1, padding: 16, gap: 8 }}>
          <Tag label={text(deal.when)} caps outline color={theme.c.muted} />
          <Txt variant="heading" numberOfLines={2}>
            {text(deal.title)}
          </Txt>
          <Txt variant="small" color={theme.c.inkSoft} numberOfLines={3}>
            {text(deal.body)}
          </Txt>
          <View style={{ flex: 1 }} />
          <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 }}>
            <Txt variant="price">{euro(deal.price)}</Txt>
            <Txt variant="small" color={theme.c.muted} style={{ textDecorationLine: 'line-through' }}>
              {euro(deal.was)}
            </Txt>
            <Txt variant="caption" color={theme.c.muted}>
              {t('deal.save', { amount: euro(deal.was - deal.price) })}
            </Txt>
          </View>
        </View>
      </View>
    </Tap>
  );
}
