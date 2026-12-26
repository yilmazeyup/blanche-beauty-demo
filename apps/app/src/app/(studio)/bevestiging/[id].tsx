import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Share, View } from 'react-native';

import { dayOf, PART_KEY, studioDay, studioTime, type DayPart, type RemoteAppointment } from '@/api';
import { Button } from '@/components/Button';
import { ClubChoiceLine } from '@/components/ClubChoiceLine';
import { Icon, type IconName } from '@/components/Icon';
import { FadeIn, Tap } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Screen } from '@/components/Screen';
import { SignIn } from '@/components/SignIn';
import { Tag } from '@/components/Tag';
import { Txt } from '@/components/Txt';
import { isServiceId, placeOf, serviceById, SITE, STUDIO, type Service } from '@/data';
import { useI18n } from '@/i18n';
import { openInstagram } from '@/links';
import { huidlyTreatment, serviceOf } from '@/requests';
import { firstName } from '@/state/account';
import { useClub } from '@/state/club';
import { whoGives } from '@/state/huidly';
import { useMine } from '@/state/remote';
import { useSubWords } from '@/subs';
import { useTheme } from '@/theme';

/**
 * `service`, `location`, `date`, `part`, `price` and the chosen `specialist` come along from the booking screen, right
 * after sending; a time booked at once also brings `status: 'confirmed'`, its `start` and `minutes`, and `instant`; one
 * on her subscription what that pays (`abonnement`).
 */
type Params = {
  id: string;
  service?: string;
  location?: string;
  date?: string;
  part?: string;
  price?: string;
  specialist?: string;
  status?: string;
  start?: string;
  minutes?: string;
  instant?: string;
  abonnement?: string;
};

/**
 * After a request, and whenever the client opens one: while the studio has not answered, that the request was sent and
 * that the exact time comes by e-mail; once Huidly says it is confirmed, the ticket with the day and the exact time; a
 * cancelled one says so. It asks Huidly again when it comes into view and every 45 seconds while a
 * request is open.
 */
export default function ConfirmationScreen() {
  const params = useLocalSearchParams<Params>();
  const theme = useTheme();
  const { t } = useI18n();
  const mine = useMine();
  const { reload } = mine;

  const found = mine.appointments?.find((a) => a.id === params.id);
  // Straight after sending, the booking screen's choice stands in until Huidly's list has it.
  const asked = params.service && isServiceId(params.service) ? serviceById(params.service) : undefined;
  const confirmedNow = params.status === 'confirmed' && !!params.start;
  const standIn: RemoteAppointment | null =
    !found && asked && params.date && params.part
      ? {
          id: params.id,
          status: confirmedNow ? 'confirmed' : 'requested',
          treatment: huidlyTreatment(asked),
          location: params.location ?? 'nijmegen',
          specialist: params.specialist ?? null,
          date: params.date,
          part: params.part as DayPart,
          ...(confirmedNow ? { start: params.start, minutes: Number(params.minutes) || null } : {}),
        }
      : null;
  const appointment = found ?? standIn;
  const waiting = appointment?.status === 'requested';

  useFocusEffect(
    useCallback(() => {
      if (!waiting) return;
      const timer = setInterval(() => void reload(), 45_000);
      return () => clearInterval(timer);
    }, [waiting, reload]),
  );

  if (!mine.me) {
    return (
      <Screen gap={22}>
        <Txt variant="display">{t('confirm.signIn')}</Txt>
        <View style={{ padding: 20, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
          <SignIn />
        </View>
      </Screen>
    );
  }
  if (!appointment) {
    if (mine.loading) {
      return (
        <Screen>
          <Txt variant="body" color={theme.c.muted}>
            {t('common.loading')}
          </Txt>
        </Screen>
      );
    }
    return <Redirect href="/mijn" />;
  }

  // The app's own name for it: the brows-and-lashes deal stays the deal, not the brow lamination Huidly books.
  const service = asked && huidlyTreatment(asked) === appointment.treatment ? asked : serviceOf(appointment.treatment);
  return (
    <View style={{ flex: 1 }}>
      {appointment.status === 'confirmed' ? (
        <Confirmed appointment={appointment} service={service} params={params} name={firstName(mine.me)} />
      ) : appointment.status === 'cancelled' ? (
        <Cancelled appointment={appointment} service={service} />
      ) : (
        <Requested appointment={appointment} service={service} params={params} />
      )}
    </View>
  );
}

/** Who does it: the specialist Huidly put on it, or the only one who gives this craft there. */
function useWho(a: RemoteAppointment, service: Service | undefined) {
  return whoGives(a, service?.category)?.name;
}

/** The appointment as a plain card: the photo, the treatment in the serif under it, what and when on sand, and a foot. */
function Card({ service, title, children, foot }: { service: Service | undefined; title: string; children: ReactNode; foot: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ borderRadius: theme.r, overflow: 'hidden', backgroundColor: theme.c.field, borderWidth: 1, borderColor: theme.c.line }}>
      <Photo photo={service?.photo ?? 'polish-wall'} style={{ height: 160 }} />
      <View style={{ padding: 18, gap: 14, backgroundColor: theme.c.sand }}>
        <Txt variant="title">{title}</Txt>
        {children}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18, borderTopWidth: 1, borderTopColor: theme.c.line }}>{foot}</View>
    </View>
  );
}

