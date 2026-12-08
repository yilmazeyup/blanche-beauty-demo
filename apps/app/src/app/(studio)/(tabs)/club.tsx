import { router } from 'expo-router';
import { Linking, Share, View } from 'react-native';

import { Button } from '@/components/Button';
import { CafeTeaser } from '@/components/Cafe';
import { ClubCard } from '@/components/ClubCard';
import { DealTile } from '@/components/DealTile';
import { Icon, type IconName } from '@/components/Icon';
import { Tap } from '@/components/Motion';
import { Rail, Screen, Section } from '@/components/Screen';
import { Tag } from '@/components/Tag';
import { useToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { DEALS, EARN, PACKS, PLANS, PLANS_TEXT, REWARDS, STUDIO, TIERS, type Pack, type Plan } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { friendCode, useAccount } from '@/state/account';
import { useStudio } from '@/studio';
import { useTheme } from '@/theme';

/** Blanche Club: the card, the levels, rewards to swap points for, ways to earn, deals and prepaid passes. */
export default function ClubScreen() {
  const theme = useTheme();
  const { t, text } = useI18n();
  const { wide } = useLayout();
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
      <View style={wide ? { flexDirection: 'row', gap: 28, alignItems: 'stretch' } : { gap: 24 }}>
        <View style={{ flex: wide ? 1 : undefined }}>
          <ClubCard big />
        </View>
        <View style={{ flex: wide ? 1 : undefined }}>
          <Levels />
        </View>
      </View>
      <Rewards />
      <Earn />
      <Friends />
      <Section title={t('club.deals')} sub={t('club.dealsSub')}>
        <Rail gap={12} wrap={false}>
          {DEALS.map((deal) => (
            <DealTile key={deal.id} deal={deal} />
          ))}
        </Rail>
      </Section>
      <Section title={text(PLANS_TEXT.title)} sub={text(PLANS_TEXT.sub)}>
        <View style={{ gap: wide ? 14 : 12 }}>
          {(['single', 'combi'] as const).map((kind) => (
            <View key={kind} style={wide ? { flexDirection: 'row', gap: 14, alignItems: 'stretch' } : { gap: 12 }}>
              {PLANS.filter((plan) => plan.kind === kind).map((plan) => (
                <View key={plan.id} style={{ flex: wide ? 1 : undefined }}>
                  <PlanCard plan={plan} />
                </View>
              ))}
            </View>
          ))}
        </View>
      </Section>
      <Section title={t('club.packs')} sub={t('club.packsSub')}>
        <View style={wide ? { flexDirection: 'row', gap: 14 } : { gap: 12 }}>
          {PACKS.map((pack) => (
            <View key={pack.id} style={{ flex: wide ? 1 : undefined }}>
              <PackCard pack={pack} />
            </View>
          ))}
        </View>
      </Section>
      <CafeTeaser />
    </Screen>
  );
}

