import { Linking, View } from 'react-native';

import { PLANS_TEXT, serviceById, STUDIO, type Plan } from '@/data';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { Icon } from './Icon';
import { Tag } from './Tag';
import { Txt } from './Txt';

/**
 * One of Blanche's subscriptions (Hawin's "Blanche info", 6 Dec 2026): what it holds, the visit's length and the price
 * per visit next to the menu's price for the same (only when that is higher). Signing up happens in the studio, so the button asks the studio about it on
 * WhatsApp.
 */
export function PlanCard({ plan }: { plan: Plan }) {
  const theme = useTheme();
  const { t, text, euro } = useI18n();
  // Without the subscription: the menu's own prices of what it holds (Huidly's, laid over the app's copy).
  const was = plan.treatments.reduce((sum, id) => sum + serviceById(id).price, 0);
  const ask = () => {
    const message = text(PLANS_TEXT.askMessage).replace('{name}', text(plan.name));
    Linking.openURL(`https://wa.me/${STUDIO.phoneLink.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`).catch(() => {});
  };
  return (
    <View style={{ flex: 1, borderRadius: theme.r, padding: 18, gap: 14, backgroundColor: theme.c.field, borderWidth: 1, borderColor: theme.c.line }}>
      <View style={{ gap: 6 }}>
        <Tag label={text(plan.kind === 'combi' ? PLANS_TEXT.combi : PLANS_TEXT.single)} caps outline color={theme.c.muted} />
        <Txt variant="title">{text(plan.name)}</Txt>
        <Txt variant="small" color={theme.c.inkSoft}>
          {text(plan.body)}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.c.line }}>
        <Icon name="clock" size={15} color={theme.c.inkSoft} />
        <Txt variant="small" color={theme.c.inkSoft}>
          {t('common.minutes', { n: plan.minutes })}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 'auto' }}>
        <View style={{ flex: 1, minWidth: 150, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Txt variant="price" style={{ fontSize: 28, lineHeight: 34 }}>
              {euro(plan.price)}
            </Txt>
            <Txt variant="small" color={theme.c.muted}>
              {text(PLANS_TEXT.perVisit)}
            </Txt>
          </View>
          {was > plan.price ? (
            <Txt variant="caption" color={theme.c.muted}>
              {text(PLANS_TEXT.usually).replace('{p}', euro(was))}
            </Txt>
          ) : null}
        </View>
        <Button label={text(PLANS_TEXT.ask)} kind="outline" size="sm" icon="chat" onPress={ask} />
      </View>
    </View>
  );
}
