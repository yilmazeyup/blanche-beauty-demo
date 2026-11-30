"""Measures how well the colour lands on the real nails, the way the site paints it, before and with NailNet.

For each test photo (the hand-drawn test half of vpapenko, as prepare.py splits it), MediaPipe finds the hands and every
nail the site would paint is found the site's way (autolabel.guesses).

- **Before:** the nail drawn from the finger's points, as a short round nail.
- **With NailNet:** the model's outline in the crop around it, the site's roiOf(): centred on the nail, turned up,
  2.2 × its natural length.

Each is compared with the hand-drawn nail it covers most (IoU). Nails with no hand-drawn nail under them count as 0.

  python ml/nails/evaluate.py --model runs/2026-12-01/best.pt [--sheet out.jpg]
"""
import argparse
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
import torch

from autolabel import SITE, guesses, hands_in
from common import SIZE, crop_matrix
from model import NailNet, predict

HERE = Path(__file__).parent


def drawn_nail(g, shape_reach=0.08):
    """The site's short round nail from the points, as a polygon: sides from the cuticle, a round free edge."""
    u = g['axis']
    n = np.float32([-u[1], u[0]])
    L, r = g['length'], g['width'] / 2
    pts = []
    for t in np.linspace(0, 1, 12):  # left side, cuticle to where the tip starts rounding
        pts.append(g['cuticle'] + u * (t * (L - r)) - n * r)
    for a in np.linspace(-np.pi / 2, np.pi / 2, 16):  # the free edge
        pts.append(g['cuticle'] + u * (L - r + np.cos(a) * r) + n * np.sin(a) * r)
    for t in np.linspace(1, 0, 12):
        pts.append(g['cuticle'] + u * (t * (L - r)) + n * r)
    for a in np.linspace(np.pi / 2, 3 * np.pi / 2, 10):  # a shallow rounded cuticle
        pts.append(g['cuticle'] + u * (np.cos(a) * r * 0.25) + n * np.sin(a) * -r)
    return np.float32(pts)


def model_mask(rgb, g, net, device):
    """NailNet's outline for one nail, back in the photo's pixels."""
    natural = g['length']  # the guesses are made with the short reach already
    centre = g['cuticle'] + g['axis'] * natural / 2
    angle = float(np.arctan2(g['axis'][1], g['axis'][0]))
    m = crop_matrix(centre, angle, natural * 2.2)
    patch = cv2.warpAffine(rgb, m, (SIZE, SIZE), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    x = torch.from_numpy(patch.astype(np.float32).transpose(2, 0, 1) / 127.5 - 1)[None].to(device)
    with torch.no_grad():
        prob = predict(net, x)[0, 0].cpu().numpy()
    back = cv2.invertAffineTransform(m)
    h, w = rgb.shape[:2]
    return cv2.warpAffine(prob, back, (w, h), flags=cv2.INTER_LINEAR, borderValue=0) > 0.5


def best_iou(mask, regions):
    best = 0.0
    for region in regions:
        inter = np.logical_and(mask, region).sum()
        if inter:
            best = max(best, inter / np.logical_or(mask, region).sum())
    return float(best)


def system(model, data=HERE / 'data' / 'vpapenko', test_share=50, sheet=None):
    """The whole chain on the test photos, for the weights in `model` (a best.pt): the mean IoU of the nails drawn
    from the points and of NailNet's outlines (the drawn nail where NailNet finds none, as on the site)."""
    from mediapipe.tasks.python import BaseOptions, vision

    device = torch.device('mps' if torch.backends.mps.is_available() else 'cpu')
    saved = torch.load(model, map_location='cpu')
    net = NailNet(saved['widths'])
    net.load_state_dict(saved['state'])
    net = net.to(device).eval()
    landmarker = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(SITE / 'vendor' / 'mediapipe' / 'hand_landmarker.task')),
        running_mode=vision.RunningMode.IMAGE, num_hands=2, min_hand_detection_confidence=0.4))

    data = Path(data)
    drawn, learned, tiles = [], [], []
    for file in sorted((data / 'images').iterdir()):
        key = hashlib.sha1(f'{data.name}/{file.relative_to(data)}'.encode()).hexdigest()[:16]
        if int(key, 16) % 100 >= test_share:
            continue
        bgr = cv2.imread(str(file))
        mask_file = next((p for p in (data / 'labels').iterdir() if p.stem == file.stem), None)
        if bgr is None or mask_file is None:
            continue
        truth = cv2.imread(str(mask_file), cv2.IMREAD_GRAYSCALE) > 127
        count, labels = cv2.connectedComponents(truth.astype(np.uint8))
        regions = [labels == i for i in range(1, count) if (labels == i).sum() >= 30]
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        gs = [g for pts, label, score in hands_in(rgb, landmarker) for g in guesses(pts, label, score, palm=True)]
        view = bgr.copy() if sheet else None
        for g in gs:
            poly = drawn_nail(g)
            mine = np.zeros(truth.shape, np.uint8)
            cv2.fillPoly(mine, [poly.astype(np.int32)], 1)
            drawn.append(best_iou(mine > 0, regions))
            learned_mask = model_mask(rgb, g, net, device)
            learned.append(best_iou(learned_mask, regions) if learned_mask.any() else best_iou(mine > 0, regions))
            if view is not None:
                cv2.polylines(view, [poly.astype(np.int32)], True, (0, 200, 255), 1)
                cnts, _ = cv2.findContours(learned_mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                cv2.drawContours(view, cnts, -1, (60, 220, 60), 2)
        if view is not None and gs:
            s = 360 / max(view.shape[:2])
            view = cv2.resize(view, None, fx=s, fy=s)
            tile = np.full((360, 360, 3), 30, np.uint8)
            tile[: view.shape[0], : view.shape[1]] = view
            tiles.append(tile)
    report = {
        'nails': len(drawn),
        'drawn_from_points_iou': round(float(np.mean(drawn)), 4) if drawn else None,
        'nailnet_iou': round(float(np.mean(learned)), 4) if learned else None,
    }
    if sheet and tiles:
        while len(tiles) % 4:
            tiles.append(np.full((360, 360, 3), 30, np.uint8))
        cv2.imwrite(str(sheet), np.vstack([np.hstack(tiles[i : i + 4]) for i in range(0, len(tiles), 4)]), [cv2.IMWRITE_JPEG_QUALITY, 85])
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', required=True)
    ap.add_argument('--data', default=str(HERE / 'data' / 'vpapenko'))
    ap.add_argument('--test-share', type=int, default=50)
    ap.add_argument('--sheet')
    args = ap.parse_args()
    model = Path(args.model) if Path(args.model).is_absolute() else HERE / args.model
    print(json.dumps(system(model, args.data, args.test_share, args.sheet)))


if __name__ == '__main__':
    main()
