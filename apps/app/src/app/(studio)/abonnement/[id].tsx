import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View, type ScrollViewInstance } from 'react-native';

import { api, asApiError, dayOf, type ApiError, type ClubSub, type SubPlan } from '@/api';
import { Button, IconButton } from '@/components/Button';
import { TickLine } from '@/components/Choice';
import { Notice } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { FadeIn } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Footer, Screen } from '@/components/Screen';
import { SignedInAs, SignIn } from '@/components/SignIn';
import { Tag } from '@/components/Tag';
import { TermsLink } from '@/components/TermsLink';
import { Txt } from '@/components/Txt';
import { PLANS_TEXT } from '@/data';
import { useI18n } from '@/i18n';
import { goToCheckout } from '@/pay';
import { serviceOf } from '@/requests';
import { useAccount } from '@/state/account';
import { loadClubProgram, patchClubCard, useClub } from '@/state/club';
import { hasPlan, inMonths, isCombi, useSubWords } from '@/subs';
import { useTheme } from '@/theme';

/** Back to the screen before this one, or to the menu when she came in by a link. */
const leave = () => (router.canGoBack() ? router.back() : router.replace('/boeken'));

/**
 * Taking one of the studio's subscriptions (Huidly since 26 Dec 2026): what she gets and how often, what she pays today
 * and when next, what happens when she skips one and how she stops; who she is; one box for the terms and the
 * collection; then Stripe's page. While the studio cannot collect yet she signs up here and pays in the studio. The same
 * steps and words as on the website's prices page (site/website/js/plans.js).
 */
export default function SubscriptionScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const club = useClub();
  const [done, setDone] = useState<ClubSub | null>(null);
  const plan = club.offer?.subs?.plans.find((p) => p.id === id) ?? null;
  if (done) return <Done sub={done} />;
  if (plan) return <Take key={plan.id} plan={plan} onDone={setDone} />;
  if (club.known && !club.loading) return <Redirect href="/boeken" />;
  return (
    <Screen>
      <Txt variant="body" color={theme.c.muted}>
        {t('common.loading')}
      </Txt>
    </Screen>
  );
}

