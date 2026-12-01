import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Linking, Share, View } from 'react-native';

import { dayOf, PART_KEY, studioDay, studioTime, type DayPart, type RemoteAppointment } from '@/api';
import { Button } from '@/components/Button';
import { Confetti } from '@/components/Confetti';
import { Icon, type IconName } from '@/components/Icon';
import { PopIn, Squish } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { QrCode } from '@/components/QrCode';
import { Screen } from '@/components/Screen';
import { SignIn } from '@/components/SignIn';
import { Tag } from '@/components/Sticker';
import { Txt } from '@/components/Txt';
import { isServiceId, MEMBER, placeOf, serviceById, STUDIO, type Service } from '@/data';
import { useI18n } from '@/i18n';
import { huidlyTreatment, serviceOf } from '@/requests';
import { firstName } from '@/state/account';
import { whoGives } from '@/state/huidly';
import { useMine } from '@/state/remote';
import { pointsFor } from '@/studio';
import { categoryColors, useTheme } from '@/theme';

/** `service`, `location`, `date`, `part`, `price` and the chosen `specialist` come along from the booking screen, right after sending. */
type Params = { id: string; service?: string; location?: string; date?: string; part?: string; price?: string; specialist?: string };

/** The same id always draws the same check-in pattern. */
const seedOf = (id: string) => {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973;
  return 3 + (h % 23);
};

/**
 * After a request, and whenever the client opens one: while the studio has not answered, that the request was sent and
 * that the exact time comes by e-mail; once Huidly says it is confirmed, the ticket with the exact time and the QR code
 * to check in with; a cancelled one says so. It asks Huidly again when it comes into view and every 45 seconds while a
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
  const standIn: RemoteAppointment | null =
    !found && asked && params.date && params.part
      ? {
          id: params.id,
          status: 'requested',
          treatment: huidlyTreatment(asked),
          location: params.location ?? 'nijmegen',
          specialist: params.specialist ?? null,
          date: params.date,
          part: params.part as DayPart,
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
        <View style={{ padding: 18, borderRadius: theme.r.card, backgroundColor: '#FFFFFF', boxShadow: theme.shadow.card }}>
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
  const fresh = !!params.service;
  return (
    <View style={{ flex: 1 }}>
      {appointment.status === 'confirmed' ? (
        <Confirmed appointment={appointment} service={service} params={params} name={firstName(mine.me)} />
      ) : appointment.status === 'cancelled' ? (
        <Cancelled appointment={appointment} service={service} />
      ) : (
        <Requested appointment={appointment} service={service} params={params} />
      )}
      {fresh && appointment.status !== 'cancelled' ? <Confetti /> : null}
    </View>
  );
}

/** Who does it: the specialist Huidly put on it, or the only one who gives this craft there. */
function useWho(a: RemoteAppointment, service: Service | undefined) {
  return whoGives(a, service?.category)?.name;
}

function Card({ service, title, children, foot }: { service: Service | undefined; title: string; children: ReactNode; foot: ReactNode }) {
  const theme = useTheme();
  const colors = categoryColors(service?.category ?? 'nails');
  return (
    <View style={{ borderRadius: 30, overflow: 'hidden', backgroundColor: '#FFFFFF', boxShadow: theme.shadow.lift }}>
      <Photo photo={service?.photo ?? 'polish-wall'} style={{ height: 150 }} scrim>
        <View style={{ position: 'absolute', start: 18, bottom: 14, end: 18 }}>
          <Txt variant="title" color="#FFFFFF">
            {title}
          </Txt>
        </View>
      </Photo>
      <View style={{ padding: 18, gap: 14, backgroundColor: colors.soft }}>{children}</View>
      <View style={{ borderTopWidth: 2, borderStyle: 'dashed', borderColor: theme.c.lineStrong }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18 }}>{foot}</View>
    </View>
  );
}

function Actions({ items }: { items: { icon: IconName; label: string; onPress: () => void }[] }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {items.map((item) => (
        <Squish key={item.label} onPress={item.onPress} scaleTo={0.92} style={{ flex: 1 }} accessibilityLabel={item.label}>
          <View style={{ alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: 20, backgroundColor: theme.c.chalk }}>
            <Icon name={item.icon} size={22} />
            <Txt variant="caption" align="center" numberOfLines={1}>
              {item.label}
            </Txt>
          </View>
        </Squish>
      ))}
    </View>
  );
}

function StudioMessage({ message }: { message?: string | null }) {
  const theme = useTheme();
  const { t } = useI18n();
  if (!message) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 12, padding: 16, borderRadius: 22, backgroundColor: theme.c.chalk }}>
      <Icon name="chat" size={20} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="tag" color={theme.c.muted}>
          {t('confirm.studio')}
        </Txt>
        <Txt variant="body">{`“${message}”`}</Txt>
      </View>
    </View>
  );
}

