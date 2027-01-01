// What people look for and Blanche offers ("BIAB nagels Nijmegen", "korean lash lift Nijmegen"): each has a page of its
// own, /behandelingen/<slug>/, with every treatment of the menu that belongs to it (since 1 Jan 2027; until then each
// treatment was /behandeling/?id=…, and those links still lead here). The names are here, for the links on every page
// and for the folders scripts/service-pages.mjs makes; the texts are in pages/service-texts.js.
//   covers   the treatments on the page, the main one first: a treatment of the menu belongs to one page
//   photo    the picture at the top, when it is not the main treatment's own (img/<key>.webp)
//   second   another picture of the studio's own work, next to the text, where there is one
//   visit    the page shows how a visit goes and the aftercare of its craft (data/content.json): only where they fit
//   also     the pages it leads on to at the end
const t = (nl, en, ar, fr, de, it) => ({ nl, en, ar, fr, de, it });

export const SERVICES = [
  {
    slug: 'biab-nagels',
    covers: ['biab-nude'],
    name: t('BIAB nagels', 'BIAB nails', 'أظافر BIAB', 'Ongles BIAB', 'BIAB-Nägel', 'Unghie BIAB'),
    second: 'werk/img-9033-640',
    visit: true,
    also: ['nail-art', 'biab-teennagels', 'korean-lash-lift', 'brow-lamination'],
  },
  {
    slug: 'nail-art',
    covers: ['biab-art-1', 'biab-art-2', 'biab-art-3'],
    name: t('Nail art', 'Nail art', 'رسم الأظافر', 'Nail art', 'Nail Art', 'Nail art'),
    photo: 'nails-chrome',
    second: 'nails-cherrymint',
    visit: true,
    also: ['biab-nagels', 'biab-teennagels', 'korean-lash-lift', 'brow-lamination'],
  },
  {
    slug: 'manicure',
    covers: ['manicure'],
    name: t('Manicure', 'Manicure', 'مانيكير', 'Manucure', 'Maniküre', 'Manicure'),
    also: ['biab-nagels', 'nail-art', 'biab-teennagels', 'wimpers-verven'],
  },
  {
    slug: 'biab-teennagels',
    covers: ['toes-nude', 'toes-french'],
    name: t('BIAB teennagels', 'BIAB toenails', 'BIAB لأظافر القدمين', 'BIAB orteils', 'BIAB Fußnägel', 'BIAB piedi'),
    also: ['biab-nagels', 'nail-art', 'manicure', 'korean-lash-lift'],
  },
  {
    slug: 'biab-verwijderen',
    covers: ['biab-removal'],
    name: t('BIAB verwijderen', 'BIAB removal', 'إزالة BIAB', 'Retrait du BIAB', 'BIAB entfernen', 'Rimozione BIAB'),
    also: ['biab-nagels', 'nail-art', 'manicure', 'biab-teennagels'],
  },
  {
    slug: 'korean-lash-lift',
    covers: ['lash-lift', 'lash-lift-tint'],
    name: t('Korean lash lift', 'Korean lash lift', 'Korean lash lift', 'Korean lash lift', 'Korean Lash Lift', 'Korean lash lift'),
    second: 'lashes-up',
    visit: true,
    also: ['wimpers-verven', 'brow-lamination', 'wenkbrauwen-epileren', 'biab-nagels'],
  },
  {
    slug: 'wimpers-verven',
    covers: ['lash-tint'],
    name: t('Wimpers verven', 'Lash tint', 'صبغ الرموش', 'Teinture des cils', 'Wimpern färben', 'Tinta ciglia'),
    also: ['korean-lash-lift', 'brow-lamination', 'wenkbrauwen-epileren', 'biab-nagels'],
  },
  {
    slug: 'brow-lamination',
    covers: ['brow-lamination', 'brow-lamination-tint'],
    name: t('Brow lamination', 'Brow lamination', 'Brow lamination', 'Brow lamination', 'Brow Lamination', 'Brow lamination'),
    second: 'brows-map',
    visit: true,
    also: ['wenkbrauwen-epileren', 'korean-lash-lift', 'wimpers-verven', 'biab-nagels'],
  },
  {
    slug: 'wenkbrauwen-epileren',
    covers: ['brow-shape'],
    name: t('Wenkbrauwen epileren', 'Brow shaping', 'Brow shaping', 'Brow shaping', 'Brow Shaping', 'Brow shaping'),
    also: ['brow-lamination', 'korean-lash-lift', 'wimpers-verven', 'biab-nagels'],
  },
];

/** Treatments of the menu before 8 Dec 2026 that old links may still name, and what took their place. */
export const REPLACED = { 'biab-color': 'biab-art-2', 'brow-lash-combo': 'brow-lamination' };

export const serviceOf = (id) => SERVICES.find((s) => s.covers.includes(id)) ?? null;

/** Where a treatment is on the site, from its root: its service's page, at its own line when it is not the main one. */
export function pathOf(id) {
  const s = serviceOf(id);
  if (!s) return `behandeling/?id=${id}`;
  return `behandelingen/${s.slug}/${s.covers[0] === id ? '' : `#${id}`}`;
}
