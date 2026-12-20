import { LOCALE_NAMES, LOCALES, SITE, STUDIO } from '@blanche/shared';
import { router } from 'expo-router';
import { Linking, View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Tap } from '@/components/Motion';
import { Screen, useModalTop } from '@/components/Screen';
import { AccountActions, Initial } from '@/components/SignIn';
import { Txt } from '@/components/Txt';
import { Wordmark } from '@/components/Wordmark';
import { useI18n } from '@/i18n';
import { useAccount } from '@/state/account';
import { useClubLive } from '@/state/club';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

export default function Settings() {
  const theme = useTheme();
  const { t } = useI18n();
  const { locale, setLocale } = usePrefs();
  const { me } = useAccount();
  const clubLive = useClubLive();
  const top = useModalTop();

  return (
    <Screen gap={26} sheet contentStyle={{ paddingTop: top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt variant="display">{t('settings.title')}</Txt>
        <IconButton icon="close" label={t('common.close')} tone="line" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="tag" color={theme.c.muted}>
          {t('settings.language')}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {LOCALES.map((code) => {
            const on = code === locale;
            return (
              <Tap
                key={code}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setLocale(code)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  minHeight: 48,
                  paddingHorizontal: 18,
                  borderRadius: theme.r,
                  borderWidth: 1,
                  borderColor: on ? theme.c.ink : theme.c.lineStrong,
                  backgroundColor: on ? theme.c.ink : theme.c.field,
                }}
              >
                {on ? <Icon name="check" size={16} color={theme.c.onInk} strokeWidth={2} /> : null}
                <Txt
                  variant="bodyStrong"
                  color={on ? theme.c.onInk : theme.c.ink}
                  style={code === 'ar' ? { fontFamily: 'IBMPlexSansArabic_500Medium' } : undefined}
                >
                  {LOCALE_NAMES[code]}
                </Txt>
              </Tap>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="tag" color={theme.c.muted}>
          {t('settings.account')}
        </Txt>
        {me ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
              <Initial me={me} size={42} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="bodyStrong" numberOfLines={1}>
                  {me.name || me.email}
                </Txt>
                <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
                  {me.email}
                </Txt>
              </View>
            </View>
            <AccountActions />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, padding: 14, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
            <Initial me={null} size={42} />
            <Txt variant="body" style={{ flex: 1 }}>
              {t('settings.notSignedIn')}
            </Txt>
            <Button
              label={t('account.signIn')}
              kind="ink"
              size="sm"
              onPress={() => {
                if (router.canGoBack()) router.back();
                router.navigate('/mijn');
              }}
            />
          </View>
        )}
      </View>

      <View style={{ gap: 12 }}>
        <Txt variant="tag" color={theme.c.muted}>
          {t('settings.privacyTitle')}
        </Txt>
        <Txt variant="small" color={theme.c.inkSoft}>
          {me && clubLive ? t('settings.dataClub') : t('settings.data')}
        </Txt>
        <Tap
          onPress={() => Linking.openURL(SITE.privacy).catch(() => {})}
          accessibilityRole="link"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.line }}
        >
          <Icon name="help" size={19} />
          <Txt variant="bodyStrong" style={{ flex: 1 }}>
            {t('settings.privacy')}
          </Txt>
          <Icon name="arrow" size={16} color={theme.c.muted} />
        </Tap>
        <Tap
          onPress={() => Linking.openURL(SITE.terms).catch(() => {})}
          accessibilityRole="link"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 14, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.line }}
        >
          <Icon name="ticket" size={19} />
          <Txt variant="bodyStrong" style={{ flex: 1 }}>
            {t('settings.terms')}
          </Txt>
          <Icon name="arrow" size={16} color={theme.c.muted} />
        </Tap>
      </View>

      <View style={{ alignItems: 'center', paddingTop: 20, gap: 6 }}>
        <Wordmark size={40} />
        <Txt variant="caption" color={theme.c.muted}>
          {t('settings.by')}
        </Txt>
        <Txt variant="caption" color={theme.c.muted} align="center">
          {`${STUDIO.name} · ${t('contact.kvk', { n: STUDIO.kvk })} · ${STUDIO.email}`}
        </Txt>
      </View>
    </Screen>
  );
}
