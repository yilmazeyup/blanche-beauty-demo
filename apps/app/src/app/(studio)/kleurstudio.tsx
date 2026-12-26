import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { FadeIn } from '@/components/Motion';
import { Pills } from '@/components/Pills';
import { Footer, Screen, useModalTop } from '@/components/Screen';
import { Swatch } from '@/components/Swatch';
import { Tag } from '@/components/Tag';
import { TryOnHand } from '@/components/TryOn';
import { Txt } from '@/components/Txt';
import { POLISH, POLISH_FAMILIES, polishById, type PolishShade } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

type Family = 'all' | PolishShade['family'];

/** Try a gel colour on a real hand before booking: tap a swatch and the nails change colour. */
export default function ShadeStudio() {
  const theme = useTheme();
  const { t } = useI18n();
  const { wide } = useLayout();
  const top = useModalTop();
  const prefs = usePrefs();
  const [family, setFamily] = useState<Family>('all');
  // Kept for the whole app, so a colour picked with the camera (live.tsx) is the one shown here too.
  const shade = polishById(prefs.shade ?? 'truered');
  const previous = useRef<PolishShade | null>(null);
  const shown = POLISH.filter((p) => family === 'all' || p.family === family);

  const choose = (p: PolishShade) => {
    if (p.id === shade.id) return;
    previous.current = shade;
    prefs.setShade(p.id);
    Haptics.selectionAsync().catch(() => {});
  };

  const book = () => {
    // A nude shade is BIAB nude; any other colour is nail art level 2 (gel polish), as on Hawin's menu (6 Dec 2026).
    const nude = shade.family === 'nude';
    router.replace({ pathname: '/afspraak/[serviceId]', params: { serviceId: nude ? 'biab-nude' : 'biab-art-2', shade: shade.id, ...(nude ? {} : { art: 'gel-polish' }) } });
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
            <Button label={t('shade.camera')} icon="camera" kind="ink" size="md" onPress={() => router.push('/live')} />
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
            {shown.map((p) => (
              <Swatch key={p.id} shade={p} named on={p.id === shade.id} onPress={() => choose(p)} />
            ))}
          </View>
        </View>
      </View>
    </Screen>
  );
}
