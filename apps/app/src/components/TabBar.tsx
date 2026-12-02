import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLayout } from '@/layout';
import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { EASE, nativeDriver } from './Motion';
import { Txt } from './Txt';

/** `booking` marks the booking tab: the only one whose mark is bordeaux. */
export type TabSpec = { name: string; label: string; icon: IconName; badge?: number; booking?: boolean };

const BAR_HEIGHT = 58;

/** Room to leave under the content of a tab, so the bar never covers the last block. */
export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();
  return wide ? 40 : BAR_HEIGHT + Math.max(insets.bottom, 8) + 28;
}

/**
 * The tab bar on a phone: crème along the bottom with a hairline on top, espresso icons and labels. The chosen tab gets a
 * short line on the hairline, espresso, or bordeaux for the booking tab, fading in.
 */
export function TabBar({ state, navigateToTab, tabs }: BottomTabBarProps & { tabs: TabSpec[] }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();
  if (wide) return null;
  return (
    <View
      style={{
        position: 'absolute',
        start: 0,
        end: 0,
        bottom: 0,
        backgroundColor: theme.c.paper,
        borderTopWidth: 1,
        borderTopColor: theme.c.line,
        paddingBottom: Math.max(insets.bottom, 8),
      }}
    >
      <View style={{ height: BAR_HEIGHT, width: '100%', maxWidth: 560, alignSelf: 'center', flexDirection: 'row' }}>
        {state.routes.map((route, index) => {
          const tab = tabs.find((t) => t.name === route.name);
          if (!tab) return null;
          const active = index === state.index;
          const press = () => {
            if (!active) Haptics.selectionAsync().catch(() => {});
            navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.label}
              onPress={press}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 }}
            >
              <Mark active={active} color={tab.booking ? theme.c.book : theme.c.ink} />
              <View>
                <Icon name={tab.icon} size={22} color={theme.c.ink} strokeWidth={active ? 1.9 : 1.5} />
                {tab.badge ? <Badge n={tab.badge} /> : null}
              </View>
              <Txt
                variant="caption"
                color={theme.c.ink}
                numberOfLines={1}
                style={{ fontSize: 11, lineHeight: 14, letterSpacing: theme.arabic ? 0 : 0.3, fontFamily: active ? theme.f.strong : theme.f.body }}
              >
                {tab.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** The short line on the hairline above the chosen tab. */
function Mark({ active, color }: { active: boolean; color: string }) {
  const opacity = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(opacity, { toValue: active ? 1 : 0, duration: 180, easing: EASE, useNativeDriver: nativeDriver }).start();
  }, [active, opacity]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', top: -1, left: '50%', marginLeft: -16, width: 32, height: 2, backgroundColor: color, opacity }}
    />
  );
}

function Badge({ n }: { n: number }) {
  const theme = useTheme();
  return (
    <View
      style={{
        position: 'absolute',
        top: -5,
        end: -10,
        minWidth: 17,
        height: 17,
        paddingHorizontal: 4,
        borderRadius: theme.r,
        backgroundColor: theme.c.ink,
        borderWidth: 1.5,
        borderColor: theme.c.paper,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Txt variant="caption" color={theme.c.onInk} style={{ fontSize: 9.5, lineHeight: 11, fontFamily: theme.f.strong }}>
        {String(n)}
      </Txt>
    </View>
  );
}
