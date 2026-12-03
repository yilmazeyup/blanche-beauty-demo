import type { L10n } from './locales';

// Nail length and shape: chosen when booking a nail treatment, and shown with every look (its colour, name, length and
// shape). Hawin (3 Dec 2026): clients ask for a length (short, medium, long) and a shape, some square, some a soft
// natural round. The website keeps the same ids and names (site/website/js/i18n.js: length_*, shape_*); the studio
// reads them in Dutch in the booking's note ("Lengte: kort · Vorm: square"). The live try-on uses the same shape ids.

const t = (nl: string, en: string, ar: string, fr: string, de: string, it: string): L10n => ({ nl, en, ar, fr, de, it });

export const NAIL_LENGTHS = ['short', 'medium', 'long'] as const;
export type NailLength = (typeof NAIL_LENGTHS)[number];

export const NAIL_SHAPES = ['square', 'squoval', 'round', 'oval', 'almond', 'coffin', 'stiletto'] as const;
export type NailShape = (typeof NAIL_SHAPES)[number];

export const LENGTH_NAMES: Record<NailLength, L10n> = {
  short: t('Kort', 'Short', 'قصيرة', 'Courts', 'Kurz', 'Corte'),
  medium: t('Middel', 'Medium', 'متوسطة', 'Moyens', 'Mittel', 'Medie'),
  long: t('Lang', 'Long', 'طويلة', 'Longs', 'Lang', 'Lunghe'),
};

export const SHAPE_NAMES: Record<NailShape, L10n> = {
  square: t('Square', 'Square', 'مربّعة', 'Carré', 'Eckig', 'Squadrata'),
  squoval: t('Squoval', 'Squoval', 'مربّعة بحواف ناعمة', 'Squoval', 'Squoval', 'Squoval'),
  round: t('Rond', 'Round', 'دائرية', 'Ronde', 'Rund', 'Tonda'),
  oval: t('Ovaal', 'Oval', 'بيضاوية', 'Ovale', 'Oval', 'Ovale'),
  almond: t('Amandel', 'Almond', 'لوزية', 'Amande', 'Mandel', 'Mandorla'),
  coffin: t('Ballerina', 'Ballerina', 'باليرينا', 'Ballerine', 'Ballerina', 'Ballerina'),
  stiletto: t('Stiletto', 'Stiletto', 'ستيليتو', 'Stiletto', 'Stiletto', 'Stiletto'),
};

/** Dutch, for the note the studio reads with a booking. */
export const LENGTH_NL: Record<NailLength, string> = { short: 'kort', medium: 'middel', long: 'lang' };
export const SHAPE_NL: Record<NailShape, string> = {
  square: 'square',
  squoval: 'squoval',
  round: 'rond',
  oval: 'ovaal',
  almond: 'amandel',
  coffin: 'ballerina',
  stiletto: 'stiletto',
};

/** The note's parts for a length and shape: "Lengte: kort", "Vorm: square". */
export const nailNote = (length?: NailLength | null, shape?: NailShape | null): string[] => [
  ...(length ? [`Lengte: ${LENGTH_NL[length]}`] : []),
  ...(shape ? [`Vorm: ${SHAPE_NL[shape]}`] : []),
];
