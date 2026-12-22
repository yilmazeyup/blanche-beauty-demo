"""What a nail finder takes for a nail on photos with no hand at all, as a dataset of "not a nail" outlines: the hard
cases for the crop model (it must say "no nail here" to what the finder wrongly sends it) and for the finder's next round.

  python ml/nails/mine_negatives.py --finder runs/finder-v1/best.pt --images data/oi-negatives --out data/oi-negatives-fp

Only photos the finder trains on are used: not those data/oi-negatives' exclude.txt names, not the share
train_finder.py validates with (--val-share, the same hash), and none of the held-out test photos (testsets/). Writes <out>/_annotations.coco.json (each found region's hull), wrong.txt naming
every outline, and the images (at most 1280 pixels long, as the finder saw them); prepare.py makes "no nail" crops of them.

With --model and --check, only what the whole chain of the site still takes for a nail (the finder, then NailNet and the
nail check, each at least --model-sure and --check-sure) is kept: the hard cases for the check's next round.

  python ml/nails/mine_negatives.py --finder runs/finder-c1/last.pt --images data/oi-lights --out data/oi-lights-ck1 \
      --model runs/round5w/best.pt --check runs/check-1/best.pt
"""
import argparse
import json
import os
from pathlib import Path

import cv2
import numpy as np
import torch

from common import listed, read_list
from finder import find
from train_finder import bucket
from model import NailNet


def chain_sure(rgb, n, crop_net, check, device):
    """What NailNet and the nail check make of a found nail, as the site asks them (evaluate.py free_nails): a tuple that
    compares with (model_sure, check_sure) element by element, so (0, 0) when NailNet finds no nail of that size."""
    import math

    from evaluate import answers, check_of, nail_shape, paintable, roi_of, site_angle

    a = site_angle(n)
    u = np.float32([math.cos(a), math.sin(a)])
    g = {'length': n['length'], 'width': n['width'], 'axis': u, 'cuticle': n['centre'] - u * n['length'] / 2}
    roi = roi_of(g)
    shape = nail_shape(answers(rgb, [roi], crop_net, device)[0])
    if shape is None or not paintable(g, shape, roi):
        return Chain(0.0, 0.0)
    return Chain(shape['sure'], check_of(rgb, n, a, check, device))


class Chain(tuple):
    """(NailNet's sureness, the check's): at least a pair of thresholds when both are."""

    def __new__(cls, model, check):
        return super().__new__(cls, (model, check))

    def __ge__(self, other):
        return self[0] >= other[0] and self[1] >= other[1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--finder', required=True)
    ap.add_argument('--images', required=True, help='a dataset folder with images/ (and its exclude.txt)')
    ap.add_argument('--out', required=True)
    ap.add_argument('--min-sure', type=float, default=0.5)
    ap.add_argument('--val-share', type=int, default=10, help="train_finder.py's validation share of photos with no nail")
    ap.add_argument('--model', help="with --check: NailNet's weights; only what the finder, NailNet and the check all take for a nail is kept")
    ap.add_argument('--check', help="the nail check's weights (train_check.py), with --model")
    ap.add_argument('--model-sure', type=float, default=0.8)
    ap.add_argument('--check-sure', type=float, default=0.2)
    args = ap.parse_args()
    device = torch.device('cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu')
    saved = torch.load(args.finder, map_location='cpu')
    net = NailNet(saved['widths'], out=saved.get('out', 1))
    net.load_state_dict(saved['state'])
    net = net.to(device).eval()
    crop_net = check = None
    if args.check:
        import evaluate

        crop_net = evaluate.load_net(args.model, device)
        evaluate.CHECK_FILE = Path(args.check)
        check = evaluate.check_net(device)
    src, out = Path(args.images), Path(args.out)
    (out / 'images').mkdir(parents=True, exist_ok=True)
    exclude = read_list(src / 'exclude.txt')
    coco = {'images': [], 'annotations': [], 'categories': [{'id': 1, 'name': 'nail'}]}
    wrong = []
    for file in sorted((src / 'images').glob('*.jpg')):
        if listed(exclude, file) or bucket(f'{src.name}/{file.stem}') < args.val_share:
            continue
        bgr = cv2.imread(str(file))
        if bgr is None:
            continue
        s = min(1.0, 1280 / max(bgr.shape[:2]))
        if s < 1:
            bgr = cv2.resize(bgr, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        found = [n for n in find(net, rgb, device, sides=(256, 192, 128)) if n['sure'] >= args.min_sure]
        if args.check:
            found = [n for n in found if chain_sure(rgb, n, crop_net, check, device) >= (args.model_sure, args.check_sure)]
        if not found:
            continue
        image_id = len(coco['images']) + 1
        name = f'{image_id:05d}.jpg'
        cv2.imwrite(str(out / 'images' / name), bgr, [cv2.IMWRITE_JPEG_QUALITY, 92])
        coco['images'].append({'id': image_id, 'file_name': f'images/{name}', 'width': bgr.shape[1], 'height': bgr.shape[0], 'source': file.name})
        for n, f in enumerate(found, 1):
            poly = np.float32(f['hull'])
            x, y, w, h = cv2.boundingRect(poly.astype(np.int32))
            coco['annotations'].append({'id': len(coco['annotations']) + 1, 'image_id': image_id, 'category_id': 1, 'iscrowd': 0,
                                        'segmentation': [poly.flatten().round(1).tolist()], 'area': float(cv2.contourArea(poly)),
                                        'bbox': [x, y, w, h], 'sure': round(f['sure'], 3)})
            wrong.append(f'{image_id:05d}:{n}')
    (out / '_annotations.coco.json').write_text(json.dumps(coco))
    (out / 'wrong.txt').write_text('# what the finder took for a nail on photos with no hand: not a nail\n' + '\n'.join(wrong) + '\n')
    print(f"{len(coco['images'])} photos, {len(wrong)} things that are not nails → {out}")


if __name__ == '__main__':
    main()
