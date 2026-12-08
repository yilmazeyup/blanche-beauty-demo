import type { L10n } from './locales';

// Nail length and shape: chosen when booking a nail treatment, and shown with every look (its colour, name, length and
// shape). Since Hawin's "Nail shapes" (Drive, 6 Dec 2026) only her four shapes and three lengths, with her Dutch and
// English names. The website keeps the same ids and names (site/website/js/i18n.js: length_*, shape_*); the studio
// reads them in Dutch in the booking's note ("Lengte: kort · Vorm: amandel"). The live try-on uses the same shape ids.

const t = (nl: string, en: string, ar: string, fr: string, de: string, it: string): L10n => ({ nl, en, ar, fr, de, it });

export const NAIL_LENGTHS = ['short', 'medium', 'long'] as const;
export type NailLength = (typeof NAIL_LENGTHS)[number];

export const NAIL_SHAPES = ['square', 'round', 'oval', 'almond'] as const;
export type NailShape = (typeof NAIL_SHAPES)[number];

/** Shapes offered before 6 Dec 2026, as older looks and links may still say them, and the shape that replaces each. */
export const OLD_SHAPES: Record<string, NailShape> = { squoval: 'square', coffin: 'square', ballerina: 'square', stiletto: 'almond' };

/** A shape id from a link, a look or a note, as one of Hawin's four; null when it is none of them. */
export const shapeOf = (id: unknown): NailShape | null => {
  const s = String(id ?? '');
  return (NAIL_SHAPES as readonly string[]).includes(s) ? (s as NailShape) : (OLD_SHAPES[s] ?? null);
};

export const LENGTH_NAMES: Record<NailLength, L10n> = {
  short: t('Kort', 'Short', 'قصيرة', 'Courts', 'Kurz', 'Corte'),
  medium: t('Medium', 'Medium', 'متوسطة', 'Moyens', 'Mittel', 'Medie'),
  long: t('Lang', 'Long', 'طويلة', 'Longs', 'Lang', 'Lunghe'),
};

export const SHAPE_NAMES: Record<NailShape, L10n> = {
  square: t('Vierkant', 'Square', 'مربّعة', 'Carré', 'Eckig', 'Squadrata'),
  round: t('Rond', 'Round', 'دائرية', 'Ronde', 'Rund', 'Tonda'),
  oval: t('Ovaal', 'Oval', 'بيضاوية', 'Ovale', 'Oval', 'Ovale'),
  almond: t('Amandel', 'Almond', 'لوزية', 'Amande', 'Mandel', 'Mandorla'),
};

/** Dutch, for the note the studio reads with a booking. */
export const LENGTH_NL: Record<NailLength, string> = { short: 'kort', medium: 'medium', long: 'lang' };
export const SHAPE_NL: Record<NailShape, string> = { square: 'vierkant', round: 'rond', oval: 'ovaal', almond: 'amandel' };

/** The note's parts for a length and shape: "Lengte: kort", "Vorm: amandel". */
export const nailNote = (length?: NailLength | null, shape?: NailShape | null): string[] => [
  ...(length ? [`Lengte: ${LENGTH_NL[length]}`] : []),
  ...(shape ? [`Vorm: ${SHAPE_NL[shape]}`] : []),
];
