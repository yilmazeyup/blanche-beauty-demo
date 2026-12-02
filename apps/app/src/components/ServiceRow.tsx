import { router } from 'expo-router';
import { View } from 'react-native';

import type { Service } from '@/data';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Tap } from './Motion';
import { Photo } from './Photo';
import { Tag } from './Tag';
import { Txt } from './Txt';

/**
 * One line of the menu, as a row of the website's price list: a photo, the name in the serif, what it is, the price and
 * the time, and on the side a bordeaux-lined button that books it. A hairline under each row.
 */
export function ServiceRow({ service }: { service: Service }) {
  const theme = useTheme();
  const { t, text, euro } = useI18n();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: theme.c.line }}>
      <Tap
        onPress={() => router.push({ pathname: '/behandeling/[id]', params: { id: service.id } })}
        accessibilityLabel={text(service.name)}
        style={{ flex: 1, flexDirection: 'row', gap: 14, paddingVertical: 16 }}
      >
        <Photo photo={service.photo} style={{ width: 72, height: 90 }} />
        <View style={{ flex: 1, gap: 4 }}>
          {service.popular || service.fresh ? (
            <Tag label={service.fresh ? t('common.new') : t('common.popular')} caps outline color={theme.c.muted} style={{ marginBottom: 2 }} />
          ) : null}
          <Txt variant="heading" numberOfLines={2}>
            {text(service.name)}
          </Txt>
          <Txt variant="small" color={theme.c.inkSoft} numberOfLines={2}>
            {text(service.short)}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 2 }}>
            <Txt variant="bodyStrong" style={{ fontVariant: ['tabular-nums', 'lining-nums'] }}>
              {euro(service.price)}
            </Txt>
            <Txt variant="small" color={theme.c.muted}>
              {t('common.minutes', { n: service.minutes })}
            </Txt>
          </View>
        </View>
      </Tap>
      <Tap
        onPress={() => router.push({ pathname: '/afspraak/[serviceId]', params: { serviceId: service.id } })}
        accessibilityLabel={t('service.book', { name: text(service.name) })}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: theme.r,
            borderWidth: 1,
            borderColor: theme.c.book,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="plus" size={20} color={theme.c.book} />
        </View>
      </Tap>
    </View>
  );
}
