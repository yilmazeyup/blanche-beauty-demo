import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { CafeTeaser } from '@/components/Cafe';
import { ClubCard } from '@/components/ClubCard';
import { DealTile } from '@/components/DealTile';
import { Icon } from '@/components/Icon';
import { LookCard } from '@/components/LookCard';
import { Tap } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Rail, Screen, Section } from '@/components/Screen';
import { Tag } from '@/components/Tag';
import { StoryRail } from '@/components/Stories';
import { Ticket } from '@/components/Ticket';
import { Txt } from '@/components/Txt';
import { Initial } from '@/components/SignIn';
import { Wordmark } from '@/components/Wordmark';
import { CATEGORIES, fromPrice, locationBlanche, LOOKS, POLISH, STUDIO, studioHours } from '@/data';
import { clock, useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { openInstagram, openWeb } from '@/links';
import { refillFrom, upcoming } from '@/requests';
import { firstName, useAccount } from '@/state/account';
import { useNow } from '@/state/clock';
import { useClub } from '@/state/club';
import { useMine } from '@/state/remote';
import { useTheme } from '@/theme';

export default function HomeScreen() {
  const { wide } = useLayout();
  const mine = useMine();
  // Left out entirely when there is nothing to show, so the page keeps its rhythm.
  const refill = mine.me ? refillFrom(mine.appointments) : null;
  return (
    <Screen tabs width="page" gap={wide ? 44 : 34}>
      {wide ? null : <Header />}
      <View style={wide ? { flexDirection: 'row', gap: 40, alignItems: 'flex-end' } : { gap: 22 }}>
        <View style={{ flex: wide ? 1 : undefined }}>
          <Greeting />
        </View>
        <View style={{ gap: 14, width: wide ? 460 : undefined }}>
          <NextUp mine={mine} />
        </View>
      </View>
      {refill ? <Refill refill={refill} /> : null}
      <StoryRail />
      <Crafts />
      <View style={wide ? { flexDirection: 'row', gap: 24 } : { gap: 34 }}>
        <View style={{ flex: wide ? 1.1 : undefined }}>
          <ShadeStudio />
        </View>
        <View style={{ flex: wide ? 1 : undefined }}>
          <Inspo />
        </View>
      </View>
      <Trending />
      <ClubRow />
      <Reviews />
      <Instagram />
      <CafeTeaser />
      <Visit />
    </Screen>
  );
}

function Header() {
  const { t } = useI18n();
  const { me } = useAccount();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Wordmark size={34} />
      <Tap accessibilityLabel={me ? t('settings.title') : t('account.signIn')} onPress={() => router.push(me ? '/instellingen' : '/mijn')}>
        <Initial me={me} size={44} />
      </Tap>
    </View>
  );
}

/**
 * "Hey Lotte," in the serif (a welcome when nobody is signed in), then, as on the website's opening, today's date and
 * whether the studio is open on a line of their own under a hairline, with a small dot for open or closed.
 */
function Greeting() {
  const theme = useTheme();
  const { t, dayLong, locale } = useI18n();
  const now = useNow();
  const { me } = useAccount();
  const { wide } = useLayout();
  const hours = studioHours(now);
  const at = now.getHours() + now.getMinutes() / 60;
  const open = hours && at >= hours.open && at < hours.close;
  const name = firstName(me);
  // It goes on after "Hey Lotte,"; after the welcome, which ends with a full stop, it is a sentence of its own.
  const ready = t('home.sub');
  return (
    <View style={{ gap: 14 }}>
      <Txt variant="mega" style={wide ? { fontSize: 72, lineHeight: 78 } : undefined}>
        {name ? t('home.hello', { name }) : t('home.welcome')}
      </Txt>
      <Txt variant="body" color={theme.c.inkSoft} style={{ fontSize: wide ? 19 : 17, lineHeight: wide ? 30 : 26 }}>
        {name ? ready : ready.charAt(0).toLocaleUpperCase(locale) + ready.slice(1)}
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 22, rowGap: 6, paddingTop: 14, marginTop: 6, borderTopWidth: 1, borderTopColor: theme.c.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="calendar" size={15} color={theme.c.inkSoft} />
          <Txt variant="small" color={theme.c.inkSoft} style={{ fontSize: 14 }}>
            {dayLong(now)}
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: open ? theme.c.ok : theme.c.taupe }} />
          <Txt variant="small" color={theme.c.inkSoft} style={{ fontSize: 14 }}>
            {open ? t('home.openUntil', { time: clock(hours!.close) }) : t('home.closedNow')}
          </Txt>
        </View>
      </View>
    </View>
  );
}

