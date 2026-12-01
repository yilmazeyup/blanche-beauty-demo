import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { api, asApiError, dayOf, STATUS_KEY, studioDay, type ApiError, type Me, type RemoteAppointment, type RemoteOrder } from '@/api';
import { Button, IconButton } from '@/components/Button';
import { Field, Notice } from '@/components/Field';
import { Icon, type IconName } from '@/components/Icon';
import { LookCard } from '@/components/LookCard';
import { Squish } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Rail, Screen, Section } from '@/components/Screen';
import { AccountActions, Initial, SignIn } from '@/components/SignIn';
import { Tag } from '@/components/Sticker';
import { Ticket } from '@/components/Ticket';
import { useToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { locationBlanche, LOOKS, PACKS, rewardById, STUDIO, type StudioLocationId } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { cancellable, earlier, serviceOf, upcoming } from '@/requests';
import { useAccount } from '@/state/account';
import { useGiftCards, whoGives } from '@/state/huidly';
import { putAppointment, putOrder } from '@/state/mine';
import { useMine } from '@/state/remote';
import { useStudio } from '@/studio';
import { categoryColors, useTheme } from '@/theme';

type Mine = ReturnType<typeof useMine>;

/**
 * Everything that is the member's own. Signed in: her requests and appointments and her gift card orders from Huidly,
 * with their status and a way to cancel, her details, and signing out. Signed out: a card to sign in. The moodboard,
 * the Club rewards (demo) and the studio's details are there either way.
 */
export default function MineScreen() {
  const theme = useTheme();
  const { t, num } = useI18n();
  const { wide } = useLayout();
  const studio = useStudio();
  const mine = useMine();
  const me = mine.me;
  return (
    <Screen tabs width="page" gap={32}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ transform: [{ rotate: '-4deg' }] }}>
          <Initial me={me} size={66} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="title" numberOfLines={1}>
            {me ? me.name || me.email : t('tab.me')}
          </Txt>
          {me ? (
            <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
              {me.email}
            </Txt>
          ) : null}
          <Tag label={`${studio.level.tier.name} · ${num(studio.points)} ${t('club.pts')}`} bg={theme.c.blush} color={theme.c.primary} icon="crown" />
        </View>
        <IconButton icon="settings" label={t('settings.title')} tone="chalk" onPress={() => router.push('/instellingen')} />
      </View>

      {me ? (
        <View style={wide ? { flexDirection: 'row', gap: 28, alignItems: 'flex-start' } : { gap: 32 }}>
          <View style={{ flex: wide ? 1 : undefined, gap: 32 }}>
            <Upcoming mine={mine} />
            <History mine={mine} />
            <Orders mine={mine} />
          </View>
          <View style={{ flex: wide ? 1 : undefined, gap: 32 }}>
            <Moodboard />
            <Vouchers />
            <Details me={me} />
            <ContactCard />
            <AccountActions />
          </View>
        </View>
      ) : (
        <View style={wide ? { flexDirection: 'row', gap: 28, alignItems: 'flex-start' } : { gap: 32 }}>
          <View style={{ flex: wide ? 1 : undefined }}>
            <SignInCard />
          </View>
          <View style={{ flex: wide ? 1 : undefined, gap: 32 }}>
            <Moodboard />
            <Vouchers />
            <ContactCard />
          </View>
        </View>
      )}
    </Screen>
  );
}

