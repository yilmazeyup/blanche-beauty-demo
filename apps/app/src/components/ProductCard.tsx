import { inSentence } from '@blanche/shared';
import { router } from 'expo-router';
import { View } from 'react-native';

import { categoryById, type BlancheProduct } from '@/data';
import { useI18n } from '@/i18n';
import { categoryColors } from '@/theme';

import { Squish } from './Motion';
import { Photo } from './Photo';
import { Txt } from './Txt';

/**
 * Aftercare the stylist recommends: the photo, the name and which treatment it goes with. Blanche sells no products
 * online, so there is no price and no cart button; the page says to ask for it in the studio.
 */
export function ProductCard({ product, width }: { product: BlancheProduct; width: number }) {
  const { t, text, locale } = useI18n();
  const craft = product.after?.[0];
  return (
    <View style={{ width }}>
      <Squish onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.id } })} scaleTo={0.96} accessibilityLabel={text(product.name)}>
        <View style={{ gap: 10 }}>
          <Photo photo={product.photo} style={{ height: width * 1.15, borderRadius: 22 }} />
          <View style={{ gap: 4, paddingHorizontal: 4 }}>
            <Txt variant="bodyStrong" numberOfLines={2}>
              {text(product.name)}
            </Txt>
            {craft ? (
              <Txt variant="caption" color={categoryColors(craft).ink} numberOfLines={1}>
                {t('shop.goesWith', { craft: inSentence(text(categoryById(craft).name), locale) })}
              </Txt>
            ) : null}
          </View>
        </View>
      </Squish>
    </View>
  );
}
