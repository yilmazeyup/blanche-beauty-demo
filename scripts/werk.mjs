// The portfolio page ("Ons werk", site/website/werk/): every photo Hawin shared (her Drive, 3 and 8 Dec 2026; the
// clients signed a consent form) and her clips, in one order chosen by eye. Makes two WebP sizes of each photo
// (640 and 1280 px wide, metadata stripped, so no location from the phone) in site/website/img/werk/ and writes the
// list to site/website/data/werk.json. The clips themselves (site/website/video/werk/) come from scripts/studiofilm.py.
//
// Sources stay outside git: marketing/bronnen/hawin-drive-2026-12-03/ and hawin-drive-2026-12-08/.
// Usage: node scripts/werk.mjs   (needs ImageMagick 7 with WebP and HEIC)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = ['hawin-drive-2026-12-03/nails', 'hawin-drive-2026-12-03/lashes', 'hawin-drive-2026-12-08/website'].map((d) => join(ROOT, 'marketing/bronnen', d));
const IMG = join(ROOT, 'site/website/img/werk');
const SIZES = [640, 1280];

/** The first file whose name starts with this stem, in the order of SRC (the same photo is in more than one folder). */
const find = (stem) => {
  for (const d of SRC) {
    const f = readdirSync(d).find((n) => n.toLowerCase().startsWith(stem.toLowerCase()) && /\.(jpe?g|png|heic)$/i.test(n));
    if (f) return join(d, f);
  }
  throw new Error(`no photo ${stem}`);
};

