import * as Haptics from 'expo-haptics';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';

import { api, asApiError, DAY_PARTS, dayOf, isoDay, PART_KEY, partAt, type ApiError, type DayPart } from '@/api';
import { AddOnChips } from '@/components/AddOnChips';
import { Button, IconButton } from '@/components/Button';
import { Chips } from '@/components/Chips';
import { Field, Notice } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { FadeIn, Tap } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Pills } from '@/components/Pills';
import { Footer, Screen } from '@/components/Screen';
import { SignedInAs, SignIn } from '@/components/SignIn';
import { Txt } from '@/components/Txt';
import {
  addDays,
  addOnById,
  categoryById,
  DEALS,
  isServiceId,
  LENGTH_NAMES,
  locationBlanche,
  lookById,
  NAIL_LENGTHS,
  NAIL_SHAPES,
  placesFor,
  POLISH,
  rewardById,
  serviceById,
  SHAPE_NAMES,
  studioHours,
  type AddOnId,
  type NailLength,
  type NailShape,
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
import { putWait } from '@/state/waitlist';
import { useStudio } from '@/studio';
import { useTheme } from '@/theme';

// `specialist` comes from a name on the treatment page, `stylist` with a look (who made it); either chooses who does it
// when she does this craft here. `slot` and `replace` came with the old slot picker; links that carry them ignore them.
// `datum` and `tijd` (and `locatie`) are the names the studio's waiting-list mail uses for a time that came free: the
// day and time are then chosen already.
type Params = {
  serviceId: string;
  addOns?: string;
  look?: string;
  shade?: string;
  deal?: string;
  location?: string;
  locatie?: string;
  specialist?: string;
  stylist?: string;
  datum?: string;
  tijd?: string;
  lengte?: string;
  vorm?: string;
};

export default function BookingScreen() {
  const params = useLocalSearchParams<Params>();
  if (!params.serviceId || !isServiceId(params.serviceId)) return <Redirect href="/boeken" />;
  return <Booking service={serviceById(params.serviceId)} params={params} />;
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: unknown): v is string => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v);
const isLength = (v: unknown): v is NailLength => NAIL_LENGTHS.includes(v as NailLength);
const isShape = (v: unknown): v is NailShape => NAIL_SHAPES.includes(v as NailShape);

/**
 * Afspraak maken, as on the studio's Salonized page: the treatment with its extras, colour, look or deal; for nails the
 * length and shape; the place (only when there is more than one); who does it (Hawin or Kinga for nails, or no
 * preference); a day, a part of the day (ochtend, middag, avond) and a free time from Huidly; quiet or a chat ("Stil of
 * kletsen?"); a note; and who you are. Where the studio books at once (Huidly says `instant`, Blanche since 3 Dec 2026)
 * the picked time is confirmed right away; otherwise it is a request for a part of the day that the studio confirms
 * with a time. A full day, or no time that suits her, leads to the waiting list. What the studio needs to know beyond
 * the treatment and the chosen specialist travels in the note, in Dutch.
 */
