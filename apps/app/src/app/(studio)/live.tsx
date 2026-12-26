import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, AppState, BackHandler, Linking, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/Button';
import { Chips } from '@/components/Chips';
import { FadeIn } from '@/components/Motion';
import { Pills } from '@/components/Pills';
import { Rail } from '@/components/Screen';
import { SiteView } from '@/components/SiteView';
import type { Facing, LiveStatus, SiteHandle, SiteMessage } from '@/components/SiteView.types';
import { Swatch } from '@/components/Swatch';
import { Tag } from '@/components/Tag';
import { useToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { NAIL_ART, NAIL_SHAPES, POLISH, polishById, SHAPE_NAMES, type ArtId, type ArtLevel, type NailShape, type PolishShade } from '@/data';
import { useI18n, type BlancheKey } from '@/i18n';
import { useLayout } from '@/layout';
import { openSiteLink } from '@/links';
import { canSavePicture, savePicture, sharePicture } from '@/picture';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

const web = Platform.OS === 'web';

/** The nail art the camera page can draw (site/website/js/live-nails.js, ARTS). */
const ARTS = ['none', 'french', 'chrome', 'sparkle', 'dots', 'stripes', 'flowers', 'mixed'] as const;
type Art = (typeof ARTS)[number];

/**
 * Each design as Hawin's menu books it, the same as on the website (js/pages/live.js, DESIGN): its nail art level and,
 * where her levels name it, the design. Sparkle has no design of its own on her menu: level 2.
 */
const DESIGN: Record<Exclude<Art, 'none'>, { level: ArtLevel; art: ArtId | null }> = {
  dots: { level: 1, art: 'dots' },
  stripes: { level: 1, art: 'stripes' },
  french: { level: 2, art: 'french' },
  chrome: { level: 2, art: 'chrome' },
  flowers: { level: 2, art: 'blooming-gel' },
  sparkle: { level: 2, art: null },
  mixed: { level: 3, art: 'mixed' },
};

/** What the booking screen opens with. No design: a nude shade is BIAB nude, any other colour level 2 (gel polish). */
function bookingOf(shade: PolishShade, shape: NailShape, art: Art) {
  const design = art === 'none' ? null : DESIGN[art];
  const serviceId = design ? `biab-art-${design.level}` : shade.family === 'nude' ? 'biab-nude' : 'biab-art-2';
  const chosen = design?.art ?? (serviceId === 'biab-art-2' ? 'gel-polish' : null);
  return { serviceId, shade: shade.id, vorm: shape, ...(chosen ? { art: chosen } : null) };
}

/** A phone films her hand with the camera on its back; a laptop only has the one above the screen. */
const firstCamera = (): Facing => (web && !window.matchMedia('(pointer: coarse)').matches ? 'user' : 'environment');

type Part = 'colour' | 'shape' | 'art';

/**
 * "Live op je hand" inside the app: the camera shows her own hand with the colour, the shape and the nail art on her
 * nails. The hand itself is the website's camera page (js/live-app.js, the same as in the browser) without anything
 * around it; everything to tap is the app's own, and "Boek deze look" goes straight to booking with it. The camera image
 * is worked out on the phone and goes nowhere; a picture she takes is only shared or kept when she does that herself.
 */
export default function LiveScreen() {
  const theme = useTheme();
  const c = theme.c;
  const insets = useSafeAreaInsets();
  const { t, text } = useI18n();
  const { wide } = useLayout();
  const prefs = usePrefs();
  const shade = polishById(prefs.shade ?? 'truered');
  const [shape, setShape] = useState<NailShape>('round');
  const [art, setArt] = useState<Art>('none');
  const [part, setPart] = useState<Part>('colour');
  // The colour she came with first, so it is in sight; after it Hawin's own order.
  const [shades] = useState(() => [shade, ...POLISH.filter((p) => p.id !== shade.id)]);

  // The camera page counts its starts (it may start again after the phone took its memory back); 0 is not there yet.
  const page = useRef<SiteHandle>(null);
  const [round, setRound] = useState(0);
  const [status, setStatus] = useState<LiveStatus>('loading');
  const [cameras, setCameras] = useState(0);
  const [source, setSource] = useState<{ from: Facing | 'photo' }>(() => ({ from: firstCamera() }));
  const [taking, setTaking] = useState(false);
  const [picture, setPicture] = useState<string | null>(null);

  useEffect(() => {
    if (round) page.current?.send({ do: 'look', shade: { hex: shade.hex, finish: shade.finish }, shape, art });
  }, [round, shade.hex, shade.finish, shape, art]);
  useEffect(() => {
    if (round) page.current?.send(source.from === 'photo' ? { do: 'photo' } : { do: 'camera', facing: source.from });
  }, [round, source]);

  const hear = (said: SiteMessage) => {
    if (said.is === 'ready') {
      setStatus('loading');
      setTaking(false);
      setRound((n) => n + 1);
    }
    if (said.is === 'status') {
      setStatus(said.status);
      setCameras(said.cameras);
    }
    if (said.is === 'picture') {
      setTaking(false);
      setPicture(said.data);
    }
    if (said.is === 'link') openSiteLink(said.href);
  };

  // Back from the phone's settings, where she may have switched the camera on: try again.
  const toSettings = useRef(false);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !toSettings.current) return;
      toSettings.current = false;
      setSource({ from: firstCamera() });
    });
    return () => listener.remove();
  }, []);
  // Android's back button first closes the picture.
  useEffect(() => {
    if (!picture || web) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      setPicture(null);
      return true;
    });
    return () => listener.remove();
  }, [picture]);

  const choose = (change: () => void) => {
    change();
    Haptics.selectionAsync().catch(() => {});
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace('/kleurstudio'));
  const book = () => {
    if (router.canDismiss()) router.dismissAll();
    router.push({ pathname: '/afspraak/[serviceId]', params: bookingOf(shade, shape, art) });
  };

  const artName = (a: Art) => {
    if (a === 'none') return t('live.artNone');
    const design = NAIL_ART.find((x) => x.id === DESIGN[a].art);
    return design ? text(design.name) : 'Sparkle';
  };
  const look = [text(SHAPE_NAMES[shape]), art === 'none' ? '' : artName(art)].filter(Boolean).join(' · ');

  const onPhoto = source.from === 'photo';
  const busy = status === 'idle' || status === 'loading' || status === 'starting';
  const seeing = status === 'searching' || status === 'palm' || status === 'tracking';
  const hint: BlancheKey | null = status === 'searching' ? 'live.searching' : status === 'palm' ? 'live.palm' : null;
  const trouble: BlancheKey | null =
    status === 'denied' ? (web ? 'live.deniedWeb' : 'live.denied') : status === 'no-camera' ? 'live.noCamera' : status === 'unsupported' ? 'live.unsupported' : null;

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: c.ink }}>
      <StatusBar style={picture ? 'dark' : 'light'} />
      <View style={{ flex: 1 }}>
        <SiteView ref={page} still path="kleurstudio/live/" title={t('live.title')} background={c.ink} onMessage={hear} />

        {round && busy ? (
          <Middle>
            <ActivityIndicator color={c.onInk} />
            <Txt variant="bodyStrong" align="center" color={c.onInk}>
              {t(status === 'starting' ? 'live.starting' : 'common.loading')}
            </Txt>
            <Txt variant="small" align="center" color={c.onInkSoft}>
              {t('live.first')}
            </Txt>
          </Middle>
        ) : null}
        {trouble ? (
          <Middle>
            <Txt variant="body" align="center" color={c.onInk}>
              {t(trouble)}
            </Txt>
            {status === 'denied' && !web ? (
              <Button
                label={t('live.settings')}
                kind="light"
                size="md"
                icon="settings"
                onPress={() => {
                  toSettings.current = true;
                  Linking.openSettings().catch(() => {});
                }}
              />
            ) : null}
            {status === 'unsupported' ? (
              <Button label={t('shade.eyebrow')} kind="light" size="md" icon="palette" onPress={close} />
            ) : (
              <Button label={t('live.photo')} kind="light" size="md" icon="hand" onPress={() => setSource({ from: 'photo' })} />
            )}
          </Middle>
        ) : null}

        <View pointerEvents="box-none" style={{ position: 'absolute', top: wide ? 20 : insets.top + 8, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Tag label={t('live.title')} caps bg="rgba(255, 253, 248, 0.94)" icon="camera" style={{ alignSelf: 'center' }} />
          <IconButton icon="close" label={t('common.close')} onPress={close} />
        </View>

        <View pointerEvents="box-none" style={{ position: 'absolute', bottom: 16, left: 16, right: 16, gap: 12, alignItems: 'center' }}>
          {hint ? (
            <View accessibilityLiveRegion="polite" style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: theme.r, backgroundColor: 'rgba(64, 39, 42, 0.78)' }}>
              <Txt variant="smallStrong" align="center" color={c.onInk}>
                {t(hint)}
              </Txt>
            </View>
          ) : null}
          {seeing ? (
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              {onPhoto ? (
                <Button label={t('live.camera')} kind="light" size="md" icon="camera" onPress={() => setSource({ from: firstCamera() })} />
              ) : (
                <>
                  <Button
                    label={t('live.capture')}
                    kind="light"
                    size="md"
                    icon="camera"
                    disabled={taking}
                    onPress={() => {
                      setTaking(true);
                      page.current?.send({ do: 'capture' });
                    }}
                  />
                  {cameras > 1 ? (
                    <IconButton icon="refresh" size={48} label={t('live.switch')} onPress={() => setSource(({ from }) => ({ from: from === 'user' ? 'environment' : 'user' }))} />
                  ) : null}
                </>
              )}
            </View>
          ) : null}
        </View>
      </View>

      <View
        style={{
          backgroundColor: c.paper,
          paddingHorizontal: wide ? 32 : 20,
          paddingTop: 16,
          paddingBottom: wide ? 28 : Math.max(insets.bottom, 14),
          gap: wide ? 22 : 12,
          ...(wide ? { width: 440, justifyContent: 'center' } : null),
        }}
      >
        <View accessibilityLiveRegion="polite" style={{ gap: 2 }}>
          <Txt variant="title" numberOfLines={1}>
            {shade.name}
          </Txt>
          <Txt variant="small" color={c.muted} numberOfLines={1}>
            {look}
          </Txt>
        </View>
        <Pills
          label={t('live.choose')}
          wrap
          value={part}
          onChange={setPart}
          options={[
            { value: 'colour', label: t('live.colour') },
            { value: 'shape', label: t('live.shape') },
            { value: 'art', label: t('live.art') },
          ]}
        />
        {/* One height for all three, so the picture above does not jump when she looks at another part. */}
        <View style={{ minHeight: 72, justifyContent: 'center' }}>
          <FadeIn key={part} rise={0}>
            <Rail gap={10}>
              {part === 'colour' ? (
                shades.map((p) => <Swatch key={p.id} shade={p} width={44} on={p.id === shade.id} onPress={() => choose(() => prefs.setShade(p.id))} />)
              ) : part === 'shape' ? (
                <Chips label={t('live.shape')} value={[shape]} onToggle={setShape} options={NAIL_SHAPES.map((s) => ({ value: s, label: text(SHAPE_NAMES[s]), shape: s }))} />
              ) : (
                <Chips label={t('live.art')} value={[art]} onToggle={setArt} options={ARTS.map((a) => ({ value: a, label: artName(a) }))} />
              )}
            </Rail>
          </FadeIn>
        </View>
        <Button label={t('live.book')} onPress={book} />
      </View>

      {picture ? <Picture data={picture} name={shade.name} look={look} onBook={book} onClose={() => setPicture(null)} /> : null}
    </View>
  );
}

