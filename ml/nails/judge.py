"""A second judge for outlines: SigLIP (google/siglip-base-patch16-224, Apache-2.0, in tools/), zero-shot, on the
crop around each outline. Is it a fingernail, or one of the things NailNet takes for one: an eye, a pill, a die's
dot, a button, a window, a lens, a coin, a bead, a knuckle? NailNet over a whole photo finds such things (round 5w on
photos with no hand: 2.7 per photo at 0.7, 22 December 2026), so an outline only NailNet vouches for needs a judge that
did not learn from the same data.

  python ml/nails/judge.py data/oi-hands-label-0 …     adds 'judge' (the probability of a fingernail) to every outline
  python ml/nails/judge.py --calibrate data/openverse-auto data/openverse-closeup …
      on reviewed datasets: their outlines (nails) against the ones in wrong.txt (not nails): how well it separates them,
      and the threshold that keeps 95 % of the nails.

The crop is 3 × the outline's length, turned so the nail points up (as a photo of a fingernail would show it).
"""
import argparse
import json
import math
from pathlib import Path

import cv2
import numpy as np
import torch

from common import crop_matrix, listed, nail_frame, read_list

HERE = Path(__file__).parent
NAIL = ['a close-up photo of a fingernail', 'a fingertip with its fingernail', 'a painted fingernail', 'a manicured nail on a finger',
        'a natural short fingernail on a finger']
OTHER = ['a close-up photo of an eye', 'a pill', 'a capsule', 'the dot on a die', 'a button', 'a window', 'an eyeglass lens', 'a coin',
         'a bead', 'a water drop', 'a knuckle', 'the skin of a hand', 'a toe and its toenail', "an animal's eye", 'a piece of food',
         'a lamp', 'a logo', 'a tooth', 'lips', 'an eyebrow', 'the pad of a fingertip', 'a claw', 'a pebble', 'a seed', 'a nose',
         'a car light', 'a fabric pattern', 'a leaf']
SIDE = 224


class Judge:
    def __init__(self, device, name='siglip-base-patch16-224'):
        from transformers import AutoModel, AutoProcessor

        self.device = device
        self.processor = AutoProcessor.from_pretrained(HERE / 'tools' / name)
        self.model = AutoModel.from_pretrained(HERE / 'tools' / name).to(device).eval()
        texts = self.processor(text=NAIL + OTHER, padding='max_length', return_tensors='pt').to(device)
        with torch.no_grad():
            t = self.model.get_text_features(**texts)
        t = getattr(t, 'pooler_output', t)
        self.text = t / t.norm(dim=-1, keepdim=True)

    @torch.no_grad()
    def __call__(self, crops):
        """The probability of a fingernail for each crop (RGB, SIDE × SIDE)."""
        out = []
        for i in range(0, len(crops), 64):
            pix = self.processor(images=crops[i : i + 64], return_tensors='pt').to(self.device)
            f = self.model.get_image_features(**pix)
            f = getattr(f, 'pooler_output', f)
            f = f / f.norm(dim=-1, keepdim=True)
            logits = f @ self.text.T * self.model.logit_scale.exp()
            p = torch.softmax(logits, -1)
            out += p[:, : len(NAIL)].sum(-1).cpu().tolist()
        return out


def crop_of(rgb, poly):
    centre, angle, length, width = nail_frame(poly)
    m = crop_matrix(centre, angle, max(length * 3.0, width * 3.0, 24), SIDE)
    return cv2.warpAffine(rgb, m, (SIDE, SIDE), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def outlines_of(folder):
    """(file, n, polygon, is_listed_wrong, annotation dict, kind) for every outline of a COCO dataset, numbered as
    review.py numbers them; label.py's 'maybe' outlines come after, with n = 0."""
    coco = json.loads((folder / '_annotations.coco.json').read_text())
    exclude, wrong = read_list(folder / 'exclude.txt'), read_list(folder / 'wrong.txt')
    anns, maybes = {}, {}
    for a in coco['annotations']:
        anns.setdefault(a['image_id'], []).append(a)
    for a in coco.get('maybe', []):
        maybes.setdefault(a['image_id'], []).append(a)
    for img in coco['images']:
        file = folder / img['file_name']
        if listed(exclude, file):
            continue
        for n, a in enumerate(anns.get(img['id'], []), 1):
            if listed(exclude, file, n):
                continue
            yield file, n, np.asarray(a['segmentation'][0], np.float32).reshape(-1, 2), listed(wrong, file, n), a, 'kept'
        for a in maybes.get(img['id'], []):
            yield file, 0, np.asarray(a['segmentation'][0], np.float32).reshape(-1, 2), False, a, 'maybe'
    return coco


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('folders', nargs='+')
    ap.add_argument('--calibrate', action='store_true')
    ap.add_argument('--maybe', action='store_true', help="also judge label.py's doubtful outlines")
    args = ap.parse_args()
    device = torch.device('cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu')
    judge = Judge(device)
    if args.calibrate:
        nails, others = [], []
        for folder in map(Path, args.folders):
            cache = {}
            items = [o for o in outlines_of(folder) if o[5] == 'kept']
            crops = []
            for file, n, poly, bad, _, _ in items:
                if file not in cache:
                    cache = {file: cv2.cvtColor(cv2.imread(str(file)), cv2.COLOR_BGR2RGB)}
                crops.append(crop_of(cache[file], poly))
            for (file, n, poly, bad, _, _), p in zip(items, judge(crops)):
                (others if bad else nails).append(p)
        nails, others = np.array(nails), np.array(others)
        auc = float(np.mean([(n > o) + 0.5 * (n == o) for n in nails for o in others])) if len(nails) and len(others) else float('nan')
        t95 = float(np.quantile(nails, 0.05)) if len(nails) else float('nan')
        print(json.dumps({'nails': len(nails), 'not_nails': len(others), 'auc': round(auc, 4), 'threshold_95': round(t95, 4),
                          'not_nails_above': round(float(np.mean(others >= t95)), 4) if len(others) else None,
                          'nail_quantiles': np.quantile(nails, [0.05, 0.25, 0.5]).round(3).tolist() if len(nails) else None,
                          'other_quantiles': np.quantile(others, [0.5, 0.75, 0.95]).round(3).tolist() if len(others) else None}))
        return
    for folder in map(Path, args.folders):
        coco_file = folder / '_annotations.coco.json'
        coco = json.loads(coco_file.read_text())
        by_id = {img['id']: img for img in coco['images']}
        groups = {}
        for a in coco['annotations'] + (coco.get('maybe', []) if args.maybe else []):
            groups.setdefault(a['image_id'], []).append(a)
        done = 0
        for image_id, anns in groups.items():
            rgb = cv2.cvtColor(cv2.imread(str(folder / by_id[image_id]['file_name'])), cv2.COLOR_BGR2RGB)
            crops = [crop_of(rgb, np.asarray(a['segmentation'][0], np.float32).reshape(-1, 2)) for a in anns]
            for a, p in zip(anns, judge(crops)):
                a['judge'] = round(float(p), 4)
            done += len(anns)
        coco_file.write_text(json.dumps(coco))
        print(f'{folder.name}: {done} outlines judged', flush=True)


if __name__ == '__main__':
    main()
