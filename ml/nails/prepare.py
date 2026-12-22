"""Builds the training cache from the nail datasets in data/: one patch per nail, plus fixed crops for measuring.

  python ml/nails/prepare.py [--data ml/nails/data] [--out ml/nails/cache] [--test vpapenko]

Each folder in data/ is one dataset, in any layout common.read_dataset reads.
- Images are taken once. Exact and near-duplicates are dropped, including mirrored and turned copies.
- Review lists in a dataset's folder (see review.py), one entry per line, a photo ('00012') or one outline of it
  ('00012:3'): exclude.txt leaves them out; wrong.txt says they are not nails.
- Each nail becomes a 256 × 256 patch around it, wide enough for every crop the training draws (train.py), with its
  outline in patch coordinates.
- "No nail here" examples go to negatives/: the outlines in wrong.txt (what the automatic labelling took for a nail:
  a bottle cap, a button, an eye), except those right next to a nail of the same photo, whose crop would hold that
  nail near its middle and teach the model to pass over it. With --spots, also spots on the training photos of the --background datasets,
  whose nails are all drawn (finger skin, cuticles, the gaps between fingers); off by default, as they made round 2
  pass over nails a little off the middle of the crop.
- The live page's own crops: where MediaPipe finds the hand on a photo, each finger gets the crop the site would take
  (js/live-nails.js roiOf: from MediaPipe's points, so a little off the nail and not quite its size, the way it is on
  the page), stored with the drawn nail nearest its middle. Training draws half of its crops from these (train.py).
- Val and test also get the fixed crop used for measuring (common.standard_crop), and the site's crop where there is
  one (*_rt.png), for measuring the way the page sees nails.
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

from common import MIN_NAIL, SIZE, crop, crop_matrix, hashes, listed, nail_frame, read_dataset, read_list, standard_crop

PATCH = 256
REACH = 2.5  # the patch spans REACH × the nail's length on each side of its centre
VAL_SHARE = 8  # percent
NOT_NAIL_VAL_SHARE = 25  # percent of the photos on which nothing outlined is a nail
NEAR = 3  # hashes this many bits apart or closer are the same picture
CLOSE = 1.2  # a wrong outline whose centre is within CLOSE × the larger length of a nail's centre is not used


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


def landmarker():
    from mediapipe.tasks.python import BaseOptions, vision

    from autolabel import SITE

    return vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(SITE / 'vendor' / 'mediapipe' / 'hand_landmarker.task')),
        running_mode=vision.RunningMode.IMAGE, num_hands=2, min_hand_detection_confidence=0.4))


def site_crops(image, polys, marks):
    """The crops the live page would take on this photo: MediaPipe's points, each finger's nail guessed the site's way
    (autolabel.guesses), and roiOf(): centred half a nail past the cuticle, 2.2 nail lengths wide, turned along the
    finger. Each goes to the drawn nail nearest its middle, when one lies within 0.6 nail lengths: a list of
    (nail index, centre, angle, side)."""
    from autolabel import guesses, hands_in

    frames = [nail_frame(p) for p in polys]
    rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    out = []
    for pts, label, score in hands_in(rgb, marks):
        for g in guesses(pts, label, score, palm=True):
            natural = float(g['length'])
            centre = np.float32(g['cuticle'] + g['axis'] * natural / 2)
            near = [(float(np.hypot(*(c - centre))), n) for n, (c, _, length, _) in enumerate(frames)
                    if np.hypot(*(c - centre)) < 0.6 * max(natural, length)]
            if near:
                out.append((min(near)[1], centre, float(np.arctan2(g['axis'][1], g['axis'][0])), 2.2 * natural))
    return out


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
    ap.add_argument('--no-site-crops', action='store_true', help="skip MediaPipe and the live page's own crops")
    ap.add_argument('--skip', nargs='*', default=[], help='datasets in data/ to leave out (e.g. stock-auto: Pexels forbids ML)')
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
    marks = None if args.no_site_crops else landmarker()
    with_views = 0
    items, negatives, stats = [], [], {}
    for ds in sorted(p for p in data.iterdir() if p.is_dir() and p.name not in args.skip):
        s = stats.setdefault(ds.name, {'images': 0, 'duplicates': 0, 'without_nails': 0, 'nails': 0, 'excluded': 0, 'wrong': 0,
                                       'wrong_by_a_nail': 0, 'background': 0})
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
            views = site_crops(image, polys, marks) if marks is not None and polys else []
            for n, poly in enumerate(polys):
                patch, m = patch_of(image, poly)
                name = f'{key}_{n}'
                cv2.imwrite(str(out / 'patches' / f'{name}.jpg'), patch, [cv2.IMWRITE_JPEG_QUALITY, 93])
                local = (poly @ m[:, :2].T + m[:, 2]).round(2).tolist()
                item = {'id': name, 'dataset': ds.name, 'split': split, 'poly': local}
                own = [(c, a, side) for k, c, a, side in views if k == n]
                if own:
                    # in patch pixels: the patch is the photo moved and scaled, not turned
                    item['views'] = [[*(m[:, :2] @ c + m[:, 2]).round(2).tolist(), round(a, 4), round(side * float(m[0, 0]), 2)] for c, a, side in own]
                    with_views += 1
                if split != 'train':
                    crop_img, crop_mask = standard_crop(image, polys, n)
                    cv2.imwrite(str(out / 'measure' / f'{name}.png'), crop_img)
                    cv2.imwrite(str(out / 'measure' / f'{name}_m.png'), crop_mask * 255)
                    if own:
                        c, a, side = own[0]
                        rt_img, rt_mask = crop(image, polys, n, crop_matrix(c, a, side))
                        cv2.imwrite(str(out / 'measure' / f'{name}_rt.png'), rt_img)
                        cv2.imwrite(str(out / 'measure' / f'{name}_rt_m.png'), rt_mask * 255)
                items.append(item)
                s['nails'] += 1
            frames = [nail_frame(p) for p in polys]
            for n, poly in enumerate(bad):
                c, _, length, _ = nail_frame(poly)
                if any(np.hypot(*(f[0] - c)) < CLOSE * max(length, f[2]) for f in frames):
                    s['wrong_by_a_nail'] += 1
                    continue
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
        print(f"{ds.name}: {s['images']} images, {s['nails']} nails, {s['wrong']} wrong outlines "
              f"({s['wrong_by_a_nail']} more next to a nail, not used), {s['background']} background spots "
              f"({s['excluded']} excluded, {s['duplicates']} duplicates and {s['without_nails']} without nails left out)")

    counts = {k: sum(1 for i in items if i['split'] == k) for k in ('train', 'val', 'test')}
    counts['not_nails'] = {k: sum(1 for i in negatives if i['split'] == k) for k in ('train', 'val', 'test')}
    (out / 'index.json').write_text(json.dumps({'size': SIZE, 'patch': PATCH, 'reach': REACH, 'items': items, 'negatives': negatives}))
    (out / 'stats.json').write_text(json.dumps({'datasets': stats, 'nails': counts}, indent=2))
    counts['with_site_crops'] = with_views
    print(f"nails: {counts['train']} train, {counts['val']} val, {counts['test']} test · not nails: {counts['not_nails']} · "
          f"{with_views} nails with the site's own crop → {out}")


if __name__ == '__main__':
    main()
