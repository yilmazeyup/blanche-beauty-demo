import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { GiftCard } from '@/components/GiftCard';
import { Icon } from '@/components/Icon';
import { Tap } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Footer, Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { SHOP } from '@/data';
import { useI18n } from '@/i18n';
import { cartTotals, shopItem } from '@/shop';
import { useDemo } from '@/state/demo';
import { useTheme } from '@/theme';

export default function CartScreen() {
  const theme = useTheme();
  const { t, tp, text, euro } = useI18n();
  const { cart, setCartQty } = useDemo();
  const totals = cartTotals(cart, 'ship');
  const toFree = Math.max(0, SHOP.freeShippingFrom - totals.subtotal);

  const footer = cart.length ? (
    <Footer>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Txt variant="body" color={theme.c.inkSoft}>
          {t('shop.subtotal')}
        </Txt>
        <Txt variant="price">{euro(totals.subtotal)}</Txt>
      </View>
      <Button label={t('shop.checkout')} kind="ink" iconAfter="arrow" onPress={() => router.push('/afrekenen')} />
    </Footer>
  ) : undefined;

  return (
    <Screen footer={footer} gap={22}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="back" label={t('common.back')} tone="line" onPress={() => (router.canGoBack() ? router.back() : router.replace('/shop'))} />
        <Txt variant="small" color={theme.c.muted}>
          {tp('shop.items', totals.count)}
        </Txt>
      </View>
      <Txt variant="display">{t('shop.cart')}</Txt>
      {cart.length === 0 ? (
        <View style={{ alignItems: 'flex-start', gap: 14, padding: 22, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
          <Icon name="bag" size={30} />
          <Txt variant="title">{t('shop.empty')}</Txt>
          <Button label={t('shop.browse')} kind="ink" size="md" onPress={() => router.navigate('/shop')} />
        </View>
      ) : (
        <>
          {totals.physical ? (
            <View style={{ gap: 10, padding: 16, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
              <Txt variant="smallStrong" color={toFree ? theme.c.ink : theme.c.ok}>
                {toFree ? t('shop.toFree', { amount: euro(toFree) }) : t('shop.freeShipping')}
              </Txt>
              <View style={{ height: 2, backgroundColor: 'rgba(64, 39, 42, 0.14)', overflow: 'hidden' }}>
                <View
                  style={{
                    height: '100%',
                    width: `${Math.min(1, totals.subtotal / SHOP.freeShippingFrom) * 100}%`,
                    backgroundColor: toFree ? theme.c.ink : theme.c.ok,
                  }}
                />
              </View>
            </View>
          ) : null}
          {cart.map((line) => {
            const item = shopItem(line.id);
            if (!item) return null;
            return (
              <View
                key={line.id}
                style={{
                  flexDirection: 'row',
                  gap: 14,
                  alignItems: 'center',
                  paddingVertical: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: theme.c.line,
                }}
              >
                {item.product?.kind === 'giftcard' ? (
                  <View
                    style={{
                      width: 72,
                      height: 90,
                      backgroundColor: theme.c.sand,
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 6,
                    }}
                  >
                    <GiftCard amount={item.price} small style={{ width: '100%' }} />
                  </View>
                ) : (
                  <Photo photo={item.photo} style={{ width: 72, height: 90 }} />
                )}
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt variant="bodyStrong" numberOfLines={2}>
                    {text(item.name)}
                  </Txt>
                  <Txt variant="price" style={{ fontSize: 22, lineHeight: 28 }}>
                    {euro(item.price * line.qty)}
                  </Txt>
                </View>
                <View style={{ alignItems: 'center', gap: 4 }}>
                  <Tap
                    onPress={() => setCartQty(line.id, line.qty + 1)}
                    accessibilityLabel={t('shop.increase')}
                    style={{ width: 40, height: 40, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.lineStrong, backgroundColor: theme.c.field, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Icon name="plus" size={16} />
                  </Tap>
                  <Txt variant="bodyStrong" style={{ fontVariant: ['tabular-nums', 'lining-nums'] }}>
                    {String(line.qty)}
                  </Txt>
                  <Tap
                    onPress={() => setCartQty(line.id, line.qty - 1)}
                    accessibilityLabel={t('shop.decrease')}
                    style={{ width: 40, height: 40, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.lineStrong, backgroundColor: theme.c.field, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Icon name={line.qty === 1 ? 'close' : 'minus'} size={16} />
                  </Tap>
                </View>
              </View>
            );
          })}
        </>
      )}
    </Screen>
  );
}