function Actions({ items }: { items: { icon: IconName; label: string; onPress: () => void }[] }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {items.map((item) => (
        <Tap key={item.label} onPress={item.onPress} style={{ flex: 1 }} accessibilityLabel={item.label}>
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 4, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.line }}>
            <Icon name={item.icon} size={21} />
            <Txt variant="caption" align="center" numberOfLines={1}>
              {item.label}
            </Txt>
          </View>
        </Tap>
      ))}
    </View>
  );
}

function StudioMessage({ message }: { message?: string | null }) {
  const theme = useTheme();
  const { t } = useI18n();
  if (!message) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 12, padding: 16, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
      <Icon name="chat" size={20} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="tag" color={theme.c.muted}>
          {t('confirm.studio')}
        </Txt>
        <Txt variant="body" style={{ fontStyle: 'italic' }}>{`“${message}”`}</Txt>
      </View>
    </View>
  );
}

/** The day and the time on a small sand tile, as a calendar page: "do", "24", "dec" and "14:30". */
function DateTile({ day, time }: { day: Date; time: string | null }) {
  const theme = useTheme();
  const { weekday, locale } = useI18n();
  const month = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-u-nu-latn' : locale, { month: 'short' }).format(day);
  return (
    <View style={{ width: 84, minHeight: 84, borderRadius: theme.r, backgroundColor: theme.c.sand, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 }}>
      <Txt variant="caption" color={theme.c.muted}>
        {weekday(day)}
      </Txt>
      <Txt variant="title" style={{ fontSize: 30, lineHeight: 34, fontVariant: ['tabular-nums', 'lining-nums'] }}>
        {String(day.getDate())}
      </Txt>
      <Txt variant="caption" color={theme.c.muted}>
        {time ? `${month} · ${time}` : month}
      </Txt>
    </View>
  );
}

/** What she pays in the studio: from the menu's price, or what her subscription leaves of it when the visit is on that. */
function useToPay(a: RemoteAppointment, service: Service | undefined, params: Params): string | null {
  const { t, euro } = useI18n();
  const words = useSubWords();
  const { card } = useClub();
  const choice = card?.choices.find((c) => c.appointment === a.id);
  const off = choice ? (choice.kind === 'sub' ? choice.off : undefined) : params.abonnement ? Number(params.abonnement) : undefined;
  if (service && off) return words.pays(service, off);
  const asked = Number(params.price);
  const price = Number.isFinite(asked) && asked > 0 ? asked : (service?.price ?? 0);
  return price ? t('confirm.payFrom', { amount: euro(price) }) : null;
}

