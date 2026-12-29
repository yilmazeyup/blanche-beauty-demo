import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';

import { api, asApiError, type Payment } from '@/api';
import { Button } from '@/components/Button';
import { FadeIn } from '@/components/Motion';
import { Screen } from '@/components/Screen';
import { Tag } from '@/components/Tag';
import { Txt } from '@/components/Txt';
import { useI18n } from '@/i18n';
import { checkoutOpen, closeCheckout, forgetPayment, hasCheckout, openCheckout } from '@/pay';
import { serviceOf } from '@/requests';
import { useAccount } from '@/state/account';
import { loadClubCard, useClub } from '@/state/club';
import { loadMine } from '@/state/mine';
import { useTheme } from '@/theme';

type Look = { state: 'looking' | 'open' | 'unknown' | 'decided'; payment: Payment | null };

/**
 * How a payment stands, asked of Huidly until it is decided: often at first, then now and then for five minutes, and from
 * the start again when the app comes back to the front (from her bank) or Stripe's page is closed. One that stays open
 * for a while says that nothing was paid (at once when she left Stripe's page herself, `wentBack`); it goes on asking,
 * for a bank that takes its time.
 */
function usePayment(id: string, wentBack: boolean): Look & { again: () => void } {
  const [look, setLook] = useState<Look>({ state: id ? 'looking' : 'unknown', payment: null });
  const [round, setRound] = useState(0);
  const decided = useRef(false);

  useEffect(() => {
    if (!id || decided.current) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let began = Date.now();
    let gap = 1000;
    setLook((l) => ({ ...l, state: 'looking' }));
    const ask = async () => {
      // While Stripe's page is over the app she is still paying: the time to wait starts when it is closed.
      if (checkoutOpen()) began = Date.now();
      const passed = Date.now() - began;
      try {
        const payment = (await api.payment(id))?.payment ?? null;
        if (!live) return;
        const open = payment?.status === 'open';
        if (payment && !open && payment.status !== 'pending') {
          decided.current = true;
          setLook({ state: 'decided', payment });
          closeCheckout();
          return;
        }
        const wait = !open ? 4000 : wentBack ? 0 : 7000;
        setLook((l) => ({ state: l.state === 'looking' && passed >= wait ? 'open' : l.state, payment }));
      } catch (e) {
        if (!live) return;
        const gone = asApiError(e).status === 404;
        if (gone || passed > 15_000) setLook((l) => (gone || l.state === 'looking' ? { ...l, state: 'unknown' } : l));
        if (gone) return;
      }
      if (passed > 5 * 60_000) return;
      timer = setTimeout(() => void ask(), gap);
      gap = Math.min(8000, gap * 1.35);
    };
    void ask();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [id, round, wentBack]);

  const again = useCallback(() => setRound((r) => r + 1), []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') again();
    });
    return () => sub.remove();
  }, [again]);

  return { ...look, again };
}

/**
 * Betaald: how a payment went (Huidly since 26 Dec 2026). The app opens this screen with Stripe's page over it (`open`),
 * and it is where the website's /betaald/ brings her back to from her bank (myblanche://betaald?b=<payment>, pay.ts). It
 * says what she has now and where to go on; what was not paid she can try again. `terug`: she went back from Stripe's
 * page without paying.
 */
