import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddOnChips } from '@/components/AddOnChips';
import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { LookCard } from '@/components/LookCard';
import { Squish } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Footer, Rail, Screen, Section } from '@/components/Screen';
import { Sticker, Tag } from '@/components/Sticker';
import { Txt } from '@/components/Txt';
import {
  addOnById,
  AFTERCARE,
  CATEGORIES,
  categoryById,
  isServiceId,
  locationBlanche,
  LOOKS,
  placesFor,
  PRODUCTS,
  serviceById,
  STEPS,
  type AddOnId,
  type Service,
} from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { specialistsAt } from '@/state/huidly';
import { categoryColors, useTheme } from '@/theme';

export default function ServiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!id || !isServiceId(id)) return <Redirect href="/boeken" />;
  return <Detail service={serviceById(id)} />;
}

function Detail({ service }: { service: Service }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { wide } = useLayout();
  const { t, text, euro } = useI18n();
  const colors = categoryColors(service.category);
  const category = categoryById(service.category);
  const [extras, setExtras] = useState<AddOnId[]>([]);
  const extra = extras.reduce((sum, id) => sum + addOnById(id).price, 0);
  // Who gives it where, as Huidly knows it: Hawin (nails, lashes and brows) and Kinga (nails), in Nijmegen. Shown by
  // name and what they do; there are no portraits.
  const team = placesFor(service).flatMap((place) => specialistsAt(place, service.category).map((s) => ({ ...s, place: locationBlanche(place) })));
  const craftsOf = (categories: string[]) =>
    CATEGORIES.filter((c) => categories.includes(c.id))
      .map((c) => text(c.name))
      .join(' · ');
  const looks = service.id === 'biab-nude' || service.id === 'biab-color' ? LOOKS : [];
  const products = PRODUCTS.filter((p) => p.after?.includes(service.category)).slice(0, 3);
  const hero = wide ? 460 : Math.round(Math.min(Math.max(height * 0.56, 400), 520));

  const book = (location?: string, specialist?: string) =>
    router.push({
      pathname: '/afspraak/[serviceId]',
      params: { serviceId: service.id, addOns: extras.join(','), ...(location ? { location } : null), ...(specialist ? { specialist } : null) },
    });

  const footer = (
    <Footer>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ flex: 1 }}>
          <Txt variant="caption" color={theme.c.muted}>
            {extras.length ? t('service.withExtras', { n: extras.length }) : t('common.minutes', { n: service.minutes })}
          </Txt>
          <Txt variant="price" style={{ fontSize: 30, lineHeight: 32 }}>
            {euro(service.price + extra)}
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
            <IconButton icon="back" label={t('common.back')} onPress={() => router.back()} />
            <IconButton icon="share" label={t('common.share')} />
          </View>
        )
      }
    >
      <View style={{ paddingHorizontal: wide ? 0 : 0 }}>
        <Photo photo={service.photo} style={{ height: hero, borderBottomLeftRadius: 38, borderBottomRightRadius: 38, borderRadius: wide ? 32 : undefined }}>
          <View style={{ position: 'absolute', bottom: 22, start: 20 }}>
            <Sticker
              label={text(category.name)}
              bg={colors.soft}
              angle={-5}
              big
              icon={service.category === 'nails' ? 'polish' : service.category === 'lashes' ? 'lash' : 'brow'}
            />
          </View>
        </Photo>
      </View>

      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        <Txt variant="display">{text(service.name)}</Txt>
        <Txt variant="body" color={theme.c.inkSoft} style={{ fontSize: 16, lineHeight: 24 }}>
          {text(service.short)}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Tag label={t('common.minutes', { n: service.minutes })} icon="clock" />
          {text(service.lasts) === '—' ? null : (
            <Tag label={t('service.lasts', { time: text(service.lasts) })} icon="sparkle" bg={colors.soft} color={colors.ink} />
          )}
          {service.refill ? <Tag label={t('service.refillAfter', { days: service.refill.days })} icon="refresh" /> : null}
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        <Txt variant="title">{t('service.steps')}</Txt>
        {STEPS[service.category].map((step, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
            <Txt variant="display" color={colors.ink} style={{ width: 52, fontSize: 40, lineHeight: 40 }}>
              {`0${i + 1}`}
            </Txt>
            <Txt variant="body" style={{ flex: 1, paddingTop: 6 }}>
              {text(step)}
            </Txt>
          </View>
        ))}
      </View>

      {service.addOns?.length ? (
        <View style={{ paddingHorizontal: 20, gap: 12 }}>
          <Txt variant="title">{t('service.extras')}</Txt>
          <AddOnChips service={service} value={extras} onChange={setExtras} />
        </View>
      ) : null}

      {team.length ? (
        <View style={{ paddingHorizontal: 20 }}>
          <Section title={t('service.team')} sub={t('service.teamSubReal')}>
            <View style={{ gap: 10 }}>
              {team.map((s) => (
                <Squish key={`${s.id}-${s.place.id}`} onPress={() => book(s.place.id, s.id)} scaleTo={0.97} accessibilityLabel={`${s.name} · ${s.place.city}`}>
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
                        {s.name}
                      </Txt>
                      <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
                        {team.some((x) => x.place.id !== s.place.id) ? `${craftsOf(s.categories)} · ${s.place.city}` : craftsOf(s.categories)}
                      </Txt>
                    </View>
                    <Icon name="chevron" size={18} color={theme.c.muted} />
                  </View>
                </Squish>
              ))}
            </View>
          </Section>
        </View>
      ) : null}

      {looks.length ? (
        <View style={{ paddingHorizontal: 20 }}>
          <Section title={t('service.looks')}>
            <Rail gap={14} wrap={false}>
              {looks.map((look, i) => (
                <LookCard key={look.id} look={look} tilt={i % 2 ? 1.5 : -1.5} width={156} />
              ))}
            </Rail>
          </Section>
        </View>
      ) : null}

      <View style={{ marginHorizontal: 20, padding: 20, borderRadius: theme.r.card, backgroundColor: colors.soft, gap: 12 }}>
        <Txt variant="title">{t('service.aftercare')}</Txt>
        {AFTERCARE[service.category].map((tip, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
            <Icon name="check" size={18} color={colors.ink} strokeWidth={2.4} />
            <Txt variant="body" style={{ flex: 1 }}>
              {text(tip)}
            </Txt>
          </View>
        ))}
        {products.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            {products.map((p) => (
              <Squish key={p.id} onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })} scaleTo={0.94}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    padding: 6,
                    paddingEnd: 14,
                    borderRadius: theme.r.pill,
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  <Photo photo={p.photo} style={{ width: 32, height: 32, borderRadius: 12 }} />
                  <Txt variant="smallStrong">{text(p.name)}</Txt>
                </View>
              </Squish>
            ))}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
