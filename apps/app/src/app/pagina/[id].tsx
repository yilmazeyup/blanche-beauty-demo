import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { IconButton } from '@/components/Button';
import { useModalTop } from '@/components/Screen';
import { SiteView } from '@/components/SiteView';
import { Txt } from '@/components/Txt';
import { useI18n, type BlancheKey } from '@/i18n';
import { useLayout } from '@/layout';
import { openSiteLink, type SitePage } from '@/links';
import { useTheme } from '@/theme';

const PAGES: Record<SitePage, { path: string; title: BlancheKey }> = {
  privacy: { path: 'privacy/', title: 'settings.privacy' },
  voorwaarden: { path: 'voorwaarden/', title: 'settings.terms' },
};

/**
 * The privacy statement and the terms, on a sheet of the app: the website's own text (one place to keep right), under
 * the app's title and close button. `deel` is the heading it starts at, such as the right of withdrawal ("herroepen").
 */
export default function SitePageScreen() {
  const theme = useTheme();
  const { t } = useI18n();
  const { gutter } = useLayout();
  const top = useModalTop();
  const { id, deel } = useLocalSearchParams<{ id: string; deel?: string }>();
  const page = PAGES[id as SitePage];
  if (!page) return <Redirect href="/" />;
  return (
    <View style={{ flex: 1, backgroundColor: theme.c.paper }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          paddingTop: top,
          paddingBottom: 12,
          paddingHorizontal: gutter,
          borderBottomWidth: 1,
          borderBottomColor: theme.c.line,
        }}
      >
        <Txt variant="title" style={{ flex: 1 }}>
          {t(page.title)}
        </Txt>
        <IconButton icon="close" label={t('common.close')} tone="line" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
      <SiteView path={page.path} part={deel} title={t(page.title)} background={theme.c.paper} onMessage={(said) => (said.is === 'link' ? openSiteLink(said.href) : undefined)} />
    </View>
  );
}