/** The three levels as steps, from sand to deep sand to espresso, with the member's own level outlined. */
function Levels() {
  const theme = useTheme();
  const { t, text } = useI18n();
  const { level } = useStudio();
  const fills = [theme.c.sand, theme.c.sandDeep, theme.c.ink];
  return (
    <View style={{ gap: 10, height: '100%' }}>
      {TIERS.map((tier, i) => {
        const current = tier.id === level.tier.id;
        const reached = tier.from <= level.tier.from;
        const dark = i === 2;
        return (
          <View
            key={tier.id}
            style={{
              flex: 1,
              flexDirection: 'row',
              gap: 14,
              alignItems: 'center',
              padding: 14,
              borderRadius: theme.r,
              backgroundColor: fills[i],
              borderWidth: 1,
              borderColor: current ? theme.c.ink : 'transparent',
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: theme.r,
                borderWidth: 1,
                borderColor: dark ? 'rgba(255, 253, 248, 0.4)' : theme.c.lineStrong,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name={reached ? 'crown' : 'sparkle'} size={20} color={dark ? theme.c.onInk : theme.c.ink} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Txt variant="title" color={dark ? theme.c.onInk : theme.c.ink} style={{ fontSize: 25, lineHeight: 31 }}>
                  {tier.name}
                </Txt>
                {current ? <Tag label={t('club.you')} caps bg={dark ? theme.c.onInk : theme.c.ink} color={dark ? theme.c.ink : theme.c.onInk} /> : null}
              </View>
              <Txt variant="caption" color={dark ? theme.c.onInkSoft : theme.c.inkSoft} numberOfLines={2}>
                {`${t('club.from', { n: tier.from })} · ${tier.perks.map((p) => text(p)).join(' · ')}`}
              </Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Rewards() {
  const theme = useTheme();
  const { t, text, num } = useI18n();
  const { points, vouchers, redeem } = useStudio();
  const toast = useToast();
  const { wide, inner } = useLayout();
  const columns = wide ? 5 : 2;
  const size = (inner(1120) - 12 * (columns - 1)) / columns;
  return (
    <Section title={t('club.rewards')} sub={t('club.rewardsSub')}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {REWARDS.map((reward) => {
          const enough = points >= reward.points;
          const have = vouchers.filter((v) => v === reward.id).length;
          return (
            <View
              key={reward.id}
              style={{ width: size, minHeight: 200, borderRadius: theme.r, padding: 16, backgroundColor: theme.c.sand, justifyContent: 'space-between', gap: 12 }}
            >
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
                  {text(reward.name)}
                </Txt>
              </View>
              {have ? <Tag label={t('club.ready', { n: have })} caps bg={theme.c.okSoft} color={theme.c.ok} icon="check" /> : null}
              <Button
                label={enough ? t('club.swap') : t('club.more', { n: num(reward.points - points) })}
                kind={enough ? 'ink' : 'outline'}
                size="sm"
                disabled={!enough}
                onPress={() => {
                  if (redeem(reward.id)) toast(t('club.swapped', { name: text(reward.name) }));
                }}
              />
            </View>
          );
        })}
      </View>
    </Section>
  );
}

function Earn() {
  const theme = useTheme();
  const { t } = useI18n();
  const icons: Record<(typeof EARN)[number]['id'], IconName> = { visit: 'sparkle', post: 'instagram', review: 'star', friend: 'heart', birthday: 'gift' };
  return (
    <Section title={t('club.earn')}>
      <View style={{ borderTopWidth: 1, borderTopColor: theme.c.ink }}>
        {EARN.map((way) => (
          <View key={way.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: theme.c.line }}>
            <View style={{ width: 42, height: 42, borderRadius: theme.r, backgroundColor: theme.c.sand, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={icons[way.id]} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{t(`club.earn.${way.id}`)}</Txt>
              <Txt variant="small" color={theme.c.muted}>
                {t(`club.earn.${way.id}Sub`, { handle: `@${STUDIO.instagram}` })}
              </Txt>
            </View>
            <Txt variant="price" style={{ fontVariant: ['tabular-nums', 'lining-nums'] }}>
              {way.points ? `+${way.points}` : t('club.perEuro')}
            </Txt>
          </View>
        ))}
      </View>
    </Section>
  );
}

/** Give a friend € 10, get 100 points: the member's own code, ready to share, on an espresso band. */
function Friends() {
  const theme = useTheme();
  const { t } = useI18n();
  const { me } = useAccount();
  const code = friendCode(me);
  return (
    <View style={{ borderRadius: theme.r, padding: 24, gap: 14, backgroundColor: theme.c.ink, overflow: 'hidden' }}>
      <Txt variant="tag" color={theme.c.onInkMuted}>
        {t('club.friendTag')}
      </Txt>
      <Txt variant="display" color={theme.c.onInk}>
        {t('club.friendTitle')}
      </Txt>
      <Txt variant="body" color={theme.c.onInkSoft}>
        {t('club.friendBody')}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
        <View
          style={{
            paddingHorizontal: 18,
            minHeight: 48,
            borderRadius: theme.r,
            borderWidth: 1,
            borderColor: 'rgba(255, 253, 248, 0.4)',
            justifyContent: 'center',
          }}
        >
          <Txt variant="bodyStrong" color={theme.c.onInk} style={{ letterSpacing: 2 }}>
            {code}
          </Txt>
        </View>
        <Button
          label={t('club.share')}
          kind="light"
          size="md"
          icon="share"
          onPress={() => Share.share({ message: t('club.shareText', { code }) }).catch(() => {})}
        />
      </View>
    </View>
  );
}

/**
 * One of Blanche's subscriptions: what it holds, the visit's length and the price per visit next to the price without
 * it. Signing up happens in the studio, so the button asks the studio about it on WhatsApp.
 */
function PlanCard({ plan }: { plan: Plan }) {
  const theme = useTheme();
  const { t, text, euro } = useI18n();
  const ask = () => {
    const message = text(PLANS_TEXT.askMessage).replace('{name}', text(plan.name));
    Linking.openURL(`https://wa.me/${STUDIO.phoneLink.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`).catch(() => {});
  };
  return (
    <View style={{ flex: 1, borderRadius: theme.r, padding: 18, gap: 14, backgroundColor: theme.c.field, borderWidth: 1, borderColor: theme.c.line }}>
      <View style={{ gap: 6 }}>
        <Tag label={text(plan.kind === 'combi' ? PLANS_TEXT.combi : PLANS_TEXT.single)} caps outline color={theme.c.muted} />
        <Txt variant="title">{text(plan.name)}</Txt>
        <Txt variant="small" color={theme.c.inkSoft}>
          {text(plan.body)}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.c.line }}>
        <Icon name="clock" size={15} color={theme.c.inkSoft} />
        <Txt variant="small" color={theme.c.inkSoft}>
          {t('common.minutes', { n: plan.minutes })}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 'auto' }}>
        <View style={{ flex: 1, minWidth: 150, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Txt variant="price" style={{ fontSize: 28, lineHeight: 34 }}>
              {euro(plan.price)}
            </Txt>
            <Txt variant="small" color={theme.c.muted}>
              {text(PLANS_TEXT.perVisit)}
            </Txt>
          </View>
          <Txt variant="caption" color={theme.c.muted}>
            {text(PLANS_TEXT.usually).replace('{p}', euro(plan.was))}
          </Txt>
        </View>
        <Button label={text(PLANS_TEXT.ask)} kind="outline" size="sm" icon="chat" onPress={ask} />
      </View>
    </View>
  );
}

function PackCard({ pack }: { pack: Pack }) {
  const theme = useTheme();
  const { t, text, euro } = useI18n();
  const { addToCart } = useStudio();
  const toast = useToast();
  return (
    <View style={{ borderRadius: theme.r, padding: 18, gap: 14, backgroundColor: theme.c.field, borderWidth: 1, borderColor: theme.c.line }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="title">{text(pack.name)}</Txt>
          <Txt variant="small" color={theme.c.inkSoft}>
            {text(pack.body)}
          </Txt>
        </View>
        {/* One fine mark per visit in the pass. */}
        <View style={{ flexDirection: 'row', gap: 4, paddingTop: 10 }}>
          {Array.from({ length: pack.visits }, (_, i) => (
            <View key={i} style={{ width: 3, height: 20, backgroundColor: theme.c.ink }} />
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Txt variant="price" style={{ fontSize: 28, lineHeight: 34 }}>
            {euro(pack.price)}
          </Txt>
          <Txt variant="small" color={theme.c.muted} style={{ textDecorationLine: 'line-through' }}>
            {euro(pack.was)}
          </Txt>
        </View>
        <Tap
          onPress={() => {
            addToCart(`pack:${pack.id}`);
            toast(t('shop.added', { name: text(pack.name) }));
          }}
          accessibilityLabel={t('club.buyPack')}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            minHeight: 48,
            paddingHorizontal: 18,
            borderRadius: theme.r,
            backgroundColor: theme.c.ink,
          }}
        >
          <Icon name="bag" size={16} color={theme.c.onInk} />
          <Txt variant="button" color={theme.c.onInk} style={{ fontSize: 12 }}>
            {t('club.buyPack')}
          </Txt>
        </Tap>
      </View>
      <Tap
        onPress={() => router.push({ pathname: '/behandeling/[id]', params: { id: pack.service } })}
        accessibilityLabel={t('club.packInfo')}
        style={{ alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' }}
      >
        <Txt variant="small" color={theme.c.inkSoft} style={{ fontSize: 14, textDecorationLine: 'underline' }}>
          {t('club.packInfo')}
        </Txt>
      </Tap>
    </View>
  );
}
