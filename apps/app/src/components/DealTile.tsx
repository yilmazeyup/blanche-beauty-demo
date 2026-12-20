import { router } from 'expo-router';
import { View } from 'react-native';

import { dayOf, type ClubDeal } from '@/api';
import { isServiceId, serviceById, type BlanchePhoto } from '@/data';
import { useI18n } from '@/i18n';
import { PHOTOS } from '@/photos';
import { useTheme } from '@/theme';

import { Tap } from './Motion';
import { Photo } from './Photo';
import { Tag } from './Tag';
import { Txt } from './Txt';

/** What a deal gives for a treatment: its own price, an amount off or a percentage off, as Huidly has it. */
export function dealPriceFor(d: ClubDeal, regular: number): number {
  if (d.price != null) return Math.min(d.price, regular);
  if (d.off != null) return Math.max(0, regular - d.off);
  if (d.pct != null) return Math.max(0, Math.round(regular * (100 - d.pct)) / 100);
  return regular;
}

/**
 * A deal of the studio's (Huidly) as a plain card: the treatment's photo, until when it runs, what it is, and the
 * price with the regular one struck through. Tapping it books the treatment with the deal.
 */
export function DealTile({ deal }: { deal: ClubDeal }) {
  const theme = useTheme();
  const { t, euro, huidlyText, dayShort } = useI18n();
  const first = deal.treatments.find(isServiceId);
  const service = first ? serviceById(first) : undefined;
  const photo: BlanchePhoto = deal.photo && deal.photo in PHOTOS ? (deal.photo as BlanchePhoto) : (service?.photo ?? 'polish-wall');
  const regular = service?.price ?? 0;
  const price = service ? dealPriceFor(deal, regular) : null;
  const text = huidlyText(deal.text ?? undefined);
  return (
    <Tap
      onPress={() => (service ? router.push({ pathname: '/afspraak/[serviceId]', params: { serviceId: service.id, deal: deal.id } }) : router.navigate('/boeken'))}
      accessibilityLabel={huidlyText(deal.title)}
    >
      <View style={{ width: 248, minHeight: 340, borderRadius: theme.r, backgroundColor: theme.c.sand, overflow: 'hidden' }}>
        <Photo photo={photo} style={{ height: 156 }} />
        <View style={{ flex: 1, padding: 16, gap: 8 }}>
          {deal.until ? <Tag label={t('deal.until', { date: dayShort(dayOf(deal.until)) })} caps outline color={theme.c.muted} /> : null}
          <Txt variant="heading" numberOfLines={2}>
            {huidlyText(deal.title)}
          </Txt>
          {text ? (
            <Txt variant="small" color={theme.c.inkSoft} numberOfLines={3}>
              {text}
            </Txt>
          ) : null}
          <View style={{ flex: 1 }} />
          <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 }}>
            {price !== null && price < regular ? (
              <>
                <Txt variant="price">{euro(price)}</Txt>
                <Txt variant="small" color={theme.c.muted} style={{ textDecorationLine: 'line-through' }}>
                  {euro(regular)}
                </Txt>
              </>
            ) : deal.pct != null ? (
              <Txt variant="price">{t('deal.pct', { n: deal.pct })}</Txt>
            ) : deal.off != null ? (
              <Txt variant="price">{t('deal.save', { amount: euro(deal.off) })}</Txt>
            ) : null}
          </View>
        </View>
      </View>
    </Tap>
  );
}
