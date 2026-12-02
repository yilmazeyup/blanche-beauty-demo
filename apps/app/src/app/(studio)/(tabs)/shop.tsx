import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { IconButton } from '@/components/Button';
import { GiftCard } from '@/components/GiftCard';
import { Icon } from '@/components/Icon';
import { FadeIn, Tap } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Pills } from '@/components/Pills';
import { ProductCard } from '@/components/ProductCard';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { PRODUCTS, type ShopCategoryId } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { earlier, serviceOf } from '@/requests';
import { useGiftCards, whoGives } from '@/state/huidly';
import { useMine } from '@/state/remote';
import { useStudio } from '@/studio';
import { useTheme } from '@/theme';

type Filter = 'all' | ShopCategoryId;

/**
 * Aftercare and gift cards. Blanche sells no products online (Huidly has none for it), so the aftercare is shown as
 * what the stylist recommends after a treatment, without a cart; gift cards are ordered through Huidly. The tip after
 * the client's last confirmed treatment comes first.
 */
export default function ShopScreen() {
  const theme = useTheme();
  const { t, text } = useI18n();
  const { wide, inner } = useLayout();
  const studio = useStudio();
  const mine = useMine();
  const cards = useGiftCards();
  const [filter, setFilter] = useState<Filter>('all');
  // The cart only holds Club passes now (a demo); the bag shows only when something is in it.
  const inCart = studio.cart.reduce((n, l) => n + l.qty, 0);
  const columns = wide ? 4 : 2;
  const width = (inner(1120) - 14 * (columns - 1)) / columns;
  const products = PRODUCTS.filter((p) => p.kind === 'product' && (filter === 'all' || p.category === filter));
  const last = earlier(mine.appointments).find((a) => a.status === 'confirmed' && serviceOf(a.treatment));
  const lastService = last ? serviceOf(last.treatment) : undefined;
  const tip = lastService ? PRODUCTS.find((p) => p.kind === 'product' && p.after?.includes(lastService.category)) : undefined;
  const tipBy = last && lastService ? whoGives(last, lastService.category)?.name : undefined;

  return (
    <Screen tabs width="page" gap={26}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1, gap: 8 }}>
          <Txt variant="display" style={wide ? { fontSize: 60, lineHeight: 66 } : undefined}>
            {t('shop.titleReal')}
          </Txt>
          <Txt variant="body" color={theme.c.inkSoft}>
            {t('shop.introReal')}
          </Txt>
        </View>
        {wide || !inCart ? null : <IconButton icon="bag" label={t('shop.cart')} tone="line" badge={inCart} onPress={() => router.push('/winkelmand')} />}
      </View>

      {tip && lastService ? (
        <Tap onPress={() => router.push({ pathname: '/product/[id]', params: { id: tip.id } })}>
          <View style={{ flexDirection: 'row', gap: 16, padding: 18, borderRadius: theme.r, backgroundColor: theme.c.ink, alignItems: 'center' }}>
            <View style={{ flex: 1, gap: 8 }}>
              {tipBy ? (
                <Txt variant="tag" color={theme.c.onInkMuted}>
                  {t('shop.tip', { name: tipBy })}
                </Txt>
              ) : null}
              <Txt variant="title" color={theme.c.onInk}>
                {t('shop.after', { service: text(lastService.name) })}
              </Txt>
              <Txt variant="small" color={theme.c.onInkSoft}>
                {text(tip.name)}
              </Txt>
            </View>
            <Photo photo={tip.photo} style={{ width: 92, height: 115 }} />
          </View>
        </Tap>
      ) : null}

      <Pills
        label={t('shop.filter')}
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: t('common.all') },
          { value: 'nails', label: t('shop.cat.nails'), icon: 'polish' },
          { value: 'lashes', label: t('shop.cat.lashes'), icon: 'lash' },
          { value: 'brows', label: t('shop.cat.brows'), icon: 'brow' },
          { value: 'gift', label: t('shop.cat.gift'), icon: 'gift' },
        ]}
      />

      {filter === 'all' || filter === 'gift' ? (
        <Tap onPress={() => router.push('/cadeaukaart')} accessibilityLabel={t('shop.giftCta')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 20, borderRadius: theme.r, backgroundColor: theme.c.sand, overflow: 'hidden' }}>
            <View style={{ flex: 1, gap: 8 }}>
              <Txt variant="title">{t('shop.giftTitle')}</Txt>
              <Txt variant="small" color={theme.c.inkSoft}>
                {t('shop.giftBodyReal')}
              </Txt>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <Txt variant="smallStrong" style={{ fontSize: 14, textDecorationLine: 'underline' }}>
                  {t('shop.giftCta')}
                </Txt>
                <Icon name="arrow" size={14} />
              </View>
            </View>
            <View style={{ width: wide ? 220 : 112 }}>
              <GiftCard amount={50} small={!wide} />
            </View>
          </View>
        </Tap>
      ) : null}

      {filter === 'gift' ? (
        <FadeIn key="gift">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 22 }}>
            {cards.map((c) => (
              <Tap
                key={c.id}
                onPress={() => router.push({ pathname: '/cadeaukaart', params: { bedrag: String(c.price) } })}
                accessibilityLabel={t('gift.name', { amount: String(c.price) })}
                style={{ width }}
              >
                <View style={{ height: width * 0.9, borderRadius: theme.r, backgroundColor: theme.c.sand, alignItems: 'center', justifyContent: 'center', padding: 14 }}>
                  <GiftCard amount={c.value} style={{ width: '100%' }} small={width < 200} />
                </View>
              </Tap>
            ))}
          </View>
        </FadeIn>
      ) : (
        <FadeIn key={filter} style={{ gap: 14 }}>
          <View style={{ gap: 4 }}>
            <Txt variant="title">{t('shop.recommended')}</Txt>
            <Txt variant="small" color={theme.c.muted}>
              {t('shop.askInStudio')}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 22 }}>
            {products.map((p) => (
              <ProductCard key={p.id} product={p} width={width} />
            ))}
          </View>
        </FadeIn>
      )}
    </Screen>
  );
}
