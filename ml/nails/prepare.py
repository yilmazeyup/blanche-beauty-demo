"""Builds the training cache from the nail datasets in data/: one patch per nail, plus fixed crops for measuring.

  python ml/nails/prepare.py [--data ml/nails/data] [--out ml/nails/cache] [--test vpapenko]

Each folder in data/ is one dataset, in any layout common.read_dataset reads.
- Images are taken once. Exact and near-duplicates are dropped, including mirrored and turned copies.
- Review lists in a dataset's folder (see review.py), one entry per line, a photo ('00012') or one outline of it
  ('00012:3'): exclude.txt leaves them out; wrong.txt says they are not nails.
- Each nail becomes a 256 × 256 patch around it, wide enough for every crop the training draws (train.py), with its
  outline in patch coordinates.
- "No nail here" examples go to negatives/: the outlines in wrong.txt (what the automatic labelling took for a nail:
  a bottle cap, a button, an eye). With --spots, also spots on the training photos of the --background datasets,
  whose nails are all drawn (finger skin, cuticles, the gaps between fingers); off by default, as they made round 2
  pass over nails a little off the middle of the crop.
- Val and test also get the fixed crop used for measuring (common.standard_crop).
- Splits: of the datasets named in --test, a share of the images (--test-share, by a hash of their name) is the test
  set, the next 16 % validate and the rest trains. Of the other datasets, about 8 % of the images validate, and 25 % of
  the photos on which nothing outlined is a nail.
"""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

import cv2
import numpy as np

from common import MIN_NAIL, SIZE, hashes, listed, nail_frame, read_dataset, read_list, standard_crop

PATCH = 256
REACH = 2.5  # the patch spans REACH × the nail's length on each side of its centre
VAL_SHARE = 8  # percent
NOT_NAIL_VAL_SHARE = 25  # percent of the photos on which nothing outlined is a nail
NEAR = 3  # hashes this many bits apart or closer are the same picture


class Seen:
    """Hashes of the images kept so far; finds near-duplicates by splitting each hash into four 16-bit parts (two hashes
    at most 3 bits apart share at least one part exactly)."""

    def __init__(self):
        self.buckets = {}

    def known(self, hs):
        for h in hs:
            for part in range(4):
                for other in self.buckets.get((part, (h >> (16 * part)) & 0xFFFF), ()):
                    if bin(h ^ other).count('1') <= NEAR:
                        return True
        return False

    def add(self, h):
        for part in range(4):
            self.buckets.setdefault((part, (h >> (16 * part)) & 0xFFFF), []).append(h)