/** Sent, and waiting for the studio: what was asked for, and that the exact time comes by e-mail. */
function Requested({ appointment: a, service, params }: { appointment: RemoteAppointment; service: Service | undefined; params: Params }) {
  const theme = useTheme();
  const { t, text, huidlyText, dayLong } = useI18n();
  const who = useWho(a, service);
  // An old request may name a place the studio no longer has: then no place rather than the wrong one.
  const place = placeOf(a.location);
  const toPay = useToPay(a, service, params);
  return (
    <Screen gap={24} enter={false}>
      <FadeIn delay={80}>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 10 }}>
          <Tag label={t('confirm.requestTag')} caps bg={theme.c.okSoft} color={theme.c.ok} icon="check" style={{ alignSelf: 'center' }} />
          <Txt variant="mega" align="center">
            {t('confirm.requestTitle')}
          </Txt>
          <Txt variant="body" align="center" color={theme.c.inkSoft}>
            {t('confirm.requestBody')}
          </Txt>
        </View>
      </FadeIn>

      <FadeIn delay={200}>
        <Card
          service={service}
          title={service ? text(service.name) : huidlyText(a.treatmentName, a.treatment)}
          foot={
            <>
              <View style={{ width: 84, height: 84, borderRadius: theme.r, backgroundColor: theme.c.sand, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="clock" size={32} strokeWidth={1.4} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="bodyStrong">{t('confirm.waiting')}</Txt>
                <Txt variant="small" color={theme.c.muted}>
                  {t('confirm.waitingBody')}
                </Txt>
                {toPay ? <Txt variant="smallStrong">{toPay}</Txt> : null}
              </View>
            </>
          }
        >
          <View style={{ flexDirection: 'row', gap: 18 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="tag" color={theme.c.muted}>
                {t('confirm.asked')}
              </Txt>
              <Txt variant="bodyStrong">{dayLong(dayOf(a.date))}</Txt>
              <Txt variant="display" style={{ fontSize: 32, lineHeight: 38 }}>
                {t(PART_KEY[a.part] ?? 'book.afternoon')}
              </Txt>
            </View>
            {who ? (
              <View style={{ gap: 2 }}>
                <Txt variant="tag" color={theme.c.muted}>
                  {t('confirm.with')}
                </Txt>
                <Txt variant="display" style={{ fontSize: 32, lineHeight: 38 }}>
                  {who}
                </Txt>
              </View>
            ) : null}
          </View>
          {place ? <Tag label={`${place.city} · ${place.address}`} icon="pin" bg={theme.c.field} /> : null}
          {a.note ? (
            <Txt variant="small" color={theme.c.inkSoft}>
              {a.note}
            </Txt>
          ) : null}
        </Card>
      </FadeIn>

      <FadeIn delay={420}>
        <Actions
          items={[
            { icon: 'calendar', label: t('confirm.mine'), onPress: () => router.navigate('/mijn') },
            { icon: 'pin', label: t('contact.route'), onPress: () => router.push('/contact') },
            { icon: 'instagram', label: 'Instagram', onPress: () => void openInstagram() },
          ]}
        />
      </FadeIn>

      <FadeIn delay={520}>
        <Button label={t('confirm.home')} kind="outline" onPress={() => router.dismissTo('/')} />
      </FadeIn>
    </Screen>
  );
}

/** Confirmed: the ticket with the day and the exact time, who does it, and until when she can cancel it herself. */
function Confirmed({ appointment: a, service, params, name }: { appointment: RemoteAppointment; service: Service | undefined; params: Params; name: string }) {
  const theme = useTheme();
  const { t, text, huidlyText, dayLong } = useI18n();
  const who = useWho(a, service);
  const place = placeOf(a.location);
  const day = a.start ? studioDay(a.start) : dayOf(a.date);
  const toPay = useToPay(a, service, params);
  return (
    <Screen gap={24} enter={false}>
      <FadeIn delay={80}>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 10 }}>
          {/* Booked at once (instant): her time stands, and the mail with it is on its way. */}
          <Tag label={params.instant ? t('confirm.instantTag') : t('confirm.confirmedTag')} caps bg={theme.c.okSoft} color={theme.c.ok} icon="check" style={{ alignSelf: 'center' }} />
          <Txt variant="mega" align="center">
            {name ? t('confirm.title', { name }) : t('confirm.titlePlain')}
          </Txt>
          <Txt variant="body" align="center" color={theme.c.inkSoft}>
            {params.instant ? t('confirm.instantBody') : t('confirm.confirmedBody')}
          </Txt>
        </View>
      </FadeIn>

      <FadeIn delay={200}>
        <Card
          service={service}
          title={service ? text(service.name) : huidlyText(a.treatmentName, a.treatment)}
          foot={
            <>
              <DateTile day={day} time={a.start ? studioTime(a.start) : null} />
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="bodyStrong">{t('confirm.checkin')}</Txt>
                <Txt variant="small" color={theme.c.muted}>
                  {STUDIO.cancelAllowed ? t('confirm.checkinBody', { hours: STUDIO.cancelHours }) : t('confirm.checkinStudio')}
                </Txt>
                {toPay ? <Txt variant="smallStrong">{toPay}</Txt> : null}
              </View>
            </>
          }
        >
          <View style={{ flexDirection: 'row', gap: 18 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="tag" color={theme.c.muted}>
                {t('confirm.when')}
              </Txt>
              <Txt variant="bodyStrong">{dayLong(day)}</Txt>
              <Txt variant="display" style={{ fontSize: 36, lineHeight: 42 }}>
                {a.start ? studioTime(a.start) : t(PART_KEY[a.part] ?? 'book.afternoon')}
              </Txt>
            </View>
            {who ? (
              <View style={{ gap: 2 }}>
                <Txt variant="tag" color={theme.c.muted}>
                  {t('confirm.with')}
                </Txt>
                <Txt variant="display" style={{ fontSize: 36, lineHeight: 42 }}>
                  {who}
                </Txt>
              </View>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {place ? <Tag label={`${place.city} · ${place.address}`} icon="pin" bg={theme.c.field} /> : null}
            {a.minutes ? <Tag label={t('common.minutes', { n: a.minutes })} icon="clock" bg={theme.c.field} /> : null}
          </View>
          {a.note ? (
            <Txt variant="small" color={theme.c.inkSoft}>
              {a.note}
            </Txt>
          ) : null}
        </Card>
      </FadeIn>

      <FadeIn delay={360}>
        <StudioMessage message={a.message} />
      </FadeIn>

      <FadeIn delay={400} style={{ gap: 10 }}>
        <ClubChoiceLine appointment={a.id} />
        <ClubEarn />
      </FadeIn>

      <FadeIn delay={520}>
        <Actions
          items={[
            { icon: 'calendar', label: t('confirm.mine'), onPress: () => router.navigate('/mijn') },
            { icon: 'pin', label: t('contact.route'), onPress: () => router.push('/contact') },
            {
              icon: 'share',
              label: t('confirm.share'),
              onPress: () =>
                Share.share({
                  message: t('confirm.shareText', { service: service ? text(service.name) : huidlyText(a.treatmentName, a.treatment), url: SITE.booking }),
                }).catch(() => {}),
            },
            { icon: 'instagram', label: 'Instagram', onPress: () => void openInstagram() },
          ]}
        />
      </FadeIn>

      <FadeIn delay={600}>
        <Button label={t('confirm.home')} kind="outline" onPress={() => router.dismissTo('/')} />
      </FadeIn>
    </Screen>
  );
}

/** Blanche Club (once Huidly runs it): what a paid visit earns. Points come for what she pays, so no number is promised. */
function ClubEarn() {
  const theme = useTheme();
  const { t } = useI18n();
  const club = useClub();
  if (!club.live || !club.program) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: theme.r, backgroundColor: theme.c.ink }}>
      <Icon name="crown" size={22} color={theme.c.onInk} />
      <Txt variant="small" color={theme.c.onInk} style={{ flex: 1 }}>
        {t('confirm.earn', { n: club.program.pointsPerEuro })}
      </Txt>
    </View>
  );
}

/** Cancelled, by the client or by the studio, with the studio's message and a way to ask again. */
function Cancelled({ appointment: a, service }: { appointment: RemoteAppointment; service: Service | undefined }) {
  const theme = useTheme();
  const { t, text, huidlyText, dayLong } = useI18n();
  return (
    <Screen gap={24} enter={false}>
      <View style={{ alignItems: 'center', gap: 10, paddingTop: 10 }}>
        <Tag label={t('status.cancelled')} caps outline color={theme.c.muted} style={{ alignSelf: 'center' }} />
        <Txt variant="mega" align="center">
          {t('confirm.cancelledTitle')}
        </Txt>
        <Txt variant="body" align="center" color={theme.c.inkSoft}>
          {a.cancelledBy === 'clinic' ? t('confirm.cancelledStudio') : t('confirm.cancelledYou')}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 14, padding: 12, borderRadius: theme.r, backgroundColor: theme.c.sand, alignItems: 'center' }}>
        <Photo photo={service?.photo ?? 'polish-wall'} style={{ width: 60, height: 75, opacity: 0.7 }} />
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant="heading">{service ? text(service.name) : huidlyText(a.treatmentName, a.treatment)}</Txt>
          <Txt variant="small" color={theme.c.muted}>
            {[dayLong(a.start ? studioDay(a.start) : dayOf(a.date)), placeOf(a.location)?.city].filter(Boolean).join(' · ')}
          </Txt>
        </View>
      </View>
      <StudioMessage message={a.message} />
      {service ? (
        <Button
          label={t('confirm.again')}
          onPress={() => router.replace({ pathname: '/afspraak/[serviceId]', params: { serviceId: service.id, location: a.location } })}
        />
      ) : null}
      <Button label={t('confirm.home')} kind="outline" onPress={() => router.dismissTo('/')} />
    </Screen>
  );
}
