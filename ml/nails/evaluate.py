"""Measures how well the colour lands on the real nails, the way the site paints it, before and with NailNet.

For each test photo (the hand-drawn test half of vpapenko, as prepare.py splits it), MediaPipe finds the hands and every
nail the site would paint is found the site's way (autolabel.guesses). Then the steps of js/live-nails.js, one by one:

- roiOf: the crop around each nail, centred on it, turned up, 2.2 × its natural length; NailNet looks at it and at its
  mirror image (model.predict).
- nailShape: of the regions above 0.5, the one with most pixels in the middle band of the crop, as its convex hull.
- strays: where two outlines overlap by more than 15 % of the smaller one, the one farther from the middle of its own
  crop is not drawn (a nail drawn from the points always gives way to one NailNet found).
- paintMasked: an outline far too small or too large for the finger (SIZE_GATE) is a miss; that nail is drawn from the
  points, as a short round nail, as it is everywhere before NailNet loads.

Each hand-drawn nail of a found hand then counts the IoU of the outline drawn over it that fits it best, or 0. The same
for the nails from the points alone gives the "before".

Only 6 of the 32 test photos show a hand MediaPipe finds (28 nails), and where on a nail its points put the crop is
partly luck: one hard nail more or less moves the mean by 0.02. So each photo is also measured turned a quarter both
ways (--turns): MediaPipe then answers anew, the crops land elsewhere, and the mean over the 82 measurements depends
less on luck. The sheet shows the photos as they are.

  python ml/nails/evaluate.py --model runs/round4b/best.pt [--sheet out.jpg] [--gate 0.35 2.6] [--turns 0]
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

import cv2
import numpy as np
import torch

from autolabel import SITE, guesses, hands_in
from common import SIZE, crop_matrix
from model import NailNet, predict

HERE = Path(__file__).parent
# js/live-nails.js paintMasked: the outline's area against the nail the points expect (an ellipse of the natural length
# and the nail's width). Real nails cover about twice that, long ones three or four times.
SIZE_GATE = (0.2, 6.0)
BAND = np.abs(np.arange(SIZE) + 0.5 - SIZE / 2) < SIZE / 4  # nailShape's middle band, as columns of the crop


def drawn_nail(g):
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


def roi_of(g):
    """roiOf: centre, angle and side of the crop around one nail."""
    natural = g['length']  # the guesses are made with the short reach already
    return g['cuticle'] + g['axis'] * natural / 2, float(np.arctan2(g['axis'][1], g['axis'][0])), natural * 2.2


def answers(rgb, rois, net, device):
    """NailNet's probabilities (SIZE × SIZE) for each crop."""
    if not rois:
        return []
    patches = [cv2.warpAffine(rgb, crop_matrix(*roi), (SIZE, SIZE), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
               for roi in rois]
    x = torch.from_numpy(np.stack(patches).astype(np.float32).transpose(0, 3, 1, 2) / 127.5 - 1).to(device)
    with torch.no_grad():
        return list(predict(net, x)[:, 0].cpu().numpy())


def nail_shape(prob):
    """nailShape: the hull of the region above 0.5 with most pixels in the middle band (at least 8), or None."""
    count, labels = cv2.connectedComponents((prob > 0.5).astype(np.uint8), connectivity=4)
    best, best_middle = None, -1
    for i in range(1, count):
        region = labels == i
        middle = int((region & BAND[None, :]).sum())
        if middle > best_middle:
            best, best_middle = region, middle
    if best is None or best_middle < 8:
        return None
    ys, xs = np.nonzero(best)
    corners = np.concatenate([np.stack([xs + dx, ys + dy], 1) for dx in (0, 1) for dy in (0, 1)]).astype(np.float32)
    hull = cv2.convexHull(corners)[:, 0]
    return {'hull': hull, 'area': float(cv2.contourArea(hull)),
            'off': math.hypot((xs.min() + xs.max() + 1) / 2 - SIZE / 2, (ys.min() + ys.max() + 1) / 2 - SIZE / 2)}


def in_photo(points, roi):
    """Crop pixels (the hull's corners, as the site counts them) back to the photo's pixels."""
    back = cv2.invertAffineTransform(crop_matrix(*roi))
    return (np.float32(points) - 0.5) @ back[:, :2].T + back[:, 2]


def filled(poly, shape):
    out = np.zeros(shape, np.uint8)
    cv2.fillPoly(out, [np.round(np.float32(poly) * 16).astype(np.int32)], 1, shift=4)
    return out > 0


def site_outlines(rgb, gs, net, device, gate=SIZE_GATE):
    """What the site draws for each nail: ('nailnet' | 'points' | 'skipped', mask or None)."""
    hw = rgb.shape[:2]
    rois = [roi_of(g) for g in gs]
    shapes = [nail_shape(p) for p in answers(rgb, rois, net, device)]
    drawn = []  # strays: NailNet's hull where there is one, else the box of the nail from the points
    for g, shape, roi in zip(gs, shapes, rois):
        if shape is not None:
            drawn.append((filled(in_photo(shape['hull'], roi), hw), shape['off']))
        else:
            u, n, h = g['axis'], np.float32([-g['axis'][1], g['axis'][0]]), g['width'] / 2
            tip = g['cuticle'] + u * g['length']
            drawn.append((filled([g['cuticle'] + n * h, tip + n * h, tip - n * h, g['cuticle'] - n * h], hw), math.inf))
    skip = set()
    for i in range(len(drawn)):
        for j in range(i + 1, len(drawn)):
            (a, a_off), (b, b_off) = drawn[i], drawn[j]
            if a_off == math.inf and b_off == math.inf:
                continue
            if np.logical_and(a, b).sum() > 0.15 * min(a.sum(), b.sum()):
                skip.add(i if a_off > b_off else j)
    out = []
    for i, (g, shape, roi) in enumerate(zip(gs, shapes, rois)):
        if i in skip:
            out.append(('skipped', None))
            continue
        if shape is not None:
            expected = math.pi / 4 * g['length'] * g['width'] * (SIZE / roi[2]) ** 2
            if gate[0] <= shape['area'] / max(expected, 1) <= gate[1]:
                out.append(('nailnet', drawn[i][0]))
                continue
        out.append(('points', filled(drawn_nail(g), hw)))
    return out


def best_iou(region, masks):
    best = 0.0
    for mask in masks:
        inter = np.logical_and(mask, region).sum()
        if inter:
            best = max(best, inter / np.logical_or(mask, region).sum())
    return float(best)


def system(model, data=HERE / 'data' / 'vpapenko', test_share=50, sheet=None, gate=SIZE_GATE, turns=(0, 1, 3)):
    """The whole chain on the test photos, for the weights in `model` (a best.pt): the mean IoU of each hand-drawn nail
    of a found hand with the nails drawn from the points, and with what the site draws with NailNet; each photo as it is
    and turned by the quarter turns in `turns` (counter-clockwise)."""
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
    before, after, tiles = [], [], []
    kinds = {'nailnet': 0, 'points': 0, 'skipped': 0}
    for file in sorted((data / 'images').iterdir()):
        key = hashlib.sha1(f'{data.name}/{file.relative_to(data)}'.encode()).hexdigest()[:16]
        if int(key, 16) % 100 >= test_share:
            continue
        bgr = cv2.imread(str(file))
        mask_file = next((p for p in (data / 'labels').iterdir() if p.stem == file.stem), None)
        if bgr is None or mask_file is None:
            continue
        for turn in turns:
            truth = np.ascontiguousarray(np.rot90(cv2.imread(str(mask_file), cv2.IMREAD_GRAYSCALE) > 127, turn))
            view = np.ascontiguousarray(np.rot90(bgr, turn))
            tile = measure_photo(view, truth, landmarker, net, device, gate, before, after, kinds, sheet and turn == 0)
            if tile is not None:
                tiles.append(tile)
    report = {
        'nails': len(after),
        'drawn_from_points_iou': round(float(np.mean(before)), 4) if before else None,
        'nailnet_iou': round(float(np.mean(after)), 4) if after else None,
        'outlines': kinds,
    }
    if sheet and tiles:
        while len(tiles) % 4:
            tiles.append(np.full((360, 360, 3), 30, np.uint8))
        cv2.imwrite(str(sheet), np.vstack([np.hstack(tiles[i : i + 4]) for i in range(0, len(tiles), 4)]), [cv2.IMWRITE_JPEG_QUALITY, 85])
    return report


def measure_photo(bgr, truth, landmarker, net, device, gate, before, after, kinds, sheet):
    """One photo: adds each hand-drawn nail's IoU to `before` (nails from the points) and `after` (the site's drawing);
    returns a sheet tile if asked."""
    count, labels = cv2.connectedComponents(truth.astype(np.uint8))
    regions = [labels == i for i in range(1, count) if (labels == i).sum() >= 30]
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    gs = [g for pts, label, score in hands_in(rgb, landmarker) for g in guesses(pts, label, score, palm=True)]
    if not gs:
        return None
    # the hand-drawn nails of the hands MediaPipe found: those near the middle of some nail's crop
    near = [r for r in regions if any(np.hypot(*(np.argwhere(r).mean(0)[::-1] - roi_of(g)[0])) < 1.1 * g['length'] for g in gs)]
    points = [filled(drawn_nail(g), truth.shape) for g in gs]
    site = site_outlines(rgb, gs, net, device, gate)
    for kind, _ in site:
        kinds[kind] += 1
    painted = [mask for _, mask in site if mask is not None]
    for region in near:
        before.append(best_iou(region, points))
        after.append(best_iou(region, painted))
    if not sheet:
        return None
    view = bgr.copy()
    for region in near:
        cnts, _ = cv2.findContours(region.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        cv2.drawContours(view, cnts, -1, (255, 255, 255), 1)
    for kind, mask in site:
        if mask is not None:
            cnts, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            cv2.drawContours(view, cnts, -1, (60, 220, 60) if kind == 'nailnet' else (0, 200, 255), 2)
    s = 360 / max(view.shape[:2])
    view = cv2.resize(view, None, fx=s, fy=s)
    tile = np.full((360, 360, 3), 30, np.uint8)
    tile[: view.shape[0], : view.shape[1]] = view
    return tile


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', required=True)
    ap.add_argument('--data', default=str(HERE / 'data' / 'vpapenko'))
    ap.add_argument('--test-share', type=int, default=50)
    ap.add_argument('--sheet')
    ap.add_argument('--gate', type=float, nargs=2, default=list(SIZE_GATE), metavar=('LOW', 'HIGH'),
                    help="paintMasked's size limits (the site's before 1 Dec 2026: 0.35 2.6)")
    ap.add_argument('--turns', type=int, nargs='+', default=[0, 1, 3],
                    help='quarter turns to measure each photo in (0: only as it is)')
    args = ap.parse_args()
    model = Path(args.model) if Path(args.model).is_absolute() else HERE / args.model
    print(json.dumps(system(model, args.data, args.test_share, args.sheet, tuple(args.gate), tuple(args.turns))))


if __name__ == '__main__':
    main()