/** A short text with what to do next, in the middle of the dark stage. */
function Middle({ children }: PropsWithChildren) {
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 32 }]}>
      {children}
    </View>
  );
}

/** The picture she took: keep or share it, book the look, or go on. */
function Picture({ data, name, look, onBook, onClose }: { data: string; name: string; look: string; onBook: () => void; onClose: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();
  const { wide } = useLayout();
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  const share = () => void sharePicture(data, name).catch(() => {});
  const save = () => {
    setSaved(true);
    savePicture(data, name).then(
      () => toast(t('live.savedWhere')),
      () => {
        // No room, or a phone that refuses: the share sheet still gets it out of the app.
        setSaved(false);
        share();
      },
    );
  };
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: theme.c.paper, paddingTop: wide ? 32 : insets.top + 10, paddingBottom: Math.max(insets.bottom, 16), paddingHorizontal: 20 }]}>
      <FadeIn style={{ flex: 1, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="title">{t('live.sheetTitle')}</Txt>
            <Txt variant="small" color={theme.c.muted}>
              {`${name} · ${look}`}
            </Txt>
          </View>
          <IconButton icon="close" label={t('common.close')} tone="line" onPress={onClose} />
        </View>
        <Image source={{ uri: data }} style={{ flex: 1 }} contentFit="contain" accessibilityLabel={`${name} · ${look}`} />
        <View style={{ gap: 10 }}>
          {canSavePicture ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              <Button label={t(saved ? 'live.saved' : 'live.save')} kind="ink" size="sm" icon={saved ? 'check' : 'save'} disabled={saved} onPress={save} style={{ flexGrow: 1 }} />
              <Button label={t('common.share')} kind="outline" size="sm" icon="share" onPress={share} style={{ flexGrow: 1 }} />
            </View>
          ) : (
            <Button label={t('live.share')} kind="ink" icon="share" onPress={share} />
          )}
          <Button label={t('live.book')} onPress={onBook} />
          <Button label={t('live.again')} kind="outline" onPress={onClose} />
        </View>
      </FadeIn>
    </View>
  );
}
