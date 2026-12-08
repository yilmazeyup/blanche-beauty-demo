import { router } from 'expo-router';
import { View } from 'react-native';

import { IconButton } from '@/components/Button';
import { CafeMark, CafeStamps } from '@/components/Cafe';
import { QrCode } from '@/components/QrCode';
import { Screen } from '@/components/Screen';
import { Tag } from '@/components/Tag';
import { Txt } from '@/components/Txt';
import { CAFE, CAFE_HOURS, CAFE_MENU, CAFE_TEXT, cafeCode, cafePrice, locationBlanche, MEMBER } from '@/data';
import { clock, useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { firstName, useAccount } from '@/state/account';
import { useStudio } from '@/studio';
import { useTheme } from '@/theme';

/**
 * Blanche Café, the coffee corner next to the studio with a name of its own: the stamp card (every fifth coffee half
 * price), the code to show at the bar, the menu, and how it works: walk in without an appointment, pay at the café's own
 * till, open when the studio is. The menu, prices and discount are a proposal; the stamps are a demo.
 */
export default function CafeScreen() {
  const theme = useTheme();
  const { t, text } = useI18n();
  const { wide } = useLayout();
  const first = (
    <View style={{ gap: 26 }}>
      <View style={{ gap: 14 }}>
        <Txt variant="tag" color={theme.c.muted}>
          {text(CAFE_TEXT.eyebrow)}
        </Txt>
        <CafeMark size={wide ? 70 : 58} />
        <Txt variant="body" color={theme.c.inkSoft} style={{ fontSize: 17, lineHeight: 26 }}>
          {text(CAFE_TEXT.intro)}
        </Txt>
      </View>
      <StampCard />
      <BarCode />
    </View>
  );
  const second = (
    <View style={{ gap: 30 }}>
      <Menu />
      <HowItWorks />
      <Hours />
      <Txt variant="caption" color={theme.c.muted}>
        {text(CAFE_TEXT.note)}
      </Txt>
    </View>
  );
  return (
    <Screen width="page" gap={32}>
      <IconButton icon="back" label={t('common.back')} tone="line" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      {wide ? (
        <View style={{ flexDirection: 'row', gap: 56, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>{first}</View>
          <View style={{ flex: 1.1 }}>{second}</View>
        </View>
      ) : (
        <>
          {first}
          {second}
        </>
      )}
    </Screen>
  );
}

/** The stamp card on espresso: whose it is, five cups, how many to go. */
function StampCard() {
  const theme = useTheme();
  const { text } = useI18n();
  const { me } = useAccount();
  const name = firstName(me) || MEMBER.firstName;
  const toGo = CAFE.card - 1 - CAFE.demoStamps;
  return (
    <View style={{ borderRadius: theme.r, backgroundColor: theme.c.ink, padding: 22, gap: 20 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ gap: 4, flex: 1 }}>
          <Txt variant="tag" color={theme.c.onInkMuted}>
            {text(CAFE_TEXT.cardTitle)}
          </Txt>
          <Txt variant="title" color={theme.c.onInk}>
            {name}
          </Txt>
        </View>
        <Tag label={text(CAFE_TEXT.demo)} caps outline color={theme.c.onInkMuted} />
      </View>
      <CafeStamps stamps={CAFE.demoStamps} dark size={48} />
      <View style={{ gap: 6, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255, 253, 248, 0.18)' }}>
        <Txt variant="bodyStrong" color={theme.c.onInk}>
          {text(CAFE_TEXT.cardToGo).replace('{n}', String(toGo))}
        </Txt>
        <Txt variant="small" color={theme.c.onInkSoft}>
          {`${text(CAFE_TEXT.cardRule)} (${text(CAFE_TEXT.proposalInline)})`}
        </Txt>
      </View>
    </View>
  );
}

/** The code the bar scans to add a stamp (a decorative code in the demo). */
function BarCode() {
  const theme = useTheme();
  const { text } = useI18n();
  const { me } = useAccount();
  const code = cafeCode(firstName(me) || MEMBER.firstName);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, padding: 18, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
      <View style={{ padding: 8, backgroundColor: theme.c.field }}>
        <QrCode seed={11} cell={4} color={theme.c.ink} />
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Txt variant="bodyStrong">{text(CAFE_TEXT.codeTitle)}</Txt>
        <Txt variant="small" color={theme.c.inkSoft}>
          {text(CAFE_TEXT.codeText)}
        </Txt>
        <Txt variant="caption" color={theme.c.muted} style={{ writingDirection: 'ltr', letterSpacing: 1 }}>
          {code}
        </Txt>
      </View>
    </View>
  );
}

/** The menu as a printed card: a group label, then each drink with its example price on a hairline. */
function Menu() {
  const theme = useTheme();
  const { text, euro, locale } = useI18n();
  return (
    <View style={{ gap: 22 }}>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Txt variant="title">{text(CAFE_TEXT.menu)}</Txt>
          <Tag label={text(CAFE_TEXT.proposal)} caps outline color={theme.c.muted} />
        </View>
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
  const { now } = useStudio();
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