/** Signed out: what an account gives, and the sign-in itself. */
function SignInCard() {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <View style={{ padding: 20, gap: 16, borderRadius: theme.r.card, backgroundColor: '#FFFFFF', boxShadow: theme.shadow.card }}>
      <Txt variant="display" style={{ fontSize: 38, lineHeight: 40 }}>
        {t('me.signInTitle')}
      </Txt>
      <SignIn intro={t('me.signInText')} />
      <View style={{ gap: 10, paddingTop: 4 }}>
        {(['me.why.requests', 'me.why.refill', 'me.why.gift', 'me.why.app'] as const).map((key) => (
          <View key={key} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Icon name="check" size={18} color={theme.c.primary} strokeWidth={2.4} />
            <Txt variant="small" color={theme.c.inkSoft} style={{ flex: 1 }}>
              {t(key)}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

const whoOf = (a: RemoteAppointment) => whoGives(a, serviceOf(a.treatment)?.category)?.name;

/** Requests and appointments still ahead, as tickets, each with its status and a cancel button. */
function Upcoming({ mine }: { mine: Mine }) {
  const theme = useTheme();
  const { t, text, huidlyText } = useI18n();
  const toast = useToast();
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ id: string; error: ApiError } | null>(null);
  const ahead = upcoming(mine.appointments);

  const cancel = async (a: RemoteAppointment) => {
    if (!mine.me) return;
    setBusy(a.id);
    setFailed(null);
    try {
      const r = await api.cancelAppointment(a.id);
      if (r?.appointment) putAppointment(mine.me.id, r.appointment);
      toast(t('me.cancelled'));
      void mine.reload();
    } catch (e) {
      setFailed({ id: a.id, error: asApiError(e) });
    } finally {
      setBusy(null);
      setAsking(null);
    }
  };

  return (
    <Section title={t('me.upcoming')}>
      {mine.loading ? (
        <Txt variant="body" color={theme.c.muted}>
          {t('common.loading')}
        </Txt>
      ) : mine.error && !mine.appointments ? (
        <Notice error={mine.error} />
      ) : ahead.length === 0 ? (
        <View style={{ gap: 12, padding: 20, borderRadius: 24, backgroundColor: theme.c.chalk }}>
          <Txt variant="body">{t('me.noUpcoming')}</Txt>
          <Button label={t('cta.bookNow')} size="md" icon="sparkle" style={{ alignSelf: 'flex-start' }} onPress={() => router.navigate('/boeken')} />
        </View>
      ) : (
        ahead.map((a) => {
          const service = serviceOf(a.treatment);
          const name = service ? text(service.name) : huidlyText(a.treatmentName, a.treatment);
          return (
            <View key={a.id} style={{ gap: 10 }}>
              <Squish onPress={() => router.push({ pathname: '/bevestiging/[id]', params: { id: a.id } })} scaleTo={0.97} accessibilityLabel={name}>
                <Ticket appointment={a} label={a.status === 'confirmed' ? t(STATUS_KEY.confirmed) : undefined} />
              </Squish>
              {a.message ? (
                <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 18, backgroundColor: theme.c.chalk }}>
                  <Icon name="chat" size={18} />
                  <Txt variant="small" style={{ flex: 1 }}>{`${t('confirm.studio')}: “${a.message}”`}</Txt>
                </View>
              ) : null}
              {a.status === 'requested' ? (
                <Txt variant="caption" color={theme.c.muted}>
                  {t('book.confirmLater')}
                </Txt>
              ) : null}
              {failed?.id === a.id ? <Notice error={failed.error} /> : null}
              {asking === a.id ? (
                <View style={{ padding: 16, borderRadius: 22, backgroundColor: theme.c.blush, gap: 12 }}>
                  <Txt variant="bodyStrong">{t('me.cancelAsk', { service: name })}</Txt>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button label={t('me.cancelYes')} size="sm" disabled={busy === a.id} onPress={() => void cancel(a)} />
                    <Button label={t('me.cancelNo')} size="sm" kind="white" onPress={() => setAsking(null)} />
                  </View>
                </View>
              ) : cancellable(a) ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label={t('me.cancel')} kind="outline" size="sm" onPress={() => setAsking(a.id)} />
                </View>
              ) : null}
            </View>
          );
        })
      )}
      <Txt variant="caption" color={theme.c.muted}>
        {t('book.policy')}
      </Txt>
    </Section>
  );
}

