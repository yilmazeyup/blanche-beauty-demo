import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { FadeIn } from '@/components/Motion';
import { Photo } from '@/components/Photo';
import { Pills } from '@/components/Pills';
import { PlanCard, PlanTile } from '@/components/PlanCard';
import { Rail, Screen, Section } from '@/components/Screen';
import { ServiceRow } from '@/components/ServiceRow';
import { Txt } from '@/components/Txt';
import { CATEGORIES, PLANS, PLANS_TEXT, servicesIn, type CategoryId } from '@/data';
import { useI18n } from '@/i18n';
import { PAGE_WIDTH, useLayout } from '@/layout';
import { openWhatsApp } from '@/links';
import { useClub } from '@/state/club';
import { hasPlan } from '@/subs';
import { useTheme } from '@/theme';

type Filter = 'all' | CategoryId;

/**
 * The menu, as the website's. On top, in a row that scrolls sideways, the subscriptions the studio sells (Huidly,
 * `offer.subs`). Then every treatment of the three crafts with its time and price, in rows between hairlines, grouped by
 * craft and filtered by craft: each row opens the treatment, its bordeaux-lined button books it. While the studio does not
 * sell its subscriptions online, they stand under the menu with a way to ask about one.
 */
export default function MenuScreen() {
  const theme = useTheme();
  const { t, text } = useI18n();
  const { wide, inner } = useLayout();
  const { offer, card } = useClub();
  const plans = offer?.subs?.plans ?? [];
  // Three beside each other on a computer screen; on a phone the next one always shows its edge.
  const tile = wide ? Math.floor((inner(PAGE_WIDTH) - 24) / 3) : Math.min(300, inner(PAGE_WIDTH) - 24);
  const params = useLocalSearchParams<{ craft?: string }>();
  const [filter, setFilter] = useState<Filter>('all');
  // A craft tile on Home opens the menu on that craft.
  useEffect(() => {
    if (params.craft && CATEGORIES.some((c) => c.id === params.craft)) setFilter(params.craft as CategoryId);
  }, [params.craft]);
  const shown = CATEGORIES.filter((c) => filter === 'all' || c.id === filter);

  const crafts = (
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
  );

  return (
    <Screen tabs width="page" gap={26}>
      <View style={{ gap: 10 }}>
        <Txt variant="display" style={wide ? { fontSize: 60, lineHeight: 66 } : undefined}>
          {t('menu.title')}
        </Txt>
        {plans.length ? null : (
          <Txt variant="body" color={theme.c.inkSoft}>
            {t('menu.intro')}
          </Txt>
        )}
      </View>
      {plans.length ? (
        <Section title={text(PLANS_TEXT.title)} sub={t('sub.lede')}>
          <Rail>
            {plans.map((plan) => (
              <PlanTile key={plan.id} plan={plan} mine={hasPlan(card?.subs, plan.id)} width={tile} />
            ))}
          </Rail>
        </Section>
      ) : null}
      {plans.length ? (
        <Section title={t('menu.treatments')} sub={t('menu.intro')}>
          {crafts}
        </Section>
      ) : (
        crafts
      )}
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
      {plans.length ? null : <Plans filter={filter} />}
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
          onPress={() => void openWhatsApp()}
        />
      </View>
    </Screen>
  );
}

/**
 * Blanche's subscriptions while the studio does not sell them online: the app's copy of Hawin's sheet, single and
 * combined, with a way to ask about one; with a craft chosen, only those that hold it.
 */
function Plans({ filter }: { filter: Filter }) {
  const { text } = useI18n();
  const { wide } = useLayout();
  const groups = (['single', 'combi'] as const).map((kind) => PLANS.filter((plan) => plan.kind === kind && (filter === 'all' || plan.crafts.includes(filter))));
  if (!groups.some((plans) => plans.length)) return null;
  return (
    <Section title={text(PLANS_TEXT.title)} sub={text(PLANS_TEXT.sub)}>
      <View style={{ gap: wide ? 14 : 12 }}>
        {groups.map((plans, i) =>
          plans.length ? (
            <View key={i} style={wide ? { flexDirection: 'row', gap: 14, alignItems: 'stretch' } : { gap: 12 }}>
              {plans.map((plan) => (
                <View key={plan.id} style={{ flex: wide ? 1 : undefined }}>
                  <PlanCard plan={plan} />
                </View>
              ))}
            </View>
          ) : null,
        )}
      </View>
    </Section>
  );
}