/** The next request or appointment from Huidly. Signed out: a gentle nudge to sign in instead. */
function NextUp({ mine }: { mine: ReturnType<typeof useMine> }) {
  const theme = useTheme();
  const { t } = useI18n();
  if (!mine.me) {
    return (
      <View style={{ gap: 14, padding: 18, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <Icon name="calendar" size={22} />
          <Txt variant="small" color={theme.c.inkSoft} style={{ flex: 1 }}>
            {t('home.signInNudge')}
          </Txt>
        </View>
        <Button label={t('account.signIn')} kind="ink" size="sm" style={{ alignSelf: 'flex-start' }} onPress={() => router.navigate('/mijn')} />
      </View>
    );
  }
  if (mine.loading) return null;
  const next = upcoming(mine.appointments)[0];
  if (!next) {
    return <Button label={mine.appointments?.length ? t('cta.bookNow') : t('home.bookFirst')} onPress={() => router.navigate('/boeken')} />;
  }
  return (
    <Tap onPress={() => router.push({ pathname: '/bevestiging/[id]', params: { id: next.id } })} accessibilityLabel={t('home.next')}>
      <Ticket appointment={next} />
    </Tap>
  );
}

/**
 * About three weeks after a BIAB set (Huidly's refillDays − 7, from her last confirmed one): how grown-out it is, and
 * the same treatment again as a request. Only signed in, and only when nothing of the craft is planned yet. An espresso
 * band, as on the website's account page, so its button is crème.
 */
function Refill({ refill }: { refill: NonNullable<ReturnType<typeof refillFrom>> }) {
  const theme = useTheme();
  const { t, text } = useI18n();
  const { wide } = useLayout();
  const share = Math.min(1, refill.days / (refill.due + 7));
  const weeks = 4;
  return (
    <View
      style={{
        borderRadius: theme.r,
        backgroundColor: theme.c.ink,
        padding: wide ? 32 : 22,
        gap: 20,
        flexDirection: wide ? 'row' : 'column',
        alignItems: wide ? 'center' : 'stretch',
      }}
    >
      <View style={{ flex: wide ? 1 : undefined, gap: 12 }}>
        <Txt variant="tag" color={theme.c.onInkMuted}>
          {`${t('home.refill.tag')} · ${t('home.refill.age', { service: text(refill.service.name), days: refill.days })}`}
        </Txt>
        <Txt variant="display" color={theme.c.onInk}>
          {t('home.refill.title')}
        </Txt>
        {/* The set grows out week by week: four fine segments, filled as far as it has grown. */}
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
          {Array.from({ length: weeks }, (_, i) => {
            const fill = Math.max(0, Math.min(1, share * weeks - i));
            return (
              <View key={i} style={{ flex: 1, height: 3, backgroundColor: 'rgba(255, 253, 248, 0.18)', overflow: 'hidden' }}>
                <View style={{ width: `${fill * 100}%`, height: '100%', backgroundColor: theme.c.onInk }} />
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[1, 2, 3, 4].map((w) => (
            <Txt key={w} variant="caption" color={theme.c.onInkMuted}>
              {t('home.refill.week', { n: w })}
            </Txt>
          ))}
        </View>
      </View>
      <View style={{ gap: 14, width: wide ? 340 : undefined }}>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255, 253, 248, 0.22)' }}>
          <Icon name="calendar" size={18} color={theme.c.onInkSoft} />
          <Txt variant="small" color={theme.c.onInkSoft} style={{ flex: 1 }}>
            {t('home.refill.request')}
          </Txt>
        </View>
        <Button
          label={t('home.refill.cta')}
          kind="light"
          iconAfter="arrow"
          onPress={() => router.push({ pathname: '/afspraak/[serviceId]', params: { serviceId: refill.service.id, location: refill.last.location } })}
        />
      </View>
    </View>
  );
}

/**
 * The three crafts as the website's three doors: a photo, the number, the name in the serif, what it is and the lowest
 * price. On a phone they stand as rows between hairlines; each opens the menu on that craft.
 */
function Crafts() {
  const theme = useTheme();
  const { t, text, euro } = useI18n();
  const { wide } = useLayout();
  const door = (index: number) => {
    const category = CATEGORIES[index];
    const words = (
      <View style={{ flex: wide ? undefined : 1, gap: 6 }}>
        <Txt variant="tag" color={theme.c.muted}>{`0${index + 1}`}</Txt>
        <Txt variant="title" numberOfLines={1}>
          {text(category.name)}
        </Txt>
        <Txt variant="small" color={theme.c.inkSoft} numberOfLines={2}>
          {text(category.tagline)}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
          <Txt variant="smallStrong" style={{ fontVariant: ['tabular-nums', 'lining-nums'] }}>
            {t('common.from', { price: euro(fromPrice(category.id)) })}
          </Txt>
          <Icon name="arrow" size={14} />
        </View>
      </View>
    );
    return (
      <Tap
        key={category.id}
        accessibilityLabel={text(category.name)}
        onPress={() => router.navigate({ pathname: '/boeken', params: { craft: category.id } })}
        style={
          wide
            ? { flex: 1, gap: 18 }
            : { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: theme.c.line }
        }
      >
        <Photo photo={category.photo} style={wide ? { aspectRatio: 4 / 5 } : { width: 96, height: 120 }} />
        {words}
      </Tap>
    );
  };
  return (
    <Section title={t('home.crafts')} sub={t('home.craftsSub')}>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: 28 }}>
          {door(0)}
          {door(1)}
          {door(2)}
        </View>
      ) : (
        <View style={{ borderTopWidth: 1, borderTopColor: theme.c.ink }}>
          {door(0)}
          {door(1)}
          {door(2)}
        </View>
      )}
    </Section>
  );
}

