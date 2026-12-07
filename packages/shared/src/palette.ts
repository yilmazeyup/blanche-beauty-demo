/**
 * Blanche's colours: the logo's black ink on white, and a polish shade per craft. `ink` carries white text,
 * `soft` is the wash behind it, `on` is the text colour that reads on `ink`.
 */
export const SHADES = {
  cherry: { ink: '#D81E47', soft: '#FFE3EA', on: '#FFFFFF' },
  lilac: { ink: '#6F4FE8', soft: '#ECE6FF', on: '#FFFFFF' },
  honey: { ink: '#B86E0F', soft: '#FFF0C9', on: '#FFFFFF' },
} as const;

export const BLANCHE_INK = '#141114';
export const BLANCHE_PAPER = '#FFFFFF';

/**
 * Hawin's own gel colours (her "Color palet", 6 Dec 2026): HEYLOVE colours she orders at NAILSMADE, in her families. The hex
 * is the colour of the maker's own product photo (bottle and swatch on nailsmade.store, measured 7 Dec 2026), the finish
 * how it sits on a nail: the sheer tint bases, flow bases and builder gels milky when light, the rest gloss. `line` and
 * `code` are the product at NAILSMADE (Huidly orders it there). Swatches in the app's shade studio, on the website and on
 * clients' cards in the admin.
 */
export type PolishShade = {
  id: string;
  name: string;
  hex: string;
  finish: 'gloss' | 'milky' | 'chrome' | 'shimmer';
  family: 'pink' | 'nude' | 'brown' | 'red' | 'yellow' | 'green' | 'blue';
  /** HEYLOVE's product line: a tinted base, a builder gel in a bottle (Smart gel), a flow base or a gel polish. */
  line?: 'Tint base' | 'Smart gel' | 'Flow base' | 'Gel Polish';
  /** The article code at NAILSMADE. */
  code?: string;
};

/** Hawin's families, in her order. */
export const POLISH_FAMILIES: PolishShade['family'][] = ['pink', 'nude', 'brown', 'red', 'yellow', 'green', 'blue'];

