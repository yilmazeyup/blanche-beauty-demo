import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api, asApiError, type ApiError, type GiftCardOffer, type GiftRange, type PayHow, type RemoteOrder } from '@/api';
import { Button, IconButton } from '@/components/Button';
import { Choice, PayChoice } from '@/components/Choice';
import { Field, Notice } from '@/components/Field';
import { GiftCard } from '@/components/GiftCard';
import { Icon } from '@/components/Icon';
import { FadeIn, Tap } from '@/components/Motion';
import { Pills } from '@/components/Pills';
import { Footer, Screen } from '@/components/Screen';
import { SignedInAs, SignIn } from '@/components/SignIn';
import { Tag } from '@/components/Tag';
import { TermsLink } from '@/components/TermsLink';
import { Txt } from '@/components/Txt';
import { locationBlanche, type BlancheKey } from '@/data';
import { useI18n } from '@/i18n';
import { goToCheckout } from '@/pay';
import { useAccount } from '@/state/account';
import { loadClubProgram, useClub } from '@/state/club';
import { huidly, useGiftOffer } from '@/state/huidly';
import { loadMine, putOrder } from '@/state/mine';
import { useTheme } from '@/theme';

type Method = 'pickup' | 'post';

/** The pill for an amount of the client's own, next to the studio's cards. */
const OWN = 'own';

/**
 * What the client typed as her own amount: whole euros within the range ("35", "€ 35" and "35,00" are fine), or the
 * text that says what is wrong.
 */
function checkOwn(raw: string, range: GiftRange): { amount: number } | { problem: BlancheKey } {
  const text = raw.trim().replace(/^€\s*/, '');
  if (!text) return { problem: 'gift.ownEmpty' };
  const m = /^(\d+)(?:[.,](\d*))?$/.exec(text);
  if (!m) return { problem: 'gift.ownDigits' };
  if (/[1-9]/.test(m[2] ?? '')) return { problem: 'gift.ownWhole' };
  const amount = Number(m[1]);
  if (amount < range.min) return { problem: 'gift.ownMin' };
  if (amount > range.max) return { problem: 'gift.ownMax' };
  return { amount };
}

/**
 * Cadeaubon: one of the studio's amounts or one of her own (whole euros, € 10 to € 150 as Huidly says), how many, for
 * whom and a message; picked up at the studio in Nijmegen (paid there) or sent by post for Huidly's delivery fee (the
 * studio sends a payment request first); or, once the studio has that on (Huidly since 26 Dec 2026), paid online right
 * away, and then she gets the code by e-mail at once. The order goes to Huidly (POST /orders, an amount of her own as
 * `cadeaubon-<euros>`), where the studio's own admin sees it. As on the website's gift card page; `?bedrag=35` opens with
 * that amount.
 */
