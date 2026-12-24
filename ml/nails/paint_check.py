"""How the live page's coat sits and looks on the held-out photos, against their hand-checked nail outlines.

  node ml/nails/paint_render.mjs <coat dir> /website/js/live-nails.js "#A81E3C" gloss round /_site/livetest/phone/*.jpg
  python ml/nails/paint_check.py <coat dir> [--set phone|vp] → JSON on stdout

Per photo: the original, the coat layer (RGBA PNG from render.mjs) and the outlines (phone set: ids 1… and 255 to leave
out; vpapenko: white nails). Per outlined nail that is painted (over 30 % of it under the coat):
- cover: share of the nail (eroded by e = 2 % of its length, at least 1 px) under the coat (alpha ≥ 0.5)
- rim: share of its edge band (e … 4e inside the outline) under the coat: a halo of the old nail shows as a low rim
- bleed: coat (alpha ≥ 0.5) on the skin beyond the outline dilated by e, as a share of the nail's area
- leak: how much of the old nail's pattern (fine and middle detail: cracks, glitter, the white free edge's border,
  ridges) still shows in the coat: correlation of the detail (luminance minus its blur at 0.12 × length) of the original
  and of the painted photo, on the inner nail without its glints. 0 hides it all, 1 copies it.
- glint: share of the original's glints (luminance over 2.2 × its blur; a white free edge is about 1.3 to 2 ×) that
  stay bright on the coat (over 1.25 ×).
- grain: the coat's fine noise (luminance minus a 1 px blur, inner nail, no glints) against the skin's around it, as a
  ratio: 1 matches the photo, low is too clean (looks pasted on).
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

import cv2
import numpy as np

NAILS = Path(__file__).parent
LIN = ((np.arange(256) / 255.0 + 0.055) / 1.055) ** 2.4
LIN[:11] = np.arange(11) / 255.0 / 12.92


def luminance(bgr):
    lin = LIN[bgr]
    return 0.0722 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.2126 * lin[..., 2]


def blur_in(values, mask, sigma):
    """Normalised Gaussian blur of values over mask."""
    m = mask.astype(np.float32)
    num = cv2.GaussianBlur(values.astype(np.float32) * m, (0, 0), sigma)
    den = cv2.GaussianBlur(m, (0, 0), sigma)
    return num / np.maximum(den, 1e-6)


def nails_of(set_name, name, shape):
    """[(mask, ignore)] for each outlined nail."""
    if set_name == 'phone':
        m = cv2.imread(str(NAILS / 'testsets' / 'phone' / 'masks' / f'{name}.png'), cv2.IMREAD_GRAYSCALE)
        ignore = m == 255
        return [(m == i, ignore) for i in np.unique(m) if 0 < i < 255], ignore
    labels = NAILS / 'data' / 'vpapenko' / 'labels'
    f = next(p for p in labels.iterdir() if p.stem == name)
    m = cv2.imread(str(f), cv2.IMREAD_GRAYSCALE) > 127
    n, lab = cv2.connectedComponents(m.astype(np.uint8))
    none = np.zeros(m.shape, bool)
    return [(lab == i, none) for i in range(1, n)], none


def original(set_name, name):
    if set_name == 'phone':
        return cv2.imread(str(NAILS / 'testsets' / 'phone' / 'images' / f'{name}.jpg'))
    return cv2.imread(str(next(p for p in (NAILS / 'data' / 'vpapenko' / 'images').iterdir() if p.stem == name)))


def measure(coat_dir, set_name):
    rows = []
    for coat_file in sorted(Path(coat_dir).glob('*.png')):
        name = coat_file.stem
        try:
            bgr = original(set_name, name)
        except StopIteration:
            continue
        if bgr is None:
            continue
        coat = cv2.imread(str(coat_file), cv2.IMREAD_UNCHANGED)
        if coat is None or coat.shape[:2] != bgr.shape[:2]:
            print('size mismatch', name, None if coat is None else coat.shape, bgr.shape, file=sys.stderr)
            continue
        alpha = coat[..., 3].astype(np.float32) / 255
        comp = (coat[..., :3].astype(np.float32) * alpha[..., None] + bgr.astype(np.float32) * (1 - alpha[..., None]))
        comp = np.clip(np.round(comp), 0, 255).astype(np.uint8)
        L0, L1 = luminance(bgr), luminance(comp)
        nails, ignore = nails_of(set_name, name, bgr.shape)
        every = np.zeros(bgr.shape[:2], bool)
        for m, _ in nails:
            every |= m
        for m, _ in nails:
            area = int(m.sum())
            if area < 30:
                continue
            ys, xs = np.nonzero(m)
            length = float(max(np.ptp(xs), np.ptp(ys)) + 1)
            e = max(1, round(0.02 * length))
            k = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
            mu8 = m.astype(np.uint8)
            inner = cv2.erode(mu8, k(e)) > 0
            band = inner & ~(cv2.erode(mu8, k(4 * e)) > 0)
            grown = cv2.dilate(mu8, k(e)) > 0
            near = cv2.dilate(mu8, k(max(2, round(0.6 * length)))) > 0
            covered = alpha >= 0.5
            share = covered[m].mean()
            row = {'photo': name, 'length': round(length), 'painted': bool(share > 0.3)}
            if row['painted']:
                row['cover'] = float(covered[inner].mean()) if inner.any() else None
                row['rim'] = float(covered[band].mean()) if band.any() else None
                spill = covered & near & ~grown & ~every & ~ignore
                row['bleed'] = float(spill.sum() / area)
                core = (cv2.erode(mu8, k(3 * e)) > 0) & (alpha >= 0.75)
                if core.sum() >= 40:
                    sigma = max(1.5, 0.12 * length)
                    base0 = blur_in(L0, m, sigma)
                    base1 = blur_in(L1, m, sigma)
                    glint0 = (L0 > 2.2 * base0) & core  # far brighter than its surround: a white free edge is not
                    flat = core & ~glint0
                    small = max(1.2, 0.015 * length)  # finer than this is the camera's own noise, not a pattern
                    d0 = (blur_in(L0, m, small) - base0)[flat]
                    d1 = (blur_in(L1, m, small) - base1)[flat]
                    if flat.sum() >= 40 and d0.std() > 1e-6 and d1.std() > 1e-6:
                        row['leak'] = float(np.corrcoef(d0, d1)[0, 1])
                    if glint0.sum() >= 5:
                        row['glint'] = float((L1[glint0] > 1.25 * base1[glint0]).mean())
                    fine1 = L1 - cv2.GaussianBlur(L1.astype(np.float32), (0, 0), 1.0)
                    fine0 = L0 - cv2.GaussianBlur(L0.astype(np.float32), (0, 0), 1.0)
                    ring = cv2.dilate(mu8, k(max(3, round(0.35 * length)))) > 0
                    skin = ring & ~grown & ~every & ~ignore & (alpha < 0.02)
                    if skin.sum() >= 40 and flat.sum() >= 40:
                        # a camera's noise grows with the square root of the light (shot noise): the coat's fine
                        # noise against what the skin's noise would be at the coat's brightness
                        mad = lambda v: 1.4826 * np.median(np.abs(v - np.median(v)))
                        expected = mad(fine0[skin]) * np.sqrt(max(np.mean(L1[flat]), 1e-4) / max(np.mean(L0[skin]), 1e-4))
                        row['grain'] = float(mad(fine1[flat]) / max(expected, 1e-7))
            rows.append(row)
    painted = [r for r in rows if r['painted']]
    def mean(key):
        v = [r[key] for r in painted if r.get(key) is not None]
        return (round(float(np.mean(v)), 4), len(v)) if v else (None, 0)
    def median(key):
        v = [r[key] for r in painted if r.get(key) is not None]
        return round(float(np.median(v)), 4) if v else None
    return {'nails': len(rows), 'painted': len(painted),
            **{k: mean(k) for k in ('cover', 'rim', 'bleed', 'leak', 'glint', 'grain')},
            'grain_median': median('grain'), 'rows': rows}


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('coat_dir')
    ap.add_argument('--set', default='phone', choices=('phone', 'vp'))
    ap.add_argument('--rows', action='store_true')
    a = ap.parse_args()
    out = measure(a.coat_dir, a.set)
    if not a.rows:
        out.pop('rows')
    print(json.dumps(out))
