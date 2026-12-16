/**
 * Photos of Blanche's work, studio and products. The files live in each app (Metro needs static requires);
 * this list keeps the keys the same everywhere. Sources: apps/app/assets/photos/CREDITS.md.
 */
export const BLANCHE_PHOTOS = [
  // The studio's own work: from Hawin's own photos (Drive, 3 Dec 2026; the clients signed a consent form) and from its
  // Instagram (@blanche.nl) and booking site.
  'nails-nude',
  'nails-red',
  'nails-color',
  'nails-peony',
  'nails-sparkle',
  'nails-milky',
  'nails-pink',
  'nails-chrome',
  'nails-molten',
  'nails-french',
  'nails-art',
  'nails-blue',
  'nails-domino',
  'nails-strawberry',
  'nails-cat',
  'nails-mauve',
  'nails-pastel',
  'nails-work',
  'nails-manicure',
  'nails-toes',
  'nails-petrol',
  'nails-colorpop',
  'nails-golden',
  'nails-cherrymint',
  'nails-redpolka',
  // More of her sets from the same Drive folders, as looks since 8 Dec 2026.
  'nails-ribbon',
  'nails-butter',
  'nails-ballet',
  'nails-latte',
  'nails-lemonade',
  'nails-stars',
  'nails-graffiti',
  'nails-fineline',
  'nails-flowers',
  'nails-cherrystars',
  'nails-charms',
  'lashes-lift',
  'lashes-up',
  'brows-lami',
  'brows-map',
  'brows-serum',
  // Free stock photos (Unsplash, Pexels), until the studio has its own: the shade studio's hand (its nails are traced),
  // the colour wall and the aftercare products.
  'nails-hand',
  'polish-wall',
  'product-serum',
  'product-cream',
] as const;

export type BlanchePhoto = (typeof BLANCHE_PHOTOS)[number];
