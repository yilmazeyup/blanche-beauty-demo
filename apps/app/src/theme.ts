import { isRTL, type Locale } from '@blanche/shared';
import { useMemo } from 'react';

import { usePrefs } from './state/prefs';

/**
 * Blanche is classic and calm, as Hawin asked on 2 Dec 2026, and looks the same as the website (site/website/css/site.css):
 * crème and sand for the page and its cards, espresso for text and dark bands, and one dark bordeaux that means booking
 * and nothing else. Bordeaux never sits on espresso or brown (1.2:1); on a dark band a button is crème with espresso text.
 * The three crafts (nails, lashes, brows) share these colours.
 */
export type Palette = {
  /** Crème, the page. */
  paper: string;
  /** Sand, for cards, bands and quiet panels. */
  sand: string;
  sandDeep: string;
  /** The inside of text boxes and choices. */
  field: string;
  /** Espresso: text and dark bands. */
  ink: string;
  /** Chocolate: secondary text. */
  inkSoft: string;
  /** Cacao: muted text (6:1 on crème). */
  muted: string;
  /** Taupe: the border of text boxes, nothing else. */
  taupe: string;
  /** Hairlines between rows and around cards. */
  line: string;
  /** The outline of a choice that is not chosen, and decorative lines. */
  lineStrong: string;
  /** Bordeaux: booking actions only. */
  book: string;
  bookHover: string;
  bookPressed: string;
  onBook: string;
  /** Text and buttons on an espresso band. */
  onInk: string;
  onInkSoft: string;
  onInkMuted: string;
  /** Confirmed, open now, ready: a quiet olive, as on the website. */
  ok: string;
  okSoft: string;
  error: string;
};

export type Fonts = {
  /** Noto Serif Display for titles: the Didot feel of Blanche UK. */
  display: string;
  /** Its italic, for one accent word in a title (bold Amiri in Arabic, which has no italic). */
  italic: string;
  /** Pinyon Script, the logo's hand: only for the logo. */
  script: string;
  /** Instrument Sans for everything you read or tap. */
  body: string;
  medium: string;
  strong: string;
};

export type Theme = {
  rtl: boolean;
  arabic: boolean;
  c: Palette;
  f: Fonts;
  /** The corner of buttons, text boxes, cards and chips. Photos are square. */
  r: number;
};

const PALETTE: Palette = {
  paper: '#FFFDF8',
  sand: '#F5EEE8',
  sandDeep: '#EBE0D9',
  field: '#FFFFFF',
  ink: '#40272A',
  inkSoft: '#5A3D41',
  muted: '#7A6064',
  taupe: '#94807F',
  line: '#E7DCD8',
  lineStrong: '#D5C3BE',
  book: '#4A252B',
  bookHover: '#5E3038',
  bookPressed: '#3A1C21',
  onBook: '#FFFDF8',
  onInk: '#FFFDF8',
  onInkSoft: '#EDE2DE',
  onInkMuted: '#C8B4B3',
  ok: '#4C5A3C',
  okSoft: '#E4E2D0',
  error: '#9E2A1E',
};

// Latin and Arabic need different families; the names match the keys loaded in the root layout.
const FONTS: { latin: Fonts; arabic: Fonts } = {
  latin: {
    display: 'NotoSerifDisplay_400Regular',
    italic: 'NotoSerifDisplay_400Regular_Italic',
    script: 'PinyonScript_400Regular',
    body: 'InstrumentSans_400Regular',
    medium: 'InstrumentSans_500Medium',
    strong: 'InstrumentSans_600SemiBold',
  },
  arabic: {
    display: 'Amiri_400Regular',
    italic: 'Amiri_700Bold',
    script: 'PinyonScript_400Regular',
    body: 'IBMPlexSansArabic_400Regular',
    medium: 'IBMPlexSansArabic_500Medium',
    strong: 'IBMPlexSansArabic_600SemiBold',
  },
};

export function makeTheme(locale: Locale): Theme {
  const arabic = locale === 'ar';
  return {
    rtl: isRTL(locale),
    arabic,
    c: PALETTE,
    f: arabic ? FONTS.arabic : FONTS.latin,
    r: 2,
  };
}

export function useTheme(): Theme {
  const { locale } = usePrefs();
  return useMemo(() => makeTheme(locale), [locale]);
}