/** The shade studio: a hand to paint, with a row of today's colours. */
function ShadeStudio() {
  const theme = useTheme();
  const { t } = useI18n();
  // Six of Hawin's own colours, one from most of her families.
  const swatches = ['truered', 'peony', 'nude', 'macadamia', 'dorblu', 'guacamole'].map((id) => POLISH.find((p) => p.id === id)!);
  return (
    <Tap onPress={() => router.push('/kleurstudio')} accessibilityLabel={t('home.shade.cta')}>
      <View style={{ borderRadius: theme.r, backgroundColor: theme.c.sand, overflow: 'hidden', flexDirection: 'row', minHeight: 244 }}>
        <View style={{ flex: 1, padding: 20, gap: 14, justifyContent: 'space-between' }}>
          <View style={{ gap: 10 }}>
            <Tag label={t('common.new')} caps outline color={theme.c.muted} />
            <Txt variant="display" style={{ fontSize: 32, lineHeight: 38 }}>
              {t('home.shade.title')}
            </Txt>
            <Txt variant="small" color={theme.c.inkSoft}>
              {t('home.shade.body', { n: POLISH.length })}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {swatches.map((s) => (
              <View
                key={s.id}
                style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: s.hex, borderWidth: 1, borderColor: 'rgba(64, 39, 42, 0.18)' }}
              />
            ))}
          </View>
        </View>
        <Photo photo="nails-hand" style={{ width: '42%' }} position="center">
          <View style={{ position: 'absolute', bottom: 12, end: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: theme.r, backgroundColor: 'rgba(255, 253, 248, 0.94)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="palette" size={20} />
            </View>
          </View>
        </Photo>
      </View>
    </Tap>
  );
}

