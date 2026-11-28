import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api, asApiError, type ApiError, type RemoteOrder } from '@/api';
import { Button, IconButton } from '@/components/Button';
import { Confetti } from '@/components/Confetti';
import { Field, Notice } from '@/components/Field';
import { GiftCard } from '@/components/GiftCard';
import { Icon, type IconName } from '@/components/Icon';
import { PopIn, Squish } from '@/components/Motion';
import { Pills } from '@/components/Pills';
import { Footer, Screen } from '@/components/Screen';
import { SignedInAs, SignIn } from '@/components/SignIn';
import { Tag } from '@/components/Sticker';
import { Txt } from '@/components/Txt';
import { locationBlanche } from '@/data';
import { useI18n } from '@/i18n';
import { useAccount } from '@/state/account';
import { huidly, useGiftCards } from '@/state/huidly';
import { loadMine, putOrder } from '@/state/mine';
import { useTheme } from '@/theme';

type Method = 'pickup' | 'post';

/**
 * Cadeaubon: an amount, how many, for whom and a message; picked up at the studio in Nijmegen (paid there) or sent by
 * post for Huidly's delivery fee (the studio sends a payment request first). The order goes to Huidly (POST /orders),
 * where the studio's own admin sees it. As on the website's gift card page.
 */
export default function GiftCardScreen() {
  const theme = useTheme();
  const { t, huidlyText, euro } = useI18n();
  const params = useLocalSearchParams<{ bedrag?: string }>();
  const { me } = useAccount();
  const cards = useGiftCards();
  const [cardId, setCardId] = useState<string | null>(null);
  const card = cards.find((c) => c.id === cardId) ?? cards.find((c) => c.price === Number(params.bedrag)) ?? cards[1] ?? cards[0];
  const [qty, setQty] = useState(1);
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const delivery = huidly.delivery;
  const [method, setMethod] = useState<Method>('pickup');
  const [address, setAddress] = useState({ name: '', street: '', postcode: '', city: '', country: 'NL' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | { code: string } | null>(null);
  const [done, setDone] = useState<RemoteOrder | null>(null);
  const studio = locationBlanche('nijmegen');

  // The name on the parcel starts as the client's own.
  useEffect(() => {
    if (me?.name) setAddress((a) => (a.name ? a : { ...a, name: me.name }));
  }, [me?.name]);

  const fee = method === 'post' ? (delivery?.fee ?? 0) : 0;
  const total = Math.round((card.price * qty + fee) * 100) / 100;
  const addressOk = method !== 'post' || (['name', 'street', 'postcode', 'city'] as const).every((k) => address[k].trim().length > 1);
  const ready = Boolean(me && addressOk && !busy);
  const countries = (delivery?.countries?.length ? delivery.countries : ['NL', 'BE']).filter((c) => c === 'NL' || c === 'BE');

  const order = async () => {
    if (!me) return;
    if (!addressOk) return setError({ code: 'address-invalid' });
    setBusy(true);
    setError(null);
    try {
      const r = await api.placeOrder({
        items: [],
        giftCards: [{ id: card.id, qty, ...(to.trim() ? { to: to.trim() } : {}), ...(message.trim() ? { message: message.trim() } : {}) }],
        delivery:
          method === 'post'
            ? {
                method: 'post',
                address: {
                  name: address.name.trim(),
                  street: address.street.trim(),
                  postcode: address.postcode.trim(),
                  city: address.city.trim(),
                  country: address.country,
                },
              }
            : { method: 'pickup', location: 'nijmegen' },
        channel: 'app',
      });
      if (r?.order) putOrder(me.id, r.order);
      void loadMine(me.id, true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setDone(r?.order ?? { id: 'new', status: 'new' });
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const number = done.number ?? '';
    return (
      <View style={{ flex: 1 }}>
        <Screen gap={22} enter={false}>
          <PopIn delay={80}>
            <View style={{ alignItems: 'center', gap: 10, paddingTop: 20 }}>
              <Tag label={t('order.number', { number })} bg={theme.c.mintSoft} color={theme.c.mint} icon="check" style={{ alignSelf: 'center' }} />
              <Txt variant="mega" align="center">
                {t('gift.doneTitle')}
              </Txt>
              <Txt variant="body" align="center" color={theme.c.inkSoft}>
                {done.delivery?.method === 'post' || method === 'post' ? t('gift.donePost', { n: number }) : t('gift.donePickup', { n: number })}
              </Txt>
            </View>
          </PopIn>
          <PopIn delay={220} tilt={-6} from={0.8} style={{ alignItems: 'center', paddingVertical: 10 }}>
            <GiftCard amount={card.value} style={{ width: 280, transform: [{ rotate: '-5deg' }] }} />
          </PopIn>
          <PopIn delay={320}>
            <View style={{ gap: 10, padding: 18, borderRadius: 24, backgroundColor: theme.c.chalk }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Txt variant="body" style={{ flex: 1 }}>{`${qty}× ${huidlyText(card.name, t('gift.name', { amount: euro(card.price) }))}`}</Txt>
                <Txt variant="bodyStrong">{euro(card.price * qty)}</Txt>
              </View>
              {done.shipping || fee ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Txt variant="body" color={theme.c.inkSoft}>
                    {t('shop.shipping')}
                  </Txt>
                  <Txt variant="body">{euro(done.shipping ?? fee)}</Txt>
                </View>
              ) : null}
              <View style={{ height: 1, backgroundColor: theme.c.lineStrong }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt variant="bodyStrong">{t('shop.total')}</Txt>
                <Txt variant="price">{euro(done.total ?? total)}</Txt>
              </View>
            </View>
          </PopIn>
          <PopIn delay={420} style={{ gap: 10 }}>
            <Button label={t('gift.mine')} kind="ink" icon="user" onPress={() => router.navigate('/mijn')} />
            <Button label={t('order.more')} kind="outline" onPress={() => router.dismissTo('/shop')} />
          </PopIn>
        </Screen>
        <Confetti count={26} />
      </View>
    );
  }

  const option = (value: Method, icon: IconName, title: string, note: string) => {
    const on = method === value;
    return (
      <Squish
        key={value}
        onPress={() => setMethod(value)}
        scaleTo={0.97}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        style={{
          flexDirection: 'row',
          gap: 14,
          alignItems: 'center',
          padding: 16,
          borderRadius: 22,
          borderWidth: 2,
          borderColor: on ? theme.c.ink : theme.c.line,
          backgroundColor: on ? theme.c.chalk : '#FFFFFF',
        }}
      >
        <Icon name={icon} size={22} />
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong">{title}</Txt>
          <Txt variant="small" color={theme.c.muted}>
            {note}
          </Txt>
        </View>
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 8,
            borderWidth: 2,
            borderColor: on ? theme.c.ink : theme.c.lineStrong,
            backgroundColor: on ? theme.c.ink : '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {on ? <Icon name="check" size={14} color="#FFFFFF" strokeWidth={3} /> : null}
        </View>
      </Squish>
    );
  };

  const footer = (
    <Footer>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
          {`${qty}× ${huidlyText(card.name, t('gift.name', { amount: euro(card.price) }))}`}
        </Txt>
        <Txt variant="price">{euro(total)}</Txt>
      </View>
      {error ? <Notice error={error} /> : null}
      <Button label={t('gift.order')} icon="gift" disabled={!ready} onPress={order} />
      <Txt variant="caption" color={theme.c.muted} align="center">
        {method === 'post' ? t('gift.payRequest') : t('gift.payAtPickup')}
      </Txt>
    </Footer>
  );

  const stepper = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        borderRadius: theme.r.pill,
        backgroundColor: theme.c.chalk,
        padding: 4,
      }}
    >
      <Squish
        onPress={() => setQty((q) => Math.max(1, q - 1))}
        scaleTo={0.85}
        accessibilityLabel={t('shop.decrease')}
        style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}
      >
        <Icon name="minus" size={18} strokeWidth={2.4} />
      </Squish>
      <Txt variant="bodyStrong" style={{ width: 32, textAlign: 'center' }}>
        {String(qty)}
      </Txt>
      <Squish
        onPress={() => setQty((q) => Math.min(10, q + 1))}
        scaleTo={0.85}
        accessibilityLabel={t('shop.increase')}
        style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}
      >
        <Icon name="plus" size={18} strokeWidth={2.4} />
      </Squish>
    </View>
  );

  return (
    <Screen footer={footer} gap={26}>
      <IconButton icon="back" label={t('common.back')} tone="chalk" onPress={() => (router.canGoBack() ? router.back() : router.replace('/shop'))} />
      <View style={{ gap: 10 }}>
        <Txt variant="display">{t('gift.title')}</Txt>
        <Txt variant="body" color={theme.c.inkSoft}>
          {t('gift.intro')}
        </Txt>
      </View>

      <View style={{ alignItems: 'center', paddingVertical: 26, borderRadius: theme.r.card, backgroundColor: theme.c.blush }}>
        <PopIn key={card.id} tilt={-6} from={0.9}>
          <GiftCard amount={card.value} style={{ width: 260, transform: [{ rotate: '-5deg' }] }} />
        </PopIn>
        {to.trim() ? (
          <Txt variant="title" style={{ marginTop: 18, fontSize: 24, lineHeight: 26 }}>
            {t('gift.forName', { n: to.trim() })}
          </Txt>
        ) : null}
      </View>

      <View style={{ gap: 12 }}>
        <Txt variant="title">{t('gift.amount')}</Txt>
        <Pills label={t('gift.amount')} value={card.id} onChange={setCardId} options={cards.map((c) => ({ value: c.id, label: euro(c.price) }))} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Txt variant="bodyStrong">{t('gift.qty')}</Txt>
          {stepper}
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Txt variant="title">{t('gift.for')}</Txt>
        <Field label={t('gift.to')} hint={t('account.optional')} value={to} onChangeText={(v) => setTo(v.slice(0, 60))} autoComplete="off" />
        <Field label={t('gift.message')} hint={t('account.optional')} value={message} onChangeText={(v) => setMessage(v.slice(0, 300))} multiline />
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="title">{t('gift.how')}</Txt>
        {option('pickup', 'store', t('gift.pickup'), t('gift.pickupNote', { address: `${studio.address}, ${studio.city}` }))}
        {delivery ? option('post', 'truck', t('gift.post'), t('gift.postNote', { fee: euro(delivery.fee) })) : null}
        {method === 'post' ? (
          <PopIn style={{ gap: 12, paddingTop: 6 }}>
            <Txt variant="tag" color={theme.c.muted}>
              {t('gift.address')}
            </Txt>
            <Field label={t('account.name')} value={address.name} onChangeText={(name) => setAddress((a) => ({ ...a, name }))} autoComplete="name" />
            <Field
              label={t('gift.street')}
              value={address.street}
              onChangeText={(street) => setAddress((a) => ({ ...a, street }))}
              autoComplete="street-address"
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label={t('gift.postcode')}
                  value={address.postcode}
                  onChangeText={(postcode) => setAddress((a) => ({ ...a, postcode }))}
                  autoComplete="postal-code"
                  autoCapitalize="characters"
                  ltr
                />
              </View>
              <View style={{ flex: 1.4 }}>
                <Field label={t('gift.city')} value={address.city} onChangeText={(city) => setAddress((a) => ({ ...a, city }))} />
              </View>
            </View>
            {countries.length > 1 ? (
              <View style={{ gap: 7 }}>
                <Txt variant="smallStrong">{t('gift.country')}</Txt>
                <Pills
                  label={t('gift.country')}
                  value={address.country}
                  onChange={(country) => setAddress((a) => ({ ...a, country }))}
                  options={countries.map((c) => ({ value: c, label: c === 'BE' ? t('gift.countryBE') : t('gift.countryNL') }))}
                />
              </View>
            ) : null}
          </PopIn>
        ) : null}
      </View>

      <View style={{ gap: 12 }}>
        <Txt variant="title">{t('book.you')}</Txt>
        {me ? (
          <SignedInAs me={me} />
        ) : (
          <View style={{ padding: 18, borderRadius: theme.r.card, backgroundColor: '#FFFFFF', boxShadow: theme.shadow.card }}>
            <SignIn intro={t('gift.signIn')} />
          </View>
        )}
      </View>
    </Screen>
  );
}
