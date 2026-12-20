import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { FadeIn, Tap } from '@/components/Motion';
import { Pills } from '@/components/Pills';
import { Footer, Screen, useModalTop } from '@/components/Screen';
import { Tag } from '@/components/Tag';
import { TryOnHand } from '@/components/TryOn';
import { Txt } from '@/components/Txt';
import { POLISH, POLISH_FAMILIES, polishById, SITE, type PolishShade } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

type Family = 'all' | PolishShade['family'];

/** Whether white reads better than ink on a colour (the tick on a chosen swatch). */
const isDark = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 150;
};

/** Try a gel colour on a real hand before booking: tap a swatch and the nails change colour. */
export default function ShadeStudio() {
  const theme = useTheme();
  const { t } = useI18n();
  const { wide } = useLayout();
  const top = useModalTop();
  const prefs = usePrefs();
  const [family, setFamily] = useState<Family>('all');
  const [shade, setShade] = useState<PolishShade>(() => (prefs.shade ? polishById(prefs.shade) : polishById('truered')));
  const previous = useRef<PolishShade | null>(null);
  const shown = POLISH.filter((p) => family === 'all' || p.family === family);

  const choose = (p: PolishShade) => {
    if (p.id === shade.id) return;
    previous.current = shade;
    setShade(p);
    prefs.setShade(p.id);
    Haptics.selectionAsync().catch(() => {});
  };

  const book = () => {
    // A nude shade is BIAB nude; any other colour is nail art level 2 (gel polish), as on Hawin's menu (6 Dec 2026).
    const nude = shade.family === 'nude';
    router.replace({ pathname: '/afspraak/[serviceId]', params: { serviceId: nude ? 'biab-nude' : 'biab-art-2', shade: shade.id, ...(nude ? {} : { art: 'gel-polish' }) } });
  };

  /**
   * "Live op je hand" lives on the website (myblanche.nl/kleurstudio/live/, the same address as this app on the web;
   * /website/kleurstudio/live/ on the demo copy). The camera and MediaPipe run there in the browser, and ?terug=app
   * leads back here. The phone app opens it in the browser, without the way back (that would open the web app).
   */
  const openLive = () => {
    const kleur = `?kleur=${encodeURIComponent(shade.id)}`;
    if (Platform.OS !== 'web') {
      Linking.openURL(`${SITE.tryOnLive}${kleur}`).catch(() => {});
      return;
    }
    const folder = window.location.hostname === 'myblanche.nl' ? '/kleurstudio/live/' : '/website/kleurstudio/live/';
    window.location.assign(`${folder}${kleur}&terug=app`);
  };

  const finish = { gloss: t('shade.gloss'), milky: t('shade.milky'), chrome: t('shade.chrome'), shimmer: t('shade.shimmer') }[shade.finish];

  const footer = (
    <Footer>
      <Button label={t('shade.book', { name: shade.name })} onPress={book} />
      <Txt variant="caption" color={theme.c.muted} align="center">
        {t('shade.note')}
      </Txt>
    </Footer>
  );

  return (
    <Screen sheet footer={footer} gap={20} contentStyle={{ paddingTop: top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="palette" size={22} />
          <Txt variant="tag">{t('shade.eyebrow')}</Txt>
        </View>
        <IconButton icon="close" label={t('common.close')} tone="line" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>

      <View style={wide ? { flexDirection: 'row', gap: 28 } : { gap: 18 }}>
        <View style={{ flex: wide ? 1 : undefined }}>
          <TryOnHand shade={shade} previous={previous.current} style={{ height: wide ? 560 : 420 }} />
          <View style={{ position: 'absolute', top: 12, start: 12 }}>
            <Tag label={t('shade.live')} caps bg="rgba(255, 253, 248, 0.94)" icon="wand" />
          </View>
        </View>

        <View style={{ flex: wide ? 1 : undefined, gap: 16 }}>
          <FadeIn key={shade.id} rise={6}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View
                style={{
                  width: 48,
                  height: 64,
                  borderRadius: 14,
                  backgroundColor: shade.hex,
                  borderWidth: 1,
                  borderColor: 'rgba(64, 39, 42, 0.18)',
                }}
              />
              <View style={{ flex: 1, gap: 6 }}>
                <Txt variant="display" style={{ fontSize: 34, lineHeight: 40 }} numberOfLines={1}>
                  {shade.name}
                </Txt>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Tag label={finish} />
                  <Tag label={t(`shade.family.${shade.family}`)} outline color={theme.c.muted} />
                </View>
              </View>
            </View>
          </FadeIn>

          <View style={{ gap: 6, alignItems: 'flex-start' }}>
            <Button label={t('shade.camera')} icon="camera" kind="ink" size="md" onPress={openLive} />
            <Txt variant="caption" color={theme.c.muted}>
              {t('shade.cameraNote')}
            </Txt>
          </View>

          <Pills
            label={t('shade.families')}
            value={family}
            onChange={setFamily}
            options={(['all', ...POLISH_FAMILIES] as Family[]).map((f) => ({
              value: f,
              label: f === 'all' ? t('common.all') : t(`shade.family.${f}`),
            }))}
          />

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {shown.map((p) => {
              const on = p.id === shade.id;
              return (
                <Tap
                  key={p.id}
                  onPress={() => choose(p)}
                  haptic={false}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={p.name}
                >
                  <View style={{ alignItems: 'center', gap: 5, width: 64 }}>
                    {/* A swatch keeps the soft shape of a bottle of gel; the chosen one gets an espresso frame. */}
                    <View
                      style={{
                        width: 52,
                        height: 66,
                        borderRadius: 14,
                        backgroundColor: p.hex,
                        borderWidth: on ? 2 : 1,
                        borderColor: on ? theme.c.ink : 'rgba(64, 39, 42, 0.18)',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <View
                        style={{ position: 'absolute', top: 7, start: 9, width: 8, height: 26, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.45)' }}
                      />
                      {on ? (
                        <Icon name="check" size={18} color={isDark(p.hex) ? theme.c.onInk : theme.c.ink} strokeWidth={2.2} />
                      ) : null}
                    </View>
                    <Txt variant="caption" align="center" numberOfLines={1} color={on ? theme.c.ink : theme.c.inkSoft} style={{ fontSize: 11, lineHeight: 14, width: 64 }}>
                      {p.name}
                    </Txt>
                  </View>
                </Tap>
              );
            })}
          </View>
        </View>
      </View>
    </Screen>
  );
}
