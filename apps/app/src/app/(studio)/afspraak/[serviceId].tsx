import * as Haptics from 'expo-haptics';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';

import { api, asApiError, DAY_PARTS, dayOf, isoDay, PART_KEY, type ApiError, type DayPart } from '@/api';
import { AddOnChips } from '@/components/AddOnChips';
import { Button, IconButton } from '@/components/Button';
import { Field, Notice } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { PopIn, Squish } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Pills } from '@/components/Pills';
import { Footer, Screen } from '@/components/Screen';
import { SignedInAs, SignIn } from '@/components/SignIn';
import { Sticker } from '@/components/Sticker';
import { Txt } from '@/components/Txt';
import {
  addDays,
  addOnById,
  categoryById,
  DEALS,
  isServiceId,
  locationBlanche,
  lookById,
  placesFor,
  POLISH,
  rewardById,
  serviceById,
  studioHours,
  type AddOnId,
  type Service,
  type StudioLocationId,
} from '@/data';
import { clock, useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { huidlyTreatment, noteFor, type Moment } from '@/requests';
import { useAccount } from '@/state/account';
import { partHours, specialistsAt } from '@/state/huidly';
import { loadMine, putAppointment } from '@/state/mine';
import { DAYS_AHEAD, useAvailability } from '@/state/remote';
import { useStudio } from '@/studio';
import { categoryColors, useTheme } from '@/theme';

// `specialist` comes from a name on the treatment page, `stylist` with a look (who made it); either chooses who does it
// when she does this craft here. `slot` and `replace` came with the old slot picker; links that carry them ignore them.
type Params = {
  serviceId: string;
  addOns?: string;
  look?: string;
  shade?: string;
  deal?: string;
  location?: string;
  specialist?: string;
  stylist?: string;
};

export default function BookingScreen() {
  const params = useLocalSearchParams<Params>();
  if (!params.serviceId || !isServiceId(params.serviceId)) return <Redirect href="/boeken" />;
  return <Booking service={serviceById(params.serviceId)} params={params} />;
}

/**
 * Afspraak aanvragen: the treatment with its extras, colour, look or deal; the place (only when there is more than one);
 * who does it (Hawin or Kinga for nails, or no preference); a day and a part of the day from Huidly's availability;
 * quiet or a chat ("Stil of kletsen?"); a note; and who you are. The request goes to Huidly, where the studio confirms
 * the exact time; the app never promises a slot. What the studio needs to know beyond the treatment and the chosen
 * specialist travels in the request's note, in Dutch.
 */
function Booking({ service, params }: { service: Service; params: Params }) {
  const theme = useTheme();
  const { wide } = useLayout();
  const { t, text, euro, dayShort, weekday } = useI18n();
  const studio = useStudio();
  const { me } = useAccount();
  const colors = categoryColors(service.category);

  const places = placesFor(service);
  const [location, setLocation] = useState<StudioLocationId>(() =>
    params.location && places.includes(params.location as StudioLocationId)
      ? (params.location as StudioLocationId)
      : places.includes('nijmegen')
        ? 'nijmegen'
        : places[0],
  );
  const place = locationBlanche(location);

  const look = params.look ? lookById(params.look) : undefined;
  const nails = service.category === 'nails';
  const shade = nails ? POLISH.find((p) => p.id === (params.shade || look?.shade)) : undefined;
  const deal = params.deal ? DEALS.find((d) => d.id === params.deal && d.service === service.id) : undefined;
  const [extras, setExtras] = useState<AddOnId[]>(() =>
    (params.addOns ? params.addOns.split(',') : (look?.addOns ?? [])).filter((x): x is AddOnId => !!x && service.addOns?.includes(x as AddOnId) === true),
  );
  const minutes = service.minutes + extras.reduce((sum, id) => sum + addOnById(id).minutes, 0);
  const price = deal ? deal.price : service.price + extras.reduce((sum, id) => sum + addOnById(id).price, 0);
  const priceFrom = !deal && extras.some((id) => addOnById(id).from);

  // Who gives this craft there, as Huidly knows it: Hawin does nails, lashes and brows, Kinga nails. Where more than one
  // can, the client may choose, or leave it to the studio; a name tapped on the treatment page or a look's maker comes
  // already chosen.
  const team = specialistsAt(location, service.category);
  const [chosen, setChosen] = useState<string | null>(null);
  const wish = chosen ?? params.specialist ?? params.stylist ?? '';
  const who = team.length === 1 ? team[0] : team.find((s) => s.id === wish);
  /** Sent to Huidly only when the client picked one of several; otherwise the studio decides. */
  const specialist = team.length > 1 ? who?.id : undefined;

  const treatment = huidlyTreatment(service);
  const availability = useAvailability(treatment, location, specialist);
  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(availability.from, i)), [availability.from]);
  const partsOn = (day: string | null): DayPart[] => (day && availability.open?.get(day)) || [];

  const [day, setDay] = useState<string | null>(null);
  const [part, setPart] = useState<DayPart | null>(null);
  const strip = useRef<ScrollViewInstance>(null);
  const picked = useRef(false);
  // Once the open days are known, start on the first one; a day that is no longer open is let go.
  useEffect(() => {
    const open = availability.open;
    if (!open) return;
    const first = days.map(isoDay).find((d) => (open.get(d) ?? []).length > 0) ?? null;
    setDay((current) => {
      if (current && (open.get(current) ?? []).length) return current;
      picked.current = true;
      return first;
    });
  }, [availability.open, days]);
  // A day picked for her that lies off to the side (the first open day can be a few days ahead) is brought into view.
  useEffect(() => {
    if (!picked.current || !day) return;
    picked.current = false;
    const index = days.findIndex((d) => isoDay(d) === day);
    if (index > 3 && !theme.rtl) strip.current?.scrollTo({ x: (index - 1) * 70, animated: false });
  }, [day, days, theme.rtl]);
  useEffect(() => {
    if (part && !partsOn(day).includes(part)) setPart(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, availability.open]);

  const [moment, setMoment] = useState<Moment>('');
  const voucher = studio.vouchers.map((id) => rewardById(id)).find((r) => r && (r.category === service.category || r.category === 'all'));
  const [useVoucher, setUseVoucher] = useState(false);
  const [own, setOwn] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const ready = Boolean(me && day && part && !busy);

  const send = async () => {
    if (!me || !day || !part) return;
    const note = noteFor({
      service,
      extras: extras.map(addOnById),
      shade,
      look,
      deal,
      reward: useVoucher ? voucher : null,
      moment,
      own,
    });
    setBusy(true);
    setError(null);
    try {
      const r = await api.requestAppointment({ treatment, location, date: day, part, ...(specialist ? { specialist } : {}), ...(note ? { note } : {}) });
      if (r?.appointment) putAppointment(me.id, r.appointment);
      void loadMine(me.id, true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace({
        pathname: '/bevestiging/[id]',
        params: { id: r?.appointment?.id ?? 'new', service: service.id, location, date: day, part, price: String(price), ...(specialist ? { specialist } : {}) },
      });
    } catch (e) {
      const err = asApiError(e);
      setError(err);
      if (err.code === 'date-invalid') availability.reload();
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <Footer>
      {day && part ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 10, height: 34, borderRadius: 4, backgroundColor: colors.ink }} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong" numberOfLines={1}>{`${dayShort(dayOf(day))} · ${t(PART_KEY[part])}`}</Txt>
            <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
              {[who?.name, t('common.minutes', { n: minutes }), place.city].filter(Boolean).join(' · ')}
            </Txt>
          </View>
          <Txt variant="price">{priceFrom ? t('common.from', { price: euro(price) }) : euro(price)}</Txt>
        </View>
      ) : null}
      {error ? <Notice error={error} /> : null}
      <Button label={t('book.request')} disabled={!ready} onPress={send} icon="sparkle" />
      <Txt variant="caption" color={theme.c.muted} align="center">
        {ready ? t('book.confirmLater') : t('book.fillAll')}
      </Txt>
    </Footer>
  );

  const label = (title: string, sub?: string) => (
    <View style={{ gap: 4 }}>
      <Txt variant="title">{title}</Txt>
      {sub ? (
        <Txt variant="small" color={theme.c.muted}>
          {sub}
        </Txt>
      ) : null}
    </View>
  );

  return (
    <Screen footer={footer} gap={26}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="back" label={t('common.back')} tone="chalk" onPress={() => (router.canGoBack() ? router.back() : router.replace('/boeken'))} />
        <View style={{ flexDirection: 'row', gap: 5 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ width: i === 1 ? 26 : 10, height: 10, borderRadius: 5, backgroundColor: i <= 1 ? colors.ink : theme.c.lineStrong }} />
          ))}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="display">{t('book.title')}</Txt>
        <Txt variant="body" color={theme.c.inkSoft}>
          {t('book.requestIntro')}
        </Txt>
      </View>

      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', gap: 14, padding: 10, borderRadius: 24, backgroundColor: colors.soft, alignItems: 'center' }}>
          <Photo photo={look?.photo ?? service.photo} style={{ width: 64, height: 76, borderRadius: 16 }} />
          <View style={{ flex: 1, gap: 3 }}>
            <Txt variant="heading" numberOfLines={2}>
              {text(service.name)}
            </Txt>
            <Txt variant="small" color={theme.c.inkSoft} numberOfLines={2}>
              {[t('common.minutes', { n: minutes }), ...extras.map((id) => `+ ${text(addOnById(id).name)}`)].join(' · ')}
            </Txt>
            {look || shade ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                {shade ? <View style={{ width: 12, height: 16, borderRadius: 5, backgroundColor: shade.hex, borderWidth: 1, borderColor: '#FFFFFF' }} /> : null}
                <Txt variant="caption" color={theme.c.inkSoft}>
                  {look ? t('book.look', { name: look.name }) : t('book.shade', { name: shade!.name })}
                </Txt>
              </View>
            ) : null}
          </View>
          <Squish
            onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/behandeling/[id]', params: { id: service.id } }))}
            accessibilityLabel={t('common.change')}
            style={{ paddingHorizontal: 10 }}
          >
            <Txt variant="smallStrong" style={{ textDecorationLine: 'underline' }}>
              {t('common.change')}
            </Txt>
          </Squish>
        </View>
        <AddOnChips service={service} value={extras} onChange={setExtras} row />
      </View>

      {deal ? (
        <Sticker
          label={t('book.deal', { name: text(deal.title), amount: euro(deal.was - deal.price) })}
          bg={theme.c.honeySoft}
          angle={-2}
          still
          big
          icon="gift"
        />
      ) : null}

      {places.length > 1 ? (
        <View style={{ gap: 12 }}>
          {label(t('book.where'))}
          <Pills
            label={t('book.where')}
            value={location}
            onChange={(where) => {
              setLocation(where);
              setDay(null);
              setPart(null);
            }}
            options={places.map((id) => ({ value: id, label: `${locationBlanche(id).city} · ${locationBlanche(id).address}`, icon: 'pin' as const }))}
            wrap
          />
        </View>
      ) : null}

      {team.length > 1 ? (
        <View style={{ gap: 12 }}>
          {label(t('book.who'), t('service.teamSub'))}
          <Pills
            label={t('book.who')}
            value={who?.id ?? ''}
            onChange={setChosen}
            wrap
            options={[...team.map((s) => ({ value: s.id, label: s.name })), { value: '', label: t('book.whoAny') }]}
          />
        </View>
      ) : who ? (
        <View style={{ gap: 12 }}>
          {label(t('book.who'))}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              paddingVertical: 14,
              paddingHorizontal: 18,
              borderRadius: 24,
              backgroundColor: '#FFFFFF',
              boxShadow: theme.shadow.card,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="title" style={{ fontSize: 26, lineHeight: 28 }}>
                {who.name}
              </Txt>
              <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
                {`${place.city} · ${text(categoryById(service.category).name)}`}
              </Txt>
            </View>
            <Icon name="sparkle" size={20} color={colors.ink} strokeWidth={2} />
          </View>
        </View>
      ) : null}

      <View style={{ gap: 12 }}>
        {label(t('book.day'))}
        {!availability.open ? (
          <Txt variant="body" color={theme.c.muted}>
            {t('common.loading')}
          </Txt>
        ) : days.some((d) => partsOn(isoDay(d)).length) ? (
          <ScrollView
            ref={strip}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginHorizontal: wide ? 0 : -20 }}
            contentContainerStyle={{ paddingHorizontal: wide ? 0 : 20, gap: 8, paddingVertical: 4 }}
          >
            {days.map((d) => {
              const id = isoDay(d);
              const parts = partsOn(id);
              const closed = !studioHours(d, location);
              const on = id === day;
              const month = dayShort(d).split(' ').pop();
              return (
                <Squish
                  key={id}
                  disabled={parts.length === 0}
                  scaleTo={0.9}
                  onPress={() => {
                    setDay(id);
                    setPart(null);
                  }}
                  accessibilityState={{ selected: on, disabled: parts.length === 0 }}
                  accessibilityLabel={dayShort(d)}
                >
                  <View
                    style={{
                      width: 62,
                      height: 100,
                      borderRadius: 20,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 1,
                      backgroundColor: on ? colors.ink : '#FFFFFF',
                      borderWidth: 1.5,
                      borderColor: on ? colors.ink : theme.c.line,
                      opacity: parts.length === 0 ? 0.38 : 1,
                    }}
                  >
                    <Txt variant="caption" color={on ? 'rgba(255,255,255,0.8)' : theme.c.muted}>
                      {weekday(d)}
                    </Txt>
                    <Txt variant="title" color={on ? '#FFFFFF' : theme.c.ink} style={{ fontSize: 30, lineHeight: 32 }}>
                      {String(d.getDate())}
                    </Txt>
                    <Txt variant="caption" color={on ? 'rgba(255,255,255,0.8)' : theme.c.muted} style={{ fontSize: 10 }}>
                      {month}
                    </Txt>
                    {parts.length ? (
                      <View style={{ flexDirection: 'row', gap: 3, marginTop: 4 }}>
                        {DAY_PARTS.map((p) => (
                          <View
                            key={p}
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: 3,
                              backgroundColor: parts.includes(p) ? (on ? '#FFFFFF' : theme.c.mint) : on ? 'rgba(255,255,255,0.3)' : theme.c.line,
                            }}
                          />
                        ))}
                      </View>
                    ) : (
                      <Txt variant="caption" color={theme.c.muted} style={{ fontSize: 10, marginTop: 2 }}>
                        {closed ? t('book.closed') : t('book.full')}
                      </Txt>
                    )}
                  </View>
                </Squish>
              );
            })}
          </ScrollView>
        ) : (
          <Notice text={t('book.noDays')} />
        )}
        {availability.error ? (
          <Txt variant="caption" color={theme.c.muted}>
            {t('book.byHours')}
          </Txt>
        ) : null}
      </View>

      {availability.open ? (
        <PopIn key={`${location}-${day}`} style={{ gap: 12 }}>
          {label(t('book.part'))}
          {day ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {DAY_PARTS.map((p) => {
                const possible = partsOn(day).includes(p);
                const on = part === p;
                const [from, to] = partHours(p);
                return (
                  <Squish
                    key={p}
                    disabled={!possible}
                    scaleTo={0.92}
                    onPress={() => setPart(p)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on, disabled: !possible }}
                    style={{
                      flex: 1,
                      height: 72,
                      borderRadius: 20,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 2,
                      backgroundColor: on ? theme.c.primary : '#FFFFFF',
                      borderWidth: 1.5,
                      borderColor: on ? theme.c.primary : theme.c.lineStrong,
                      boxShadow: on ? theme.shadow.pop : undefined,
                      opacity: possible ? 1 : 0.35,
                    }}
                  >
                    <Txt variant="bodyStrong" color={on ? '#FFFFFF' : theme.c.ink} numberOfLines={1}>
                      {t(PART_KEY[p])}
                    </Txt>
                    <Txt variant="caption" color={on ? 'rgba(255,255,255,0.85)' : theme.c.muted}>
                      {`‎${clock(from)}–${clock(to)}`}
                    </Txt>
                  </Squish>
                );
              })}
            </View>
          ) : (
            <Txt variant="body" color={theme.c.muted}>
              {t('book.pickDay')}
            </Txt>
          )}
        </PopIn>
      ) : null}

      <View style={{ gap: 12 }}>
        {label(t('book.moment'), t('book.momentSub'))}
        <Pills
          label={t('book.moment')}
          value={moment}
          onChange={setMoment}
          wrap
          options={[
            { value: 'quiet', label: t('book.momentQuiet'), icon: 'heart' },
            { value: 'chat', label: t('book.momentChat'), icon: 'chat' },
            { value: '', label: t('book.momentAny') },
          ]}
        />
      </View>

      {voucher ? (
        <Squish
          onPress={() => setUseVoucher((v) => !v)}
          scaleTo={0.97}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: useVoucher }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 16,
            borderRadius: 22,
            backgroundColor: useVoucher ? theme.c.mintSoft : theme.c.chalk,
          }}
        >
          <Icon name="gift" size={22} color={useVoucher ? theme.c.mint : theme.c.ink} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{t('book.voucher')}</Txt>
            <Txt variant="small" color={theme.c.inkSoft}>
              {text(voucher.name)}
            </Txt>
          </View>
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 9,
              borderWidth: 2,
              borderColor: useVoucher ? theme.c.mint : theme.c.lineStrong,
              backgroundColor: useVoucher ? theme.c.mint : '#FFFFFF',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {useVoucher ? <Icon name="check" size={16} color="#FFFFFF" strokeWidth={2.6} /> : null}
          </View>
        </Squish>
      ) : null}

      <Field
        label={t('book.note')}
        hint={t('account.optional')}
        value={own}
        onChangeText={(v) => setOwn(v.slice(0, 300))}
        multiline
        placeholder={t('book.notePlaceholder')}
      />

      <View style={{ gap: 12 }}>
        {label(t('book.you'))}
        {me ? (
          <SignedInAs me={me} />
        ) : (
          <View style={{ padding: 18, borderRadius: theme.r.card, backgroundColor: '#FFFFFF', boxShadow: theme.shadow.card }}>
            <SignIn intro={t('book.signIn')} />
          </View>
        )}
      </View>
    </Screen>
  );
}
