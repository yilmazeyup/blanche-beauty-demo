"""Draws the nails on photos of hands, for training, with no hand work.

1. MediaPipe finds each hand's 21 points; it is the same model the site uses.
2. Each finger's last bone says roughly where its nail is, with the same geometry as js/live-nails.js.
3. SAM 2.1 tiny draws the nail's own outline. Its prompts are a box around that guess, a point on the nail and a point
   on the skin below it.

Outlines that do not look like a nail are left out: too small or too large for the guess, ragged, off centre or SAM
unsure.

  python ml/nails/autolabel.py --images ml/nails/data/openverse/images --out ml/nails/data/openverse-auto
  python ml/nails/autolabel.py --images ml/nails/data/vpapenko/images --truth ml/nails/data/vpapenko/labels --out ...

- Output: <out>/_annotations.coco.json with one polygon per nail, and the images as hard links in <out>/images;
  prepare.py reads it like any dataset.
- --truth compares the outlines with hand-drawn masks: how many nails were found, and the IoU of the matched ones.
- --sheet saves a contact sheet of examples for checking by eye.
"""
import argparse
import json
import os
import random
from pathlib import Path

import cv2
import numpy as np
import torch

HERE = Path(__file__).parent
SITE = HERE.parent.parent / 'site' / 'website'
# joint before the tip, the tip, the nail's width as a share of the knuckle spacing, where the cuticle sits on the bone
FINGERS = [(3, 4, 0.5, 0.46), (7, 8, 0.44, 0.5), (11, 12, 0.46, 0.5), (15, 16, 0.44, 0.5), (19, 20, 0.37, 0.52)]


def hands_in(rgb, landmarker):
    import mediapipe as mp

    result = landmarker.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb)))
    h, w = rgb.shape[:2]
    for marks, side in zip(result.hand_landmarks, result.handedness):
        pts = np.float32([[m.x * w, m.y * h] for m in marks])
        yield pts, side[0].category_name, side[0].score


def back_of_hand(pts, label):
    wrist, index, pinky = pts[0], pts[5], pts[17]
    turn = (index[0] - wrist[0]) * (pinky[1] - wrist[1]) - (index[1] - wrist[1]) * (pinky[0] - wrist[0])
    return turn < 0 if label == 'Right' else turn > 0


def nail_shows(pts, finger, back):
    if back:
        return True
    if finger == 0:
        return False
    joint, tip = FINGERS[finger][:2]
    a = pts[joint - 1] - pts[joint - 2]
    b = pts[tip] - pts[joint]
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-6)) < -0.2


def guesses(pts, label, score, palm=False):
    """The rough nails of one hand: centre, axis, length, width, the joint below each (skin) and the bone's length.
    Only from the back of the hand, unless palm is set (curled fingers seen from the palm side are guessed badly)."""
    gap = lambda i, j: float(np.linalg.norm(pts[i] - pts[j]))
    knuckles = (gap(5, 9) + gap(9, 13) + gap(13, 17)) / 3
    back = True if score < 0.6 else back_of_hand(pts, label)
    if not back and not palm:
        return []
    out = []
    for finger, (joint, tip, width, cuticle) in enumerate(FINGERS):
        if not nail_shows(pts, finger, back):
            continue
        a, b = pts[joint], pts[tip]
        bone = float(np.linalg.norm(b - a)) or 1.0
        u = (b - a) / bone
        start = a + u * cuticle * bone
        end = b + u * 0.08 * bone
        length = max(float(np.linalg.norm(end - start)), knuckles * width * 0.5)
        out.append({'finger': finger, 'centre': (start + end) / 2, 'axis': u, 'length': length,
                    'width': knuckles * width, 'skin': a, 'bone': bone, 'cuticle': start})
    return out


def box_of(g):
    """A box from a little behind the guessed cuticle to well past the fingertip (long nails), 1.4 × as wide."""
    u = g['axis']
    n = np.float32([-u[1], u[0]])
    back, front = g['cuticle'] - 0.1 * g['length'] * u, g['centre'] + (g['length'] / 2 + 0.8 * g['bone'] * 0.5) * u
    half_w = g['width'] / 2 * 1.4
    corners = [p + sn * half_w * n for p in (back, front) for sn in (-1, 1)]
    xs, ys = [c[0] for c in corners], [c[1] for c in corners]
    return [float(min(xs)), float(min(ys)), float(max(xs)), float(max(ys))]