export const POLISH: PolishShade[] = [
  { id: 'lipgloss', name: 'Lipgloss', hex: '#EED8DE', finish: 'milky', family: 'pink', line: 'Tint base', code: 'HL-TB15-021' },
  { id: 'hilton', name: 'Hilton', hex: '#F2CCDC', finish: 'milky', family: 'pink', line: 'Tint base', code: 'HL-TB15-024' },
  { id: 'blossom', name: 'Blossom', hex: '#D5C0BA', finish: 'milky', family: 'pink', line: 'Tint base', code: 'HL-TB15-051' },
  { id: 'clouds', name: 'Clouds', hex: '#F1DAE1', finish: 'milky', family: 'pink', line: 'Tint base', code: 'HL-TB15-023' },
  { id: 'lace', name: 'Lace', hex: '#ECDCE3', finish: 'milky', family: 'pink', line: 'Tint base', code: 'HL-TB15-022' },
  { id: 'peach', name: 'Peach', hex: '#ECDCDA', finish: 'milky', family: 'pink', line: 'Tint base', code: 'HL-TB15-005' },
  { id: 'flirt', name: 'Flirt', hex: '#F3C5CF', finish: 'milky', family: 'pink', line: 'Tint base', code: 'HL-TB15-006' },
  { id: 'bliss', name: 'Bliss', hex: '#F4DEE3', finish: 'milky', family: 'pink', line: 'Smart gel', code: 'HL-SG15-517' },
  { id: 'bloomy', name: 'Bloomy', hex: '#F6C2CF', finish: 'milky', family: 'pink', line: 'Smart gel', code: 'HL-SG15-521' },
  { id: 'vivamagenta', name: 'Viva Magenta', hex: '#CA4078', finish: 'gloss', family: 'pink', line: 'Gel Polish', code: 'HL-GP15-025' },
  { id: 'peony', name: 'Peony', hex: '#EAA4A6', finish: 'milky', family: 'pink', line: 'Tint base', code: 'HL-TB15-044' },
  { id: 'goji', name: 'Goji', hex: '#CA8E8A', finish: 'gloss', family: 'pink', line: 'Tint base', code: 'HL-TB15-049' },
  { id: 'nude', name: 'Nude', hex: '#DCAFA4', finish: 'milky', family: 'nude', line: 'Tint base', code: 'HL-TB15-008' },
  { id: 'russet', name: 'Russet', hex: '#D6B2B3', finish: 'milky', family: 'nude', line: 'Tint base', code: 'HL-TB15-007' },
  { id: 'bride', name: 'Bride', hex: '#E6E4E2', finish: 'milky', family: 'nude', line: 'Tint base', code: 'HL-TB30-001' },
  { id: 'sunburnt', name: 'Sunburnt', hex: '#CDA8A0', finish: 'gloss', family: 'nude', line: 'Smart gel', code: 'HL-SG15-518' },
  { id: 'sand', name: 'Sand', hex: '#DED3CC', finish: 'milky', family: 'nude', line: 'Tint base', code: 'HL-TB15-057' },
  { id: 'musthave', name: 'Musthave', hex: '#D1A097', finish: 'gloss', family: 'nude', line: 'Flow base', code: 'HL-FB15-005' },
  { id: 'rizz', name: 'Rizz', hex: '#DABCB6', finish: 'milky', family: 'nude', line: 'Flow base', code: 'HL-FB15-006' },
  { id: 'balanced', name: 'Balanced', hex: '#E4CBCF', finish: 'milky', family: 'nude', line: 'Smart gel', code: 'HL-SG15-519' },
  { id: 'womanly', name: 'Womanly', hex: '#CF8D96', finish: 'gloss', family: 'nude', line: 'Smart gel', code: 'HL-SG15-508' },
  { id: 'coyote', name: 'Coyote', hex: '#B6A09A', finish: 'gloss', family: 'brown', line: 'Tint base', code: 'HL-TB15-066' },
  { id: 'teddy', name: 'Teddy', hex: '#BC8E78', finish: 'gloss', family: 'brown', line: 'Tint base', code: 'HL-TB15-027' },
  { id: 'macadamia', name: 'Macadamia', hex: '#8A7064', finish: 'gloss', family: 'brown', line: 'Tint base', code: 'HL-TB15-026' },
  { id: 'canyon', name: 'Canyon', hex: '#9B7A78', finish: 'gloss', family: 'brown', line: 'Tint base', code: 'HL-TB15-069' },
  { id: 'desert', name: 'Desert', hex: '#7E6962', finish: 'gloss', family: 'brown', line: 'Tint base', code: 'HL-TB15-067' },
  { id: 'tiramisu', name: 'Tiramisu', hex: '#614A45', finish: 'gloss', family: 'brown', line: 'Gel Polish', code: 'HL-GP15-062' },
  { id: 'flannel', name: 'Flannel', hex: '#8A263B', finish: 'gloss', family: 'red', line: 'Tint base', code: 'HL-TB15-075' },
  { id: 'glam', name: 'Glam', hex: '#A81E3C', finish: 'gloss', family: 'red', line: 'Tint base', code: 'HL-TB15-076' },
  { id: 'wine', name: 'Wine', hex: '#602F37', finish: 'gloss', family: 'red', line: 'Tint base', code: 'HL-TB15-037' },
  { id: 'redwood', name: 'Redwood', hex: '#5A2E33', finish: 'gloss', family: 'red', line: 'Tint base', code: 'HL-TB15-035' },
  { id: 'truered', name: 'True Red', hex: '#9F3335', finish: 'gloss', family: 'red', line: 'Tint base', code: 'HL-TB15-034' },
  { id: 'fire', name: 'Fire', hex: '#B52A03', finish: 'gloss', family: 'red', line: 'Tint base', code: 'HL-TB15-033' },
  { id: 'tomato', name: 'Tomato', hex: '#BE5644', finish: 'gloss', family: 'red', line: 'Tint base', code: 'HL-TB15-036' },
  { id: 'gelato', name: 'Gelato', hex: '#ECE4C4', finish: 'gloss', family: 'yellow', line: 'Gel Polish', code: 'HL-GP15-104' },
  { id: 'ginger', name: 'Ginger', hex: '#E9DFA6', finish: 'milky', family: 'yellow', line: 'Tint base', code: 'HL-TB15-015' },
  { id: 'leaf', name: 'Leaf', hex: '#4A625C', finish: 'gloss', family: 'green', line: 'Tint base', code: 'HL-TB15-053' },
  { id: 'guacamole', name: 'Guacamole', hex: '#B4CA92', finish: 'gloss', family: 'green', line: 'Tint base', code: 'HL-TB15-017' },
  { id: 'dorblu', name: 'Dorblu', hex: '#B6CDEF', finish: 'milky', family: 'blue', line: 'Tint base', code: 'HL-TB15-012' },
  { id: 'funky', name: 'Funky', hex: '#48447E', finish: 'gloss', family: 'blue', line: 'Tint base', code: 'HL-TB15-071' },
];

/** The demo colours before Hawin's own (until 7 Dec 2026), as her nearest one: older requests and looks keep a colour. */
const EARLIER: Record<string, string> = {
  milk: 'bride',
  ballet: 'bliss',
  latte: 'teddy',
  mocha: 'macadamia',
  cherry: 'wine',
  tomato: 'tomato',
  bubble: 'bloomy',
  butter: 'gelato',
  lilac: 'lace',
  pistachio: 'guacamole',
  sky: 'dorblu',
  cobalt: 'funky',
  espresso: 'tiramisu',
  noir: 'redwood',
  glazed: 'bride',
  silver: 'bride',
  rosegold: 'nude',
};

export const polishById = (id: string): PolishShade => POLISH.find((p) => p.id === (EARLIER[id] ?? id)) ?? POLISH.find((p) => p.id === 'truered') ?? POLISH[0];
