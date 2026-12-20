import { View } from 'react-native';

import { useI18n } from '@/i18n';
import { useClub } from '@/state/club';
import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Txt } from './Txt';

/** What she chose from the Club for an appointment (a reward, a deal, a friend's code or a pass), as Huidly holds it. */
export function ClubChoiceLine({ appointment }: { appointment: string }) {
  const theme = useTheme();
  const { t, huidlyText, num } = useI18n();
  const { card } = useClub();
  const choice = card?.choices.find((c) => c.appointment === appointment && c.state === 'open');
  if (!choice) return null;
  const name = huidlyText(choice.name ?? undefined, choice.code ?? choice.id);
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, borderRadius: theme.r, borderWidth: 1, borderColor: theme.c.line }}>
      <Icon name="crown" size={18} />
      <Txt variant="small" style={{ flex: 1 }}>
        {choice.kind === 'reward' && choice.points ? t('me.clubReward', { name, n: num(choice.points) }) : t('me.clubOn', { name })}
      </Txt>
    </View>
  );
}
