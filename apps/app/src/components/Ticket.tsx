import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { dayOf, PART_KEY, STATUS_KEY, studioDay, studioTime, type RemoteAppointment } from '@/api';
import { locationBlanche, type StudioLocationId } from '@/data';
import { useI18n } from '@/i18n';
import { serviceOf } from '@/requests';
import { specialistById, specialistsAt } from '@/state/huidly';
import { categoryColors, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Photo } from './Photo';
import { Txt } from './Txt';

type Props = { appointment: RemoteAppointment; style?: StyleProp<ViewStyle>; right?: ReactNode; compact?: boolean; label?: string };

/**
 * An appointment from Huidly as a ticket in the colour of its craft: what and when on the left, a tear-off stub on the
 * right. Confirmed, it shows the exact time and counts down; still a request, it says so and shows the day, the place
 * and the part of the day asked for.
 */
export function Ticket({ appointment: a, style, right, compact, label }: Props) {
  const theme = useTheme();
  const { t, text, huidlyText, relativeDay, fromNow } = useI18n();
  const service = serviceOf(a.treatment);
  const colors = categoryColors(service?.category ?? 'nails');
  const confirmed = a.status === 'confirmed' && !!a.start;
  const day = confirmed ? studioDay(a.start!) : dayOf(a.date);
  const who = specialistById(a.specialist)?.name ?? (service ? specialistsAt(a.location, service.category)[0]?.name : undefined);
  const city = locationBlanche(a.location as StudioLocationId).city;
  const when = confirmed ? [relativeDay(day), studioTime(a.start!), who].filter(Boolean).join(' · ') : [relativeDay(day), city].join(' · ');
  return (
    <View style={[{ flexDirection: 'row', borderRadius: 24, backgroundColor: colors.soft, overflow: 'hidden' }, style]}>
      <View style={{ flex: 1, padding: compact ? 12 : 14, gap: 12, flexDirection: 'row', alignItems: 'center' }}>
        <Photo photo={service?.photo ?? 'polish-wall'} style={{ width: compact ? 48 : 56, height: compact ? 60 : 72, borderRadius: 16 }} />
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant="tag" color={colors.ink}>
            {label ?? (confirmed ? t('home.next') : t(STATUS_KEY[a.status]))}
          </Txt>
          <Txt variant="heading" numberOfLines={2}>
            {service ? text(service.name) : huidlyText(a.treatmentName, a.treatment)}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name="clock" size={14} color={theme.c.inkSoft} strokeWidth={2} />
            <Txt variant="small" color={theme.c.inkSoft} numberOfLines={2} style={{ flexShrink: 1 }}>
              {when}
            </Txt>
          </View>
        </View>
      </View>
      <View style={{ width: 1.5, marginVertical: 14, borderStyle: 'dashed', borderWidth: 0.75, borderColor: colors.ink, opacity: 0.35 }} />
      <View style={{ width: compact ? 78 : 86, alignItems: 'center', justifyContent: 'center', padding: 8, gap: 2 }}>
        {right ??
          (confirmed ? (
            <>
              <Icon name="sparkle" size={18} color={colors.ink} strokeWidth={2} />
              <Txt variant="smallStrong" color={colors.ink} align="center" numberOfLines={2}>
                {fromNow(new Date(a.start!))}
              </Txt>
            </>
          ) : (
            <>
              <Icon name="clock" size={18} color={colors.ink} strokeWidth={2} />
              <Txt variant="smallStrong" color={colors.ink} align="center" numberOfLines={2}>
                {t(PART_KEY[a.part] ?? 'book.afternoon')}
              </Txt>
            </>
          ))}
      </View>
    </View>
  );
}