function HistoryRow({ a }: { a: RemoteAppointment }) {
  const theme = useTheme();
  const { t, text, huidlyText, dayShort, ago } = useI18n();
  const service = serviceOf(a.treatment);
  const colors = categoryColors(service?.category ?? 'nails');
  const when = a.start ? studioDay(a.start) : dayOf(a.date);
  const cancelled = a.status === 'cancelled';
  const who = whoOf(a);
  return (
    <View
      style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10, borderRadius: 22, backgroundColor: '#FFFFFF', boxShadow: theme.shadow.card }}
    >
      <Squish
        onPress={() => router.push({ pathname: '/bevestiging/[id]', params: { id: a.id } })}
        scaleTo={0.98}
        style={{ flex: 1, flexDirection: 'row', gap: 12, alignItems: 'center' }}
      >
        <Photo photo={service?.photo ?? 'polish-wall'} style={{ width: 58, height: 70, borderRadius: 14, opacity: cancelled ? 0.6 : 1 }} />
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {service ? text(service.name) : huidlyText(a.treatmentName, a.treatment)}
          </Txt>
          <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
            {[dayShort(when), cancelled ? null : who, cancelled ? null : ago(when)].filter(Boolean).join(' · ')}
          </Txt>
          {cancelled ? (
            <Tag label={t('status.cancelled')} />
          ) : a.note ? (
            <Txt variant="caption" color={colors.ink} numberOfLines={1}>
              {a.note}
            </Txt>
          ) : service ? (
            <Txt variant="caption" color={colors.ink} numberOfLines={1}>
              {text(service.lasts)}
            </Txt>
          ) : null}
        </View>
      </Squish>
      {service ? (
        <Squish
          onPress={() => router.push({ pathname: '/afspraak/[serviceId]', params: { serviceId: service.id, location: a.location } })}
          scaleTo={0.9}
          accessibilityLabel={t('me.again')}
          style={{ paddingHorizontal: 12, height: 36, borderRadius: 999, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' }}
        >
          <Txt variant="smallStrong" color={colors.ink}>
            {t('me.again')}
          </Txt>
        </Squish>
      ) : null}
    </View>
  );
}

/** What is done or cancelled, latest first, with a way to book the same again. */
function History({ mine }: { mine: Mine }) {
  const { t } = useI18n();
  const past = earlier(mine.appointments);
  if (!past.length) return null;
  return (
    <Section title={t('me.history')} sub={t('me.historySub')}>
      <View style={{ gap: 10 }}>
        {past.map((a) => (
          <HistoryRow key={a.id} a={a} />
        ))}
      </View>
    </Section>
  );
}

const orderStatusKey = (o: RemoteOrder) =>
  o.status === 'done' && o.delivery?.method === 'post' ? ('order.status.delivered' as const) : (`order.status.${o.status}` as const);

function OrderRow({ order: o, mine }: { order: RemoteOrder; mine: Mine }) {
  const theme = useTheme();
  const { t, euro, dayShort, huidlyText } = useI18n();
  const toast = useToast();
  const cards = useGiftCards();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const lines = (o.giftCards ?? []).map((g) => {
    const offer = cards.find((c) => c.id === g.id);
    const name = huidlyText(offer?.name, t('gift.name', { amount: euro(g.value ?? g.price) }));
    return `${g.qty}× ${name}${g.to ? ` · ${t('gift.forName', { n: g.to })}` : ''}`;
  });
  const where = o.delivery?.method === 'post' ? t('gift.post') : t('gift.pickup');
  const pay = o.payment?.status === 'paid' ? t('me.paid') : o.payment?.method === 'payment-request' ? t('me.payRequest') : t('me.payInStudio');
  const key = o.status in { new: 1, ready: 1, shipped: 1, done: 1, cancelled: 1 } ? orderStatusKey(o) : 'order.status.new';

  const cancel = async () => {
    if (!mine.me) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.cancelOrder(o.id);
      if (r?.order) putOrder(mine.me.id, r.order);
      toast(t('me.orderCancelled'));
      void mine.reload();
      setAsking(false);
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 10, padding: 14, borderRadius: 22, backgroundColor: theme.c.chalk }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="gift" size={20} color={o.status === 'cancelled' ? theme.c.muted : theme.c.primary} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
            <Txt variant="bodyStrong" style={{ flexShrink: 1 }}>
              {t('order.number', { number: o.number ?? o.id })}
            </Txt>
            <Txt variant="price" style={{ fontSize: 20, lineHeight: 22 }}>
              {euro(o.total ?? 0)}
            </Txt>
          </View>
          <Tag
            label={t(key)}
            bg={o.status === 'ready' ? theme.c.mintSoft : '#FFFFFF'}
            color={o.status === 'cancelled' ? theme.c.muted : o.status === 'ready' ? theme.c.mint : theme.c.ink}
            style={{ marginVertical: 4 }}
          />
          <Txt variant="small" color={theme.c.muted}>
            {[o.createdAt ? dayShort(new Date(o.createdAt)) : null, where].filter(Boolean).join(' · ')}
          </Txt>
          {lines.map((line, i) => (
            <Txt key={i} variant="small" numberOfLines={2}>
              {line}
            </Txt>
          ))}
          {o.status !== 'cancelled' ? (
            <Txt variant="caption" color={theme.c.muted}>
              {pay}
            </Txt>
          ) : null}
          {o.track ? (
            <Txt variant="caption" color={theme.c.muted}>
              {t('me.track', { code: o.track })}
            </Txt>
          ) : null}
        </View>
      </View>
      {error ? <Notice error={error} /> : null}
      {o.status === 'new' ? (
        asking ? (
          <View style={{ gap: 10, padding: 12, borderRadius: 18, backgroundColor: theme.c.blush }}>
            <Txt variant="bodyStrong">{t('me.cancelOrderAsk')}</Txt>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label={t('me.cancelYes')} size="sm" disabled={busy} onPress={() => void cancel()} />
              <Button label={t('me.cancelNo')} size="sm" kind="white" onPress={() => setAsking(false)} />
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row' }}>
            <Button label={t('me.cancel')} kind="outline" size="sm" onPress={() => setAsking(true)} />
          </View>
        )
      ) : null}
    </View>
  );
}

