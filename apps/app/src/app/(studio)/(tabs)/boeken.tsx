import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { FadeIn } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Pills } from '@/components/Pills';
import { Screen } from '@/components/Screen';
import { ServiceRow } from '@/components/ServiceRow';
import { Txt } from '@/components/Txt';
import { CATEGORIES, servicesIn, STUDIO, type CategoryId } from '@/data';
import { useI18n } from '@/i18n';
import { useLayout } from '@/layout';
import { useTheme } from '@/theme';

type Filter = 'all' | CategoryId;

/**
 * The menu, as the website's: every treatment of the three crafts with its time and price, in rows between hairlines,
 * grouped by craft and filtered by craft. Each row opens the treatment; its bordeaux-lined button books it.
 */
export default function MenuScreen() {
  const theme = useTheme();
  const { t, text } = useI18n();
  const { wide, inner } = useLayout();
  const params = useLocalSearchParams<{ craft?: string }>();
  const [filter, setFilter] = useState<Filter>('all');
  // A craft tile on Home opens the menu on that craft.
  useEffect(() => {
    if (params.craft && CATEGORIES.some((c) => c.id === params.craft)) setFilter(params.craft as CategoryId);
  }, [params.craft]);
  const shown = CATEGORIES.filter((c) => filter === 'all' || c.id === filter);

  return (
    <Screen tabs width="page" gap={26}>
      <View style={{ gap: 10 }}>
        <Txt variant="display" style={wide ? { fontSize: 60, lineHeight: 66 } : undefined}>
          {t('menu.title')}
        </Txt>
        <Txt variant="body" color={theme.c.inkSoft}>
          {t('menu.intro')}
        </Txt>
      </View>
      <Pills
        label={t('menu.filter')}
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: t('common.all') },
          ...CATEGORIES.map((c) => ({
            value: c.id,
            label: text(c.name),
            icon: c.id === 'nails' ? ('polish' as const) : c.id === 'lashes' ? ('lash' as const) : ('brow' as const),
          })),
        ]}
      />
      {shown.map((category) => {
        const services = servicesIn(category.id);
        return (
          <FadeIn key={`${filter}-${category.id}`} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 14 }}>
              <Photo photo={category.photo} style={{ width: 56, height: 70 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="title">{text(category.name)}</Txt>
                <Txt variant="small" color={theme.c.inkSoft}>
                  {text(category.tagline)}
                </Txt>
              </View>
              <Txt variant="title" color={theme.c.muted} style={{ fontFamily: theme.f.italic }}>
                {String(services.length)}
              </Txt>
            </View>
            <View
              style={[
                { borderTopWidth: 1, borderTopColor: theme.c.ink },
                wide ? { flexDirection: 'row', flexWrap: 'wrap', columnGap: 32 } : null,
              ]}
            >
              {services.map((service) => (
                <View key={service.id} style={wide ? { width: (inner(1120) - 32) / 2 } : undefined}>
                  <ServiceRow service={service} />
                </View>
              ))}
            </View>
          </FadeIn>
        );
      })}
      <View style={{ borderRadius: theme.r, padding: 20, gap: 12, backgroundColor: theme.c.sand }}>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Icon name="camera" size={22} />
          <Txt variant="heading" style={{ flex: 1 }}>
            {t('menu.photoTitle')}
          </Txt>
        </View>
        <Txt variant="small" color={theme.c.inkSoft}>
          {t('menu.photoBody')}
        </Txt>
        <Button
          label={t('contact.whatsapp')}
          kind="ink"
          size="md"
          icon="chat"
          style={{ alignSelf: 'flex-start' }}
          onPress={() => Linking.openURL(`https://wa.me/${STUDIO.phoneLink.replace(/\D/g, '')}`).catch(() => router.push('/contact'))}
        />
      </View>
    </Screen>
  );
}