export default function PaidScreen() {
  const theme = useTheme();
  const { t, euro } = useI18n();
  const params = useLocalSearchParams<{ b?: string; open?: string; terug?: string }>();
  const id = typeof params.b === 'string' ? params.b : '';
  const { me } = useAccount();
  const club = useClub();
  const wentBack = params.terug === '1';
  const { state, payment, again } = usePayment(id, wentBack);
  const owner = me?.id ?? null;
  const paid = payment?.status === 'paid';

  // Stripe's page over this screen; closing it (or, on Android, coming back to the app) asks how it went.
  const pay = useCallback(() => {
    if (wentBack) router.setParams({ terug: undefined });
    void openCheckout(id).then(again);
  }, [id, again, wentBack]);
  // Back from Stripe's page by the website's /betaald/, which is still open in the sheet over this screen.
  useEffect(() => {
    if (wentBack) closeCheckout();
  }, [wentBack]);
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || params.open !== '1' || !hasCheckout(id)) return;
    opened.current = true;
    pay();
  }, [id, params.open, pay]);

  // Once she saw how it went, or left this screen, the app's next start is an ordinary one (pay.ts).
  useEffect(() => {
    if (state !== 'decided') return;
    const seen = () => AppState.currentState === 'active' && forgetPayment(id);
    seen();
    const sub = AppState.addEventListener('change', seen);
    return () => sub.remove();
  }, [state, id]);
  useEffect(() => () => forgetPayment(id), [id]);

  // Decided: what she has (a subscription, a pass, an order with its codes) is asked for again.
  useEffect(() => {
    if (state !== 'decided' || !owner) return;
    void loadClubCard(owner, true);
    void loadMine(owner, true);
  }, [state, owner]);

  const words = ((): { title: string; text?: string; wait?: boolean; book?: boolean; again?: boolean } => {
    if (state === 'unknown') return { title: t('paid.unknown'), text: t('paid.unknownText') };
    if (state === 'looking' || !payment) return { title: t('paid.looking'), wait: true };
    if (paid) {
      return {
        sub: { title: t('paid.sub'), text: t('paid.subText'), book: true },
        period: { title: t('paid.period'), text: t('paid.periodText') },
        pass: { title: t('paid.pass'), text: t('paid.passText'), book: true },
        // Pretend money gives no code.
        order: { title: t('gift.doneTitle'), text: payment.test ? undefined : t('paid.orderText') },
      }[payment.kind];
    }
    if (payment.status === 'pending') return { title: t('paid.waiting'), text: t('paid.waitingText') };
    if (payment.status === 'refunded') return { title: t('paid.back') };
    return { title: t('paid.not'), text: t('paid.notText'), again: true };
  })();

  // Booking opens on what she just paid for: the first treatment of the newest subscription or pass that is hers to use.
  const book = () => {
    const sub = payment?.kind === 'sub' ? club.card?.subs?.find((s) => s.status === 'active') : undefined;
    const pass = payment?.kind === 'pass' ? club.card?.passes.find((p) => p.status === 'active' && p.left > p.reserved) : undefined;
    const first = (sub ?? pass)?.treatments.map(serviceOf).find((s) => s !== undefined);
    if (!first) return router.dismissTo('/boeken');
    router.replace({ pathname: '/afspraak/[serviceId]', params: { serviceId: first.id, ...(sub ? { abonnement: sub.id } : { pas: pass!.id }) } });
  };
  /** The same page is still there to pay on; a payment that ended needs a new one, from her own list. */
  const reopen = words.again && payment?.status === 'open' && hasCheckout(id);

  return (
    <Screen gap={24} enter={false} contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 12 }}>
        <Tag
          label={paid ? `${t('paid.plain')} · ${euro(payment.amount)}` : t('paid.plain')}
          icon={paid ? 'check' : 'card'}
          bg={paid ? theme.c.okSoft : theme.c.sand}
          color={paid ? theme.c.ok : theme.c.ink}
          style={{ alignSelf: 'center' }}
        />
        <Txt variant={words.wait ? 'title' : 'mega'} align="center">
          {words.title}
        </Txt>
        {words.text ? (
          <Txt variant="body" align="center" color={theme.c.inkSoft}>
            {words.text}
          </Txt>
        ) : null}
        {words.wait ? <ActivityIndicator color={theme.c.ink} style={{ marginTop: 6 }} /> : null}
        {payment?.test ? (
          <Txt variant="caption" align="center" color={theme.c.muted}>
            {t('paid.test')}
          </Txt>
        ) : null}
      </View>
      {words.wait ? null : (
        <FadeIn style={{ gap: 10 }}>
          {words.book ? <Button label={t('cta.bookNow')} onPress={book} /> : null}
          {reopen ? <Button label={t('paid.openAgain')} onPress={pay} /> : null}
          <Button
            label={t(words.again && !reopen ? 'paid.try' : payment?.kind === 'order' ? 'gift.mine' : 'paid.toMine')}
            kind={words.book || reopen ? 'outline' : 'ink'}
            icon={words.again && !reopen ? undefined : 'user'}
            onPress={() => router.dismissTo('/mijn')}
          />
        </FadeIn>
      )}
    </Screen>
  );
}