/** Gift card orders from the app and the website, as Huidly has them. */
function Orders({ mine }: { mine: Mine }) {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <Section title={t('me.orders')}>
      {mine.loading ? null : !mine.orders?.length ? (
        <View style={{ gap: 12, padding: 20, borderRadius: 24, backgroundColor: theme.c.chalk }}>
          <Txt variant="body">{t('me.noOrders')}</Txt>
          <Button label={t('me.giftCta')} size="md" kind="ink" icon="gift" style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/cadeaukaart')} />
        </View>
      ) : (
        mine.orders.map((o) => <OrderRow key={o.id} order={o} mine={mine} />)
      )}
    </Section>
  );
}

/** Name and phone number, editable; the e-mail address is how she signs in, so it stays as it is. */
function Details({ me }: { me: Me }) {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const { update } = useAccount();
  const [name, setName] = useState(me.name ?? '');
  const [phone, setPhone] = useState(me.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<ApiError | { code: string } | null>(null);
  useEffect(() => {
    setName(me.name ?? '');
    setPhone(me.phone ?? '');
  }, [me.name, me.phone]);

  const save = async () => {
    if (name.trim().length < 2) return setError({ code: 'name-invalid' });
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const r = await api.updateMe({ name: name.trim(), phone: phone.trim(), locale });
      update(r?.me ?? { name: name.trim(), phone: phone.trim() });
      setSaved(true);
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={t('account.details')}>
      <View style={{ padding: 18, gap: 14, borderRadius: theme.r.card, backgroundColor: '#FFFFFF', boxShadow: theme.shadow.card }}>
        <Field label={t('account.name')} value={name} onChangeText={(v) => (setName(v), setSaved(false))} autoComplete="name" />
        <Field label={t('account.email')} value={me.email} editable={false} ltr />
        <Field
          label={t('account.phone')}
          hint={t('account.optional')}
          value={phone}
          onChangeText={(v) => (setPhone(v), setSaved(false))}
          autoComplete="tel"
          inputMode="tel"
          keyboardType="phone-pad"
          ltr
        />
        <Notice error={error} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Button label={t('account.save')} size="md" kind="ink" disabled={busy} onPress={save} />
          {saved ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="check" size={16} color={theme.c.mint} strokeWidth={2.4} />
              <Txt variant="smallStrong" color={theme.c.mint}>
                {t('account.saved')}
              </Txt>
            </View>
          ) : null}
        </View>
      </View>
    </Section>
  );
}