// [kind, source stem or clip name, category, look id or what it shows]. Categories: nails, feet, lashes, brows.
// "what" for photos without a look: biab, art, french, lashes, brows, feet, studio.
const P = 'photo';
const V = 'video';
const ORDER = [
  [P, '112703A5', 'nails', 'look-red'],
  [P, 'ec160ace', 'nails', 'look-golden-drops'],
  [V, 'lamp', 'nails', 'studio'],
  [P, 'IMG_5217', 'nails', 'look-classic-french'],
  [P, 'IMG_0178', 'brows', 'brows'],
  [P, 'C2004D1C', 'nails', 'biab'],
  [P, 'IMG_0901', 'nails', 'look-petrol-swirl'],
  [P, 'IMG_2557', 'nails', 'look-cherry-mint'],
  [P, 'IMG_2574', 'nails', 'look-red-polka'],
  [P, 'IMG_3665', 'lashes', 'lashes'],
  [P, 'IMG_4431', 'nails', 'look-peony'],
  [V, 'cherry', 'nails', 'look-cherry-french'],
  [P, 'IMG_1983', 'nails', 'look-colour-pop-french'],
  [P, 'IMG_2479', 'nails', 'look-red-ribbon'],
  [P, 'IMG_8891', 'nails', 'look-ballet-pink'],
  [V, 'face', 'brows', 'brows'],
  [P, 'IMG_1075', 'nails', 'look-sparkle'],
  [P, 'IMG_1117', 'nails', 'look-cherry-french'],
  [P, 'IMG_2615', 'nails', 'look-chrome-drops'],
  [P, 'IMG_1823', 'nails', 'look-butter-french'],
  [V, 'colorpop', 'nails', 'look-colour-pop-french'],
  [P, 'IMG_2560', 'nails', 'look-cherry-mint'],
  [P, 'IMG_1094', 'nails', 'look-molten-chrome'],
  [P, 'IMG_8611', 'nails', 'look-little-heart'],
  [P, 'IMG_0356', 'nails', 'look-lucky-stars'],
  [P, 'IMG_1782', 'lashes', 'lashes'],
  [P, 'IMG_4557', 'nails', 'look-laguna'],
  [V, 'classic', 'nails', 'look-classic-french'],
  [P, 'IMG_2472', 'nails', 'look-pink-lemonade'],
  [P, 'IMG_1014', 'nails', 'look-blue-aura'],
  [V, 'truered', 'nails', 'look-red'],
  [P, 'IMG_0863', 'nails', 'look-graffiti-pastel'],
  [P, 'IMG_1099', 'nails', 'look-cat-club'],
  [V, 'molten', 'nails', 'look-molten-chrome'],
  [P, 'IMG_8323', 'nails', 'look-cafe-latte'],
  [P, 'IMG_2124', 'nails', 'look-domino-dots'],
  [P, 'IMG_2141', 'nails', 'look-strawberry-dots'],
  [P, 'IMG_3510', 'feet', 'feet'],
  [P, 'IMG_1115', 'nails', 'look-pastel-waves'],
  [V, 'sparkle', 'nails', 'look-sparkle'],
  [P, 'IMG_1102', 'nails', 'look-lilac-haze'],
  [P, 'IMG_1130', 'nails', 'look-fine-line'],
  [P, 'IMG_2094', 'nails', 'look-flower-market'],
  [P, 'IMG_1119', 'nails', 'look-cherry-stars'],
  [V, 'strawberry', 'nails', 'look-strawberry-dots'],
  [P, 'IMG_1116', 'nails', 'look-tiny-charms'],
  [P, 'IMG_5664', 'nails', 'biab'],
  [P, 'IMG_1040', 'nails', 'look-sparkle'],
  [P, 'IMG_2104', 'nails', 'art'],
  [V, 'graffiti', 'nails', 'look-graffiti-pastel'],
  [P, 'IMG_0320', 'nails', 'art'],
  [P, 'IMG_2402', 'nails', 'art'],
  [P, 'IMG_9033', 'nails', 'biab'],
  [P, 'IMG_2614', 'nails', 'look-chrome-drops'],
  [V, 'milky', 'nails', 'biab'],
  [P, 'IMG_1098', 'nails', 'look-cat-club'],
  [P, 'IMG_0867', 'nails', 'look-graffiti-pastel'],
  [P, 'IMG_2549', 'nails', 'art'],
  [P, 'IMG_1495', 'nails', 'french'],
  [V, 'sparkle-2', 'nails', 'look-sparkle'],
  [P, 'IMG_3134', 'nails', 'biab'],
  [P, 'IMG_2039', 'nails', 'art'],
  [P, 'IMG_1135', 'nails', 'art'],
  [P, 'IMG_0288', 'nails', 'french'],
  [P, 'IMG_2125', 'nails', 'look-domino-dots'],
  [P, 'IMG_2146', 'nails', 'look-strawberry-dots'],
  [P, 'IMG_1042', 'nails', 'look-sparkle'],
  [P, 'IMG_1131', 'nails', 'look-fine-line'],
  [P, 'IMG_2107', 'nails', 'art'],
  [P, 'IMG_2474', 'nails', 'look-pink-lemonade'],
  [P, 'IMG_1101', 'nails', 'look-cat-club'],
  [P, 'IMG_8610', 'nails', 'look-little-heart'],
  [P, 'IMG_1043', 'nails', 'look-sparkle'],
  [P, 'IMG_1046', 'nails', 'look-sparkle'],
  [P, 'IMG_4432', 'nails', 'look-peony'],
  [P, 'IMG_1076', 'nails', 'look-sparkle'],
  [P, 'IMG_2408', 'nails', 'biab'],
];

mkdirSync(IMG, { recursive: true });
const items = [];
for (const [kind, key, cat, about] of ORDER) {
  const look = about.startsWith('look-') ? about : undefined;
  const what = look ? undefined : about;
  if (kind === V) {
    if (!existsSync(join(ROOT, 'site/website/video/werk', `${key}.mp4`))) throw new Error(`run scripts/studiofilm.py first: no clip ${key}`);
    items.push({ id: `clip-${key}`, kind, cat, look, what, src: `video/werk/${key}`, w: 480, h: 600 });
    continue;
  }
  const file = find(key);
  const id = basename(file, extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 12).replace(/-$/, '');
  let w = 0;
  let h = 0;
  for (const size of SIZES) {
    const out = join(IMG, `${id}-${size}.webp`);
    if (!existsSync(out)) execFileSync('magick', [file, '-auto-orient', '-strip', '-resize', `${size}x>`, '-quality', size > 700 ? '74' : '76', '-define', 'webp:method=6', out]);
    if (size === SIZES[0]) [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', out]).toString().split(' ').map(Number);
  }
  items.push({ id, kind, cat, look, what, src: `img/werk/${id}`, w, h });
}
writeFileSync(join(ROOT, 'site/website/data/werk.json'), `${JSON.stringify({ sizes: SIZES, items }, null, 1)}\n`);
console.log(`${items.filter((i) => i.kind === P).length} photos and ${items.filter((i) => i.kind === V).length} clips`);
