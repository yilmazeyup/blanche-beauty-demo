import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { EASE, nativeDriver, prefersReducedMotion } from './Motion';
import { Txt } from './Txt';

const SCRIPT = 76;

/**
 * The opening: on the crème page "Blanche" is written out from left to right as if with a pen, BEAUTY and the line under
 * it fade in, and then the page fades away to show the app. About two and a half seconds; a tap skips it.
 */
export function Intro({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  const { width } = useWindowDimensions();
  const write = useRef(new Animated.Value(0)).current;
  const beauty = useRef(new Animated.Value(0)).current;
  const tagline = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(0)).current;
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };

  useEffect(() => {
    if (prefersReducedMotion()) {
      const id = setTimeout(finish, 600);
      return () => clearTimeout(id);
    }
    const sequence = Animated.sequence([
      Animated.delay(150),
      Animated.timing(write, { toValue: 1, duration: 1050, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
      Animated.timing(beauty, { toValue: 1, duration: 420, easing: EASE, useNativeDriver: nativeDriver }),
      Animated.timing(tagline, { toValue: 1, duration: 360, easing: EASE, useNativeDriver: nativeDriver }),
      Animated.delay(420),
      Animated.timing(out, { toValue: 1, duration: 420, easing: EASE, useNativeDriver: nativeDriver }),
    ]);
    sequence.start(({ finished }) => finished && finish());
    return () => sequence.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The written word is revealed by a window that widens; the script itself never moves.
  const scriptWidth = Math.min(width - 40, SCRIPT * 4.6);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 100, opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Blanche Beauty"
        onPress={finish}
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.c.paper, alignItems: 'center', justifyContent: 'center' }]}
      >
        <View style={{ alignItems: 'center', direction: 'ltr' }}>
          <View style={{ width: scriptWidth, height: SCRIPT * 1.35 }}>
            <Animated.View
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                overflow: 'hidden',
                width: write.interpolate({ inputRange: [0, 1], outputRange: [0, scriptWidth] }),
              }}
            >
              <Text
                style={{
                  width: scriptWidth,
                  textAlign: 'center',
                  fontFamily: theme.f.script,
                  fontSize: SCRIPT,
                  lineHeight: SCRIPT * 1.35,
                  color: theme.c.ink,
                }}
              >
                Blanche
              </Text>
            </Animated.View>
          </View>
          <Animated.Text
            style={{
              marginTop: -SCRIPT * 0.12,
              marginStart: SCRIPT * 0.16,
              fontFamily: 'InstrumentSans_500Medium',
              fontSize: SCRIPT * 0.24,
              lineHeight: SCRIPT * 0.32,
              letterSpacing: SCRIPT * 0.16,
              color: theme.c.ink,
              opacity: beauty,
              transform: [{ translateY: beauty.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
            }}
          >
            BEAUTY
          </Animated.Text>
          <Animated.View
            style={{ marginTop: 30, opacity: tagline, transform: [{ translateY: tagline.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}
          >
            <Txt variant="tag" color={theme.c.muted} align="center">
              {t('intro.tagline')}
            </Txt>
          </Animated.View>
        </View>
      </Pressable>
    </Animated.View>
  );
}
