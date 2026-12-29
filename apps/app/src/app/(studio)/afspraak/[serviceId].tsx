import * as Haptics from 'expo-haptics';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { api, asApiError, DAY_PARTS, dayOf, isoDay, PART_KEY, partAt, type ApiError, type ClubItem, type ClubPick, type DayPart, type HuidlyText } from '@/api';
import { Button, IconButton } from '@/components/Button';
import { Chips, NailShapeMark } from '@/components/Chips';
import { Field, Notice, useErrorText } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { FadeIn, Tap } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Pills } from '@/components/Pills';
import { Footer, Screen } from '@/components/Screen';
import { SignedInAs, SignIn } from '@/components/SignIn';
import { Txt } from '@/components/Txt';
import {
  addDays,
  ART_SCOPE,
  artOf,
  asks,
  BOOKING_TEXT,
  CAFE_DRINKS,
  CAFE_TEXT,
  categoryById,
  isServiceId,
  LENGTH_NAMES,
  levelService,
  locationBlanche,
  lookById,
  LOOKS,
  NAIL_LENGTHS,
  NAIL_SHAPES,
  placesFor,
  POLISH,
  REPLACED,
  serviceById,
  servicesInGroup,
  SHAPE_NAMES,
  shapeOf,
  STUDIO,
  studioHours,
  type ArtId,
  type ArtLevel,
  type BlanchePhoto,
  type Look,
  type NailLength,
  type NailShape,
  type Service,
  type StudioLocationId,
} from '@/data';
import { clock, useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { huidlyTreatment, noteFor, type Moment } from '@/requests';
import { useAccount } from '@/state/account';
import { dealRuns, loadClubCard, useClub } from '@/state/club';
import { partHours, specialistsAt } from '@/state/huidly';
import { loadMine, putAppointment } from '@/state/mine';
import { DAYS_AHEAD, useAvailability } from '@/state/remote';
import { putWait } from '@/state/waitlist';
import { covers, leftOf, useSubWords } from '@/subs';
import { useTheme } from '@/theme';

// `specialist` comes from a name on the treatment page, `stylist` with a look (who made it); either chooses who does it
// when she does this craft here. `slot` and `replace` came with the old slot picker; links that carry them ignore them.
// `datum` and `tijd` (and `locatie`) are the names the studio's waiting-list mail uses for a time that came free: the
// day and time are then chosen already.
type Params = {
  serviceId: string;
  /** Old links: extras of the menu before 8 Dec 2026, no longer asked. */
  addOns?: string;
  /** The designs within the nail art level, "chrome,french". */
  art?: string;
  look?: string;
  shade?: string;
  /** From the Club (Huidly): a deal, a reward (`beloning`), one of her passes (`pas`), a friend's code (`code`) or her subscription. */
  deal?: string;
  beloning?: string;
  pas?: string;
  code?: string;
  abonnement?: string;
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
  // A link of the old menu (BIAB + gelkleur, …) books what took its place.
  if (!params.serviceId || !(isServiceId(params.serviceId) || params.serviceId in REPLACED)) return <Redirect href="/boeken" />;
  return <Booking start={serviceById(params.serviceId)} params={params} />;
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: unknown): v is string => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v);
const isLength = (v: unknown): v is NailLength => NAIL_LENGTHS.includes(v as NailLength);
const isShape = (v: unknown): v is NailShape => NAIL_SHAPES.includes(v as NailShape);
/** "70", or "95–100" when the visit's length depends on the design. */
const minutesOf = (s: Service) => (s.minutesFrom ? `${s.minutesFrom}–${s.minutes}` : String(s.minutes));
const levelOf = (s: Service) => (s.level ?? 0) as 0 | ArtLevel;

/** A real example from Hawin's work (one of her looks) for a length, a shape or a level, her own first, no photo twice. */
function exampleOf(field: 'length' | 'shape' | 'level', value: string | number, used: Set<BlanchePhoto>): Look | null {
  const looks = LOOKS.filter((l) => l[field] === value).sort((a, b) => Number(Boolean(b.own)) - Number(Boolean(a.own)));
  const look = looks.find((l) => !used.has(l.photo)) ?? looks[0] ?? null;
  if (look) used.add(look.photo);
  return look;
}

