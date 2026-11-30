import { inSentence } from '@blanche/shared';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { Footer, Screen } from '@/components/Screen';
import { Tag } from '@/components/Sticker';
import { Txt } from '@/components/Txt';
import { categoryById, productById, type BlancheProduct } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { categoryColors, useTheme } from '@/theme';

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const product = id ? productById(id) : undefined;
  if (!product) return <Redirect href="/shop" />;
  // Gift cards are ordered through Huidly on their own page.
  if (product.kind === 'giftcard') return <Redirect href={{ pathname: '/cadeaukaart', params: { bedrag: String(product.price) } }} />;
  return <ProductDetail product={product} />;
}

/** An aftercare product as the stylist's recommendation: what it does and what it goes with. Not for sale online. */
function ProductDetail({ product }: { product: BlancheProduct }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();
  const { t, text, locale } = useI18n();
  const craft = product.after?.[0];

  const footer = (
    <Footer>
      <Button label={t('cta.bookNow')} icon="sparkle" onPress={() => router.navigate({ pathname: '/boeken', params: craft ? { craft } : {} })} />
    </Footer>
  );

  return (
    <Screen
      padded={false}
      gap={24}
      footer={footer}
      contentStyle={{ paddingTop: wide ? 36 : 0 }}
      overlay={
        wide ? null : (
          <View style={{ position: 'absolute', top: insets.top + 8, start: 16, end: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
            <IconButton icon="back" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/shop'))} />
          </View>
        )
      }
    >
      <Photo photo={product.photo} style={{ height: 440, borderBottomLeftRadius: 38, borderBottomRightRadius: 38, borderRadius: wide ? 32 : undefined }} />
      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Tag label={t('shop.recommended')} icon="sparkle" bg={theme.c.blush} color={theme.c.primary} />
          {product.after?.map((c) => (
            <Tag key={c} label={t('shop.goesWith', { craft: inSentence(text(categoryById(c).name), locale) })} bg={categoryColors(c).soft} color={categoryColors(c).ink} />
          ))}
        </View>
        <Txt variant="display">{text(product.name)}</Txt>
        <Txt variant="body" color={theme.c.inkSoft} style={{ fontSize: 16, lineHeight: 24 }}>
          {text(product.description)}
        </Txt>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 16, borderRadius: 22, backgroundColor: theme.c.chalk }}>
          <Icon name="store" size={20} />
          <Txt variant="small" style={{ flex: 1 }}>
            {t('shop.askInStudio')}
          </Txt>
        </View>
      </View>
    </Screen>
  );
}