/** Looks to swipe through: three photos laid neatly over each other, and the way in. */
function Inspo() {
  const theme = useTheme();
  const { t } = useI18n();
  const deck = LOOKS.slice(0, 3);
  return (
    <Tap onPress={() => router.push('/inspiratie')} accessibilityLabel={t('home.inspo.cta')}>
      <View style={{ borderRadius: theme.r, backgroundColor: theme.c.sand, padding: 20, minHeight: 244, flexDirection: 'row', gap: 14, overflow: 'hidden' }}>
        <View style={{ flex: 1, gap: 10, justifyContent: 'space-between' }}>
          <View style={{ gap: 10 }}>
            <Tag label={t('home.inspo.tag')} caps outline color={theme.c.muted} icon="cards" />
            <Txt variant="display" style={{ fontSize: 32, lineHeight: 38 }}>
              {t('home.inspo.title')}
            </Txt>
            <Txt variant="small" color={theme.c.inkSoft}>
              {t('home.inspo.body')}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Txt variant="smallStrong" style={{ fontSize: 14, textDecorationLine: 'underline' }}>
              {t('home.inspo.cta')}
            </Txt>
            <Icon name="arrow" size={14} />
          </View>
        </View>
        <View style={{ justifyContent: 'center' }}>
          <View style={{ width: 112, height: 150 }}>
            {deck.map((look, i) => (
              <Photo
                key={look.id}
                photo={look.photo}
                style={{ position: 'absolute', top: i * 14, start: i * 10, width: 92, height: 122, borderWidth: 1, borderColor: theme.c.sand }}
              />
            ))}
          </View>
        </View>
      </View>
    </Tap>
  );
}

function Trending() {
  const { t } = useI18n();
  return (
    <Section title={t('home.trending')} sub={t('home.trendingSub')} action={t('common.all')} onAction={() => router.push('/inspiratie')}>
      <Rail gap={16} wrap={false}>
        {LOOKS.map((look) => (
          <LookCard key={look.id} look={look} />
        ))}
      </Rail>
    </Section>
  );
}

/**
 * Blanche Club, once Huidly runs it: her card (signed in) or a word about it, and the deals that run. Left out entirely
 * while there is no Club.
 */
function ClubRow() {
  const theme = useTheme();
  const { t } = useI18n();
  const { wide } = useLayout();
  const club = useClub();
  if (!club.live || !club.program) return null;
  const teaser = (
    <Section title={t('home.club')} action={t('home.clubCta')} onAction={() => router.navigate('/club')}>
      <Tap onPress={() => router.navigate('/club')} accessibilityLabel={t('home.club')}>
        {club.card ? (
          <ClubCard card={club.card} />
        ) : (
          <View style={{ minHeight: 160, padding: 22, gap: 10, borderRadius: theme.r, backgroundColor: theme.c.sandDeep, justifyContent: 'space-between' }}>
            <Txt variant="title" style={{ fontFamily: theme.f.italic }}>
              {t('club.card')}
            </Txt>
            <Txt variant="small" color={theme.c.inkSoft}>
              {t('home.clubJoin', { n: club.program.pointsPerEuro })}
            </Txt>
          </View>
        )}
      </Tap>
    </Section>
  );
  const deals = club.deals.length ? (
    <Section title={t('home.deals')} action={t('common.all')} onAction={() => router.navigate('/club')}>
      <Rail gap={12} wrap={false}>
        {club.deals.map((deal) => (
          <DealTile key={deal.id} deal={deal} />
        ))}
      </Rail>
    </Section>
  ) : null;
  return (
    <View style={wide ? { flexDirection: 'row', gap: 24, alignItems: 'flex-start' } : { gap: 34 }}>
      <View style={{ flex: wide ? 1 : undefined }}>{teaser}</View>
      {deals ? <View style={{ flex: wide ? 1.2 : undefined }}>{deals}</View> : null}
    </View>
  );
}