export default function GiftCardScreen() {
  const theme = useTheme();
  const { t, huidlyText, euro } = useI18n();
  const params = useLocalSearchParams<{ bedrag?: string }>();
  const { me } = useAccount();
  const { cards, range } = useGiftOffer();
  const asked = Number(params.bedrag);
  const askedOwn = Number.isInteger(asked) && !cards.some((c) => c.price === asked) && asked >= range.min && asked <= range.max;
  const [choice, setChoice] = useState<string | null>(null);
  const [own, setOwn] = useState(() => (askedOwn ? String(asked) : ''));
  const picked = choice ?? (askedOwn ? OWN : null);
  const isOwn = picked === OWN;
  const fixed = cards.find((c) => c.id === picked) ?? cards.find((c) => c.price === asked) ?? cards[1] ?? cards[0];
  const check = checkOwn(own, range);
  /** What is ordered: one of the studio's cards, or her own amount once it is a whole amount within the range. */
  const card: GiftCardOffer | null = !isOwn ? fixed : 'amount' in check ? { id: `cadeaubon-${check.amount}`, price: check.amount, value: check.amount } : null;
  const limits = { min: euro(range.min), max: euro(range.max) };
  const ownProblem = isOwn && 'problem' in check ? t(check.problem, limits) : null;
  const [qty, setQty] = useState(1);
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const delivery = huidly.delivery;
  const [method, setMethod] = useState<Method>('pickup');
  const [address, setAddress] = useState({ name: '', street: '', postcode: '', city: '', country: 'NL' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | { code: string } | null>(null);
  const [done, setDone] = useState<{ order: RemoteOrder; card: GiftCardOffer } | null>(null);
  const studio = locationBlanche('nijmegen');
  // Paying online once the studio has it on; until then every order is paid in the studio or by its payment request.
  const club = useClub();
  const [how, setHow] = useState<PayHow>('online');
  const online = !!club.offer?.online;
  const pay = online ? how : 'studio';

  // The name on the parcel starts as the client's own.
  useEffect(() => {
    if (me?.name) setAddress((a) => (a.name ? a : { ...a, name: me.name }));
  }, [me?.name]);

  const fee = method === 'post' ? (delivery?.fee ?? 0) : 0;
  const total = card ? Math.round((card.price * qty + fee) * 100) / 100 : null;
  const addressOk = method !== 'post' || (['name', 'street', 'postcode', 'city'] as const).every((k) => address[k].trim().length > 1);
  const ready = Boolean(me && card && addressOk && !busy);
  const nameOf = (c: GiftCardOffer) => huidlyText(c.name, t('gift.name', { amount: euro(c.price) }));
  const countries = (delivery?.countries?.length ? delivery.countries : ['NL', 'BE']).filter((c) => c === 'NL' || c === 'BE');

  const order = async () => {
    if (!me || !card) return;
    if (!addressOk) return setError({ code: 'address-invalid' });
    setBusy(true);
    setError(null);
    try {
      const request = {
        items: [],
        giftCards: [{ id: card.id, qty, ...(to.trim() ? { to: to.trim() } : {}), ...(message.trim() ? { message: message.trim() } : {}) }],
        delivery:
          method === 'post'
            ? {
                method: 'post' as const,
                address: {
                  name: address.name.trim(),
                  street: address.street.trim(),
                  postcode: address.postcode.trim(),
                  city: address.city.trim(),
                  country: address.country,
                },
              }
            : { method: 'pickup' as const, location: 'nijmegen' },
      };
      const r = await api.placeOrder(request, pay);
      if (r?.order) putOrder(me.id, r.order);
      void loadMine(me.id, true);
      if (goToCheckout(r, true)) return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setDone({ order: r?.order ?? { id: 'new', status: 'new' }, card });
    } catch (e) {
      const err = asApiError(e);
      setError(err);
      // Paying online was just switched off: the form shows how it goes now.
      if (err.code === 'payment-off') void Promise.all([loadClubProgram(true), club.reload()]);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const number = done.order.number ?? '';
    return (
      <View style={{ flex: 1 }}>
        <Screen gap={22} enter={false}>
          <FadeIn delay={80}>
            <View style={{ alignItems: 'center', gap: 10, paddingTop: 20 }}>
              <Tag label={t('order.number', { number })} bg={theme.c.okSoft} color={theme.c.ok} icon="check" style={{ alignSelf: 'center' }} />
              <Txt variant="mega" align="center">
                {t('gift.doneTitle')}
              </Txt>
              <Txt variant="body" align="center" color={theme.c.inkSoft}>
                {/* Paid without a payment page: only for the app stores' reviewer. */}
                {done.order.payment?.status === 'paid'
                  ? t('paid.orderText')
                  : done.order.delivery?.method === 'post' || method === 'post'
                    ? t('gift.donePost', { n: number })
                    : t('gift.donePickup', { n: number })}
              </Txt>
            </View>
          </FadeIn>
          <FadeIn delay={200} style={{ alignItems: 'center', paddingVertical: 10 }}>
            <GiftCard amount={done.card.value} style={{ width: 280 }} />
          </FadeIn>
          <FadeIn delay={300}>
            <View style={{ gap: 10, padding: 18, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Txt variant="body" style={{ flex: 1 }}>{`${qty}× ${nameOf(done.card)}`}</Txt>
                <Txt variant="bodyStrong">{euro(done.card.price * qty)}</Txt>
              </View>
              {done.order.shipping || fee ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Txt variant="body" color={theme.c.inkSoft}>
                    {t('shop.shipping')}
                  </Txt>
                  <Txt variant="body">{euro(done.order.shipping ?? fee)}</Txt>
                </View>
              ) : null}
              <View style={{ height: 1, backgroundColor: theme.c.lineStrong }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt variant="bodyStrong">{t('shop.total')}</Txt>
                <Txt variant="price">{euro(done.order.total ?? done.card.price * qty + fee)}</Txt>
              </View>
            </View>
          </FadeIn>
          <FadeIn delay={420} style={{ gap: 10 }}>
            <Button label={t('gift.mine')} kind="ink" icon="user" onPress={() => router.navigate('/mijn')} />
            <Button label={t('order.more')} kind="outline" onPress={() => router.dismissTo('/shop')} />
          </FadeIn>
        </Screen>
      </View>
    );
  }

  const footer = (
    <Footer>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
          {card ? `${qty}× ${nameOf(card)}` : t('gift.own')}
        </Txt>
        <Txt variant="price">{total === null ? '–' : euro(total)}</Txt>
      </View>
      {error ? <Notice error={error} /> : null}
      <Button label={pay === 'online' && total !== null ? t('pay.nowFor', { p: euro(total) }) : t('gift.order')} disabled={!ready} onPress={order} />
      <Txt variant="caption" color={ownProblem ? theme.c.error : theme.c.muted} align="center">
        {ownProblem ?? t(pay === 'online' ? (method === 'post' ? 'gift.notePost' : 'gift.notePickup') : method === 'post' ? 'gift.payRequest' : 'gift.payAtPickup')}
      </Txt>
      <TermsLink text={t('gift.withdraw')} />
    </Footer>
  );

  const stepper = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        borderRadius: theme.r,
        borderWidth: 1,
        borderColor: theme.c.lineStrong,
        backgroundColor: theme.c.field,
      }}
    >
      <Tap
        onPress={() => setQty((q) => Math.max(1, q - 1))}
        accessibilityLabel={t('shop.decrease')}
        style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="minus" size={18} />
      </Tap>
      <Txt variant="bodyStrong" style={{ width: 32, textAlign: 'center', fontVariant: ['tabular-nums', 'lining-nums'] }}>
        {String(qty)}
      </Txt>
      <Tap
        onPress={() => setQty((q) => Math.min(10, q + 1))}
        accessibilityLabel={t('shop.increase')}
        style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="plus" size={18} />
      </Tap>
    </View>
  );

  return (
    <Screen footer={footer} gap={26}>
      <IconButton icon="back" label={t('common.back')} tone="line" onPress={() => (router.canGoBack() ? router.back() : router.replace('/shop'))} />
      <View style={{ gap: 10 }}>
        <Txt variant="display">{t('gift.title')}</Txt>
        <Txt variant="body" color={theme.c.inkSoft}>
          {t('gift.intro')}
        </Txt>
      </View>

      <View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
        <FadeIn key={isOwn ? OWN : fixed.id} rise={6}>
          <GiftCard amount={card?.value ?? null} style={{ width: 260 }} />
        </FadeIn>
        {to.trim() ? (
          <Txt variant="title" style={{ marginTop: 18, fontFamily: theme.f.italic, fontSize: 24, lineHeight: 30 }}>
            {t('gift.forName', { n: to.trim() })}
          </Txt>
        ) : null}
      </View>

      <View style={{ gap: 12 }}>
        <Txt variant="title">{t('gift.amount')}</Txt>
        <Pills
          label={t('gift.amount')}
          value={isOwn ? OWN : fixed.id}
          onChange={setChoice}
          wrap
          options={[...cards.map((c) => ({ value: c.id, label: euro(c.price) })), { value: OWN, label: t('gift.own') }]}
        />
        {isOwn ? (
          <FadeIn style={{ gap: 8 }}>
            <Field
              label={t('gift.ownLabel')}
              value={own}
              onChangeText={(v) => setOwn(v.slice(0, 8))}
              inputMode="numeric"
              autoComplete="off"
              autoFocus={!own}
              ltr
            />
            {own.trim() && ownProblem ? (
              <Notice text={ownProblem} />
            ) : (
              <Txt variant="small" color={theme.c.muted}>
                {t('gift.ownRange', limits)}
              </Txt>
            )}
          </FadeIn>
        ) : null}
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
        {/* With paying online the way to pay is a choice of its own, below. */}
        <Choice
          on={method === 'pickup'}
          icon="store"
          title={t('gift.pickup')}
          note={online ? `${studio.address}, ${studio.city}` : t('gift.pickupNote', { address: `${studio.address}, ${studio.city}` })}
          onPress={() => setMethod('pickup')}
        />
        {delivery ? (
          <Choice
            on={method === 'post'}
            icon="truck"
            title={t('gift.post')}
            note={online ? euro(delivery.fee) : t('gift.postNote', { fee: euro(delivery.fee) })}
            onPress={() => setMethod('post')}
          />
        ) : null}
        {method === 'post' ? (
          <FadeIn style={{ gap: 12, paddingTop: 6 }}>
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
          </FadeIn>
        ) : null}
      </View>

      {online ? (
        <View style={{ gap: 10 }}>
          <Txt variant="title">{t('pay.how')}</Txt>
          <PayChoice value={how} onChange={setHow} studio={t(method === 'post' ? 'pay.request' : 'pay.pickup')} trial={club.offer?.trial} />
        </View>
      ) : null}

      <View style={{ gap: 12 }}>
        <Txt variant="title">{t('book.you')}</Txt>
        {me ? (
          <SignedInAs me={me} />
        ) : (
          <View style={{ padding: 20, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
            <SignIn intro={t('gift.signIn')} />
          </View>
        )}
      </View>
    </Screen>
  );
}
