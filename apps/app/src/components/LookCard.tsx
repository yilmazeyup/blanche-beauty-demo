import { router } from 'expo-router';
import { View } from 'react-native';

import { LENGTH_NAMES, polishById, serviceById, SHAPE_NAMES, stylistById, type Look } from '@/data';
import { useI18n } from '@/i18n';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

import { NailShapeMark } from './Chips';
import { Icon } from './Icon';
import { Tap } from './Motion';
import { Photo } from './Photo';
import { Txt } from './Txt';

/**
 * A finished set from the studio, as the website's looks: the photo, square, with a heart to keep it; under it the name in
 * the serif, the shade and who made it, the nails' length and shape (with a small drawn nail), the treatment it is made
 * with, and a bordeaux link to book exactly this look.
 */
export function LookCard({ look, width = 176 }: { look: Look; width?: number }) {
  const theme = useTheme();
  const { t, text } = useI18n();
  const { saved, toggleSaved } = usePrefs();
  const shade = polishById(look.shade);
  const on = saved.includes(look.id);
  const book = () =>
    router.push({ pathname: '/afspraak/[serviceId]', params: { serviceId: look.service, look: look.id, shade: look.shade, ...(look.by ? { stylist: look.by } : null) } });
  return (
    <View style={{ width }}>
      <Tap onPress={book} accessibilityLabel={`${look.name} · ${t('look.book')}`}>
        <View style={{ gap: 12 }}>
          <Photo photo={look.photo} style={{ height: width * 1.25 }} />
          <View style={{ gap: 4 }}>
            <Txt variant="heading" numberOfLines={1}>
              {look.name}
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: shade.hex, borderWidth: 1, borderColor: 'rgba(64, 39, 42, 0.18)' }} />
              <Txt variant="caption" color={theme.c.muted} numberOfLines={1} style={{ flex: 1 }}>
                {look.by ? `${shade.name} · ${stylistById(look.by).name}` : shade.name}
              </Txt>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <View style={{ width: 12, alignItems: 'center' }}>
                <NailShapeMark shape={look.shape} color={theme.c.muted} size={13} />
              </View>
              <Txt variant="caption" color={theme.c.muted} numberOfLines={1} style={{ flex: 1 }}>
                {`${text(LENGTH_NAMES[look.length])} · ${text(SHAPE_NAMES[look.shape])}`}
              </Txt>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
              {width >= 170 ? (
                <Txt variant="caption" color={theme.c.muted} numberOfLines={1} style={{ flex: 1 }}>
                  {text(serviceById(look.service).name)}
                </Txt>
              ) : (
                <View />
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Txt variant="tag" color={theme.c.book}>
                  {t('look.book')}
                </Txt>
                <Icon name="arrow" size={13} color={theme.c.book} />
              </View>
            </View>
          </View>
        </View>
      </Tap>
      <Tap onPress={() => toggleSaved(look.id)} accessibilityLabel={on ? t('look.unsave') : t('look.save')} style={{ position: 'absolute', top: 8, end: 8 }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: theme.r,
            backgroundColor: 'rgba(255, 253, 248, 0.94)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={on ? 'heartFill' : 'heart'} size={18} color={theme.c.ink} />
        </View>
      </Tap>
    </View>
  );
}

/** The service a look is made with, for a line under it. */
export const lookService = (look: Look) => serviceById(look.service);
