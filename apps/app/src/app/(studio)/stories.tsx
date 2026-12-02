import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/Button';
import { FadeIn } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Txt } from '@/components/Txt';
import { lookById, STORIES, STUDIO } from '@/data';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

const FRAME_MS = 5200;

/** The studio's stories full screen: bars along the top fill up, a tap moves on, and each story ends in something to book. */
export default function StoriesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t, text } = useI18n();
  const { start } = useLocalSearchParams<{ start?: string }>();
  const [story, setStory] = useState(() =>
    Math.max(
      0,
      STORIES.findIndex((s) => s.id === start),
    ),
  );
  const [frame, setFrame] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const current = STORIES[story];
  const shot = current.frames[frame];

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const next = () => {
    if (frame < current.frames.length - 1) setFrame(frame + 1);
    else if (story < STORIES.length - 1) {
      setStory(story + 1);
      setFrame(0);
    } else close();
  };
  const previous = () => {
    if (frame > 0) setFrame(frame - 1);
    else if (story > 0) {
      setStory(story - 1);
      setFrame(0);
    }
  };

  useEffect(() => {
    progress.setValue(0);
    const run = Animated.timing(progress, { toValue: 1, duration: FRAME_MS, easing: Easing.linear, useNativeDriver: false });
    run.start(({ finished }) => finished && next());
    return () => run.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, frame]);

  const cta = current.cta;
  const act = () => {
    if (cta.kind === 'club') router.replace('/club');
    else if (cta.kind === 'service') router.replace({ pathname: '/behandeling/[id]', params: { id: cta.id } });
    else {
      const look = lookById(cta.id);
      if (look)
        router.replace({
          pathname: '/afspraak/[serviceId]',
          params: { serviceId: look.service, look: look.id, shade: look.shade, ...(look.by ? { stylist: look.by } : null) },
        });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.c.ink }}>
      <FadeIn key={`${story}-${frame}`} rise={0} style={StyleSheet.absoluteFill}>
        <Photo photo={shot.photo} style={StyleSheet.absoluteFill} scrim />
      </FadeIn>
      <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} style={{ flex: 1 }} onPress={previous} />
        <Pressable accessibilityRole="button" accessibilityLabel={t('stories.next')} style={{ flex: 2 }} onPress={next} />
      </View>
      <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, gap: 12 }} pointerEvents="box-none">
        <View style={{ flexDirection: 'row', gap: 4, direction: 'ltr' }}>
          {current.frames.map((_, i) => (
            <View key={i} style={{ flex: 1, height: 2, backgroundColor: 'rgba(246, 240, 231, 0.35)', overflow: 'hidden' }}>
              <Animated.View
                style={{
                  height: '100%',
                  backgroundColor: theme.c.onInk,
                  width: i < frame ? '100%' : i > frame ? '0%' : progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                }}
              />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} pointerEvents="box-none">
          <View style={{ width: 36, height: 36, borderRadius: theme.r, backgroundColor: theme.c.paper, alignItems: 'center', justifyContent: 'center' }}>
            <Txt variant="title" style={{ fontFamily: theme.f.script, fontSize: 24, lineHeight: 34 }}>
              B
            </Txt>
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="smallStrong" color={theme.c.onInk}>{`@${STUDIO.instagram}`}</Txt>
            <Txt variant="caption" color={theme.c.onInkSoft}>
              {text(current.label)}
            </Txt>
          </View>
          <IconButton icon="close" label={t('common.close')} tone="dark" onPress={close} />
        </View>
      </View>
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 24, gap: 14 }} pointerEvents="box-none">
        <FadeIn key={`t-${story}-${frame}`} delay={120}>
          <Txt variant="display" color={theme.c.onInk} style={{ fontSize: 40, lineHeight: 46 }}>
            {text(shot.title)}
          </Txt>
        </FadeIn>
        <FadeIn key={`b-${story}-${frame}`} delay={220}>
          <Txt variant="body" color={theme.c.onInkSoft} style={{ fontSize: 17, lineHeight: 26 }}>
            {text(shot.body)}
          </Txt>
        </FadeIn>
        <Button
          label={cta.kind === 'club' ? t('stories.club') : cta.kind === 'look' ? t('stories.look') : t('stories.service')}
          kind="light"
          iconAfter="arrow"
          onPress={act}
        />
      </View>
    </View>
  );
}