function Moodboard() {
  const theme = useTheme();
  const { t } = useI18n();
  const { saved } = useStudio();
  const looks = LOOKS.filter((l) => saved.includes(l.id));
  return (
    <Section title={t('me.moodboard')} sub={t('me.moodboardSub', { n: looks.length })} action={t('me.addLooks')} onAction={() => router.push('/inspiratie')}>
      {looks.length ? (
        <Rail gap={12} wrap={false}>
          {looks.map((look, i) => (
            <LookCard key={look.id} look={look} tilt={i % 2 ? 1.5 : -1.5} width={150} />
          ))}
        </Rail>
      ) : (
        <View style={{ padding: 18, borderRadius: 22, backgroundColor: theme.c.lilacSoft }}>
          <Txt variant="small">{t('me.moodboardEmpty')}</Txt>
        </View>
      )}
    </Section>
  );
}

/** Club rewards swapped for points and passes from the Club (both still demo), waiting for the next visit. */
function Vouchers() {
  const theme = useTheme();
  const { t, text } = useI18n();
  const { vouchers, orders } = useStudio();
  const passes = orders.flatMap((o) => o.lines.filter((l) => l.id.startsWith('pack:')).map((l) => ({ ...l, order: o.id })));
  const items = [
    ...vouchers.map((id, i) => ({ key: `${id}-${i}`, label: rewardById(id) ? text(rewardById(id)!.name) : null })),
    ...passes.map((p) => {
      const pack = PACKS.find((x) => x.id === p.id.slice(5));
      return { key: `${p.order}-${p.id}`, label: pack ? `${p.qty > 1 ? `${p.qty}× ` : ''}${text(pack.name)} · ${pack.visits}×` : null };
    }),
  ].filter((x): x is { key: string; label: string } => !!x.label);
  if (!items.length) return null;
  return (
    <Section title={t('me.vouchers')}>
      {items.map((item) => (
        <View
          key={item.key}
          style={{
            flexDirection: 'row',
            gap: 12,
            alignItems: 'center',
            padding: 14,
            borderRadius: 20,
            borderWidth: 1.5,
            borderStyle: 'dashed',
            borderColor: theme.c.mint,
            backgroundColor: theme.c.mintSoft,
          }}
        >
          <Icon name="gift" size={22} color={theme.c.mint} />
          <Txt variant="bodyStrong" style={{ flex: 1 }}>
            {item.label}
          </Txt>
          <Tag label={t('me.ready')} bg="#FFFFFF" color={theme.c.mint} />
        </View>
      ))}
    </Section>
  );
}

/** The studio's contact details (address, e-mail, Instagram) with its KvK number, and the language. */
function ContactCard() {
  const theme = useTheme();
  const { t } = useI18n();
  const home = locationBlanche('nijmegen' as StudioLocationId);
  const items: { icon: IconName; label: string; sub: string; go: () => void }[] = [
    { icon: 'pin', label: t('contact.title'), sub: `${home.address}, ${home.city}`, go: () => router.push('/contact') },
    { icon: 'mail', label: t('contact.mail'), sub: STUDIO.email, go: () => Linking.openURL(`mailto:${STUDIO.email}`).catch(() => router.push('/contact')) },
    { icon: 'instagram', label: 'Instagram', sub: `@${STUDIO.instagram}`, go: () => router.push('/contact') },
    { icon: 'globe', label: t('settings.language'), sub: t('settings.languageSub'), go: () => router.push('/instellingen') },
  ];
  return (
    <View style={{ gap: 8 }}>
      <View style={{ borderRadius: 26, backgroundColor: theme.c.chalk, padding: 6 }}>
        {items.map((item, i) => (
          <Squish
            key={item.label}
            onPress={item.go}
            scaleTo={0.98}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: theme.c.line }}
          >
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={item.icon} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{item.label}</Txt>
              <Txt variant="small" color={theme.c.muted}>
                {item.sub}
              </Txt>
            </View>
            <Icon name="chevron" size={18} color={theme.c.muted} />
          </Squish>
        ))}
      </View>
      <Txt variant="caption" color={theme.c.muted} align="center">
        {`${STUDIO.name} · ${t('contact.kvk', { n: STUDIO.kvk })}`}
      </Txt>
    </View>
  );
}
