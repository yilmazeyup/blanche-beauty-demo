import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { IconButton } from '@/components/Button';
import { GiftCard } from '@/components/GiftCard';
import { Icon } from '@/components/Icon';
import { PopIn, Squish } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Pills } from '@/components/Pills';
import { ProductCard } from '@/components/ProductCard';
import { Screen } from '@/components/Screen';
import { Sticker } from '@/components/Sticker';
import { Txt } from '@/components/Txt';
import { PRODUCTS, type ShopCategoryId } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { earlier, serviceOf } from '@/requests';
import { specialistsAt, useGiftCards } from '@/state/huidly';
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
  const tipBy = last && lastService ? specialistsAt(last.location, lastService.category)[0]?.name : undefined;

  return (
    <Screen tabs width="page" gap={26}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1, gap: 8 }}>
          <Txt variant="display" style={wide ? { fontSize: 64, lineHeight: 62 } : undefined}>
            {t('shop.titleReal')}
          </Txt>
          <Txt variant="body" color={theme.c.inkSoft}>
            {t('shop.introReal')}
          </Txt>
        </View>
        {wide || !inCart ? null : <IconButton icon="bag" label={t('shop.cart')} tone="chalk" badge={inCart} onPress={() => router.push('/winkelmand')} />}
      </View>

      {tip && lastService ? (
        <Squish onPress={() => router.push({ pathname: '/product/[id]', params: { id: tip.id } })} scaleTo={0.97}>
          <View style={{ flexDirection: 'row', gap: 14, padding: 14, borderRadius: 26, backgroundColor: theme.c.ink, alignItems: 'center' }}>
            <View style={{ flex: 1, gap: 6 }}>
              {tipBy ? <Sticker label={t('shop.tip', { name: tipBy })} bg={theme.c.bubble} angle={-3} /> : null}
              <Txt variant="title" color="#FFFFFF">
                {t('shop.after', { service: text(lastService.name) })}
              </Txt>
              <Txt variant="small" color="rgba(255,255,255,0.75)">
                {text(tip.name)}
              </Txt>
            </View>
            <PopIn tilt={6}>
              <View
                style={{
                  width: 96,
                  height: 120,
                  borderRadius: 20,
                  overflow: 'hidden',
                  borderWidth: 3,
                  borderColor: '#FFFFFF',
                  transform: [{ rotate: '5deg' }],
                }}
              >
                <Photo photo={tip.photo} style={{ flex: 1 }} />
              </View>
            </PopIn>
          </View>
        </Squish>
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
        <Squish onPress={() => router.push('/cadeaukaart')} scaleTo={0.98} accessibilityLabel={t('shop.giftCta')}>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', gap: 18, padding: 18, borderRadius: 26, backgroundColor: theme.c.blush, overflow: 'hidden' }}
          >
            <View style={{ flex: 1, gap: 8 }}>
              <Txt variant="title">{t('shop.giftTitle')}</Txt>
              <Txt variant="small" color={theme.c.inkSoft}>
                {t('shop.giftBodyReal')}
              </Txt>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Txt variant="smallStrong">{t('shop.giftCta')}</Txt>
                <Icon name="arrow" size={16} strokeWidth={2.2} />
              </View>
            </View>
            <View style={{ width: wide ? 220 : 130 }}>
              <GiftCard amount={50} small={!wide} style={{ transform: [{ rotate: '-6deg' }] }} />
            </View>
          </View>
        </Squish>
      ) : null}

      {filter === 'gift' ? (
        <PopIn key="gift">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 22 }}>
            {cards.map((c) => (
              <Squish
                key={c.id}
                onPress={() => router.push({ pathname: '/cadeaukaart', params: { bedrag: String(c.price) } })}
                scaleTo={0.96}
                accessibilityLabel={t('gift.name', { amount: String(c.price) })}
                style={{ width }}
              >
                <View
                  style={{ height: width * 0.9, borderRadius: 22, backgroundColor: theme.c.chalk, alignItems: 'center', justifyContent: 'center', padding: 14 }}
                >
                  <GiftCard amount={c.value} style={{ width: '100%', transform: [{ rotate: '-4deg' }] }} small={width < 200} />
                </View>
              </Squish>
            ))}
          </View>
        </PopIn>
      ) : (
        <PopIn key={filter} style={{ gap: 14 }}>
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
        </PopIn>
      )}
    </Screen>
  );
}
