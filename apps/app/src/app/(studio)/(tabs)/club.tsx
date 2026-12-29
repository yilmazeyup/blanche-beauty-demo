import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { api, asApiError, type ApiError, type ClubCard as Card, type ClubHistory, type PassType, type PayHow } from '@/api';
import { Button } from '@/components/Button';
import { StampCard } from '@/components/Cafe';
import { PayChoice } from '@/components/Choice';
import { ClubCard } from '@/components/ClubCard';
import { PassRow, shownPasses } from '@/components/PassRow';
import { DealTile } from '@/components/DealTile';
import { Notice } from '@/components/Field';
import { Icon, type IconName } from '@/components/Icon';
import { Tap } from '@/components/Motion';
import { Rail, Screen, Section } from '@/components/Screen';
import { SignIn } from '@/components/SignIn';
import { Tag } from '@/components/Tag';
import { TermsLink } from '@/components/TermsLink';
import { useToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { isServiceId, serviceById, SITE } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { goToCheckout } from '@/pay';
import { useAccount } from '@/state/account';
import { loadClubProgram, patchClubCard, useClub, type ClubState } from '@/state/club';
import { useTheme } from '@/theme';

/**
 * Blanche Club, all of it as Huidly keeps it (state/club.ts): her card (points she can spend, her level and how far the
 * next one is), the levels and their perks, the rewards she chooses when she books, how to earn points, her friend
 * code, the deals that run, the passes she orders online and pays in the studio, the café's stamp card and her points'
 * history. Signed out: the rules and a way to sign in. Without a Club at Huidly there is no tab, and a link here goes
 * home rather than show example values.
 */
export default function ClubScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const { wide } = useLayout();
  const club = useClub();
  const { me } = useAccount();
  // Straight to this screen, as when she comes back from Stripe's page with the browser's own button: wait for the rules.
  if (!club.known) {
    return (
      <Screen tabs>
        <Txt variant="body" color={theme.c.muted}>
          {t('common.loading')}
        </Txt>
      </Screen>
    );
  }
  if (!club.live || !club.program) return <Redirect href="/" />;
  const program = club.program;
  const card = club.card;
  return (
    <Screen tabs width="page" gap={34}>
      <View style={{ gap: 8 }}>
        <Txt variant="display" style={wide ? { fontSize: 60, lineHeight: 66 } : undefined}>
          {t('club.title')}
        </Txt>
        <Txt variant="body" color={theme.c.inkSoft}>
          {t('club.intro')}
        </Txt>
      </View>

      {me ? (
        <View style={wide ? { flexDirection: 'row', gap: 28, alignItems: 'stretch' } : { gap: 24 }}>
          <View style={{ flex: wide ? 1 : undefined }}>
            {card ? (
              <ClubCard card={card} big />
            ) : club.error ? (
              <Notice error={club.error} />
            ) : (
              <Txt variant="body" color={theme.c.muted}>
                {t('common.loading')}
              </Txt>
            )}
          </View>
          <View style={{ flex: wide ? 1 : undefined }}>
            <Levels club={club} />
          </View>
        </View>
      ) : (
        <View style={wide ? { flexDirection: 'row', gap: 28, alignItems: 'flex-start' } : { gap: 24 }}>
          <View style={{ flex: wide ? 1 : undefined, padding: 22, gap: 14, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
            <SignIn intro={t('club.signIn')} />
          </View>
          <View style={{ flex: wide ? 1 : undefined }}>
            <Levels club={club} />
          </View>
        </View>
      )}

      <Rewards club={club} />
      <Earn club={club} />
      {card ? <Friends card={card} off={program.referral.off} points={program.referral.points} /> : null}
      {club.deals.length ? (
        <Section title={t('club.deals')} sub={t('club.dealsSub')}>
          <Rail gap={12} wrap={false}>
            {club.deals.map((deal) => (
              <DealTile key={deal.id} deal={deal} />
            ))}
          </Rail>
        </Section>
      ) : null}
      <Passes club={club} />
      {card ? <StampCard card={card} link /> : null}
      {card ? <History card={card} /> : null}
    </Screen>
  );
}

/** The levels as steps, from sand to deep sand to espresso, her own outlined; each with its perks. */
function Levels({ club }: { club: ClubState }) {
  const theme = useTheme();
  const { t, num } = useI18n();
  const levels = club.program?.levels ?? [];
  const mine = club.card?.level.id;
  const fills = [theme.c.sand, theme.c.sandDeep, theme.c.ink];
  const perk = (id: string) => (id === 'birthday' ? t('club.perk.birthday') : id === 'art5' ? t('club.perk.art5') : null);
  return (
    <View style={{ gap: 10 }}>
      {levels.map((level, i) => {
        const dark = i === levels.length - 1 && levels.length > 2;
        const current = level.id === mine;
        const perks = level.perks.map(perk).filter(Boolean) as string[];
        return (
          <View
            key={level.id}
            style={{
              flexDirection: 'row',
              gap: 14,
              alignItems: 'center',
              padding: 14,
              borderRadius: theme.r,
              backgroundColor: fills[Math.min(i, fills.length - 1)],
              borderWidth: 1,
              borderColor: current ? theme.c.ink : 'transparent',
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Txt variant="title" color={dark ? theme.c.onInk : theme.c.ink} style={{ fontSize: 25, lineHeight: 31 }}>
                  {level.name}
                </Txt>
                {current ? <Tag label={t('club.you')} caps bg={dark ? theme.c.onInk : theme.c.ink} color={dark ? theme.c.ink : theme.c.onInk} /> : null}
              </View>
              <Txt variant="caption" color={dark ? theme.c.onInkSoft : theme.c.inkSoft}>
                {[t('club.from', { n: num(level.from) }), ...(perks.length ? perks : [t('club.perk.none')])].join(' · ')}
              </Txt>
            </View>
          </View>
        );
      })}
      <Txt variant="caption" color={theme.c.muted}>
        {t('club.levelsSub', { months: club.program?.windowMonths ?? 12 })}
      </Txt>
    </View>
  );
}

/** The rewards: points each; chosen when she books, the points held until the visit is paid. */
function Rewards({ club }: { club: ClubState }) {
  const theme = useTheme();
  const { t, num, huidlyText } = useI18n();
  const { wide, inner } = useLayout();
  const rewards = club.program?.rewards ?? [];
  if (!rewards.length) return null;
  const columns = wide ? 5 : 2;
  const size = (inner(1120) - 12 * (columns - 1)) / columns;
  const available = club.card?.points.available ?? null;
  const book = (treatments: string[] | null, id: string) => {
    const first = (treatments ?? []).find(isServiceId);
    if (first) router.push({ pathname: '/afspraak/[serviceId]', params: { serviceId: first, beloning: id } });
    else router.navigate('/boeken');
  };
  return (
    <Section title={t('club.rewards')} sub={t('club.rewardsSub')}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {rewards.map((reward) => {
          const enough = available !== null && available >= reward.points;
          return (
            <View key={reward.id} style={{ width: size, minHeight: 190, borderRadius: theme.r, padding: 16, backgroundColor: theme.c.sand, justifyContent: 'space-between', gap: 12 }}>
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
                  <Txt variant="display" style={{ fontSize: 36, lineHeight: 42 }}>
                    {num(reward.points)}
                  </Txt>
                  <Txt variant="caption" color={theme.c.muted}>
                    {t('club.pts')}
                  </Txt>
                </View>
                <Txt variant="bodyStrong" numberOfLines={3}>
                  {huidlyText(reward.name)}
                </Txt>
              </View>
              {available === null ? null : enough ? (
                <Button label={t('club.useReward')} kind="ink" size="sm" onPress={() => book(reward.treatments, reward.id)} />
              ) : (
                <Txt variant="caption" color={theme.c.muted}>
                  {t('club.more', { n: num(reward.points - available) })}
                </Txt>
              )}
            </View>
          );
        })}
      </View>
    </Section>
  );
}

/** How points come: a point per euro paid in the studio, and a friend's first visit. Nothing else earns points. */
function Earn({ club }: { club: ClubState }) {
  const theme = useTheme();
  const { t, euro } = useI18n();
  const program = club.program!;
  const rows: { icon: IconName; title: string; sub: string; value: string }[] = [
    { icon: 'sparkle', title: t('club.earn.visit'), sub: t('club.earn.visitSub', { n: program.pointsPerEuro }), value: t('club.perEuro', { n: program.pointsPerEuro }) },
    {
      icon: 'heart',
      title: t('club.earn.friend'),
      sub: t('club.earn.friendSub', { off: euro(program.referral.off), points: program.referral.points }),
      value: `+${program.referral.points}`,
    },
  ];
  return (
    <Section title={t('club.earn')}>
      <View style={{ borderTopWidth: 1, borderTopColor: theme.c.ink }}>
        {rows.map((row) => (
          <View key={row.title} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.c.line }}>
            <View style={{ width: 42, height: 42, borderRadius: theme.r, backgroundColor: theme.c.sand, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={row.icon} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{row.title}</Txt>
              <Txt variant="small" color={theme.c.muted}>
                {row.sub}
              </Txt>
            </View>
            <Txt variant="price" style={{ fontVariant: ['tabular-nums', 'lining-nums'] }}>
              {row.value}
            </Txt>
          </View>
        ))}
      </View>
    </Section>
  );
}

/** Her friend code, ready to share: her friend gets money off her first visit, she gets points once it is paid. */
function Friends({ card, off, points }: { card: Card; off: number; points: number }) {
  const theme = useTheme();
  const { t, euro } = useI18n();
  const code = card.friends.code || card.member.code;
  return (
    <View style={{ borderRadius: theme.r, padding: 24, gap: 14, backgroundColor: theme.c.ink, overflow: 'hidden' }}>
      <Txt variant="tag" color={theme.c.onInkMuted}>
        {t('club.friendTag')}
      </Txt>
      <Txt variant="display" color={theme.c.onInk}>
        {t('club.friendTitle')}
      </Txt>
      <Txt variant="body" color={theme.c.onInkSoft}>
        {t('club.friendBody', { off: euro(off), points })}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
        <View style={{ paddingHorizontal: 18, minHeight: 48, borderRadius: theme.r, borderWidth: 1, borderColor: 'rgba(255, 253, 248, 0.4)', justifyContent: 'center' }}>
          <Txt variant="bodyStrong" color={theme.c.onInk} style={{ letterSpacing: 2, writingDirection: 'ltr' }}>
            {code}
          </Txt>
        </View>
        <Button
          label={t('club.share')}
          kind="light"
          size="md"
          icon="share"
          onPress={() => Share.share({ message: t('club.shareText', { code, off: euro(off), url: `${SITE.booking}?code=${encodeURIComponent(code)}` }) }).catch(() => {})}
        />
      </View>
      {card.friends.rewarded || card.friends.pending ? (
        <Txt variant="small" color={theme.c.onInkMuted}>
          {[card.friends.rewarded ? t('club.friendsDone', { n: card.friends.rewarded }) : null, card.friends.pending ? t('club.friendsWaiting', { n: card.friends.pending }) : null]
            .filter(Boolean)
            .join(' · ')}
        </Txt>
      ) : null}
    </View>
  );
}

/**
 * The passes on offer (ordered here, paid in the studio, then used on each visit) and her own passes. Ordering needs a
 * sign-in; the button says the order comes with a duty to pay (art. 6:230v lid 3 BW).
 */
function Passes({ club }: { club: ClubState }) {
  const theme = useTheme();
  const { t } = useI18n();
  const { wide } = useLayout();
  const mine = shownPasses(club.card?.passes);
  if (!club.passTypes.length && !mine.length) return null;
  return (
    <Section title={t('club.packs')} sub={t(club.offer?.online ? 'club.packsSubOnline' : 'club.packsSub')}>
      {mine.length ? (
        <View style={{ gap: 10 }}>
          {mine.map((pass) => (
            <PassRow key={pass.id} pass={pass} />
          ))}
        </View>
      ) : null}
      <View style={wide ? { flexDirection: 'row', gap: 14 } : { gap: 12 }}>
        {club.passTypes.map((type) => (
          <View key={type.id} style={{ flex: wide ? 1 : undefined }}>
            <PassCard type={type} club={club} />
          </View>
        ))}
      </View>
      {!club.card ? (
        <Txt variant="caption" color={theme.c.muted}>
          {t('club.signInToOrder')}
        </Txt>
      ) : null}
    </Section>
  );
}

function PassCard({ type, club }: { type: PassType; club: ClubState }) {
  const theme = useTheme();
  const { t, euro, huidlyText } = useI18n();
  const { me } = useAccount();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [how, setHow] = useState<PayHow>('online');
  const pay = club.offer?.online ? how : 'studio';
  const first = type.treatments.find(isServiceId);
  const order = async () => {
    if (!me) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.orderPass(type.id, pay);
      if (r?.pass) patchClubCard(me.id, (c) => ({ ...c, passes: [r.pass, ...c.passes.filter((p) => p.id !== r.pass.id)] }));
      // No payment page: she pays in the studio, or (only the app stores' reviewer) it is paid already.
      if (!goToCheckout(r)) toast(r?.pass?.status === 'active' ? t('paid.passText') : t('club.passOrdered', { name: huidlyText(type.name) }));
      void club.reload();
    } catch (e) {
      const err = asApiError(e);
      setError(err);
      // Paying online was just switched off: the card shows how it goes now.
      if (err.code === 'payment-off') void Promise.all([loadClubProgram(true), club.reload()]);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ borderRadius: theme.r, padding: 18, gap: 14, backgroundColor: theme.c.field, borderWidth: 1, borderColor: theme.c.line }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="title">{huidlyText(type.name)}</Txt>
          {type.text ? (
            <Txt variant="small" color={theme.c.inkSoft}>
              {huidlyText(type.text)}
            </Txt>
          ) : null}
        </View>
        {/* One fine mark per visit in the pass. */}
        <View style={{ flexDirection: 'row', gap: 4, paddingTop: 10 }}>
          {Array.from({ length: Math.min(type.visits, 10) }, (_, i) => (
            <View key={i} style={{ width: 3, height: 20, backgroundColor: theme.c.ink }} />
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Txt variant="price" style={{ fontSize: 28, lineHeight: 34 }}>
          {euro(type.price)}
        </Txt>
        {type.was ? (
          <Txt variant="small" color={theme.c.muted} style={{ textDecorationLine: 'line-through' }}>
            {euro(type.was)}
          </Txt>
        ) : null}
      </View>
      <Txt variant="caption" color={theme.c.muted}>
        {t('club.passValid', { months: type.validMonths })}
      </Txt>
      {error ? <Notice error={error} /> : null}
      {me && club.offer?.online ? <PayChoice value={how} onChange={setHow} studio={t('pay.studio')} trial={club.offer.trial} /> : null}
      {me ? (
        <Button
          label={pay === 'online' ? t('pay.nowFor', { p: euro(type.price) }) : t('club.orderPass')}
          kind={pay === 'online' ? 'primary' : 'ink'}
          size="md"
          icon={pay === 'online' ? undefined : 'bag'}
          disabled={busy}
          onPress={() => void order()}
        />
      ) : null}
      {me ? <TermsLink text={pay === 'online' ? t('club.passNow') : undefined} anchor={pay === 'online' ? 'passes' : 'withdraw'} /> : null}
      {first ? (
        <Tap
          onPress={() => router.push({ pathname: '/behandeling/[id]', params: { id: first } })}
          accessibilityLabel={t('club.packInfo')}
          style={{ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' }}
        >
          <Txt variant="small" color={theme.c.inkSoft} style={{ fontSize: 14, textDecorationLine: 'underline' }}>
            {t('club.packInfo')}
          </Txt>
        </Tap>
      ) : null}
    </View>
  );
}

/** Her points, latest first: a paid visit, a reward, a friend, the studio's own change, a pass visit. */
function History({ card }: { card: Card }) {
  const theme = useTheme();
  const { t, text, huidlyText, dayShort, num } = useI18n();
  const nameOf = (h: ClubHistory) => {
    if (h.kind === 'adjust') return h.reason || t('club.h.adjust');
    if (h.kind === 'reward') return typeof h.name === 'object' && h.name ? huidlyText(h.name) : t('club.h.reward');
    if (h.kind === 'friend') return t('club.h.friend', { name: typeof h.name === 'string' && h.name ? h.name : '' }).trim();
    const service = h.treatment && isServiceId(h.treatment) ? serviceById(h.treatment) : undefined;
    return service ? text(service.name) : h.kind === 'pass' ? t('club.h.pass') : t('club.h.visit');
  };
  return (
    <Section title={t('club.history')}>
      {card.history.length ? (
        <View style={{ borderTopWidth: 1, borderTopColor: theme.c.ink }}>
          {card.history.slice(0, 20).map((h) => (
            <View key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.c.line }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="bodyStrong" numberOfLines={1}>
                  {nameOf(h)}
                </Txt>
                <Txt variant="small" color={theme.c.muted}>
                  {dayShort(new Date(h.at))}
                </Txt>
              </View>
              <Txt variant="price" color={h.points < 0 ? theme.c.muted : theme.c.ink} style={{ fontVariant: ['tabular-nums', 'lining-nums'] }}>
                {`${h.points > 0 ? '+' : ''}${num(h.points)}`}
              </Txt>
            </View>
          ))}
        </View>
      ) : (
        <View style={{ padding: 18, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
          <Txt variant="small" color={theme.c.inkSoft}>
            {t('club.historyEmpty')}
          </Txt>
        </View>
      )}
    </Section>
  );
}