const priceOf = (service: Service | undefined, params: Params) => {
  const asked = Number(params.price);
  return Number.isFinite(asked) && asked > 0 ? asked : (service?.price ?? 0);
};

/** Sent, and waiting for the studio: what was asked for, and that the exact time comes by e-mail. */
function Requested({ appointment: a, service, params }: { appointment: RemoteAppointment; service: Service | undefined; params: Params }) {
  const theme = useTheme();
  const { t, text, huidlyText, euro, dayLong } = useI18n();
  const colors = categoryColors(service?.category ?? 'nails');
  const who = useWho(a, service);
  // An old request may name a place the studio no longer has: then no place rather than the wrong one.
  const place = placeOf(a.location);
  const price = priceOf(service, params);
  return (
    <Screen gap={24} enter={false}>
      <PopIn delay={80}>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 10 }}>
          <Tag label={t('confirm.requestTag')} bg={theme.c.mintSoft} color={theme.c.mint} icon="check" style={{ alignSelf: 'center' }} />
          <Txt variant="mega" align="center">
            {t('confirm.requestTitle')}
          </Txt>
          <Txt variant="body" align="center" color={theme.c.inkSoft}>
            {t('confirm.requestBody')}
          </Txt>
        </View>
      </PopIn>

      <PopIn delay={240} tilt={-3} from={0.85}>
        <Card
          service={service}
          title={service ? text(service.name) : huidlyText(a.treatmentName, a.treatment)}
          foot={
            <>
              <View style={{ width: 84, height: 84, borderRadius: 22, backgroundColor: theme.c.chalk, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="clock" size={34} color={colors.ink} strokeWidth={1.8} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="bodyStrong">{t('confirm.waiting')}</Txt>
                <Txt variant="small" color={theme.c.muted}>
                  {t('confirm.waitingBody')}
                </Txt>
                {price ? (
                  <Txt variant="smallStrong" color={colors.ink}>
                    {t('confirm.payFrom', { amount: euro(price) })}
                  </Txt>
                ) : null}
              </View>
            </>
          }
        >
          <View style={{ flexDirection: 'row', gap: 18 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="tag" color={colors.ink}>
                {t('confirm.asked')}
              </Txt>
              <Txt variant="bodyStrong">{dayLong(dayOf(a.date))}</Txt>
              <Txt variant="display" style={{ fontSize: 36, lineHeight: 40 }}>
                {t(PART_KEY[a.part] ?? 'book.afternoon')}
              </Txt>
            </View>
            {who ? (
              <View style={{ gap: 2 }}>
                <Txt variant="tag" color={colors.ink}>
                  {t('confirm.with')}
                </Txt>
                <Txt variant="display" style={{ fontSize: 36, lineHeight: 40 }}>
                  {who}
                </Txt>
              </View>
            ) : null}
          </View>
          {place ? <Tag label={`${place.city} · ${place.address}`} icon="pin" bg="#FFFFFF" /> : null}
          {a.note ? (
            <Txt variant="small" color={theme.c.inkSoft}>
              {a.note}
            </Txt>
          ) : null}
        </Card>
      </PopIn>

      <PopIn delay={420}>
        <Actions
          items={[
            { icon: 'calendar', label: t('confirm.mine'), onPress: () => router.navigate('/mijn') },
            { icon: 'pin', label: t('contact.route'), onPress: () => router.push('/contact') },
            { icon: 'instagram', label: 'Instagram', onPress: () => Linking.openURL(`https://www.instagram.com/${STUDIO.instagram}/`).catch(() => {}) },
          ]}
        />
      </PopIn>

      <PopIn delay={520}>
        <Button label={t('confirm.home')} kind="outline" onPress={() => router.dismissTo('/')} />
      </PopIn>
    </Screen>
  );
}

/** Confirmed: the ticket with the exact time, who does it and the QR code to check in with. */
function Confirmed({ appointment: a, service, params, name }: { appointment: RemoteAppointment; service: Service | undefined; params: Params; name: string }) {
  const theme = useTheme();
  const { t, text, huidlyText, euro, dayLong } = useI18n();
  const colors = categoryColors(service?.category ?? 'nails');
  const who = useWho(a, service);
  const place = placeOf(a.location);
  const day = a.start ? studioDay(a.start) : dayOf(a.date);
  const price = priceOf(service, params);
  return (
    <Screen gap={24} enter={false}>
      <PopIn delay={80}>
        <View style={{ alignItems: 'center', gap: 10, paddingTop: 10 }}>
          <Tag label={t('confirm.confirmedTag')} bg={theme.c.mintSoft} color={theme.c.mint} icon="check" style={{ alignSelf: 'center' }} />
          <Txt variant="mega" align="center">
            {name ? t('confirm.title', { name }) : t('confirm.titlePlain')}
          </Txt>
          <Txt variant="body" align="center" color={theme.c.inkSoft}>
            {t('confirm.confirmedBody')}
          </Txt>
        </View>
      </PopIn>

      <PopIn delay={240} tilt={-3} from={0.85}>
        <Card
          service={service}
          title={service ? text(service.name) : huidlyText(a.treatmentName, a.treatment)}
          foot={
            <>
              <QrCode seed={seedOf(a.id)} cell={4} />
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="bodyStrong">{t('confirm.checkin')}</Txt>
                <Txt variant="small" color={theme.c.muted}>
                  {t('confirm.checkinBody')}
                </Txt>
                {price ? (
                  <Txt variant="smallStrong" color={colors.ink}>
                    {t('confirm.payFrom', { amount: euro(price) })}
                  </Txt>
                ) : null}
              </View>
            </>
          }
        >
          <View style={{ flexDirection: 'row', gap: 18 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="tag" color={colors.ink}>
                {t('confirm.when')}
              </Txt>
              <Txt variant="bodyStrong">{dayLong(day)}</Txt>
              <Txt variant="display" style={{ fontSize: 40, lineHeight: 42 }}>
                {a.start ? studioTime(a.start) : t(PART_KEY[a.part] ?? 'book.afternoon')}
              </Txt>
            </View>
            {who ? (
              <View style={{ gap: 2 }}>
                <Txt variant="tag" color={colors.ink}>
                  {t('confirm.with')}
                </Txt>
                <Txt variant="display" style={{ fontSize: 40, lineHeight: 42 }}>
                  {who}
                </Txt>
              </View>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {place ? <Tag label={`${place.city} · ${place.address}`} icon="pin" bg="#FFFFFF" /> : null}
            {a.minutes ? <Tag label={t('common.minutes', { n: a.minutes })} icon="clock" bg="#FFFFFF" /> : null}
          </View>
          {a.note ? (
            <Txt variant="small" color={theme.c.inkSoft}>
              {a.note}
            </Txt>
          ) : null}
        </Card>
      </PopIn>

      <PopIn delay={360}>
        <StudioMessage message={a.message} />
      </PopIn>

      {price ? (
        <PopIn delay={420}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 22, backgroundColor: theme.c.ink }}>
            <Icon name="crown" size={24} color={theme.c.bubble} />
            <Txt variant="small" color="#FFFFFF" style={{ flex: 1 }}>
              {t('confirm.points', { n: pointsFor(price) })}
            </Txt>
          </View>
        </PopIn>
      ) : null}

      <PopIn delay={520}>
        <Actions
          items={[
            { icon: 'calendar', label: t('confirm.mine'), onPress: () => router.navigate('/mijn') },
            { icon: 'pin', label: t('contact.route'), onPress: () => router.push('/contact') },
            {
              icon: 'share',
              label: t('confirm.share'),
              onPress: () =>
                Share.share({
                  message: t('confirm.shareText', { service: service ? text(service.name) : huidlyText(a.treatmentName, a.treatment), code: MEMBER.code }),
                }).catch(() => {}),
            },
            { icon: 'instagram', label: 'Instagram', onPress: () => Linking.openURL(`https://www.instagram.com/${STUDIO.instagram}/`).catch(() => {}) },
          ]}
        />
      </PopIn>

      <PopIn delay={600}>
        <Button label={t('confirm.home')} kind="outline" onPress={() => router.dismissTo('/')} />
      </PopIn>
    </Screen>
  );
}

/** Cancelled, by the client or by the studio, with the studio's message and a way to ask again. */
function Cancelled({ appointment: a, service }: { appointment: RemoteAppointment; service: Service | undefined }) {
  const theme = useTheme();
  const { t, text, huidlyText, dayLong } = useI18n();
  return (
    <Screen gap={24} enter={false}>
      <View style={{ alignItems: 'center', gap: 10, paddingTop: 10 }}>
        <Tag label={t('status.cancelled')} style={{ alignSelf: 'center' }} />
        <Txt variant="mega" align="center">
          {t('confirm.cancelledTitle')}
        </Txt>
        <Txt variant="body" align="center" color={theme.c.inkSoft}>
          {a.cancelledBy === 'clinic' ? t('confirm.cancelledStudio') : t('confirm.cancelledYou')}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 14, padding: 10, borderRadius: 24, backgroundColor: theme.c.chalk, alignItems: 'center' }}>
        <Photo photo={service?.photo ?? 'polish-wall'} style={{ width: 64, height: 76, borderRadius: 16, opacity: 0.7 }} />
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
          icon="sparkle"
          onPress={() => router.replace({ pathname: '/afspraak/[serviceId]', params: { serviceId: service.id, location: a.location } })}
        />
      ) : null}
      <Button label={t('confirm.home')} kind="outline" onPress={() => router.dismissTo('/')} />
    </Screen>
  );
}
