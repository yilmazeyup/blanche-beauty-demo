import { router } from 'expo-router';
import { Text, View } from 'react-native';

import type { ClubCard } from '@/api';
import { CAFE, CAFE_TEXT } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Tap } from './Motion';
import { Tag } from './Tag';
import { Txt } from './Txt';

/**
 * Blanche Café's one colour of its own next to Blanche's crème, espresso and bordeaux: a warm crema, for the stamps and
 * the fine rules of its mark only (decoration, never text). The website uses the same (css/cafe.css).
 */
export const CREMA = '#C9A27E';

/**
 * Blanche Café's mark: Blanche's script with CAFÉ in small spaced capitals between two crema rules, so it reads as a
 * name of its own in the same family. Always left to right, as a logo.
 */
export function CafeMark({ size = 52, color, align = 'flex-start' }: { size?: number; color?: string; align?: 'flex-start' | 'center' }) {
  const theme = useTheme();
  const ink = color ?? theme.c.ink;
  return (
    <View accessibilityRole="image" accessibilityLabel={CAFE.name} style={{ alignSelf: align, alignItems: 'center', direction: 'ltr' }}>
      <Text
        style={{
          fontFamily: 'PinyonScript_400Regular',
          fontSize: size,
          lineHeight: size * 1.32,
          color: ink,
          paddingHorizontal: size * 0.18,
          includeFontPadding: false,
        }}
      >
        Blanche
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -size * 0.16 }}>
        <View style={{ width: size * 0.42, height: 1, backgroundColor: CREMA }} />
        <Text style={{ fontFamily: 'InstrumentSans_600SemiBold', fontSize: Math.max(11, size * 0.21), letterSpacing: size * 0.11, color: ink, marginEnd: -size * 0.11 }}>
          CAFÉ
        </Text>
        <View style={{ width: size * 0.42, height: 1, backgroundColor: CREMA }} />
      </View>
    </View>
  );
}

/**
 * The stamp card's cups in a row (five by default): crema with a cup once stamped, an outline while still to come, and
 * on the last one what it takes off (½ for half price). `dark` for an espresso card. Only for stamps Huidly keeps.
 */
export function CafeStamps({ stamps, size = 46, dark, total = CAFE.card, pct = 50 }: { stamps: number; size?: number; dark?: boolean; total?: number; pct?: number }) {
  const theme = useTheme();
  const { text } = useI18n();
  const empty = dark ? 'rgba(255, 253, 248, 0.42)' : theme.c.lineStrong;
  const cups = Math.max(2, Math.min(10, total));
  return (
    <View accessibilityLabel={`${text(CAFE_TEXT.cardTitle)}: ${stamps}/${cups}`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: size * 0.22 }}>
      {Array.from({ length: cups }, (_, i) => {
        const on = i < stamps;
        const last = i === cups - 1;
        return (
          <View
            key={i}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? CREMA : 'transparent',
              borderWidth: on ? 0 : 1,
              borderColor: empty,
            }}
          >
            {last && !on ? (
              <Text style={{ fontFamily: theme.f.display, fontSize: size * (pct === 50 ? 0.42 : 0.3), lineHeight: size * 0.52, color: dark ? theme.c.onInk : theme.c.ink }}>
                {pct === 50 ? '½' : `−${pct}%`}
              </Text>
            ) : (
              <Icon name="cup" size={size * 0.5} color={on ? theme.c.ink : empty} strokeWidth={1.5} />
            )}
          </View>
        );
      })}
    </View>
  );
}

/** The way into the café from the home tab: its name, one line and its mark. */
export function CafeTeaser() {
  const theme = useTheme();
  const { text } = useI18n();
  const { wide } = useLayout();
  return (
    <Tap onPress={() => router.push('/cafe')} accessibilityLabel={text(CAFE_TEXT.teaserCta)}>
      <View
        style={{
          borderRadius: theme.r,
          backgroundColor: theme.c.sand,
          padding: 22,
          gap: 18,
          flexDirection: wide ? 'row' : 'column',
          alignItems: wide ? 'center' : 'stretch',
        }}
      >
        <View style={{ flex: wide ? 1 : undefined, gap: 10 }}>
          <Tag label={CAFE.name} caps outline color={theme.c.muted} icon="cup" />
          <Txt variant="display" style={{ fontSize: 30, lineHeight: 36 }}>
            {text(CAFE_TEXT.teaserTitle)}
          </Txt>
          <Txt variant="small" color={theme.c.inkSoft}>
            {text(CAFE_TEXT.teaserText)}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Txt variant="smallStrong" style={{ fontSize: 14, textDecorationLine: 'underline' }}>
              {text(CAFE_TEXT.teaserCta)}
            </Txt>
            <Icon name="arrow" size={14} />
          </View>
        </View>
        <CafeMark size={wide ? 52 : 44} align={wide ? 'center' : 'flex-start'} />
      </View>
    </Tap>
  );
}

/**
 * Her stamp card at Blanche Café, as the team stamps it at the bar (Huidly's Club): a stamp per coffee, then one at a
 * lower price. `link`: tapping it opens the café.
 */
export function StampCard({ card, link }: { card: ClubCard; link?: boolean }) {
  const theme = useTheme();
  const { text, t } = useI18n();
  const need = Math.max(1, card.cafe.card - 1);
  const toGo = card.cafe.ready ? 0 : (card.cafe.toGo ?? need - card.cafe.stamps);
  return (
    <Tap disabled={!link} onPress={() => router.push('/cafe')} accessibilityLabel={text(CAFE_TEXT.cardTitle)}>
      <View style={{ borderRadius: theme.r, backgroundColor: theme.c.ink, padding: 22, gap: 18 }}>
        <View style={{ gap: 4 }}>
          <Txt variant="tag" color={theme.c.onInkMuted}>
            {text(CAFE_TEXT.cardTitle)}
          </Txt>
          <Txt variant="title" color={theme.c.onInk}>
            Blanche Café
          </Txt>
        </View>
        <CafeStamps stamps={card.cafe.ready ? card.cafe.card : card.cafe.stamps} total={card.cafe.card} pct={card.cafe.pct} dark size={44} />
        <View style={{ gap: 6, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255, 253, 248, 0.18)' }}>
          <Txt variant="bodyStrong" color={theme.c.onInk}>
            {card.cafe.ready
              ? text(CAFE_TEXT.cardReady).replace('{pct}', String(card.cafe.pct))
              : text(toGo === 1 ? CAFE_TEXT.cardToGoOne : CAFE_TEXT.cardToGo).replace('{n}', String(toGo)).replace('{pct}', String(card.cafe.pct))}
          </Txt>
          <Txt variant="small" color={theme.c.onInkSoft}>
            {`${text(CAFE_TEXT.cardRule).replace('{need}', String(need)).replace('{pct}', String(card.cafe.pct))} ${text(CAFE_TEXT.cardHow)}`}
          </Txt>
          <Txt variant="caption" color={theme.c.onInkMuted} style={{ writingDirection: 'ltr', letterSpacing: 1 }}>
            {t('club.cardNumber', { n: card.member.card.replace(/(\d{4})(?=\d)/g, '$1 ') })}
          </Txt>
        </View>
      </View>
    </Tap>
  );
}
