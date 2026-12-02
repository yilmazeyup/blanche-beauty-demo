import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Tap } from './Motion';
import { Txt } from './Txt';

/**
 * `primary` is bordeaux and means booking (requesting a treatment, ordering a gift card, paying), nothing else; `ink` is
 * espresso for other main actions; `outline` is the secondary button; `light` is crème, for a button on an espresso band
 * or a photo, where bordeaux would not read.
 */
type Kind = 'primary' | 'ink' | 'outline' | 'light';

type Look = { bg: string; hover: string; pressed: string; fg: string; fgHover?: string; border?: string };

type Props = {
  label: string;
  onPress?: () => void;
  kind?: Kind;
  size?: 'lg' | 'md' | 'sm';
  icon?: IconName;
  iconAfter?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** A button as on the website: a straight rectangle with 2-point corners, the label in spaced capitals, at least 48 high. */
export function Button({ label, onPress, kind = 'primary', size = 'lg', icon, iconAfter, disabled, style, accessibilityLabel }: Props) {
  const theme = useTheme();
  const c = theme.c;
  const [hover, setHover] = useState(false);
  const looks: Record<Kind, Look> = {
    primary: { bg: c.book, hover: c.bookHover, pressed: c.bookPressed, fg: c.onBook },
    ink: { bg: c.ink, hover: c.inkSoft, pressed: c.inkSoft, fg: c.onInk },
    outline: { bg: 'transparent', hover: c.ink, pressed: c.sand, fg: c.ink, fgHover: c.onInk, border: c.ink },
    light: { bg: c.paper, hover: c.sand, pressed: c.sandDeep, fg: c.ink },
  };
  // Not yet possible: quiet sand with cacao text, never a faded bordeaux (which would read as pink).
  const look: Look = disabled ? { bg: c.sand, hover: c.sand, pressed: c.sand, fg: c.muted, border: kind === 'outline' ? c.lineStrong : undefined } : looks[kind];
  const height = size === 'lg' ? 52 : 48;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          minHeight: height,
          paddingHorizontal: size === 'sm' ? 16 : 24,
          borderRadius: theme.r,
          backgroundColor: pressed ? look.pressed : hover ? look.hover : look.bg,
          borderWidth: look.border ? 1 : 0,
          borderColor: look.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
        },
        style,
      ]}
    >
      {({ pressed }) => {
        const fg = hover && !pressed && look.fgHover ? look.fgHover : look.fg;
        return (
          <>
            {icon ? <Icon name={icon} size={17} color={fg} strokeWidth={1.6} /> : null}
            <Txt
              variant="button"
              color={fg}
              numberOfLines={2}
              align="center"
              style={[{ flexShrink: 1, paddingVertical: 8 }, size === 'sm' ? { fontSize: theme.arabic ? 14 : 12 } : null]}
            >
              {label}
            </Txt>
            {iconAfter ? (
              <View>
                <Icon name={iconAfter} size={16} color={fg} strokeWidth={1.6} />
              </View>
            ) : null}
          </>
        );
      }}
    </Pressable>
  );
}

type IconButtonProps = { icon: IconName; label: string; onPress?: () => void; tone?: 'light' | 'line' | 'ink' | 'dark'; size?: number; badge?: number };

/**
 * A square button with just an icon, 44 points so it is easy to hit: `line` on the page (a hairline around it), `light`
 * on a photo (crème), `ink` (espresso), `dark` on a dark photo (a crème icon on nothing).
 */
export function IconButton({ icon, label, onPress, tone = 'light', size = 44, badge }: IconButtonProps) {
  const theme = useTheme();
  const c = theme.c;
  const bg = tone === 'ink' ? c.ink : tone === 'light' ? 'rgba(246, 240, 231, 0.94)' : 'transparent';
  const fg = tone === 'ink' || tone === 'dark' ? c.onInk : c.ink;
  return (
    <Tap accessibilityLabel={label} onPress={onPress} style={{ borderRadius: theme.r }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: theme.r,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: bg,
          borderWidth: tone === 'line' ? 1 : 0,
          borderColor: c.line,
        }}
      >
        <Icon name={icon} color={fg} size={20} />
        {badge ? (
          <View
            style={{
              position: 'absolute',
              top: -5,
              end: -5,
              minWidth: 18,
              height: 18,
              paddingHorizontal: 4,
              borderRadius: theme.r,
              backgroundColor: c.ink,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1.5,
              borderColor: c.paper,
            }}
          >
            <Txt variant="caption" color={c.onInk} style={{ fontSize: 10, lineHeight: 12, fontFamily: theme.f.strong }}>
              {String(badge)}
            </Txt>
          </View>
        ) : null}
      </View>
    </Tap>
  );
}