def patch_at(image, centre, length):
    """A PATCH × PATCH square around a point, axis-aligned, at the scale of a nail of this length, and its matrix."""
    side = max(length * 2 * REACH, 16)
    k = PATCH / side
    m = np.float32([[k, 0, PATCH / 2 - k * centre[0]], [0, k, PATCH / 2 - k * centre[1]]])
    patch = cv2.warpAffine(image, m, (PATCH, PATCH), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    return patch, m


def patch_of(image, poly):
    centre, _, length, _ = nail_frame(poly)
    return patch_at(image, centre, length)


def background_spots(image, polys, rng, count):
    """Spots at least 0.6 nail lengths from every nail: every other one close to the nails (finger skin, cuticles,
    the gaps between fingers), the rest anywhere on the photo. Each comes with the photo's median nail length, so its
    patch has the nails' scale."""
    h, w = image.shape[:2]
    length = float(np.median([nail_frame(p)[2] for p in polys]))
    nails = np.zeros((h, w), np.uint8)
    cv2.fillPoly(nails, [np.round(p).astype(np.int32) for p in polys], 1)
    dist = cv2.distanceTransform(1 - nails, cv2.DIST_L2, 5)
    margin = int(length * 0.5)
    inside = np.zeros((h, w), bool)
    inside[margin : h - margin, margin : w - margin] = True
    free = inside & (dist >= 0.6 * length)
    near = np.argwhere(free & (dist <= 2.5 * length))
    anywhere = np.argwhere(free)
    spots = []
    for n in range(count):
        pool = near if n % 2 == 0 and len(near) else anywhere
        if not len(pool):
            break
        y, x = pool[rng.integers(len(pool))]
        spots.append((np.float32([x, y]), length))
    return spots


def main():
    here = Path(__file__).parent
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', default=str(here / 'data'))
    ap.add_argument('--out', default=str(here / 'cache'))
    ap.add_argument('--test', nargs='*', default=['vpapenko'])
    ap.add_argument('--test-share', type=int, default=50, help='percent of a test dataset kept for testing')
    ap.add_argument('--background', nargs='*', default=['vpapenko'], help='datasets with every nail drawn')
    ap.add_argument('--spots', type=int, default=0,
                    help='background spots per training photo of those datasets (off: in round 2 they taught the model '
                         'to pass over nails a little off the middle of the crop)')
    args = ap.parse_args()
    data, out = Path(args.data), Path(args.out)
    shutil.rmtree(out / 'negatives', ignore_errors=True)
    for sub in ('patches', 'measure', 'negatives'):
        (out / sub).mkdir(parents=True, exist_ok=True)

    seen = Seen()
    rng = np.random.default_rng(11)
    items, negatives, stats = [], [], {}
    for ds in sorted(p for p in data.iterdir() if p.is_dir()):
        s = stats.setdefault(ds.name, {'images': 0, 'duplicates': 0, 'without_nails': 0, 'nails': 0, 'excluded': 0, 'wrong': 0, 'background': 0})
        exclude, wrong = read_list(ds / 'exclude.txt'), read_list(ds / 'wrong.txt')
        for file, polys in read_dataset(ds):
            if listed(exclude, file):
                s['excluded'] += 1
                continue
            image = cv2.imread(str(file))
            if image is None:
                continue
            usable = [(n, p) for n, p in enumerate(polys, 1) if len(p) >= 3 and nail_frame(p)[2] >= MIN_NAIL and not listed(exclude, file, n)]
            bad = [p for n, p in usable if listed(wrong, file, n)]
            polys = [p for n, p in usable if not listed(wrong, file, n)]
            if not polys and not bad:
                s['without_nails'] += 1
                continue
            hs = hashes(cv2.cvtColor(image, cv2.COLOR_BGR2GRAY))
            if seen.known(hs):
                s['duplicates'] += 1
                continue
            seen.add(hs[0])
            key = hashlib.sha1(f'{ds.name}/{file.relative_to(ds)}'.encode()).hexdigest()[:16]
            bucket = int(key, 16) % 100
            if ds.name in args.test:
                # the test share, then a validation share of the same hand-drawn kind, then training
                split = 'test' if bucket < args.test_share else ('val' if bucket < args.test_share + 2 * VAL_SHARE else 'train')
            elif polys:
                split = 'val' if bucket < VAL_SHARE else 'train'
            else:  # nothing on it is a nail: a larger share validates, so the false-nail rate means something
                split = 'val' if bucket < NOT_NAIL_VAL_SHARE else 'train'
            s['images'] += 1
            for n, poly in enumerate(polys):
                patch, m = patch_of(image, poly)
                name = f'{key}_{n}'
                cv2.imwrite(str(out / 'patches' / f'{name}.jpg'), patch, [cv2.IMWRITE_JPEG_QUALITY, 93])
                local = (poly @ m[:, :2].T + m[:, 2]).round(2).tolist()
                item = {'id': name, 'dataset': ds.name, 'split': split, 'poly': local}
                if split != 'train':
                    crop_img, crop_mask = standard_crop(image, polys, n)
                    cv2.imwrite(str(out / 'measure' / f'{name}.png'), crop_img)
                    cv2.imwrite(str(out / 'measure' / f'{name}_m.png'), crop_mask * 255)
                items.append(item)
                s['nails'] += 1
            for n, poly in enumerate(bad):
                patch, m = patch_of(image, poly)
                name = f'{key}_w{n}'
                cv2.imwrite(str(out / 'negatives' / f'{name}.jpg'), patch, [cv2.IMWRITE_JPEG_QUALITY, 93])
                if split != 'train':
                    cv2.imwrite(str(out / 'measure' / f'{name}.png'), standard_crop(image, [poly], 0)[0])
                negatives.append({'id': name, 'dataset': ds.name, 'split': split, 'poly': (poly @ m[:, :2].T + m[:, 2]).round(2).tolist()})
                s['wrong'] += 1
            if ds.name in args.background and split == 'train' and polys:
                for n, (centre, length) in enumerate(background_spots(image, polys, rng, args.spots)):
                    name = f'{key}_b{n}'
                    cv2.imwrite(str(out / 'negatives' / f'{name}.jpg'), patch_at(image, centre, length)[0], [cv2.IMWRITE_JPEG_QUALITY, 93])
                    negatives.append({'id': name, 'dataset': ds.name, 'split': 'train', 'poly': None})
                    s['background'] += 1
        print(f"{ds.name}: {s['images']} images, {s['nails']} nails, {s['wrong']} wrong outlines, {s['background']} background spots "
              f"({s['excluded']} excluded, {s['duplicates']} duplicates and {s['without_nails']} without nails left out)")

    counts = {k: sum(1 for i in items if i['split'] == k) for k in ('train', 'val', 'test')}
    counts['not_nails'] = {k: sum(1 for i in negatives if i['split'] == k) for k in ('train', 'val', 'test')}
    (out / 'index.json').write_text(json.dumps({'size': SIZE, 'patch': PATCH, 'reach': REACH, 'items': items, 'negatives': negatives}))
    (out / 'stats.json').write_text(json.dumps({'datasets': stats, 'nails': counts}, indent=2))
    print(f"nails: {counts['train']} train, {counts['val']} val, {counts['test']} test · not nails: {counts['not_nails']} → {out}")


if __name__ == '__main__':
    main()
