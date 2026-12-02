import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { dayOf, PART_KEY, STATUS_KEY, studioDay, studioTime, type RemoteAppointment } from '@/api';
import { placeOf } from '@/data';
import { useI18n } from '@/i18n';
import { serviceOf } from '@/requests';
import { whoGives } from '@/state/huidly';
import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Photo } from './Photo';
import { Txt } from './Txt';

type Props = { appointment: RemoteAppointment; style?: StyleProp<ViewStyle>; right?: ReactNode; compact?: boolean; label?: string };

/**
 * An appointment from Huidly as a plain sand card: what and when on the left, and on the right, behind a hairline, how
 * soon it is. Confirmed, it shows the exact time and counts down; still a request, it says so and shows the day, the
 * place and the part of the day asked for.
 */
export function Ticket({ appointment: a, style, right, compact, label }: Props) {
  const theme = useTheme();
  const { t, text, huidlyText, relativeDay, fromNow } = useI18n();
  const service = serviceOf(a.treatment);
  const confirmed = a.status === 'confirmed' && !!a.start;
  const day = confirmed ? studioDay(a.start!) : dayOf(a.date);
  const who = whoGives(a, service?.category)?.name;
  // An old request may name a place the studio no longer has: then no place rather than the wrong one.
  const city = placeOf(a.location)?.city;
  const when = (confirmed ? [relativeDay(day), studioTime(a.start!), who] : [relativeDay(day), city]).filter(Boolean).join(' · ');
  return (
    <View style={[{ flexDirection: 'row', borderRadius: theme.r, backgroundColor: theme.c.sand, overflow: 'hidden' }, style]}>
      <View style={{ flex: 1, padding: compact ? 12 : 14, gap: 14, flexDirection: 'row', alignItems: 'center' }}>
        <Photo photo={service?.photo ?? 'polish-wall'} style={{ width: compact ? 48 : 56, height: compact ? 60 : 70 }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="tag" color={theme.c.muted}>
            {label ?? (confirmed ? t('home.next') : t(STATUS_KEY[a.status]))}
          </Txt>
          <Txt variant="heading" numberOfLines={2}>
            {service ? text(service.name) : huidlyText(a.treatmentName, a.treatment)}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name="clock" size={14} color={theme.c.inkSoft} />
            <Txt variant="small" color={theme.c.inkSoft} numberOfLines={2} style={{ flexShrink: 1 }}>
              {when}
            </Txt>
          </View>
        </View>
      </View>
      <View style={{ width: 1, marginVertical: 14, backgroundColor: theme.c.lineStrong }} />
      <View style={{ width: compact ? 78 : 86, alignItems: 'center', justifyContent: 'center', padding: 8, gap: 4 }}>
        {right ??
          (confirmed ? (
            <>
              <Icon name="calendar" size={18} color={theme.c.ink} />
              <Txt variant="smallStrong" color={theme.c.ink} align="center" numberOfLines={2} style={{ fontSize: 14, lineHeight: 19 }}>
                {fromNow(new Date(a.start!))}
              </Txt>
            </>
          ) : (
            <>
              <Icon name="clock" size={18} color={theme.c.ink} />
              <Txt variant="smallStrong" color={theme.c.ink} align="center" numberOfLines={2} style={{ fontSize: 14, lineHeight: 19 }}>
                {t(PART_KEY[a.part] ?? 'book.afternoon')}
              </Txt>
            </>
          ))}
      </View>
    </View>
  );
}
