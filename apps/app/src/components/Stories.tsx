import { router } from 'expo-router';
import { View } from 'react-native';

import { STORIES, type Story } from '@/data';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Tap } from './Motion';
import { Photo } from './Photo';
import { Rail } from './Screen';
import { Txt } from './Txt';

const W = 78;
const H = 104;

function StoryTile({ story }: { story: Story }) {
  const { text } = useI18n();
  const theme = useTheme();
  return (
    <Tap onPress={() => router.push({ pathname: '/stories', params: { start: story.id } })} accessibilityLabel={text(story.label)}>
      <View style={{ alignItems: 'center', gap: 8, paddingTop: 4 }}>
        {/* A fine espresso frame a little way out from the photo, like a passe-partout. */}
        <View style={{ padding: 3, borderWidth: 1, borderColor: theme.c.ink, borderRadius: theme.r }}>
          <Photo photo={story.frames[0].photo} style={{ width: W, height: H }} />
        </View>
        <Txt variant="caption" color={theme.c.ink} numberOfLines={1} style={{ maxWidth: W + 8 }}>
          {text(story.label)}
        </Txt>
      </View>
    </Tap>
  );
}

/** The studio's stories on Home: what is new, the look of the week, a tip. */
export function StoryRail() {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Txt variant="tag" color={theme.c.muted}>
          {t('home.stories')}
        </Txt>
        <View style={{ flex: 1, height: 1, backgroundColor: theme.c.line }} />
      </View>
      <Rail gap={14} wrap={false}>
        {STORIES.map((story) => (
          <StoryTile key={story.id} story={story} />
        ))}
      </Rail>
    </View>
  );
}
