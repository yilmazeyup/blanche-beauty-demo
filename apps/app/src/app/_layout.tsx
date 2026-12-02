import { Amiri_400Regular, Amiri_700Bold } from '@expo-google-fonts/amiri';
import { IBMPlexSansArabic_400Regular, IBMPlexSansArabic_500Medium, IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic';
import { PinyonScript_400Regular } from '@expo-google-fonts/pinyon-script';
import { LOCALES, type Locale } from '@blanche/shared';
import { useFonts } from 'expo-font';
import * as Linking from 'expo-linking';
import { LocaleProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DeviceFrame, useDeviceFrame, useFramedPath } from '@/components/DeviceFrame';
import { Intro } from '@/components/Intro';
import { SiteHeader } from '@/components/SiteHeader';
import { ToastProvider } from '@/components/Toast';
import { useLayout } from '@/layout';
import { AccountProvider } from '@/state/account';
import { DemoProvider, useDemo } from '@/state/demo';
import { keepFromHuidly, loadFromHuidly } from '@/state/huidly';
import { useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Titles in Noto Serif Display, everything else in Instrument Sans, as on the website (both OFL, in assets/fonts with their
  // licences); Pinyon Script only for the logo; Arabic keeps Amiri and IBM Plex Sans Arabic.
  const [loaded, error] = useFonts({
    NotoSerifDisplay_400Regular: require('../../assets/fonts/NotoSerifDisplay-Regular.ttf'),
    NotoSerifDisplay_400Regular_Italic: require('../../assets/fonts/NotoSerifDisplay-Italic.ttf'),
    InstrumentSans_400Regular: require('../../assets/fonts/InstrumentSans-Regular.ttf'),
    InstrumentSans_500Medium: require('../../assets/fonts/InstrumentSans-Medium.ttf'),
    InstrumentSans_600SemiBold: require('../../assets/fonts/InstrumentSans-SemiBold.ttf'),
    PinyonScript_400Regular,
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    Amiri_400Regular,
    Amiri_700Bold,
  });

  // On a big screen the app shows inside a phone (components/DeviceFrame.web.tsx): this page is then only the frame,
  // and the app itself, with Huidly's menu, loads inside the phone.
  const framed = useDeviceFrame();
  // Blanche's menu, prices and opening hours come from Huidly, asked for while the splash still shows (at most 4 s;
  // after that the app starts from its own copy and the answer is laid over it when it comes).
  const [menu, setMenu] = useState(framed);
  useEffect(() => {
    if (framed) return;
    loadFromHuidly().finally(() => setMenu(true));
    keepFromHuidly();
  }, [framed]);

  const ready = (loaded || error) && menu;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  if (framed) {
    return (
      <SafeAreaProvider>
        <DemoProvider>
          <DeviceFrame />
        </DemoProvider>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <DemoProvider>
        <AccountProvider>
          <Shell />
        </AccountProvider>
      </DemoProvider>
    </SafeAreaProvider>
  );
}

/** Applies the page colour and the reading direction (Arabic flips the whole layout). */
function Shell() {
  const theme = useTheme();
  const direction = theme.rtl ? 'rtl' : 'ltr';
  const { setLocale } = useDemo();
  const { wide } = useLayout();
  useFramedPath();
  // The opening animation plays once, each time the app starts; on the web ?intro=0 skips it (for screenshots and links).
  const [intro, setIntro] = useState(() => !(Platform.OS === 'web' && new URLSearchParams(globalThis.location?.search ?? '').get('intro') === '0'));
  // A link such as blanchebeauty://?lang=ar opens the demo straight in that language.
  const url = Linking.useURL();
  useEffect(() => {
    const lang = url ? Linking.parse(url).queryParams?.lang : undefined;
    if (typeof lang === 'string' && (LOCALES as readonly string[]).includes(lang)) setLocale(lang as Locale);
  }, [url, setLocale]);
  return (
    <LocaleProvider direction={direction}>
      <View style={{ flex: 1, direction, backgroundColor: theme.c.paper }}>
        <ToastProvider>
          <StatusBar style="dark" />
          {wide ? <SiteHeader /> : null}
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.c.paper } }}>
            <Stack.Screen name="(studio)" />
            <Stack.Screen name="instellingen" options={{ presentation: 'modal' }} />
          </Stack>
        </ToastProvider>
        {intro ? <Intro onDone={() => setIntro(false)} /> : null}
      </View>
    </LocaleProvider>
  );
}