function Take({ plan, onDone }: { plan: SubPlan; onDone: (sub: ClubSub) => void }) {
  const theme = useTheme();
  const { t, text, euro, huidlyText, dayFull } = useI18n();
  const words = useSubWords();
  const { me } = useAccount();
  const club = useClub();
  const how = club.offer!.subs!;
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | { code: string } | null>(null);
  const page = useRef<ScrollViewInstance>(null);

  const mine = hasPlan(club.card?.subs, plan.id);
  const online = how.pay === 'online';
  const price = euro(plan.price);
  const every = words.every(plan.every);
  const min = plan.min > 1 ? plan.min * plan.every : 0;
  const photos = plan.treatments.map(serviceOf).filter((s) => s !== undefined);
  const lines = [
    `${words.gives(plan.every, plan.treatments)}.`,
    online ? t('sub.today', { p: price, e: every, d: dayFull(dayOf(inMonths(plan.every))) }) : t('sub.todayStudio', { p: price, e: every }),
    how.carry > 0 ? t('sub.carry', { m: words.months(how.carry * plan.every) }) : t('sub.carryNone'),
    min ? t('sub.stopMin', { m: words.months(min) }) : t('sub.stopAny'),
  ];

  const take = async () => {
    if (!me) return;
    if (!agree) {
      // The box is the last thing on the page, below the button's edge when she did not scroll: the page goes there.
      setTimeout(() => page.current?.scrollToEnd({ animated: true }), 60);
      return setError({ code: 'agree-missing' });
    }
    setBusy(true);
    setError(null);
    try {
      const r = await api.takeSub(plan.id, how.pay);
      patchClubCard(me.id, (c) => ({ ...c, subs: [r.sub, ...(c.subs ?? []).filter((s) => s.id !== r.sub.id)] }));
      // To Stripe's page: the button stays as it is until this screen is gone.
      if (goToCheckout(r, true)) return;
      void club.reload();
      onDone(r.sub);
    } catch (e) {
      const err = asApiError(e);
      setError(err);
      setBusy(false);
      // The studio just changed how it is paid or what it sells: what is on this screen is asked for again.
      if (err.code === 'payment-changed' || err.code === 'subs-off' || err.code === 'plan-unknown') void Promise.all([loadClubProgram(true), club.reload()]);
      if (err.code === 'sub-exists') void club.reload();
    }
  };

  const footer = mine ? (
    <Footer>
      <Txt variant="small" align="center">
        {t('sub.have')}
      </Txt>
      <Button label={t('sub.toMine')} kind="ink" onPress={() => router.dismissTo('/mijn')} />
    </Footer>
  ) : (
    <Footer>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <Txt variant="bodyStrong" numberOfLines={2} style={{ flex: 1 }}>
          {huidlyText(plan.name)}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <Txt variant="price">{price}</Txt>
          <Txt variant="small" color={theme.c.muted}>
            {words.per(plan.every)}
          </Txt>
        </View>
      </View>
      {error ? <Notice error={error} /> : null}
      <Button label={online ? t('pay.nowFor', { p: price }) : t('sub.apply')} disabled={!me || busy} onPress={() => void take()} />
      {online ? (
        <Txt variant="caption" color={theme.c.muted} align="center">
          {t('pay.via')}
        </Txt>
      ) : null}
    </Footer>
  );

  return (
    <Screen footer={footer} gap={26} scroll={page}>
      <IconButton icon="back" label={t('common.back')} tone="line" onPress={leave} />
      <View style={{ gap: 10 }}>
        <Tag label={text(isCombi(plan) ? PLANS_TEXT.combi : PLANS_TEXT.single)} caps outline color={theme.c.muted} />
        <Txt variant="display">{huidlyText(plan.name)}</Txt>
        {plan.text ? (
          <Txt variant="body" color={theme.c.inkSoft}>
            {huidlyText(plan.text)}
          </Txt>
        ) : null}
      </View>

      {photos.length ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {photos.map((s) => (
            <Photo key={s.id} photo={s.photo} style={{ flex: 1, height: photos.length > 1 ? 210 : 240 }} />
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, padding: 18, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
        <Txt variant="display">{price}</Txt>
        <Txt variant="body" color={theme.c.inkSoft} style={{ flexGrow: 1 }}>
          {words.per(plan.every)}
        </Txt>
        {plan.was && plan.was > plan.price ? (
          <Txt variant="small" color={theme.c.muted}>
            {text(PLANS_TEXT.usually).replace('{p}', euro(plan.was))}
          </Txt>
        ) : null}
      </View>

      <View style={{ gap: 14 }}>
        <Txt variant="title">{t('sub.gives')}</Txt>
        {lines.map((line) => (
          <View key={line} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <View style={{ paddingTop: 3 }}>
              <Icon name="check" size={18} color={theme.c.ink} strokeWidth={1.8} />
            </View>
            <Txt variant="body" color={theme.c.inkSoft} style={{ flex: 1 }}>
              {line}
            </Txt>
          </View>
        ))}
      </View>

      {mine ? null : (
        <View style={{ gap: 14 }}>
          <Txt variant="title">{t('book.you')}</Txt>
          {me ? (
            <>
              <SignedInAs me={me} />
              <TickLine
                on={agree}
                onChange={(on) => {
                  setAgree(on);
                  setError(null);
                }}
                label={online ? t('sub.agree', { e: every, p: price, t: t('sub.terms') }) : t('sub.agreeStudio', { t: t('sub.terms') })}
              />
              <TermsLink anchor="subs" start />
              {club.offer?.trial ? (
                <Txt variant="caption" color={theme.c.muted}>
                  {t('pay.trial')}
                </Txt>
              ) : null}
            </>
          ) : (
            <View style={{ padding: 20, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
              <SignIn intro={t('sub.signIn')} />
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}

/** Signed up, to be paid in the studio; or, for the app stores' reviewer, running at once. */
function Done({ sub }: { sub: ClubSub }) {
  const theme = useTheme();
  const { t, euro, huidlyText } = useI18n();
  const words = useSubWords();
  const runs = sub.status === 'active';
  const first = sub.treatments.map(serviceOf).find((s) => s !== undefined);
  return (
    <Screen gap={22} enter={false}>
      <FadeIn delay={80}>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 20 }}>
          <Tag label={sub.number} bg={theme.c.okSoft} color={theme.c.ok} icon="check" style={{ alignSelf: 'center' }} />
          <Txt variant="mega" align="center">
            {runs ? t('paid.sub') : t('sub.appliedTitle')}
          </Txt>
          <Txt variant="body" align="center" color={theme.c.inkSoft}>
            {runs ? t('paid.subText') : t('sub.appliedText')}
          </Txt>
        </View>
      </FadeIn>
      <FadeIn delay={200}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, padding: 18, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
          <Txt variant="bodyStrong" style={{ flex: 1 }}>
            {huidlyText(sub.name)}
          </Txt>
          <Txt variant="price">{euro(sub.price)}</Txt>
          <Txt variant="small" color={theme.c.muted}>
            {words.per(sub.every)}
          </Txt>
        </View>
      </FadeIn>
      <FadeIn delay={320} style={{ gap: 10 }}>
        {runs && first ? (
          <Button label={t('sub.bookWith')} onPress={() => router.replace({ pathname: '/afspraak/[serviceId]', params: { serviceId: first.id, abonnement: sub.id } })} />
        ) : null}
        <Button label={t('sub.toMine')} kind="ink" icon="user" onPress={() => router.dismissTo('/mijn')} />
        <Button label={t('confirm.home')} kind="outline" onPress={() => router.dismissTo('/')} />
      </FadeIn>
    </Screen>
  );
}
