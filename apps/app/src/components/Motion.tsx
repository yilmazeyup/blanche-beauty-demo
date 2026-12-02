import * as Haptics from 'expo-haptics';
import { Children, isValidElement, useEffect, useMemo, useRef, type PropsWithChildren, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

/** The web has no native animation driver; asking for it there only logs a warning. */
export const nativeDriver = Platform.OS !== 'web';

/**
 * Blanche moves quietly, as the website does: short fades that rise a few points and ease out, no springs, no bounce.
 * Feedback under the finger takes 100–200 ms, a block fading in about 400.
 */
export const EASE = Easing.bezier(0.22, 1, 0.36, 1);

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((on) => {
    reduceMotion = on;
  })
  .catch(() => {});
export const prefersReducedMotion = () => reduceMotion;

type FadeProps = PropsWithChildren<{ delay?: number; rise?: number; style?: StyleProp<ViewStyle> }>;

/** Fades its content in once, rising a few points (at most 12). With reduced motion it is simply there. */
export function FadeIn({ delay = 0, rise = 8, style, children }: FadeProps) {
  const progress = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    const animation = Animated.timing(progress, { toValue: 1, delay, duration: 420, easing: EASE, useNativeDriver: nativeDriver });
    animation.start();
    return () => animation.stop();
  }, [progress, delay]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [Math.min(rise, 12), 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Lets the blocks of a page fade in one shortly after the other, once, when it opens. */
export function Cascade({ children, step = 50, start = 0 }: { children: ReactNode; step?: number; start?: number }) {
  return (
    <>
      {Children.toArray(children).map((child, index) => (
        <FadeIn key={isValidElement(child) && child.key != null ? child.key : index} delay={start + Math.min(index, 6) * step}>
          {child}
        </FadeIn>
      ))}
    </>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type TapProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  haptic?: boolean;
};

/** Anything tappable: it dims a little under the finger and comes back, in a fifth of a second. */
export function Tap({ style, children, haptic = true, onPressIn, onPressOut, onPress, ...rest }: TapProps) {
  const dim = useRef(new Animated.Value(1)).current;
  const to = (value: number, duration: number) => Animated.timing(dim, { toValue: value, duration, easing: EASE, useNativeDriver: nativeDriver }).start();
  // A faded look of its own (e.g. something that cannot be chosen) stays, and the dimming comes on top of it.
  const own = StyleSheet.flatten(style)?.opacity;
  const opacity = useMemo(() => (typeof own === 'number' && own !== 1 ? Animated.multiply(dim, own) : dim), [dim, own]);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      onPressIn={(e) => {
        to(0.66, 90);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1, 180);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={[style, { opacity }]}
    >
      {children}
    </AnimatedPressable>
  );
}
