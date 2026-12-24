"""Blind pairs for judging a coat's realism: per photo one image, the unpainted original on the left, then A and B (two
coats in a random order), cropped around the painted nails. The key (which of A and B is which) goes to a file apart,
which the judge never sees.

  python ml/nails/blind_pairs.py <old coats> <new coats> <out dir> <key.json> <seed> <spec>...
      coats: folders paint_render.mjs wrote, as <dir>/<colour>/<set>/<name>.png; spec: set:name:colour (phone|vp|user)
"""
import json
import random
import sys
from pathlib import Path

import cv2
import numpy as np

NAILS = Path(__file__).parent


def original(set_name, name):
    if set_name == 'phone':
        return cv2.imread(str(NAILS / 'testsets' / 'phone' / 'images' / f'{name}.jpg'))
    if set_name == 'user':
        return cv2.imread(str(NAILS / 'testsets' / 'user-src' / f'{name}.jpg'))
    return cv2.imread(str(next(p for p in (NAILS / 'data' / 'vpapenko' / 'images').iterdir() if p.stem == name)))


def composite(bgr, coat):
    a = coat[..., 3:4].astype(np.float32) / 255
    return np.clip(coat[..., :3].astype(np.float32) * a + bgr.astype(np.float32) * (1 - a), 0, 255).astype(np.uint8)


def main():
    old_dir, new_dir, out, key_file, seed, specs = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]), int(sys.argv[5]), sys.argv[6:]
    out.mkdir(parents=True, exist_ok=True)
    rng = random.Random(seed)
    key = {}
    n = 0
    for spec in specs:
        set_name, name, colour = spec.split(':')
        bgr = original(set_name, name)
        dirs = {'old': old_dir, 'new': new_dir}
        coats = {v: cv2.imread(str(dirs[v] / colour / set_name / f'{name}.png'), cv2.IMREAD_UNCHANGED) for v in ('old', 'new')}
        if bgr is None or any(c is None for c in coats.values()):
            continue
        alpha = np.maximum(coats['old'][..., 3], coats['new'][..., 3]) > 10
        ys, xs = np.nonzero(alpha)
        if not len(xs):
            continue
        h, w = bgr.shape[:2]
        m = int(0.12 * max(np.ptp(xs), np.ptp(ys)) + 12)
        x0, y0, x1, y1 = max(0, xs.min() - m), max(0, ys.min() - m), min(w, xs.max() + m), min(h, ys.max() + m)
        order = ['old', 'new']
        rng.shuffle(order)
        n += 1
        pid = f'pair{n:02d}'
        key[pid] = {'A': order[0], 'B': order[1], 'spec': spec}
        tiles = [bgr[y0:y1, x0:x1]] + [composite(bgr, coats[v])[y0:y1, x0:x1] for v in order]
        s = min(420 / (y1 - y0), 560 / (x1 - x0))
        tiles = [cv2.resize(t, None, fx=s, fy=s, interpolation=cv2.INTER_LANCZOS4 if s > 1 else cv2.INTER_AREA) for t in tiles]
        row = []
        for t, label in zip(tiles, ['photo', 'A', 'B']):
            t = t.copy()
            cv2.putText(t, label, (8, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 0), 4, cv2.LINE_AA)
            cv2.putText(t, label, (8, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2, cv2.LINE_AA)
            row += [t, np.full((t.shape[0], 10, 3), 255, np.uint8)]
        cv2.imwrite(str(out / f'{pid}.jpg'), np.hstack(row[:-1]), [cv2.IMWRITE_JPEG_QUALITY, 92])
    key_file.write_text(json.dumps(key, indent=1))
    print(n, 'pairs in', out)


if __name__ == '__main__':
    main()