def plausible(mask, g, score, box):
    """The largest region of a SAM mask as a polygon, if it can be the guessed nail; else None.

    The guess's own size is not trusted (curled fingers fool it), so the checks are about shape and place:
    - SAM is fairly sure of it;
    - it covers the guessed point;
    - it fills between 6 % and 90 % of the prompt box;
    - it is compact (solidity ≥ 0.85);
    - it does not reach back over the finger's last joint;
    - it is not much wider than a nail of that finger.
    """
    if score < 0.6:
        return None
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), 8)
    if count < 2:
        return None
    biggest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    region = (labels == biggest).astype(np.uint8)
    cx, cy = int(round(g['centre'][0])), int(round(g['centre'][1]))
    if not (0 <= cy < region.shape[0] and 0 <= cx < region.shape[1]) or not region[cy, cx]:
        return None
    area = float(region.sum())
    box_area = max((box[2] - box[0]) * (box[3] - box[1]), 1.0)
    if not 0.06 <= area / box_area <= 0.9:
        return None
    ys, xs = np.nonzero(region)
    rel = np.stack([xs, ys], 1).astype(np.float32) - g['skin']
    along = rel @ g['axis'] / g['bone']
    across = rel @ np.float32([-g['axis'][1], g['axis'][0]])
    if along.min() < 0.2 or np.ptp(across) > 1.8 * g['width']:
        return None
    contours, _ = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    contour = max(contours, key=cv2.contourArea)
    if area / max(cv2.contourArea(cv2.convexHull(contour)), 1) < 0.85:
        return None
    poly = cv2.approxPolyDP(contour, 0.8, True).reshape(-1, 2)
    return poly if len(poly) >= 6 else None