/**
 * Afspraak maken, as on the studio's Salonized page and Hawin's menu (6 Dec 2026): the treatment (BIAB on the hands with
 * an optional nail art level and its designs, on the feet nude or French), then only what it asks (its options: length
 * and shape with real examples from her looks, colour, look, photos of her nails on the web); the place (only when there
 * is more than one); who does it (Hawin or Kinga for nails, or no
 * preference); a day, a part of the day (ochtend, middag, avond) and a free time from Huidly; quiet or a chat ("Stil of
 * kletsen?"); a note; and who you are. Where the studio books at once (Huidly says `instant`, Blanche since 3 Dec 2026)
 * the picked time is confirmed right away; otherwise it is a request for a part of the day that the studio confirms
 * with a time. A full day, or no time that suits her, leads to the waiting list. What the studio needs to know beyond
 * the treatment and the chosen specialist travels in the note, in Dutch.
 */
function Booking({ start, params }: { start: Service; params: Params }) {
  const theme = useTheme();
  const { wide } = useLayout();
  const { t, text, euro, dayShort, weekday } = useI18n();
  const { me, update } = useAccount();
  const club = useClub();
  // Her mobile number, so the studio can reach her, asked once when her account has none. (Huidly can also send a
  // reminder by text message, but no SMS service is linked for Blanche, so the app does not promise one.)
  const [phone, setPhone] = useState('');

  // Every level of a treatment is given at the same places: where the treatment she started with is.
  const places = placesFor(start);
  const askedPlace = (params.location ?? params.locatie) as StudioLocationId | undefined;
  const [location, setLocation] = useState<StudioLocationId>(() =>
    askedPlace && places.includes(askedPlace) ? askedPlace : places.includes('nijmegen') ? 'nijmegen' : places[0],
  );
  const place = locationBlanche(location);

  const look = params.look ? lookById(params.look) : undefined;
  const shade = start.category === 'nails' ? POLISH.find((p) => p.id === (params.shade || look?.shade)) : undefined;
  // BIAB nude takes a nude shade: any other colour is nail art level 2 (gel polish).
  const [service, setService] = useState<Service>(() => (start.id === 'biab-nude' && shade && shade.family !== 'nude' ? levelService(2) : start));
  /** Whether booking asks this for the treatment (its options: shape, length, colour, look, photos). */
  const ask = (o: Parameters<typeof asks>[1]) => asks(service, o);
  const level = levelOf(service);
  const [art, setArt] = useState<ArtId[]>(() => {
    const asked = (params.art ? params.art.split(',') : (look?.art ?? [])) as ArtId[];
    return start.id === 'biab-nude' && service.id !== start.id ? ['gel-polish'] : asked;
  });
  const designs = level > 0 ? artOf(level as ArtLevel) : [];
  const chosenArt = art.filter((a) => designs.some((d) => d.id === a));
  // The nails as she wants them: a look brings its own length and shape (estimated from its photo), she may change them.
  const [length, setLength] = useState<NailLength | null>(() => (isLength(params.lengte) ? params.lengte : (look?.length ?? null)));
  const [shape, setShape] = useState<NailShape | null>(() => shapeOf(params.vorm) ?? (look?.shape ?? null));
  const [levelsOpen, setLevelsOpen] = useState(level > 0);
  const [coffee, setCoffee] = useState('');
  const [photos, setPhotos] = useState<{ blob: Blob; url: string }[]>([]);
  const [photoError, setPhotoError] = useState(false);
  const minutes = minutesOf(service);
  const price = service.price;
  const priceFrom = Boolean(service.priceTo);
  /** Another level (or nude or French on the feet): its designs, and what it does not ask, are let go. */
  const pick = (next: Service) => {
    setService(next);
    setArt((a) => (levelOf(next) > 0 ? a.filter((x) => artOf(levelOf(next) as ArtLevel).some((d) => d.id === x)) : []));
    setError(null);
  };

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
  // Nail art is a treatment of its own (each level its length), so the free times follow the treatment.
  const availability = useAvailability(treatment, location, specialist, '');
  // Blanche books at once: until Huidly's free times are in, the screen speaks of booking, not of a request (a request
  // is what it becomes only when Huidly says so, or cannot be reached).
  const instant = availability.open === null ? true : availability.instant;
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
  // What was chosen and is no longer free (another level, another stylist, a fresh answer) is let go.
  useEffect(() => {
    if (part && !partsOn(day).includes(part)) setPart(null);
    if (time && !timesOn(day, part).includes(time)) setTime(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, part, availability.open, availability.times]);

  const [moment, setMoment] = useState<Moment>('');
  const [own, setOwn] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const full = day ? fullOn(day) : false;

  // One Club item for the visit (Huidly's Club, once it runs): her subscription, a reward, a deal, a pass or a friend's
  // code; checked with Huidly for this treatment and day before booking, and put on the appointment right after it is made.
  const [clubPick, setClubPick] = useState<ClubPick | null>(() =>
    params.beloning ? { reward: params.beloning } : params.deal ? { deal: params.deal } : params.pas ? { pass: params.pas } : params.code ? { code: params.code } : null,
  );
  // Her subscription that holds this treatment goes on by itself (unless she came for something else, or chooses it): for
  // each day Huidly says whether its treatment is still free then and what it pays. A clear no takes it off for that day,
  // with the reason, and the visit is booked without it.
  const subAuto = useRef(!clubPick);
  const [subSaid, setSubSaid] = useState<Record<string, { item?: ClubItem; error?: ApiError }>>({});
  const subKey = (id: string) => `${id}|${treatment}|${day ?? ''}`;
  const refused = (id: string) => {
    const e = subSaid[subKey(id)]?.error;
    return e && (e.code.startsWith('sub-') || e.code === 'not-for-treatment') ? e : null;
  };
  const holds = (club.card?.subs ?? []).filter((s) => covers(s, treatment));
  const subs = holds.filter((s) => !refused(s.id)).sort((a, b) => Number(b.id === params.abonnement) - Number(a.id === params.abonnement));
  const subsKey = holds.map((s) => subKey(s.id)).join();
  useEffect(() => {
    if (!me || !day) return;
    for (const s of holds) {
      const key = subKey(s.id);
      if (subSaid[key]?.item || refused(s.id)) continue;
      api.clubCheck({ treatment, date: day, sub: s.id }).then(
        (r) => setSubSaid((all) => ({ ...all, [key]: { item: r?.item } })),
        (e: unknown) => setSubSaid((all) => ({ ...all, [key]: { error: asApiError(e) } })),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subsKey, me?.id]);
  const subPick = clubPick?.sub ?? null;
  const subFirst = subs[0]?.id ?? null;
  const subGone = subPick !== null && !subs.some((s) => s.id === subPick);
  useEffect(() => {
    if (subGone) {
      subAuto.current = true;
      setClubPick(subFirst ? { sub: subFirst } : null);
    } else if (!clubPick && subAuto.current && subFirst) setClubPick({ sub: subFirst });
  }, [subGone, subFirst, clubPick]);
  const pickKey = clubPick ? `${Object.keys(clubPick)[0]}:${Object.values(clubPick)[0]}|${treatment}|${day ?? ''}` : '';
  const [checked, setChecked] = useState<{ key: string; item?: ClubItem; error?: ApiError } | null>(null);
  useEffect(() => {
    if (!clubPick || clubPick.sub || !me || !club.live || !day) return;
    let live = true;
    const key = pickKey;
    const timer = setTimeout(() => {
      api.clubCheck({ treatment, date: day, ...clubPick }).then(
        (r) => live && setChecked({ key, item: r?.item }),
        (e: unknown) => live && setChecked({ key, error: asApiError(e) }),
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickKey, me?.id, club.live]);
  const subAnswer = subPick ? subSaid[subKey(subPick)] : undefined;
  const clubItem = subPick ? (subAnswer?.item ?? null) : clubPick && checked?.key === pickKey ? (checked.item ?? null) : null;
  const clubError = !subPick && clubPick && checked?.key === pickKey ? (checked.error ?? null) : null;
  /**
   * A chosen item must have passed Huidly's check for this treatment and day (signed out it waits for the sign-in). When
   * Huidly could not say it of her subscription just now, it goes along all the same: the booking checks it again.
   */
  const clubReady = !clubPick || !club.live || !me || !!clubItem || !!subAnswer?.error;
  /** What her subscription pays of this visit, and what is left to pay in the studio. */
  const subOff = subPick && clubItem ? (clubItem.off ?? 0) : null;
  const due = subOff === null ? price : leftOf(service, subOff);

  const ready = Boolean(me && day && part && (!instant || time) && !full && !busy && clubReady);

  const pickDay = (id: string) => {
    setDay(id);
    setPart(null);
    setTime(null);
    setWaiting(false);
    setError(null);
  };

  const send = async () => {
    if (!me || !day || !part || (instant && !time)) return;
    const drink = CAFE_DRINKS.find((d) => d.id === coffee);
    const note = noteFor({
      service,
      art: designs.filter((d) => chosenArt.includes(d.id)),
      shade: ask('colour') ? shade : null,
      length: ask('length') ? length : null,
      shape: ask('shape') ? shape : null,
      look: ask('look') ? look : null,
      moment,
      coffee: drink ?? null,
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
        ...(specialist ? { specialist } : {}),
        ...(level > 0 && chosenArt.length ? { art: chosenArt } : {}),
        ...(ask('shape') && shape ? { shape } : {}),
        ...(ask('length') && length ? { length } : {}),
        ...(coffee ? { coffee } : {}),
        ...(note ? { note } : {}),
        // Her Club item, checked just before: Huidly checks it again and keeps it on the appointment it makes.
        ...(clubPick && (clubItem || subAnswer?.error) ? { club: clubPick } : {}),
      });
      // Then her photos (the web build), one by one: the booking stands even when one does not get through.
      if (r?.appointment && ask('photos')) {
        for (const p of photos) await api.appointmentPhoto(r.appointment.id, p.blob).catch(() => null);
      }
      if (r?.appointment) putAppointment(me.id, r.appointment);
      // Her points, held for the reward, show at once in the Club, and so does the treatment taken from her subscription.
      if (clubPick) void loadClubCard(me.id, true);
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
          ...(subOff === null ? {} : { abonnement: String(subOff) }),
          ...(specialist ? { specialist } : {}),
          ...(a?.status === 'confirmed' && a.start ? { status: 'confirmed', start: a.start, minutes: String(a.minutes ?? service.minutes), instant: '1' } : {}),
        },
      });
    } catch (e) {
      const err = asApiError(e);
      setError(err);
      // Her subscription no longer goes on this visit: it is taken off for this day, and she can book without it.
      if (subPick && err.code.startsWith('sub-')) setSubSaid((all) => ({ ...all, [subKey(subPick)]: { error: err } }));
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
          <Txt variant="price">{priceFrom ? t('common.from', { price: euro(due) }) : euro(due)}</Txt>
        </View>
      ) : null}
      {error ? <Notice error={error} /> : null}
      <Button label={instant ? t('book.bookNow') : t('book.request')} disabled={!ready} onPress={send} />
      <Txt variant="caption" color={theme.c.muted} align="center">
        {ready
          ? instant
            ? STUDIO.cancelAllowed
              ? t('book.instantNote', { hours: STUDIO.cancelHours })
              : t('book.instantNoteStudio')
            : t('book.confirmLater')
          : full
            ? t('book.noTimes')
            : clubPick && club.live && me && day && part && (!instant || time) && !clubItem
              ? t('book.clubWait')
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
            <Txt variant="heading" numberOfLines={3}>
              {text(service.name)}
            </Txt>
            <Txt variant="small" color={theme.c.inkSoft} numberOfLines={2}>
              {[t('common.minutes', { n: minutes }), ...designs.filter((d) => chosenArt.includes(d.id)).map((d) => text(d.name))].join(' · ')}
            </Txt>
            {(look && ask('look')) || (shade && ask('colour')) ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                {shade ? <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: shade.hex, borderWidth: 1, borderColor: 'rgba(64, 39, 42, 0.18)' }} /> : null}
                <Txt variant="caption" color={theme.c.inkSoft} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {look && ask('look') ? t('book.look', { name: look.name }) : t('book.shade', { name: shade!.name })}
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
        {service.group === 'biab-hands' ? (
          <Levels service={service} open={levelsOpen} onOpen={() => setLevelsOpen((o) => !o)} onPick={pick} />
        ) : service.group === 'biab-feet' ? (
          <View style={{ gap: 8 }}>
            <Txt variant="tag" color={theme.c.muted}>
              {text(BOOKING_TEXT.feet)}
            </Txt>
            <Pills
              label={text(BOOKING_TEXT.feet)}
              value={service.id}
              onChange={(id) => pick(serviceById(id))}
              wrap
              options={servicesInGroup('biab-feet').map((s) => ({ value: s.id, label: `${text(s.name)} · ${euro(s.price)}` }))}
            />
          </View>
        ) : null}
        {designs.length && level < 3 ? (
          <View style={{ gap: 8 }}>
            <Txt variant="tag" color={theme.c.muted}>
              {text(BOOKING_TEXT.artWhich)}
            </Txt>
            <Chips
              multi
              label={text(BOOKING_TEXT.artWhich)}
              value={chosenArt}
              onToggle={(v) => setArt((list) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]))}
              options={designs.map((d) => ({ value: d.id, label: text(d.name) }))}
            />
          </View>
        ) : level === 3 ? (
          <Txt variant="small" color={theme.c.inkSoft}>
            {text(BOOKING_TEXT.artMixed)}
          </Txt>
        ) : null}
        {start.id === 'biab-nude' && service.id !== start.id && shade ? (
          <Txt variant="caption" color={theme.c.muted}>
            {text(BOOKING_TEXT.nudeShade)}
          </Txt>
        ) : null}
      </View>

      {ask('length') || ask('shape') ? (
        <NailPick length={ask('length') ? length : undefined} shape={ask('shape') ? shape : undefined} onLength={setLength} onShape={setShape} />
      ) : null}

      {ask('photos') && Platform.OS === 'web' ? <NailPhotos photos={photos} onChange={setPhotos} error={photoError} onError={setPhotoError} /> : null}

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
            keyboardShouldPersistTaps="handled"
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

      <View style={{ gap: 12 }}>
        {label(text(CAFE_TEXT.atBooking), text(CAFE_TEXT.atBookingSub))}
        <Pills
          label={text(CAFE_TEXT.atBooking)}
          value={coffee}
          onChange={setCoffee}
          wrap
          options={[{ value: '', label: text(CAFE_TEXT.noDrink) }, ...CAFE_DRINKS.map((d) => ({ value: d.id, label: `${text(d.name)} · ${euro(d.price)}` }))]}
        />
      </View>

      {club.live && club.program ? (
        <ClubChoice
          service={service}
          treatment={treatment}
          day={day}
          subs={subs.map((s) => ({ id: s.id, name: s.name, off: subSaid[subKey(s.id)]?.item?.off ?? null }))}
          why={holds.map((s) => refused(s.id)).find((e) => e !== null) ?? null}
          pick={clubPick}
          onPick={(next) => {
            subAuto.current = false;
            setClubPick(next);
            setChecked(null);
            setError(null);
          }}
          item={clubItem}
          error={clubError}
        />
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

/**
 * Blanche Club at booking (Huidly's Club): one item for this visit, or nothing. Her subscription while it holds the
 * treatment (chosen already; `why` says when it cannot go on the chosen day), her own active passes for it, the deals that
 * run on that day, rewards that fit (with her points, held until the visit is paid) and, for a new client, a friend's
 * code. What is chosen is checked with Huidly first; the studio applies it when she pays.
 */
function ClubChoice({
  service,
  treatment,
  day,
  subs,
  why,
  pick,
  onPick,
  item,
  error,
}: {
  service: Service;
  treatment: string;
  day: string | null;
  subs: { id: string; name: HuidlyText; off: number | null }[];
  why: ApiError | null;
  pick: ClubPick | null;
  onPick: (pick: ClubPick | null) => void;
  item: ClubItem | null;
  error: ApiError | null;
}) {
  const theme = useTheme();
  const { t, euro, num, huidlyText } = useI18n();
  const errorText = useErrorText();
  const words = useSubWords();
  const { me } = useAccount();
  const club = useClub();
  const [code, setCode] = useState(pick?.code ?? '');
  const program = club.program!;
  const card = club.card;
  const fits = (list: string[] | null) => !list || list.includes(treatment);
  const rewards = program.rewards.filter((r) => fits(r.treatments));
  const deals = club.deals.filter((d) => d.treatments.includes(treatment) && (!day || dealRuns(d, day)));
  const passes = (card?.passes ?? []).filter(
    (p) => p.status === 'active' && p.treatments.includes(treatment) && p.left - p.reserved > 0 && (!day || !p.validUntil || day <= p.validUntil),
  );
  const canCode = !!card?.friends.canUse;
  const key = pick ? `${Object.keys(pick)[0]}:${Object.values(pick)[0]}` : '';
  const options: { value: string; label: string; disabled?: boolean }[] = [
    { value: '', label: t('book.clubNone') },
    ...subs.map((s) => ({ value: `sub:${s.id}`, label: `${t('sub.use', { n: huidlyText(s.name) })}${s.off ? ` · − ${euro(s.off)}` : ''}` })),
    ...passes.map((p) => ({ value: `pass:${p.id}`, label: t('book.clubPass', { name: huidlyText(p.name), n: p.left - p.reserved }) })),
    ...deals.map((d) => ({ value: `deal:${d.id}`, label: huidlyText(d.title) })),
    ...rewards.map((r) => {
      const short = card ? r.points - card.points.available : 0;
      return { value: `reward:${r.id}`, label: t('book.clubReward', { name: huidlyText(r.name), n: num(r.points) }), disabled: !card || short > 0 };
    }),
  ];
  const usable = options.filter((o) => !o.disabled);
  const reason = why ? (
    <Txt variant="small" color={theme.c.inkSoft}>
      {errorText(why)}
    </Txt>
  ) : null;
  // Signed out: one line that the Club is there. Signed in with nothing she can use for this visit: no section at all.
  if (me && usable.length < 2 && !canCode && !pick) return reason;
  const choose = (value: string) => {
    if (!value) return onPick(null);
    const [kind, id] = [value.slice(0, value.indexOf(':')), value.slice(value.indexOf(':') + 1)];
    onPick({ [kind]: id } as ClubPick);
  };
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <Txt variant="title">{t('book.club')}</Txt>
        <Txt variant="small" color={theme.c.muted}>
          {me ? t(pick?.sub ? 'book.clubSubOn' : 'book.clubSub') : t('book.clubSignIn')}
        </Txt>
      </View>
      {me ? (
        <>
          {reason}
          <Pills
            label={t('book.club')}
            value={pick?.code ? 'code' : key}
            onChange={choose}
            wrap
            options={usable.map(({ value, label }) => ({ value, label }))}
          />
          {canCode ? (
            <View style={{ gap: 8 }}>
              <Field
                label={t('book.clubCode')}
                hint={t('account.optional')}
                value={code}
                onChangeText={(v) => setCode(v.toUpperCase().slice(0, 16))}
                autoCapitalize="characters"
                autoCorrect={false}
                placeholder={t('book.clubCodePlaceholder')}
                ltr
              />
              <Button
                label={t('book.clubCheck')}
                kind="outline"
                size="sm"
                style={{ alignSelf: 'flex-start' }}
                disabled={code.trim().length < 4}
                onPress={() => onPick({ code: code.trim() })}
              />
            </View>
          ) : null}
          {pick && item ? (
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 14, borderRadius: theme.r, backgroundColor: theme.c.okSoft }}>
              <Icon name="check" size={18} color={theme.c.ok} strokeWidth={2} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="smallStrong">
                  {item.kind === 'sub'
                    ? words.pays(service, item.off ?? 0)
                    : item.kind === 'pass'
                      ? t('book.clubOnPass', { name: huidlyText(item.name ?? undefined) })
                      : item.kind === 'reward'
                        ? t('book.clubPoints', { name: huidlyText(item.name ?? undefined), n: num(item.points ?? 0) })
                        : t('book.clubOff', { name: huidlyText(item.name ?? undefined), amount: euro(item.off ?? 0) })}
                </Txt>
                {item.kind === 'sub' ? null : (
                  <Txt variant="caption" color={theme.c.inkSoft}>
                    {t('book.clubAfter')}
                  </Txt>
                )}
              </View>
            </View>
          ) : null}
          {pick && error ? <Notice error={error} /> : null}
          {pick && !day ? (
            <Txt variant="caption" color={theme.c.muted}>
              {t('book.pickDay')}
            </Txt>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/**
 * BIAB on the hands: nude, and behind "Nail art toevoegen" Hawin's three levels, each with a real example from her work,
 * what it holds, its price and its time. Closing the levels goes back to nude.
 */
function Levels({ service, open, onOpen, onPick }: { service: Service; open: boolean; onOpen: () => void; onPick: (s: Service) => void }) {
  const theme = useTheme();
  const { text, euro, t } = useI18n();
  const used = new Set<BlanchePhoto>();
  const card = (s: Service) => {
    const n = levelOf(s);
    const look = exampleOf('level', n || 'nude', used);
    const on = s.id === service.id;
    const title = n ? text(BOOKING_TEXT.level).replace('{n}', String(n)) : text(s.name);
    return (
      <Tap
        key={s.id}
        onPress={() => onPick(s)}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        style={{ flexBasis: 150, flexGrow: 1, maxWidth: 260, borderRadius: theme.r, overflow: 'hidden', backgroundColor: on ? theme.c.ink : theme.c.field, borderWidth: 1, borderColor: on ? theme.c.ink : theme.c.lineStrong }}
      >
        {look ? <Photo photo={look.photo} style={{ height: 110 }} /> : <View style={{ height: 110, backgroundColor: theme.c.sand }} />}
        <View style={{ padding: 12, gap: 3 }}>
          <Txt variant="bodyStrong" color={on ? theme.c.onInk : theme.c.ink}>
            {title}
          </Txt>
          {n ? (
            <Txt variant="caption" color={on ? theme.c.onInkSoft : theme.c.inkSoft}>
              {[text(ART_SCOPE[n]), n < 3 ? artOf(n).map((d) => text(d.name)).join(', ') : ''].filter(Boolean).join(': ')}
            </Txt>
          ) : null}
          <Txt variant="caption" color={on ? theme.c.onInkSoft : theme.c.muted}>
            {`${s.priceTo ? t('common.from', { price: euro(s.price) }) : euro(s.price)} · ${t('common.minutes', { n: minutesOf(s) })}`}
          </Txt>
        </View>
      </Tap>
    );
  };
  const all = servicesInGroup('biab-hands').sort((a, b) => levelOf(a) - levelOf(b));
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{all.filter((s) => !levelOf(s)).map(card)}</View>
      <Tap
        onPress={() => {
          if (open && levelOf(service) > 0) onPick(levelService(0));
          onOpen();
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' }}
      >
        <Txt variant="smallStrong" style={{ textDecorationLine: 'underline' }}>{`${open ? '−' : '+'} ${text(BOOKING_TEXT.artAdd)}`}</Txt>
      </Tap>
      {open ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{all.filter((s) => levelOf(s) > 0).map(card)}</View> : null}
    </View>
  );
}

/** Length and shape, each with a real example from her looks (or a drawn nail): tap again to leave it open. */
function NailPick({
  length,
  shape,
  onLength,
  onShape,
}: {
  /** Undefined: not asked for this treatment. */
  length?: NailLength | null;
  shape?: NailShape | null;
  onLength: (v: NailLength | null) => void;
  onShape: (v: NailShape | null) => void;
}) {
  const theme = useTheme();
  const { t, text } = useI18n();
  const used = new Set<BlanchePhoto>();
  const tile = (key: string, label: string, on: boolean, look: Look | null, mark: React.ReactNode, onPress: () => void) => (
    <Tap
      key={key}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      style={{ width: 92, borderRadius: theme.r, overflow: 'hidden', backgroundColor: on ? theme.c.ink : theme.c.field, borderWidth: 1, borderColor: on ? theme.c.ink : theme.c.lineStrong }}
    >
      {look ? (
        <Photo photo={look.photo} style={{ height: 72 }} />
      ) : (
        <View style={{ height: 72, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.c.sand }}>{mark}</View>
      )}
      <Txt variant="smallStrong" align="center" color={on ? theme.c.onInk : theme.c.ink} style={{ paddingVertical: 8 }}>
        {label}
      </Txt>
    </Tap>
  );
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Txt variant="title">{t('book.nails')}</Txt>
        <Txt variant="small" color={theme.c.muted}>
          {t('book.nailsSub')}
        </Txt>
      </View>
      {length !== undefined ? (
        <View style={{ gap: 8 }}>
          <Txt variant="tag" color={theme.c.muted}>
            {t('book.length')}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {NAIL_LENGTHS.map((v) =>
              tile(v, text(LENGTH_NAMES[v]), length === v, exampleOf('length', v, used), <NailShapeMark shape="round" color={theme.c.inkSoft} size={v === 'short' ? 22 : v === 'medium' ? 30 : 38} />, () =>
                onLength(length === v ? null : v),
              ),
            )}
          </View>
        </View>
      ) : null}
      {shape !== undefined ? (
        <View style={{ gap: 8 }}>
          <Txt variant="tag" color={theme.c.muted}>
            {t('book.shapeLabel')}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {NAIL_SHAPES.map((v) =>
              tile(v, text(SHAPE_NAMES[v]), shape === v, exampleOf('shape', v, used), <NailShapeMark shape={v} color={theme.c.inkSoft} size={32} />, () => onShape(shape === v ? null : v)),
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Photos of her nails, so the studio can prepare (the web build: a file picker of the browser; the native app would
 * need a photo library package first). Made smaller here, at most 1600 px as a JPEG; sent right after the booking.
 */
function NailPhotos({
  photos,
  onChange,
  error,
  onError,
}: {
  photos: { blob: Blob; url: string }[];
  onChange: (p: { blob: Blob; url: string }[]) => void;
  error: boolean;
  onError: (e: boolean) => void;
}) {
  const theme = useTheme();
  const { text } = useI18n();
  const input = useRef<HTMLInputElement | null>(null);
  const add = async (files: FileList | null) => {
    onError(false);
    const next = [...photos];
    for (const file of Array.from(files ?? []).slice(0, Math.max(0, 3 - photos.length))) {
      const small = await shrink(file);
      if (small) next.push(small);
      else onError(true);
    }
    onChange(next);
    if (input.current) input.current.value = '';
  };
  return (
    <View style={{ gap: 10 }}>
      <Txt variant="title">{text(BOOKING_TEXT.photos)}</Txt>
      {photos.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {photos.map((p, i) => (
            <View key={p.url} style={{ width: 84, height: 84, borderRadius: theme.r, overflow: 'hidden', backgroundColor: theme.c.sand }}>
              {createElement('img', { src: p.url, alt: '', style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } })}
              <Tap
                onPress={() => onChange(photos.filter((_, j) => j !== i))}
                accessibilityLabel={text(BOOKING_TEXT.remove)}
                style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(64, 39, 42, 0.82)' }}
              >
                <Icon name="close" size={14} color={theme.c.onInk} />
              </Tap>
            </View>
          ))}
        </View>
      ) : null}
      {photos.length < 3 ? (
        <>
          {createElement('input', {
            ref: input,
            type: 'file',
            accept: 'image/jpeg,image/png,image/webp,image/heic,image/heif',
            multiple: true,
            style: { display: 'none' },
            onChange: (e: { target: HTMLInputElement }) => void add(e.target.files),
          })}
          <Button label={text(BOOKING_TEXT.photosAdd)} kind="outline" size="sm" icon="plus" onPress={() => input.current?.click()} />
        </>
      ) : null}
      {/* Who sees the photos and for how long, where they are picked (the GDPR asks for it here; one line only, under the
          button, as Hawin wants the title to stand alone). */}
      <Txt variant="caption" color={theme.c.muted}>
        {text(BOOKING_TEXT.photosPrivacy)}
      </Txt>
      {error ? <Notice text={text(BOOKING_TEXT.photoUnreadable)} /> : null}
    </View>
  );
}

/** A photo made smaller in the browser: at most 1600 px on its long side, as a JPEG; null when it cannot be read. */
async function shrink(file: File): Promise<{ blob: Blob; url: string } | null> {
  try {
    let pic: ImageBitmap | HTMLImageElement;
    try {
      pic = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      const url = URL.createObjectURL(file);
      pic = await new Promise<HTMLImageElement>((done, fail) => {
        const el = new Image();
        el.onload = () => done(el);
        el.onerror = () => fail(new Error('unreadable'));
        el.src = url;
      });
    }
    const w = 'naturalWidth' in pic ? pic.naturalWidth : pic.width;
    const h = 'naturalHeight' in pic ? pic.naturalHeight : pic.height;
    const scale = Math.min(1, 1600 / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    canvas.getContext('2d')?.drawImage(pic, 0, 0, canvas.width, canvas.height);
    if ('close' in pic) pic.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    return blob ? { blob, url: URL.createObjectURL(blob) } : null;
  } catch {
    return null;
  }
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
