import { router, usePathname } from 'expo-router';
import { View } from 'react-native';

import { useI18n } from '@/i18n';
import { PAGE_WIDTH } from '@/layout';
import { useDemo } from '@/state/demo';
import { useTheme } from '@/theme';

import { Button, IconButton } from './Button';
import { Tap } from './Motion';
import { Txt } from './Txt';
import { Wordmark } from './Wordmark';

const LINKS = [
  { path: '/', key: 'tab.home' },
  { path: '/boeken', key: 'tab.book' },
  { path: '/club', key: 'tab.club' },
  { path: '/shop', key: 'tab.shop' },
  { path: '/mijn', key: 'tab.me' },
] as const;

/** On a computer screen the app reads like the website: the logo, the menu in spaced capitals and the bordeaux booking button along the top. */
export function SiteHeader() {
  const theme = useTheme();
  const { t } = useI18n();
  const path = usePathname();
  const { cart } = useDemo();
  const inCart = cart.reduce((n, l) => n + l.qty, 0);
  return (
    <View style={{ backgroundColor: theme.c.paper, borderBottomWidth: 1, borderBottomColor: theme.c.line, zIndex: 10 }}>
      <View
        style={{
          width: '100%',
          maxWidth: PAGE_WIDTH + 80,
          alignSelf: 'center',
          paddingHorizontal: 40,
          height: 84,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 28,
        }}
      >
        <Tap onPress={() => router.navigate('/')} accessibilityLabel="Blanche Beauty" haptic={false}>
          <Wordmark size={34} />
        </Tap>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 28 }}>
          {LINKS.map((link) => {
            const on = link.path === '/' ? path === '/' : path.startsWith(link.path);
            return (
              <Tap
                key={link.path}
                haptic={false}
                onPress={() => router.navigate(link.path)}
                style={{ height: 44, justifyContent: 'center' }}
              >
                <View style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: on ? theme.c.ink : 'transparent' }}>
                  <Txt variant="tag" color={theme.c.ink} style={{ fontFamily: theme.f.medium, fontSize: 12 }}>
                    {t(link.key)}
                  </Txt>
                </View>
              </Tap>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {/* The cart only holds Club passes (a demo), so the bag shows only when something is in it. */}
          {inCart ? <IconButton icon="bag" label={t('shop.cart')} tone="line" badge={inCart} onPress={() => router.push('/winkelmand')} /> : null}
          <IconButton icon="globe" label={t('settings.title')} tone="line" onPress={() => router.push('/instellingen')} />
          <Button label={t('cta.bookNow')} size="md" onPress={() => router.navigate('/boeken')} />
        </View>
      </View>
    </View>
  );
}