def main():
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    from transformers import Sam2Model, Sam2Processor

    ap = argparse.ArgumentParser()
    ap.add_argument('--images', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--truth', help='folder of hand-drawn masks with the same names, to measure against')
    ap.add_argument('--sheet', type=int, default=24, help='examples on the contact sheet (0: none)')
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--palm', action='store_true', help='also guess nails of hands seen from the palm side')
    ap.add_argument('--sam', default='sam2.1-hiera-tiny', help='the SAM 2.1 model in tools/ (sam2.1-hiera-large draws closer outlines)')
    args = ap.parse_args()

    device = torch.device('mps' if torch.backends.mps.is_available() else 'cpu')
    sam_dir = HERE / 'tools' / args.sam
    processor = Sam2Processor.from_pretrained(sam_dir)
    sam = Sam2Model.from_pretrained(sam_dir).to(device).eval()
    landmarker = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(SITE / 'vendor' / 'mediapipe' / 'hand_landmarker.task')),
        running_mode=vision.RunningMode.IMAGE, num_hands=2, min_hand_detection_confidence=0.4))

    out = Path(args.out)
    (out / 'images').mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in Path(args.images).iterdir() if p.suffix.lower() in ('.jpg', '.jpeg', '.png'))
    if args.limit:
        files = files[: args.limit]
    coco = {'images': [], 'annotations': [], 'categories': [{'id': 1, 'name': 'nail'}]}
    seen = {'images': 0, 'with_hands': 0, 'guessed': 0, 'kept': 0}
    truth_scores, truth_found, truth_total = [], 0, 0
    examples = []
    for file in files:
        bgr = cv2.imread(str(file))
        if bgr is None:
            continue
        seen['images'] += 1
        h, w = bgr.shape[:2]
        scale = min(1.0, 1280 / max(h, w))
        if scale < 1:
            bgr = cv2.resize(bgr, (round(w * scale), round(h * scale)), interpolation=cv2.INTER_AREA)
            h, w = bgr.shape[:2]
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        gs = [g for pts, label, score in hands_in(rgb, landmarker) for g in guesses(pts, label, score, args.palm)]
        if not gs:
            continue
        seen['with_hands'] += 1
        seen['guessed'] += len(gs)
        inputs = processor(images=rgb,
                           input_boxes=[[box_of(g) for g in gs]],
                           input_points=[[[g['centre'].tolist(), g['skin'].tolist()] for g in gs]],
                           input_labels=[[[1, 0] for _ in gs]],
                           return_tensors='pt').to(device)
        with torch.no_grad():
            res = sam(**inputs, multimask_output=True)
        masks = processor.post_process_masks(res.pred_masks.cpu(), inputs['original_sizes'].cpu())[0].numpy()
        scores = res.iou_scores.cpu().numpy()[0]
        polys = []
        boxes = [box_of(g) for g in gs]
        for k, g in enumerate(gs):
            for j in np.argsort(-scores[k]):
                poly = plausible(masks[k, j], g, float(scores[k, j]), boxes[k])
                if poly is not None:
                    polys.append(poly)
                    break
        if not polys:
            continue
        image_id = len(coco['images']) + 1
        name = f'{image_id:05d}{file.suffix.lower()}'
        if scale < 1:
            cv2.imwrite(str(out / 'images' / name), bgr, [cv2.IMWRITE_JPEG_QUALITY, 92])
        else:
            target = out / 'images' / name
            if not target.exists():
                os.link(file.resolve(), target)
        coco['images'].append({'id': image_id, 'file_name': f'images/{name}', 'width': w, 'height': h, 'source': file.name})
        for poly in polys:
            x, y, bw, bh = cv2.boundingRect(poly.astype(np.int32))
            coco['annotations'].append({'id': len(coco['annotations']) + 1, 'image_id': image_id, 'category_id': 1, 'iscrowd': 0,
                                        'segmentation': [poly.astype(float).flatten().round(1).tolist()],
                                        'area': float(cv2.contourArea(poly.astype(np.float32))), 'bbox': [x, y, bw, bh]})
        seen['kept'] += len(polys)
        if len(examples) < 400:
            examples.append((bgr, polys))
        if args.truth:
            mask_file = next((p for p in Path(args.truth).iterdir() if p.stem == file.stem), None)
            if mask_file is not None:
                truth = cv2.imread(str(mask_file), cv2.IMREAD_GRAYSCALE)
                truth = cv2.resize(truth, (w, h), interpolation=cv2.INTER_NEAREST) > 127
                count, labels = cv2.connectedComponents(truth.astype(np.uint8))
                regions = [labels == i for i in range(1, count) if (labels == i).sum() >= 30]
                truth_total += len(regions)
                for region in regions:
                    best = 0.0
                    for poly in polys:
                        mine = np.zeros((h, w), np.uint8)
                        cv2.fillPoly(mine, [poly.astype(np.int32)], 1)
                        inter = np.logical_and(mine, region).sum()
                        best = max(best, inter / max(np.logical_or(mine, region).sum(), 1))
                    if best >= 0.5:
                        truth_found += 1
                        truth_scores.append(best)
        if seen['images'] % 50 == 0:
            print(json.dumps(seen), flush=True)

    (out / '_annotations.coco.json').write_text(json.dumps(coco))
    report = dict(seen)
    if args.truth:
        report['truth'] = {'nails': truth_total, 'found': truth_found,
                           'mean_iou_found': round(float(np.mean(truth_scores)), 4) if truth_scores else None}
    (out / 'report.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report))

    if args.sheet and examples:
        random.seed(3)
        tiles = []
        for bgr, polys in random.sample(examples, min(args.sheet, len(examples))):
            view = bgr.copy()
            cv2.polylines(view, [p.astype(np.int32) for p in polys], True, (60, 220, 60), max(1, view.shape[1] // 400))
            s = 300 / max(view.shape[:2])
            view = cv2.resize(view, (round(view.shape[1] * s), round(view.shape[0] * s)))
            tile = np.full((300, 300, 3), 30, np.uint8)
            tile[: view.shape[0], : view.shape[1]] = view
            tiles.append(tile)
        while len(tiles) % 6:
            tiles.append(np.full((300, 300, 3), 30, np.uint8))
        rows = [np.hstack(tiles[i : i + 6]) for i in range(0, len(tiles), 6)]
        cv2.imwrite(str(out / 'sheet.jpg'), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 85])


if __name__ == '__main__':
    main()
