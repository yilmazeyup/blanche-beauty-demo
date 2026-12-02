import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

type TagProps = {
  label: string;
  /** The text colour (espresso unless said otherwise). */
  color?: string;
  /** The fill (sand unless said otherwise). */
  bg?: string;
  /** A fine outline in the text colour on no fill, as the website's labels. */
  outline?: boolean;
  /** Small spaced capitals, for a short label or a status ("nieuw", "bevestigd"); longer facts stay in plain text. */
  caps?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
};

/**
 * A small label: a craft, "nieuw", a duration, a status. A straight rectangle with 2-point corners, as on the website;
 * never tilted, never a sticker.
 */
export function Tag({ label, color, bg, outline, caps, icon, style }: TagProps) {
  const theme = useTheme();
  const fg = color ?? theme.c.ink;
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: 6,
          paddingHorizontal: caps ? 9 : 10,
          minHeight: caps ? 26 : 30,
          paddingVertical: 4,
          borderRadius: theme.r,
          backgroundColor: outline ? 'transparent' : (bg ?? theme.c.sand),
          borderWidth: outline ? 1 : 0,
          borderColor: fg,
        },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={caps ? 13 : 14} color={fg} strokeWidth={1.7} /> : null}
      <Txt variant={caps ? 'tag' : 'caption'} color={fg} numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Txt>
    </View>
  );
}
