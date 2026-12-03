import { router } from 'expo-router';
import { Text, View } from 'react-native';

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
 * The stamp card's five cups in a row: crema with a cup once stamped, an outline while still to come, and on the fifth
 * the half that it costs. `dark` for an espresso card.
 */
export function CafeStamps({ stamps, size = 46, dark }: { stamps: number; size?: number; dark?: boolean }) {
  const theme = useTheme();
  const { text } = useI18n();
  const empty = dark ? 'rgba(255, 253, 248, 0.42)' : theme.c.lineStrong;
  return (
    <View
      accessibilityLabel={`${text(CAFE_TEXT.cardTitle)}: ${stamps}/${CAFE.card}`}
      style={{ flexDirection: 'row', gap: size * 0.22 }}
    >
      {Array.from({ length: CAFE.card }, (_, i) => {
        const on = i < stamps;
        const last = i === CAFE.card - 1;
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
              <Text style={{ fontFamily: theme.f.display, fontSize: size * 0.42, lineHeight: size * 0.52, color: dark ? theme.c.onInk : theme.c.ink }}>½</Text>
            ) : (
              <Icon name="cup" size={size * 0.5} color={on ? theme.c.ink : empty} strokeWidth={1.5} />
            )}
          </View>
        );
      })}
    </View>
  );
}

/** The way into the café from the home and Club tabs: its name, one line, and the demo card's stamps. */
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
            {`${text(CAFE_TEXT.teaserText)} (${text(CAFE_TEXT.proposalInline)})`}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Txt variant="smallStrong" style={{ fontSize: 14, textDecorationLine: 'underline' }}>
              {text(CAFE_TEXT.teaserCta)}
            </Txt>
            <Icon name="arrow" size={14} />
          </View>
        </View>
        <CafeStamps stamps={CAFE.demoStamps} size={wide ? 46 : 40} />
      </View>
    </Tap>
  );
}
