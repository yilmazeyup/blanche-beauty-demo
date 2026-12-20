import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Share, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { LookCard } from '@/components/LookCard';
import { Tap } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Footer, Rail, Screen, Section } from '@/components/Screen';
import { Tag } from '@/components/Tag';
import { Txt } from '@/components/Txt';
import {
  AFTERCARE,
  ART_SCOPE,
  artOf,
  BOOKING_TEXT,
  REPLACED,
  servicesInGroup,
  CATEGORIES,
  categoryById,
  isServiceId,
  locationBlanche,
  LOOKS,
  placesFor,
  PRODUCTS,
  serviceById,
  SITE,
  STEPS,
  type ArtLevel,
  type Service,
} from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { specialistsAt } from '@/state/huidly';
import { useTheme } from '@/theme';

export default function ServiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // A treatment of the old menu (BIAB + gelkleur, …) shows what took its place.
  if (!id || !(isServiceId(id) || id in REPLACED)) return <Redirect href="/boeken" />;
  return <Detail service={serviceById(id)} />;
}

function Detail({ service }: { service: Service }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { wide } = useLayout();
  const { t, text, euro } = useI18n();
  const category = categoryById(service.category);
  /** "70", or "95–100" when the visit's length depends on the design (level 3 nail art). */
  const minutes = service.minutesFrom ? `${service.minutesFrom}–${service.minutes}` : String(service.minutes);
  const priceText = (s: Service) => (s.priceTo ? t('common.from', { price: euro(s.price) }) : euro(s.price));
  // BIAB on the hands: Hawin's three nail art levels, each booked as it is.
  const levels = service.group === 'biab-hands' ? servicesInGroup('biab-hands').filter((s) => (s.level ?? 0) > 0) : [];
  // Who gives it where, as Huidly knows it: Hawin (nails, lashes and brows) and Kinga (nails), in Nijmegen. Shown by
  // name and what they do; there are no portraits.
  const team = placesFor(service).flatMap((place) => specialistsAt(place, service.category).map((s) => ({ ...s, place: locationBlanche(place) })));
  const craftsOf = (categories: string[]) =>
    CATEGORIES.filter((c) => categories.includes(c.id))
      .map((c) => text(c.name))
      .join(' · ');
  const looks = service.group === 'biab-hands' ? LOOKS.filter((l) => l.service === service.id) : [];
  const products = PRODUCTS.filter((p) => p.after?.includes(service.category)).slice(0, 3);
  const hero = wide ? 460 : Math.round(Math.min(Math.max(height * 0.56, 400), 520));

  /** The treatment's page on Blanche's website, to send to a friend. */
  const share = () => {
    const url = `${SITE.treatment}?id=${encodeURIComponent(service.id)}`;
    Share.share({ message: t('service.shareText', { name: text(service.name), url }) }).catch(() => {});
  };

  const book = (location?: string, specialist?: string, serviceId: string = service.id) =>
    router.push({
      pathname: '/afspraak/[serviceId]',
      params: { serviceId, ...(location ? { location } : null), ...(specialist ? { specialist } : null) },
    });

  const footer = (
    <Footer>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ flex: 1 }}>
          <Txt variant="caption" color={theme.c.muted}>
            {t('common.minutes', { n: minutes })}
          </Txt>
          <Txt variant="price" style={{ fontSize: 28, lineHeight: 34 }}>
            {priceText(service)}
          </Txt>
        </View>
        <Button label={t('service.request')} iconAfter="arrow" onPress={() => book()} style={{ flex: 1.4 }} />
      </View>
    </Footer>
  );

  return (
    <Screen
      padded={false}
      gap={30}
      footer={footer}
      photoTop={hero}
      contentStyle={{ paddingTop: wide ? 36 : 0 }}
      overlay={
        wide ? null : (
          <View style={{ position: 'absolute', top: insets.top + 8, start: 16, end: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
            <IconButton icon="back" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/boeken'))} />
            <IconButton icon="share" label={t('common.share')} onPress={share} />
          </View>
        )
      }
    >
      <Photo photo={service.photo} style={{ height: hero }} />

      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name={service.category === 'nails' ? 'polish' : service.category === 'lashes' ? 'lash' : 'brow'} size={15} color={theme.c.muted} />
          <Txt variant="tag" color={theme.c.muted}>
            {text(category.name)}
          </Txt>
        </View>
        <Txt variant="display">{text(service.name)}</Txt>
        <Txt variant="body" color={theme.c.inkSoft} style={{ fontSize: 17, lineHeight: 26 }}>
          {text(service.short)}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
          <Tag label={t('common.minutes', { n: minutes })} icon="clock" />
          {text(service.lasts) === '—' ? null : <Tag label={t('service.lasts', { time: text(service.lasts) })} icon="sparkle" />}
          {service.refill ? <Tag label={t('service.refillAfter', { days: service.refill.days })} icon="refresh" /> : null}
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, gap: 4 }}>
        <Txt variant="title" style={{ marginBottom: 10 }}>
          {t('service.steps')}
        </Txt>
        {STEPS[service.category].map((step, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start', paddingTop: 12, paddingBottom: 10, borderTopWidth: 1, borderTopColor: i ? theme.c.line : theme.c.ink }}>
            <Txt variant="title" color={theme.c.muted} style={{ width: 40, fontFamily: theme.f.italic }}>
              {`0${i + 1}`}
            </Txt>
            <Txt variant="body" color={theme.c.inkSoft} style={{ flex: 1, paddingTop: 4 }}>
              {text(step)}
            </Txt>
          </View>
        ))}
      </View>

      {levels.length ? (
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          <Txt variant="title">{text(BOOKING_TEXT.artAdd)}</Txt>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: 10 }}>
            {levels.map((s) => {
              const n = (s.level ?? 1) as ArtLevel;
              return (
                <Tap key={s.id} onPress={() => book(undefined, undefined, s.id)} style={{ flex: wide ? 1 : undefined }}>
                  <View style={{ gap: 4, padding: 16, borderRadius: theme.r, backgroundColor: theme.c.field, borderWidth: 1, borderColor: theme.c.line }}>
                    <Txt variant="bodyStrong">{text(BOOKING_TEXT.level).replace('{n}', String(n))}</Txt>
                    <Txt variant="small" color={theme.c.inkSoft}>
                      {[text(ART_SCOPE[n]), n < 3 ? artOf(n).map((d) => text(d.name)).join(', ') : ''].filter(Boolean).join(': ')}
                    </Txt>
                    <Txt variant="caption" color={theme.c.muted}>
                      {`${priceText(s)} · ${t('common.minutes', { n: s.minutesFrom ? `${s.minutesFrom}–${s.minutes}` : s.minutes })}`}
                    </Txt>
                  </View>
                </Tap>
              );
            })}
          </View>
        </View>
      ) : null}

      {team.length ? (
        <View style={{ paddingHorizontal: 20 }}>
          <Section title={t('service.team')} sub={t('service.teamSub')}>
            <View style={{ borderTopWidth: 1, borderTopColor: theme.c.ink }}>
              {team.map((s) => (
                <Tap key={`${s.id}-${s.place.id}`} onPress={() => book(s.place.id, s.id)} accessibilityLabel={`${s.name} · ${s.place.city}`}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: theme.c.line }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt variant="title" style={{ fontSize: 25, lineHeight: 31 }}>
                        {s.name}
                      </Txt>
                      <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
                        {team.some((x) => x.place.id !== s.place.id) ? `${craftsOf(s.categories)} · ${s.place.city}` : craftsOf(s.categories)}
                      </Txt>
                    </View>
                    <Icon name="arrow" size={16} color={theme.c.ink} />
                  </View>
                </Tap>
              ))}
            </View>
          </Section>
        </View>
      ) : null}

      {looks.length ? (
        <View style={{ paddingHorizontal: 20 }}>
          <Section title={t('service.looks')}>
            <Rail gap={14} wrap={false}>
              {looks.map((look) => (
                <LookCard key={look.id} look={look} width={156} />
              ))}
            </Rail>
          </Section>
        </View>
      ) : null}

      <View style={{ marginHorizontal: 20, padding: 22, borderRadius: theme.r, backgroundColor: theme.c.sand, gap: 12 }}>
        <Txt variant="title">{t('service.aftercare')}</Txt>
        {AFTERCARE[service.category].map((tip, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
            <Icon name="check" size={18} color={theme.c.ink} />
            <Txt variant="body" color={theme.c.inkSoft} style={{ flex: 1 }}>
              {text(tip)}
            </Txt>
          </View>
        ))}
        {products.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            {products.map((p) => (
              <Tap key={p.id} onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    padding: 6,
                    paddingEnd: 14,
                    borderRadius: theme.r,
                    backgroundColor: theme.c.field,
                    borderWidth: 1,
                    borderColor: theme.c.line,
                  }}
                >
                  <Photo photo={p.photo} style={{ width: 34, height: 34 }} />
                  <Txt variant="smallStrong" style={{ fontSize: 14 }}>
                    {text(p.name)}
                  </Txt>
                </View>
              </Tap>
            ))}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
