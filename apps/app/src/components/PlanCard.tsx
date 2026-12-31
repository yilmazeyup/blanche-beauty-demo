import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { ClubSub, SubPlan } from '@/api';
import { PLANS_TEXT, serviceById, type Plan } from '@/data';
import { useI18n } from '@/i18n';
import { openWhatsApp } from '@/links';
import { serviceOf } from '@/requests';
import { useSubWords } from '@/subs';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Tap } from './Motion';
import { Photo } from './Photo';
import { Tag } from './Tag';
import { Txt } from './Txt';

type CardProps = {
  combi: boolean;
  name: string;
  body: string;
  /** What it comes to: the visit's length, or what she gets how often and for how long at least. */
  fact: { icon: IconName; text: string };
  price: string;
  per: string;
  /** The menu's price for the same, when that is higher. */
  was: string | null;
  children: ReactNode;
};

function Card({ combi, name, body, fact, price, per, was, children }: CardProps) {
  const theme = useTheme();
  const { text } = useI18n();
  return (
    <View style={{ flex: 1, borderRadius: theme.r, padding: 18, gap: 14, backgroundColor: theme.c.field, borderWidth: 1, borderColor: theme.c.line }}>
      <View style={{ gap: 6 }}>
        <Tag label={text(combi ? PLANS_TEXT.combi : PLANS_TEXT.single)} caps outline color={theme.c.muted} />
        <Txt variant="title">{name}</Txt>
        {body ? (
          <Txt variant="small" color={theme.c.inkSoft}>
            {body}
          </Txt>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.c.line }}>
        <Icon name={fact.icon} size={15} color={theme.c.inkSoft} />
        <Txt variant="small" color={theme.c.inkSoft} style={{ flex: 1 }}>
          {fact.text}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 'auto' }}>
        <View style={{ flex: 1, minWidth: 150, gap: 2 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
            <Txt variant="price" style={{ fontSize: 28, lineHeight: 34 }}>
              {price}
            </Txt>
            <Txt variant="small" color={theme.c.muted}>
              {per}
            </Txt>
          </View>
          {was ? (
            <Txt variant="caption" color={theme.c.muted}>
              {was}
            </Txt>
          ) : null}
        </View>
        {children}
      </View>
    </View>
  );
}

/**
 * One of Blanche's subscriptions while the studio does not sell them online (Hawin's "Blanche info", 6 Dec 2026): what it
 * holds, the visit's length and the price per visit next to the menu's price for the same (only when that is higher).
 * Signing up happens in the studio, so the button asks the studio about it on WhatsApp.
 */
export function PlanCard({ plan }: { plan: Plan }) {
  const { t, text, euro } = useI18n();
  // Without the subscription: the menu's own prices of what it holds (Huidly's, laid over the app's copy).
  const was = plan.treatments.reduce((sum, id) => sum + serviceById(id).price, 0);
  const ask = () => void openWhatsApp(text(PLANS_TEXT.askMessage).replace('{name}', text(plan.name)));
  return (
    <Card
      combi={plan.kind === 'combi'}
      name={text(plan.name)}
      body={text(plan.body)}
      fact={{ icon: 'clock', text: t('common.minutes', { n: plan.minutes }) }}
      price={euro(plan.price)}
      per={text(PLANS_TEXT.perVisit)}
      was={was > plan.price ? text(PLANS_TEXT.usually).replace('{p}', euro(was)) : null}
    >
      <Button label={text(PLANS_TEXT.ask)} kind="outline" size="sm" icon="chat" onPress={ask} />
    </Card>
  );
}

/**
 * One of the studio's subscriptions as Huidly sells it, in the row at the top of the menu (31 Dec 2026: below all the
 * treatments nobody found them): a photo of each treatment in it, the name, the price and for how long at least. A tap
 * opens its own page with the rest (app/(studio)/abonnement/[id].tsx), or her own subscription once she has it.
 */
export function PlanTile({ plan, mine, width }: { plan: SubPlan; mine: ClubSub | null; width: number }) {
  const theme = useTheme();
  const { t, text, euro, huidlyText } = useI18n();
  const words = useSubWords();
  const photos = plan.treatments.map(serviceOf).filter((s) => s !== undefined);
  const facts = [
    plan.was && plan.was > plan.price ? text(PLANS_TEXT.usually).replace('{p}', euro(plan.was)) : null,
    plan.min > 1 ? t('sub.min', { m: words.months(plan.min * plan.every) }) : null,
  ].filter((fact) => fact !== null);
  return (
    <Tap
      onPress={() => (mine ? router.navigate('/mijn') : router.push({ pathname: '/abonnement/[id]', params: { id: plan.id } }))}
      style={{ width, flexDirection: 'row', borderRadius: theme.r, overflow: 'hidden', backgroundColor: theme.c.field, borderWidth: 1, borderColor: theme.c.lineStrong }}
    >
      {photos.length ? (
        <View style={{ width: 84, gap: 1 }}>
          {photos.map((s) => (
            <Photo key={s.id} photo={s.photo} style={{ flex: 1 }} />
          ))}
        </View>
      ) : null}
      <View style={{ flex: 1, padding: 14, gap: 10 }}>
        <Txt variant="heading">{huidlyText(plan.name)}</Txt>
        <View style={{ marginTop: 'auto' }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 }}>
            <Txt variant="bodyStrong" style={{ fontVariant: ['tabular-nums', 'lining-nums'] }}>
              {euro(plan.price)}
            </Txt>
            <Txt variant="small" color={theme.c.inkSoft}>
              {words.per(plan.every)}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
            <View style={{ flex: 1 }}>
              {(mine ? [t('sub.toMine')] : facts).map((fact) => (
                <Txt key={fact} variant="caption" color={theme.c.muted}>
                  {fact}
                </Txt>
              ))}
            </View>
            <Icon name={mine ? 'check' : 'arrow'} size={18} color={theme.c.ink} />
          </View>
        </View>
      </View>
    </Tap>
  );
}