function Booking({ service, params }: { service: Service; params: Params }) {
  const theme = useTheme();
  const { wide } = useLayout();
  const { t, text, euro, dayShort, weekday } = useI18n();
  const studio = useStudio();
  const { me, update } = useAccount();
  // Her mobile number for the reminder by text message (Huidly's job "sms"), asked once when her account has none.
  const [phone, setPhone] = useState('');

  const places = placesFor(service);
  const askedPlace = (params.location ?? params.locatie) as StudioLocationId | undefined;
  const [location, setLocation] = useState<StudioLocationId>(() =>
    askedPlace && places.includes(askedPlace) ? askedPlace : places.includes('nijmegen') ? 'nijmegen' : places[0],
  );
  const place = locationBlanche(location);

  const look = params.look ? lookById(params.look) : undefined;
  const nails = service.category === 'nails';
  const shade = nails ? POLISH.find((p) => p.id === (params.shade || look?.shade)) : undefined;
  const deal = params.deal ? DEALS.find((d) => d.id === params.deal && d.service === service.id) : undefined;
  const [extras, setExtras] = useState<AddOnId[]>(() =>
    (params.addOns ? params.addOns.split(',') : (look?.addOns ?? [])).filter((x): x is AddOnId => !!x && service.addOns?.includes(x as AddOnId) === true),
  );
  // The nails as she wants them: a look brings its own length and shape (estimated from its photo), she may change them.
  const [length, setLength] = useState<NailLength | null>(() => (isLength(params.lengte) ? params.lengte : (look?.length ?? null)));
  const [shape, setShape] = useState<NailShape | null>(() => (isShape(params.vorm) ? params.vorm : (look?.shape ?? null)));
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
  /** Sent to Huidly only when the client picked one of several; otherwise the studio (or the first one free) decides. */
  const specialist = team.length > 1 ? who?.id : undefined;

  const treatment = huidlyTreatment(service);
  // The extras make the visit longer, so the free times are asked for with them.
  const availability = useAvailability(treatment, location, specialist, extras.join(','));
  const instant = availability.instant;
  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(availability.from, i)), [availability.from]);
  const partsOn = (day: string | null): DayPart[] => (day && availability.open?.get(day)) || [];
  const timesOn = (day: string | null, p: DayPart | null): string[] => (day && p && availability.times?.get(day)?.[p]) || [];
  /** Open that day, but nothing left: the waiting list. */
  const fullOn = (day: string) => Boolean(availability.full?.has(day) || (studioHours(dayOf(day), location) && availability.open && partsOn(day).length === 0));

  const [day, setDay] = useState<string | null>(null);
  const [part, setPart] = useState<DayPart | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const strip = useRef<ScrollViewInstance>(null);
  const picked = useRef(false);
  // A time from the waiting-list mail (?datum=…&tijd=…) is taken once, when the free times are known.
  const deepLink = useRef(isDay(params.datum) ? { day: params.datum, time: isTime(params.tijd) ? params.tijd : null } : null);
  // Once the days are known, start on the asked day or the first open one; a day that is no longer open or full is let go.
  useEffect(() => {
    const open = availability.open;
    if (!open) return;
    const link = deepLink.current;
    if (link && (partsOn(link.day).length || fullOn(link.day))) {
      deepLink.current = null;
      picked.current = true;
      setDay(link.day);
      const p = link.time ? partAt(link.time) : null;
      setPart(p && partsOn(link.day).includes(p) ? p : null);
      setTime(link.time && p && timesOn(link.day, p).includes(link.time) ? link.time : null);
      return;
    }
    const first = days.map(isoDay).find((d) => (open.get(d) ?? []).length > 0) ?? null;
    setDay((current) => {
      if (current && ((open.get(current) ?? []).length || fullOn(current))) return current;
      picked.current = true;
      return first;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availability.open, days]);
  // A day picked for her that lies off to the side (the first open day can be a few days ahead) is brought into view.
  useEffect(() => {
    if (!picked.current || !day) return;
    picked.current = false;
    const index = days.findIndex((d) => isoDay(d) === day);
    if (index > 3 && !theme.rtl) strip.current?.scrollTo({ x: (index - 1) * 70, animated: false });
  }, [day, days, theme.rtl]);
  // What was chosen and is no longer free (other extras, another stylist, a fresh answer) is let go.
  useEffect(() => {
    if (part && !partsOn(day).includes(part)) setPart(null);
    if (time && !timesOn(day, part).includes(time)) setTime(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, part, availability.open, availability.times]);

  const [moment, setMoment] = useState<Moment>('');
  const voucher = studio.vouchers.map((id) => rewardById(id)).find((r) => r && (r.category === service.category || r.category === 'all'));
  const [useVoucher, setUseVoucher] = useState(false);
  const [own, setOwn] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const full = day ? fullOn(day) : false;
  const ready = Boolean(me && day && part && (!instant || time) && !full && !busy);

  const pickDay = (id: string) => {
    setDay(id);
    setPart(null);
    setTime(null);
    setWaiting(false);
    setError(null);
  };

  const send = async () => {
    if (!me || !day || !part || (instant && !time)) return;
    const note = noteFor({
      service,
      extras: extras.map(addOnById),
      shade,
      length,
      shape,
      look,
      deal,
      reward: useVoucher ? voucher : null,
      moment,
      own,
    });
    setBusy(true);
    setError(null);
    try {
      if (!me.phone && phone.trim()) {
        const saved = await api.updateMe({ phone: phone.trim() });
        if (saved?.me) update(saved.me);
      }
      const r = await api.requestAppointment({
        treatment,
        location,
        date: day,
        part,
        ...(instant && time ? { start: time } : {}),
        ...(extras.length ? { extras } : {}),
        ...(specialist ? { specialist } : {}),
        ...(note ? { note } : {}),
      });
      if (r?.appointment) putAppointment(me.id, r.appointment);
      void loadMine(me.id, true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const a = r?.appointment;
      router.replace({
        pathname: '/bevestiging/[id]',
        params: {
          id: a?.id ?? 'new',
          service: service.id,
          location,
          date: day,
          part,
          price: String(price),
          ...(specialist ? { specialist } : {}),
          ...(a?.status === 'confirmed' && a.start ? { status: 'confirmed', start: a.start, minutes: String(a.minutes ?? minutes), instant: '1' } : {}),
        },
      });
    } catch (e) {
      const err = asApiError(e);
      setError(err);
      // Someone else took the time, or the studio's way of booking changed: fresh times, and she picks again.
      if (err.code === 'slot-taken') setTime(null);
      if (err.code === 'slot-taken' || err.code === 'time-needed' || err.code === 'date-invalid') availability.reload();
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <Footer>
      {day && part && !full ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong" numberOfLines={1}>{`${dayShort(dayOf(day))} · ${instant && time ? time : t(PART_KEY[part])}`}</Txt>
            <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
              {[who?.name, t('common.minutes', { n: minutes }), place.city].filter(Boolean).join(' · ')}
            </Txt>
          </View>
          <Txt variant="price">{priceFrom ? t('common.from', { price: euro(price) }) : euro(price)}</Txt>
        </View>
      ) : null}
      {error ? <Notice error={error} /> : null}
      <Button label={instant ? t('book.bookNow') : t('book.request')} disabled={!ready} onPress={send} />
      <Txt variant="caption" color={theme.c.muted} align="center">
        {ready
          ? instant
            ? t('book.instantNote')
            : t('book.confirmLater')
          : full
            ? t('book.noTimes')
            : instant
              ? me
                ? t('book.pickTime')
                : t('book.fillAllInstant')
              : t('book.fillAll')}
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

  const anyDay = days.some((d) => partsOn(isoDay(d)).length || fullOn(isoDay(d)));

  return (
    <Screen footer={footer} gap={26}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="back" label={t('common.back')} tone="line" onPress={() => (router.canGoBack() ? router.back() : router.replace('/boeken'))} />
        {/* Three steps (treatment, time, details); the second is where she is. */}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ width: 26, height: 2, backgroundColor: i <= 1 ? theme.c.ink : theme.c.lineStrong }} />
          ))}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="display">{t('book.title')}</Txt>
        <Txt variant="body" color={theme.c.inkSoft}>
          {instant ? t('book.instantIntro') : t('book.requestIntro')}
        </Txt>
      </View>

      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', gap: 14, padding: 12, borderRadius: theme.r, backgroundColor: theme.c.sand, alignItems: 'center' }}>
          <Photo photo={look?.photo ?? service.photo} style={{ width: 60, height: 75 }} />
          <View style={{ flex: 1, gap: 3 }}>
            <Txt variant="heading" numberOfLines={2}>
              {text(service.name)}
            </Txt>
            <Txt variant="small" color={theme.c.inkSoft} numberOfLines={2}>
              {[t('common.minutes', { n: minutes }), ...extras.map((id) => `+ ${text(addOnById(id).name)}`)].join(' · ')}
            </Txt>
            {look || shade ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                {shade ? <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: shade.hex, borderWidth: 1, borderColor: 'rgba(64, 39, 42, 0.18)' }} /> : null}
                <Txt variant="caption" color={theme.c.inkSoft} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {look ? t('book.look', { name: look.name }) : t('book.shade', { name: shade!.name })}
                </Txt>
              </View>
            ) : null}
          </View>
          <Tap
            onPress={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/behandeling/[id]', params: { id: service.id } }))}
            accessibilityLabel={t('common.change')}
            style={{ paddingHorizontal: 8, minHeight: 44, justifyContent: 'center' }}
          >
            <Txt variant="smallStrong" style={{ fontSize: 14, textDecorationLine: 'underline' }}>
              {t('common.change')}
            </Txt>
          </Tap>
        </View>
        <AddOnChips service={service} value={extras} onChange={setExtras} row />
      </View>

      {nails ? (
        <View style={{ gap: 14 }}>
          {label(t('book.nails'), t('book.nailsSub'))}
          <View style={{ gap: 8 }}>
            <Txt variant="tag" color={theme.c.muted}>
              {t('book.length')}
            </Txt>
            <Chips
              label={t('book.length')}
              value={length ? [length] : []}
              onToggle={(v) => setLength((l) => (l === v ? null : v))}
              options={NAIL_LENGTHS.map((v) => ({ value: v, label: text(LENGTH_NAMES[v]) }))}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Txt variant="tag" color={theme.c.muted}>
              {t('book.shapeLabel')}
            </Txt>
            <Chips
              label={t('book.shapeLabel')}
              value={shape ? [shape] : []}
              onToggle={(v) => setShape((s) => (s === v ? null : v))}
              options={NAIL_SHAPES.map((v) => ({ value: v, label: text(SHAPE_NAMES[v]), shape: v }))}
            />
          </View>
        </View>
      ) : null}

      {deal ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.lineStrong }}>
          <Icon name="gift" size={18} />
          <Txt variant="smallStrong" style={{ flex: 1 }}>
            {t('book.deal', { name: text(deal.title), amount: euro(deal.was - deal.price) })}
          </Txt>
        </View>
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
              setTime(null);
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
              paddingHorizontal: 16,
              borderRadius: theme.r,
              backgroundColor: theme.c.field,
              borderWidth: 1,
              borderColor: theme.c.line,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="title" style={{ fontSize: 25, lineHeight: 31 }}>
                {who.name}
              </Txt>
              <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
                {`${place.city} · ${text(categoryById(service.category).name)}`}
              </Txt>
            </View>
            <Icon name="user" size={20} />
          </View>
        </View>
      ) : null}

      <View style={{ gap: 12 }}>
        {label(t('book.day'))}
        {!availability.open ? (
          <Txt variant="body" color={theme.c.muted}>
            {t('common.loading')}
          </Txt>
        ) : anyDay ? (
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
              const isFull = fullOn(id);
              const closed = !parts.length && !isFull;
              const on = id === day;
              const month = dayShort(d).split(' ').pop();
              return (
                <Tap
                  key={id}
                  disabled={closed}
                  onPress={() => pickDay(id)}
                  accessibilityState={{ selected: on, disabled: closed }}
                  accessibilityLabel={`${dayShort(d)}${isFull ? ` · ${t('book.full')}` : ''}`}
                >
                  <View
                    style={{
                      width: 62,
                      height: 100,
                      borderRadius: theme.r,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 1,
                      backgroundColor: on ? theme.c.ink : parts.length === 0 ? 'transparent' : theme.c.field,
                      borderWidth: 1,
                      borderColor: on ? theme.c.ink : parts.length === 0 ? theme.c.line : theme.c.lineStrong,
                      borderStyle: isFull && !on ? 'dashed' : 'solid',
                      opacity: closed ? 0.5 : 1,
                    }}
                  >
                    <Txt variant="caption" color={on ? theme.c.onInkSoft : theme.c.muted}>
                      {weekday(d)}
                    </Txt>
                    <Txt variant="title" color={on ? theme.c.onInk : isFull ? theme.c.muted : theme.c.ink} style={{ fontSize: 27, lineHeight: 33 }}>
                      {String(d.getDate())}
                    </Txt>
                    <Txt variant="caption" color={on ? theme.c.onInkSoft : theme.c.muted} style={{ fontSize: 11, lineHeight: 14 }}>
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
                              backgroundColor: parts.includes(p) ? (on ? theme.c.onInk : theme.c.ok) : on ? 'rgba(255, 253, 248, 0.3)' : theme.c.line,
                            }}
                          />
                        ))}
                      </View>
                    ) : isFull ? (
                      // Full: a small clock, as on the studio's Salonized page; tap it for the waiting list.
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 }}>
                        <Icon name="clock" size={11} color={on ? theme.c.onInkSoft : theme.c.muted} strokeWidth={1.8} />
                        <Txt variant="caption" color={on ? theme.c.onInkSoft : theme.c.muted} style={{ fontSize: 11, lineHeight: 14 }}>
                          {t('book.full')}
                        </Txt>
                      </View>
                    ) : (
                      <Txt variant="caption" color={theme.c.muted} style={{ fontSize: 11, lineHeight: 14, marginTop: 2 }}>
                        {t('book.closed')}
                      </Txt>
                    )}
                  </View>
                </Tap>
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

      {availability.open && day && full ? (
        // A full day: the waiting list, as on Salonized.
        <FadeIn key={`full-${location}-${day}`} style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Icon name="clock" size={20} />
            <Txt variant="bodyStrong" style={{ flex: 1 }}>
              {t('book.fullDay')}
            </Txt>
          </View>
          <Waitlist treatment={treatment} location={location} specialist={specialist} day={day} />
        </FadeIn>
      ) : availability.open ? (
        <FadeIn key={`${location}-${day}`} style={{ gap: 12 }}>
          {label(t('book.part'))}
          {day ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {DAY_PARTS.map((p) => {
                const possible = partsOn(day).includes(p);
                const on = part === p;
                const [from, to] = partHours(p);
                return (
                  <Tap
                    key={p}
                    disabled={!possible}
                    onPress={() => {
                      setPart(p);
                      setTime(null);
                      setError(null);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on, disabled: !possible }}
                    style={{
                      flex: 1,
                      minHeight: 72,
                      borderRadius: theme.r,
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 2,
                      paddingHorizontal: 4,
                      backgroundColor: on ? theme.c.ink : theme.c.field,
                      borderWidth: 1,
                      borderColor: on ? theme.c.ink : theme.c.lineStrong,
                      opacity: possible ? 1 : 0.4,
                    }}
                  >
                    <Txt variant="bodyStrong" color={on ? theme.c.onInk : theme.c.ink} numberOfLines={1}>
                      {t(PART_KEY[p])}
                    </Txt>
                    <Txt variant="caption" color={on ? theme.c.onInkSoft : theme.c.muted}>
                      {`‎${clock(from)}–${clock(to)}`}
                    </Txt>
                  </Tap>
                );
              })}
            </View>
          ) : (
            <Txt variant="body" color={theme.c.muted}>
              {t('book.pickDay')}
            </Txt>
          )}
        </FadeIn>
      ) : null}

      {instant && availability.open && day && !full ? (
        <FadeIn key={`times-${location}-${day}-${part ?? ''}`} style={{ gap: 12 }}>
          {label(t('book.time'))}
          {part ? (
            <Chips
              compact
              label={t('book.time')}
              value={time ? [time] : []}
              onToggle={(v) => {
                setTime((x) => (x === v ? null : v));
                setError(null);
              }}
              options={timesOn(day, part).map((v) => ({ value: v, label: v }))}
            />
          ) : (
            <Txt variant="body" color={theme.c.muted}>
              {t('book.pickPart')}
            </Txt>
          )}
          {/* A day with times, but none that suits her: the waiting list too, once she has seen the times. */}
          {waiting ? (
            <View style={{ gap: 12, padding: 18, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
              <Txt variant="heading">{t('book.waitTitle')}</Txt>
              <Waitlist treatment={treatment} location={location} specialist={specialist} day={day} />
            </View>
          ) : part ? (
            <Tap onPress={() => setWaiting(true)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
              <Txt variant="small" style={{ textDecorationLine: 'underline' }}>
                {t('book.waitLink')}
              </Txt>
            </Tap>
          ) : null}
        </FadeIn>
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
        <Tap
          onPress={() => setUseVoucher((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: useVoucher }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 16,
            borderRadius: theme.r,
            backgroundColor: theme.c.sand,
          }}
        >
          <Icon name="gift" size={22} />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">{t('book.voucher')}</Txt>
            <Txt variant="small" color={theme.c.inkSoft}>
              {text(voucher.name)}
            </Txt>
          </View>
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: theme.r,
              borderWidth: 1,
              borderColor: useVoucher ? theme.c.ink : theme.c.taupe,
              backgroundColor: useVoucher ? theme.c.ink : theme.c.field,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {useVoucher ? <Icon name="check" size={15} color={theme.c.onInk} strokeWidth={2} /> : null}
          </View>
        </Tap>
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
          <>
            <SignedInAs me={me} />
            {!me.phone ? (
              <Field
                label={t('book.phoneSms')}
                hint={t('account.optional')}
                value={phone}
                onChangeText={(v) => setPhone(v.slice(0, 20))}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                placeholder="06 12345678"
                ltr
              />
            ) : null}
          </>
        ) : (
          <View style={{ padding: 20, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
            <SignIn intro={instant ? t('book.signInInstant') : t('book.signIn')} />
          </View>
        )}
      </View>
    </Screen>
  );
}

/** Monday first, as the studio's week reads; 0 is Sunday. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/**
 * The waiting list, as on the studio's Salonized page: let her know when a spot opens up on this day (in the parts she
 * ticks, the whole day when none), or on the weekdays and parts of the day she chooses. She needs to be signed in, so
 * Huidly has her e-mail address; the studio mails her a free time with a button to book it.
 */
function Waitlist({ treatment, location, specialist, day }: { treatment: string; location: string; specialist?: string; day: string }) {
  const theme = useTheme();
  const { t, dayShort, weekday } = useI18n();
  const { me } = useAccount();
  const [kind, setKind] = useState<'day' | 'weekly'>('day');
  const [parts, setParts] = useState<DayPart[]>([]);
  const [weekdays, setWeekdays] = useState<number[]>(() => [dayOf(day).getDay()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [done, setDone] = useState(false);
  // 4 January 2026 is a Sunday: the short weekday names in her language.
  const dayName = (d: number) => weekday(new Date(2026, 0, 4 + d));
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const ok = Boolean(me && !busy && (kind === 'day' || (weekdays.length && parts.length)));

  const join = async () => {
    if (!me) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.joinWaitlist({
        treatment,
        location,
        kind,
        ...(kind === 'day' ? { date: day } : { days: WEEK.filter((d) => weekdays.includes(d)) }),
        parts: DAY_PARTS.filter((p) => parts.includes(p)),
        ...(specialist ? { specialist } : {}),
      });
      if (r?.entry) putWait(me.id, r.entry);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setDone(true);
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <FadeIn style={{ gap: 10, padding: 18, borderRadius: theme.r, backgroundColor: theme.c.okSoft }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="check" size={18} color={theme.c.ok} strokeWidth={2} />
          <Txt variant="heading">{t('book.waitDone')}</Txt>
        </View>
        <Txt variant="small" color={theme.c.inkSoft}>
          {t('book.waitDoneBody')}
        </Txt>
        <Tap onPress={() => router.navigate('/mijn')} style={{ minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Txt variant="smallStrong" style={{ textDecorationLine: 'underline' }}>
            {t('book.waitMine')}
          </Txt>
        </Tap>
      </FadeIn>
    );
  }

  const radio = (value: 'day' | 'weekly', title: string) => {
    const on = kind === value;
    return (
      <Tap
        onPress={() => setKind(value)}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6 }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            borderWidth: 1.5,
            borderColor: on ? theme.c.ink : theme.c.taupe,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: theme.c.ink }} /> : null}
        </View>
        <Txt variant="body" style={{ flex: 1 }}>
          {title}
        </Txt>
      </Tap>
    );
  };

  return (
    <View style={{ gap: 14 }}>
      <Txt variant="small" color={theme.c.inkSoft}>
        {t('book.waitIntro')}
      </Txt>
      <View accessibilityRole="radiogroup" style={{ gap: 2 }}>
        {radio('day', t('book.waitDay', { day: dayShort(dayOf(day)) }))}
        {radio('weekly', t('book.waitWeekly'))}
      </View>
      {kind === 'weekly' ? (
        <View style={{ gap: 8 }}>
          <Txt variant="tag" color={theme.c.muted}>
            {t('book.waitWeekdays')}
          </Txt>
          <Chips multi label={t('book.waitWeekdays')} value={weekdays} onToggle={(d) => setWeekdays((l) => toggle(l, d))} options={WEEK.map((d) => ({ value: d, label: dayName(d) }))} />
        </View>
      ) : null}
      <View style={{ gap: 8 }}>
        <Txt variant="tag" color={theme.c.muted}>
          {t('book.waitParts')}
        </Txt>
        <Chips multi label={t('book.waitParts')} value={parts} onToggle={(p) => setParts((l) => toggle(l, p))} options={DAY_PARTS.map((p) => ({ value: p, label: t(PART_KEY[p]) }))} />
        {kind === 'day' ? (
          <Txt variant="caption" color={theme.c.muted}>
            {t('book.waitPartsAny')}
          </Txt>
        ) : null}
      </View>
      {error ? <Notice error={error} /> : null}
      <Button label={t('book.waitJoin')} kind="outline" size="md" icon="clock" disabled={!ok} onPress={join} />
      {!me ? (
        <Txt variant="caption" color={theme.c.muted}>
          {t('book.waitSignIn')}
        </Txt>
      ) : null}
    </View>
  );
}
