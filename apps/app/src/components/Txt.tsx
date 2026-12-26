import { splitAccents } from '@blanche/shared';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, type DimensionValue, type TextProps, type TextStyle } from 'react-native';

import { useTheme, type Fonts } from '@/theme';

export type Variant = 'mega' | 'display' | 'title' | 'price' | 'heading' | 'body' | 'bodyStrong' | 'small' | 'smallStrong' | 'caption' | 'tag' | 'button';

type Spec = { font: keyof Fonts; size: number; line: number; tracking?: number; upper?: boolean; arabicSize?: number };

// As on the website: titles, names and prices in Noto Serif Display (never smaller than 20), everything you read or tap in
// Instrument Sans, body text at 16 or more. Labels and buttons are small capitals with a little air between the letters.
const SPECS: Record<Variant, Spec> = {
  mega: { font: 'display', size: 44, line: 50, tracking: -0.6, arabicSize: 36 },
  display: { font: 'display', size: 36, line: 42, tracking: -0.4, arabicSize: 30 },
  title: { font: 'display', size: 27, line: 33, tracking: -0.2, arabicSize: 24 },
  price: { font: 'display', size: 25, line: 30 },
  heading: { font: 'display', size: 21, line: 27, arabicSize: 20 },
  body: { font: 'body', size: 16, line: 24 },
  bodyStrong: { font: 'strong', size: 16, line: 24 },
  small: { font: 'body', size: 15, line: 22 },
  smallStrong: { font: 'strong', size: 15, line: 22 },
  caption: { font: 'medium', size: 13, line: 18 },
  tag: { font: 'strong', size: 11.5, line: 15, tracking: 1.8, upper: true, arabicSize: 13 },
  button: { font: 'strong', size: 13, line: 18, tracking: 1.5, upper: true, arabicSize: 15 },
};

type Props = Omit<TextProps, 'children'> & {
  variant?: Variant;
  color?: string;
  align?: 'auto' | 'center' | 'left' | 'right';
  /** Colour for *accented* words; by default they keep the text colour. */
  accentColor?: string;
  children?: ReactNode;
};

const points = (value: DimensionValue | undefined) => (typeof value === 'number' ? value : 0);

/**
 * Android ignores writingDirection and takes a text's direction from its first letter: an Arabic sentence that starts with
 * a Latin name ("BIAB …") would run from left to right there, with its full stop on the wrong side. A mark nobody sees
 * (U+200F) in front puts that right. Prices and phone numbers, without an Arabic letter, stay as they are.
 */
function fromRight(children: ReactNode): ReactNode {
  const text = typeof children === 'string' ? children : Array.isArray(children) && children.every((c) => typeof c === 'string' || typeof c === 'number') ? children.join('') : null;
  if (text === null || !/[\u0600-\u06FF]/.test(text)) return children;
  const first = /[A-Za-z\u00C0-\u024F\u0600-\u06FF]/.exec(text);
  return first && first[0] < '\u0600' ? `\u200F${text}` : children;
}

/**
 * Text in Blanche's type. Strings may mark one accent word with *asterisks*, set in the serif's italic (bold Amiri in
 * Arabic, which has no italic). Arabic never gets letter-spacing or capitals, which would break joining.
 */
export function Txt({ variant = 'body', color, align, accentColor, style, children: given, ...rest }: Props) {
  const theme = useTheme();
  const spec = SPECS[variant];
  const children = theme.rtl && Platform.OS === 'android' ? fromRight(given) : given;
  const base: TextStyle = {
    fontFamily: theme.f[spec.font],
    fontSize: theme.arabic && spec.arabicSize ? spec.arabicSize : spec.size,
    lineHeight: Math.round((theme.arabic && spec.arabicSize ? spec.arabicSize * (spec.line / spec.size) : spec.line) * (theme.arabic ? 1.3 : 1)),
    letterSpacing: theme.arabic ? 0 : (spec.tracking ?? 0),
    textTransform: spec.upper && !theme.arabic ? 'uppercase' : 'none',
    color: color ?? theme.c.ink,
    textAlign: align ?? 'auto',
    writingDirection: theme.rtl ? 'rtl' : 'ltr',
    fontVariant: ['lining-nums'],
  };
  const own = StyleSheet.flatten(style);
  const override = theme.arabic ? own?.lineHeight : undefined;
  const arabicLine: TextStyle | null = override ? { lineHeight: Math.round(override * 1.3) } : null;
  // Amiri's marks stand higher than its line here (the font asks for 1.76 em), and a phone cuts off what falls outside
  // the text's own box: there the box starts higher, with nothing moved. A browser shows them anyway.
  const family = own?.fontFamily ?? base.fontFamily;
  const lift = theme.arabic && Platform.OS !== 'web' && (family === theme.f.display || family === theme.f.italic) ? Math.ceil((own?.fontSize ?? base.fontSize ?? spec.size) * 0.3) : 0;
  const room: TextStyle | null = lift
    ? { paddingTop: points(own?.paddingTop ?? own?.paddingVertical ?? own?.padding) + lift, marginTop: points(own?.marginTop ?? own?.marginVertical ?? own?.margin) - lift }
    : null;

  if (typeof children === 'string' && children.includes('*')) {
    // The serif's italic inside a sans line runs a little small, so there it is set a touch larger.
    const sans = spec.font !== 'display' && spec.font !== 'italic';
    const size = own?.fontSize ?? base.fontSize ?? spec.size;
    const accent: TextStyle = {
      fontFamily: theme.f.italic,
      color: accentColor,
      ...(sans && !theme.arabic ? { fontSize: Math.round(size * 1.12), letterSpacing: 0, textTransform: 'none' } : null),
    };
    return (
      <Text style={[base, style, arabicLine, room]} {...rest}>
        {splitAccents(children).map((segment, index) =>
          segment.accent ? (
            <Text key={index} style={accent}>
              {segment.text}
            </Text>
          ) : (
            segment.text
          ),
        )}
      </Text>
    );
  }

  return (
    <Text style={[base, style, arabicLine, room]} {...rest}>
      {children}
    </Text>
  );
}
