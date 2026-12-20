import { router } from 'expo-router';
import { View } from 'react-native';

import { IconButton } from '@/components/Button';
import { CafeMark, StampCard } from '@/components/Cafe';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { CAFE, CAFE_HOURS, CAFE_MENU, CAFE_TEXT, cafePrice, locationBlanche } from '@/data';
import { clock, useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { useNow } from '@/state/clock';
import { useClub } from '@/state/club';
import { useTheme } from '@/theme';

/**
 * Blanche Café, the coffee corner next to the studio with a name of its own: her stamp card (signed in, once Huidly
 * runs the Club), the menu, how it works (walk in without an appointment, pay at the café's own till, a drink ready
 * when you come in for an appointment) and its own hours, all Hawin's, laid over by Huidly's catalogue.
 */
export default function CafeScreen() {
  const theme = useTheme();
  const { t, text } = useI18n();
  const { wide } = useLayout();
  // Her stamp card, once Huidly runs the Club and she is signed in.
  const { card } = useClub();
  const intro = (
    <View style={{ gap: 14 }}>
      <Txt variant="tag" color={theme.c.muted}>
        {text(CAFE_TEXT.eyebrow)}
      </Txt>
      <CafeMark size={wide ? 70 : 58} />
      <Txt variant="body" color={theme.c.inkSoft} style={{ fontSize: 17, lineHeight: 26 }}>
        {text(CAFE_TEXT.intro)}
      </Txt>
    </View>
  );
  return (
    <Screen width="page" gap={32}>
      <IconButton icon="back" label={t('common.back')} tone="line" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      {wide ? (
        <View style={{ flexDirection: 'row', gap: 56, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: 30 }}>
            {intro}
            {card ? <StampCard card={card} /> : null}
            <HowItWorks />
            <Hours />
          </View>
          <View style={{ flex: 1.1 }}>
            <Menu />
          </View>
        </View>
      ) : (
        <>
          {intro}
          {card ? <StampCard card={card} /> : null}
          <Menu />
          <HowItWorks />
          <Hours />
        </>
      )}
    </Screen>
  );
}

/** The menu as a printed card: a group label, then each drink with its price on a hairline. */
function Menu() {
  const theme = useTheme();
  const { text, euro, locale } = useI18n();
  return (
    <View style={{ gap: 22 }}>
      <View style={{ gap: 8 }}>
        <Txt variant="title">{text(CAFE_TEXT.menu)}</Txt>
        <Txt variant="small" color={theme.c.muted}>
          {text(CAFE_TEXT.menuSub).replace('{p}', euro(CAFE.extraShot))}
        </Txt>
      </View>
      {CAFE_MENU.map((group) => (
        <View key={group.id}>
          <Txt variant="tag" color={theme.c.muted} style={{ paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: theme.c.ink }}>
            {text(group.name)}
          </Txt>
          {group.items.map((item) => (
            <View
              key={item.id}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: theme.c.line }}
            >
              <Txt variant="body" style={{ flexShrink: 1 }}>
                {text(item.name)}
              </Txt>
              <Txt variant="bodyStrong" style={{ fontVariant: ['tabular-nums', 'lining-nums'] }}>
                {cafePrice(item.price, locale)}
              </Txt>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Walk in, pay at the bar, ready when you come in for an appointment: three facts on hairlines. */
function HowItWorks() {
  const theme = useTheme();
  const { text } = useI18n();
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: theme.c.ink }}>
      {CAFE_TEXT.facts.map(([title, body], i) => (
        <View key={i} style={{ gap: 4, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: theme.c.line }}>
          <Txt variant="heading">{text(title)}</Txt>
          <Txt variant="small" color={theme.c.inkSoft}>
            {text(body)}
          </Txt>
        </View>
      ))}
    </View>
  );
}

/** The café's own week, Monday first (Hawin's hours, 6 Dec 2026). */
function Hours() {
  const theme = useTheme();
  const { t, text, weekday } = useI18n();
  const now = useNow();
  const place = locationBlanche('nijmegen');
  const today = now.getDay();
  const sample = (dow: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + ((dow - d.getDay() + 7) % 7));
    return d;
  };
  return (
    <View style={{ gap: 10, padding: 20, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
      <Txt variant="heading">{text(CAFE_TEXT.hours)}</Txt>
      <Txt variant="small" color={theme.c.muted}>
        {`${place.address}, ${place.city}`}
      </Txt>
      <View>
        {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
          const h = CAFE_HOURS[dow];
          const on = dow === today;
          return (
            <View key={dow} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.c.line }}>
              <Txt variant={on ? 'bodyStrong' : 'body'} color={on ? theme.c.ink : theme.c.inkSoft}>
                {weekday(sample(dow))}
              </Txt>
              <Txt variant={on ? 'bodyStrong' : 'body'} color={h ? (on ? theme.c.ink : theme.c.inkSoft) : theme.c.muted} style={{ fontVariant: ['tabular-nums', 'lining-nums'] }}>
                {h ? `‎${clock(h.open)} – ${clock(h.close)}` : t('contact.closed')}
              </Txt>
            </View>
          );
        })}
      </View>
    </View>
  );
}