/**
 * The studio's real score from the page where its clients reviewed it before Blanche moved to Huidly (Salonized: 5.0
 * from 82 reviews), with a link to those reviews. Nothing is quoted here; without the page (STUDIO.reviews null) the
 * block is left out.
 */
function Reviews() {
  const theme = useTheme();
  const { t, decimal, num } = useI18n();
  const { wide } = useLayout();
  const reviews = STUDIO.reviews;
  if (!reviews) return null;
  const label = t('home.reviews', { n: num(reviews.count) });
  return (
    <Tap
      onPress={() => void openWeb(reviews.url)}
      accessibilityRole="link"
      accessibilityLabel={`${decimal(reviews.score)} · ${label}`}
      style={{ alignSelf: wide ? 'flex-start' : 'stretch' }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, paddingVertical: 18, paddingHorizontal: 20, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
        <Txt variant="mega" style={{ fontVariant: ['tabular-nums', 'lining-nums'] }}>
          {decimal(reviews.score)}
        </Txt>
        <View style={{ flex: wide ? undefined : 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', gap: 3 }}>
            {Array.from({ length: 5 }, (_, s) => (
              <Icon key={s} name="star" size={14} color={theme.c.ink} />
            ))}
          </View>
          <Txt variant="bodyStrong">{label}</Txt>
          <Txt variant="small" color={theme.c.inkSoft}>
            {t('home.reviewsSub')}
          </Txt>
        </View>
        <Icon name="arrow" size={16} color={theme.c.muted} />
      </View>
    </Tap>
  );
}

/** A peek at the studio's Instagram grid. */
function Instagram() {
  const theme = useTheme();
  const { t } = useI18n();
  const { wide, inner } = useLayout();
  const columns = wide ? 6 : 3;
  const size = (inner(1120) - 6 * (columns - 1)) / columns;
  const grid = ['nails-red', 'lashes-lift', 'nails-peony', 'brows-map', 'nails-sparkle', 'nails-nude'] as const;
  return (
    <Section title={t('home.insta')} sub={`@${STUDIO.instagram}`} action={t('home.follow')} onAction={openInstagram}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {grid.map((photo, i) => (
          <Tap key={photo} onPress={openInstagram} accessibilityLabel={`Instagram ${i + 1}`}>
            <Photo photo={photo} style={{ width: size, height: size * 1.25 }}>
              {i === 0 ? (
                <View style={{ position: 'absolute', top: 8, start: 8 }}>
                  <Icon name="instagram" size={20} color={theme.c.onInk} />
                </View>
              ) : null}
            </Photo>
          </Tap>
        ))}
      </View>
      <Txt variant="caption" color={theme.c.muted}>
        {t('home.instaNote')}
      </Txt>
    </Section>
  );
}

function Visit() {
  const theme = useTheme();
  const { t } = useI18n();
  const { wide } = useLayout();
  const home = locationBlanche('nijmegen');
  return (
    <View style={{ borderRadius: theme.r, overflow: 'hidden', backgroundColor: theme.c.sand, flexDirection: wide ? 'row' : 'column' }}>
      <Photo photo="polish-wall" style={{ height: wide ? undefined : 210, width: wide ? '46%' : undefined, minHeight: 220 }} />
      <View style={{ padding: 22, gap: 14, flex: wide ? 1 : undefined }}>
        <Txt variant="display">{t('home.visit')}</Txt>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Icon name="pin" size={18} />
            <Txt variant="bodyStrong">{`${home.address}, ${home.city}`}</Txt>
          </View>
          <Txt variant="small" color={theme.c.muted}>
            {t('home.visitInside', { place: STUDIO.inside })}
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          <Button label={t('contact.route')} kind="ink" size="md" icon="pin" onPress={() => router.push('/contact')} />
          <Button label={t('contact.whatsapp')} kind="outline" size="md" icon="chat" onPress={() => router.push('/contact')} />
        </View>
      </View>
    </View>
  );
}
