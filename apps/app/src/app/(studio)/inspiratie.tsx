import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, useWindowDimensions, View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { LookCard } from '@/components/LookCard';
import { EASE, nativeDriver, FadeIn, Tap } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Rail, Screen, useModalTop } from '@/components/Screen';
import { Tag } from '@/components/Tag';
import { Txt } from '@/components/Txt';
import { LENGTH_NAMES, LOOKS, polishById, serviceById, SHAPE_NAMES, stylistById, type Look } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { useDemo } from '@/state/demo';
import { useTheme } from '@/theme';

/** Swipe through finished sets: right to keep it on your moodboard, left to skip. The stylist sees what you saved. */
export default function InspoScreen() {
  const theme = useTheme();
  const { t, text } = useI18n();
  const top = useModalTop();
  const { width } = useWindowDimensions();
  const { wide } = useLayout();
  const { saved, toggleSaved } = useDemo();
  const [index, setIndex] = useState(0);
  const deck = LOOKS;
  const cardWidth = Math.min(width - 40, wide ? 400 : 380);
  const x = useRef(new Animated.Value(0)).current;
  const done = index >= deck.length;

  const fly = (dir: 1 | -1) => {
    const look = deck[index];
    if (!look) return;
    if (dir === 1 && !saved.includes(look.id)) toggleSaved(look.id);
    Haptics.impactAsync(dir === 1 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.timing(x, { toValue: dir * (width + 120), duration: 260, easing: EASE, useNativeDriver: nativeDriver }).start(() => {
      x.setValue(0);
      setIndex((i) => i + 1);
    });
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8,
        onPanResponderMove: (_, g) => x.setValue(g.dx),
        onPanResponderRelease: (_, g) => {
          if (g.dx > 110) fly(1);
          else if (g.dx < -110) fly(-1);
          else Animated.timing(x, { toValue: 0, duration: 200, easing: EASE, useNativeDriver: nativeDriver }).start();
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [index, width, saved],
  );

  const rotate = x.interpolate({ inputRange: [-width, 0, width], outputRange: ['-5deg', '0deg', '5deg'] });
  const like = x.interpolate({ inputRange: [0, 120], outputRange: [0, 1], extrapolate: 'clamp' });
  const nope = x.interpolate({ inputRange: [-120, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const keep = LOOKS.filter((l) => saved.includes(l.id));

  /** A look as a card: the photo, and under it on sand the name in the serif and what it is made of. */
  const card = (look: Look) => {
    const shade = polishById(look.shade);
    const service = serviceById(look.service);
    return (
      <View style={{ width: cardWidth, height: cardWidth * 1.32, borderRadius: theme.r, overflow: 'hidden', backgroundColor: theme.c.sand, borderWidth: 1, borderColor: theme.c.line }}>
        <Photo photo={look.photo} style={{ flex: 1 }}>
          {look.own ? (
            <View style={{ position: 'absolute', top: 14, start: 14 }}>
              <Tag label={t('inspo.own')} caps bg="rgba(255, 253, 248, 0.94)" />
            </View>
          ) : null}
        </Photo>
        <View style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, gap: 10 }}>
          <Txt variant="display" numberOfLines={1} style={{ fontSize: 32, lineHeight: 38 }}>
            {look.name}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Tag label={text(service.name)} bg={theme.c.field} />
            <Tag label={shade.name} bg={theme.c.field} icon="polish" />
            <Tag label={`${text(LENGTH_NAMES[look.length])} · ${text(SHAPE_NAMES[look.shape])}`} bg={theme.c.field} icon="hand" />
            {look.by ? <Tag label={stylistById(look.by).name} bg={theme.c.field} icon="user" /> : null}
          </View>
        </View>
      </View>
    );
  };

  return (
    <Screen sheet gap={22} contentStyle={{ paddingTop: top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Tag label={t('inspo.count', { n: Math.min(index + 1, deck.length), total: deck.length })} icon="cards" />
        <IconButton icon="close" label={t('common.close')} tone="line" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
      <Txt variant="display">{t('inspo.title')}</Txt>

      <View style={{ height: cardWidth * 1.32 + 10, alignItems: 'center' }}>
        {done ? (
          <FadeIn
            style={{
              width: cardWidth,
              height: cardWidth * 1.32,
              borderRadius: theme.r,
              backgroundColor: theme.c.sand,
              padding: 26,
              justifyContent: 'center',
              gap: 14,
            }}
          >
            <Icon name="heartFill" size={34} color={theme.c.ink} />
            <Txt variant="display">{t('inspo.doneTitle')}</Txt>
            <Txt variant="body" color={theme.c.inkSoft}>
              {t('inspo.doneBody', { n: keep.length })}
            </Txt>
            <Button label={t('inspo.again')} kind="outline" size="md" icon="refresh" onPress={() => setIndex(0)} style={{ alignSelf: 'flex-start' }} />
          </FadeIn>
        ) : (
          <>
            {deck[index + 1] ? (
              <View style={{ position: 'absolute', opacity: 0.6, transform: [{ scale: 0.95 }, { translateY: 12 }] }}>{card(deck[index + 1])}</View>
            ) : null}
            <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: x }, { rotate }] }}>
              {card(deck[index])}
              {/* While she drags, a plain label fades in: keep on one side, skip on the other. */}
              <Animated.View style={{ position: 'absolute', top: 18, start: 18, opacity: like }}>
                <View style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: theme.r, backgroundColor: theme.c.ink }}>
                  <Txt variant="button" color={theme.c.onInk}>
                    {t('inspo.keep')}
                  </Txt>
                </View>
              </Animated.View>
              <Animated.View style={{ position: 'absolute', top: 18, end: 18, opacity: nope }}>
                <View
                  style={{
                    paddingHorizontal: 14,
                    minHeight: 40,
                    justifyContent: 'center',
                    borderRadius: theme.r,
                    borderWidth: 1,
                    borderColor: theme.c.ink,
                    backgroundColor: 'rgba(255, 253, 248, 0.94)',
                  }}
                >
                  <Txt variant="button" color={theme.c.ink}>
                    {t('inspo.skip')}
                  </Txt>
                </View>
              </Animated.View>
            </Animated.View>
          </>
        )}
      </View>

      {done ? null : (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, alignItems: 'center' }}>
          <Tap onPress={() => fly(-1)} accessibilityLabel={t('inspo.skip')}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: theme.r,
                backgroundColor: theme.c.field,
                borderWidth: 1,
                borderColor: theme.c.lineStrong,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="close" size={22} />
            </View>
          </Tap>
          <Button
            label={t('look.book')}
            style={{ minWidth: 140 }}
            onPress={() => {
              const look = deck[index];
              router.replace({
                pathname: '/afspraak/[serviceId]',
                params: { serviceId: look.service, look: look.id, shade: look.shade, ...(look.by ? { stylist: look.by } : null) },
              });
            }}
          />
          <Tap onPress={() => fly(1)} accessibilityLabel={t('inspo.keep')}>
            <View style={{ width: 56, height: 56, borderRadius: theme.r, backgroundColor: theme.c.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="heartFill" size={22} color={theme.c.onInk} />
            </View>
          </Tap>
        </View>
      )}

      {keep.length ? (
        <View style={{ gap: 12 }}>
          <Txt variant="title">{t('inspo.saved', { n: keep.length })}</Txt>
          <Rail gap={12} wrap={false}>
            {keep.map((look) => (
              <LookCard key={look.id} look={look} width={140} />
            ))}
          </Rail>
        </View>
      ) : null}
    </Screen>
  );
}
