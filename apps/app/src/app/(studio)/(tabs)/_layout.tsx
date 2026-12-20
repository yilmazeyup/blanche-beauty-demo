import { Tabs, type BottomTabNavigationOptions } from 'expo-router/js-tabs';

import { EASE } from '@/components/Motion';
import { TabBar, type TabSpec } from '@/components/TabBar';
import { useI18n } from '@/i18n';
import { useClubLive } from '@/state/club';
import { useTheme } from '@/theme';

/** Switching tabs is a short cross-fade, as quiet as the website's pages. */
const transition: Pick<BottomTabNavigationOptions, 'animation' | 'sceneStyleInterpolator' | 'transitionSpec'> = {
  animation: 'fade',
  transitionSpec: { animation: 'timing', config: { duration: 220, easing: EASE } },
  sceneStyleInterpolator: ({ current }) => ({
    sceneStyle: {
      opacity: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
    },
  }),
};

export default function StudioTabs() {
  const { t } = useI18n();
  const theme = useTheme();
  // The Club tab shows only once Huidly runs Blanche's Club (state/club.ts); until then there are four tabs.
  const live = useClubLive();
  const tabs: TabSpec[] = [
    { name: 'index', label: t('tab.home'), icon: 'home' },
    ...(live ? [{ name: 'club', label: t('tab.club'), icon: 'crown' } as TabSpec] : []),
    { name: 'boeken', label: t('tab.book'), icon: 'calendar', booking: true },
    { name: 'shop', label: t('tab.shop'), icon: 'bag' },
    { name: 'mijn', label: t('tab.me'), icon: 'user' },
  ];
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.c.paper }, ...transition }}
      tabBar={(props) => <TabBar {...props} tabs={tabs} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="club" />
      <Tabs.Screen name="boeken" />
      <Tabs.Screen name="shop" />
      <Tabs.Screen name="mijn" />
    </Tabs>
  );
}
