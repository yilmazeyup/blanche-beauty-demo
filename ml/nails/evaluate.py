"""Measures how well the colour lands on the real nails, the way the site paints it, before and with NailNet.

For each test photo (the hand-drawn test half of vpapenko, as prepare.py splits it), MediaPipe finds the hands and every
finger's nail is guessed the site's way (autolabel.guesses, as from the back of the hand). Then the steps of
js/live-nails.js for a photo, one by one:

- roiOf: the crop around each nail, centred on it, turned up, 2.2 × its natural length; NailNet looks at it and at its
  mirror image (model.predict).
- nailShape: of the regions above 0.5, the one with most pixels in the middle band of the crop, as its convex hull, and
  NailNet's mean probability over it.
- nailToPaint: an outline far too small or too large for the finger (SIZE_GATE), or small and faint (under half the
  nail's area at a mean under 0.8), is no nail.
- the side of the hand: MediaPipe's, unless NailNet is sure (SURE) of nails on two fingers, or on one when only one
  finger is held out; on a hand MediaPipe turned around, only nails NailNet is sure of are painted. Seen from the palm,
  only curled fingers show a nail.
- strays: where two outlines overlap by more than 15 % of the smaller one, the one farther from the middle of its own
  crop is not drawn.
- A nail NailNet does not see is not painted (since 22 December 2026; before, it was drawn from the points).

Each hand-drawn nail of a found hand then counts the IoU of the outline drawn over it that fits it best, or 0. The
nails from the points alone, on the side MediaPipe says, give the "before".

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

from autolabel import FINGERS, SITE, back_of_hand, guesses, hands_in, nail_shows
from common import SIZE, crop_matrix
from model import NailNet, predict

HERE = Path(__file__).parent
# js/live-nails.js paintMasked: the outline's area against the nail the points expect (an ellipse of the natural length
# and the nail's width). Real nails cover about twice that, long ones three or four times.
SIZE_GATE = (0.2, 6.0)
SURE = 0.9  # js/live-nails.js SURE: NailNet's mean probability over a nail it is sure of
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
    return {'hull': hull, 'area': float(cv2.contourArea(hull)), 'sure': float(prob[best].mean()),
            'off': math.hypot((xs.min() + xs.max() + 1) / 2 - SIZE / 2, (ys.min() + ys.max() + 1) / 2 - SIZE / 2)}


def paintable(g, shape, roi, gate=SIZE_GATE):
    """nailToPaint: a believable size for the finger, and not a small faint patch."""
    ratio = shape['area'] / max(math.pi / 4 * g['length'] * g['width'] * (SIZE / roi[2]) ** 2, 1)
    return gate[0] <= ratio <= gate[1] and (ratio >= 0.5 or shape['sure'] >= 0.8)


def bend(pts, finger):
    """bendOf: the cosine between a finger's first bone and its last, 1 when straight."""
    joint, tip = FINGERS[finger][:2]
    a = pts[joint - 1] - pts[joint - 2]
    b = pts[tip] - pts[joint]
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-6))


def hand_nails(rgb, pts, label, score, net, device, gate=SIZE_GATE):
    """One hand as the site paints a photo: every finger's guess, and the nails it paints on this hand as (guess, (shape,
    roi) or None for a nail NailNet does not see)."""
    every = guesses(pts, label, 0.0, palm=True)  # a score under 0.6 leaves the side open: every finger, as from the back
    rois = [roi_of(g) for g in every]
    shapes = [nail_shape(p) for p in answers(rgb, rois, net, device)]
    found = [(s, r) if s is not None and paintable(g, s, r, gate) else None for g, s, r in zip(every, shapes, rois)]
    told = True if score < 0.6 else back_of_hand(pts, label)
    straight = sum(bend(pts, f) > 0.5 for f in (1, 2, 3, 4))
    shown = sum(1 for g, f in zip(every, found) if g['finger'] > 0 and f is not None and f[0]['sure'] >= SURE)
    back = told or shown >= max(1, min(2, straight))
    own = []
    for g, f in zip(every, found):
        if not nail_shows(pts, g['finger'], back):
            continue
        if f is not None and back and not told and f[0]['sure'] < SURE:
            f = None  # a hand MediaPipe turned around: only nails NailNet is sure of
        own.append((g, f))
    return every, own


def in_photo(points, roi):
    """Crop pixels (the hull's corners, as the site counts them) back to the photo's pixels."""
    back = cv2.invertAffineTransform(crop_matrix(*roi))
    return (np.float32(points) - 0.5) @ back[:, :2].T + back[:, 2]


def filled(poly, shape):
    out = np.zeros(shape, np.uint8)
    cv2.fillPoly(out, [np.round(np.float32(poly) * 16).astype(np.int32)], 1, shift=4)
    return out > 0


def site_outlines(rgb, nails):
    """What the site draws for the nails of the found hands, [(guess, (shape, roi) or None)]: per nail ('nailnet', mask),
    ('skipped', None) for a stray, or ('missed', None) where NailNet sees no nail."""
    hw = rgb.shape[:2]
    drawn = [(i, filled(in_photo(f[0]['hull'], f[1]), hw), f[0]['off']) for i, (_, f) in enumerate(nails) if f is not None]
    skip = set()
    for x in range(len(drawn)):
        for y in range(x + 1, len(drawn)):
            (i, a, a_off), (j, b, b_off) = drawn[x], drawn[y]
            if np.logical_and(a, b).sum() > 0.15 * min(a.sum(), b.sum()):
                skip.add(i if a_off > b_off else j)
    masks = {i: mask for i, mask, _ in drawn}
    return [('missed', None) if f is None else ('skipped', None) if i in skip else ('nailnet', masks[i])
            for i, (_, f) in enumerate(nails)]


def best_iou(region, masks):
    best = 0.0
    for mask in masks:
        inter = np.logical_and(mask, region).sum()
        if inter:
            best = max(best, inter / np.logical_or(mask, region).sum())
    return float(best)


def system(model, data=HERE / 'data' / 'vpapenko', test_share=50, sheet=None, gate=SIZE_GATE, turns=(0, 1, 3), finder=None):
    """The whole chain on the test photos, for the weights in `model` (a best.pt): the mean IoU of each hand-drawn nail
    of a found hand with the nails drawn from the points, and with what the site draws with NailNet; each photo as it is
    and turned by the quarter turns in `turns` (counter-clockwise)."""
    from mediapipe.tasks.python import BaseOptions, vision

    device = torch.device('cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu')
    saved = torch.load(model, map_location='cpu')
    net = NailNet(saved['widths'])
    net.load_state_dict(saved['state'])
    net = net.to(device).eval()
    landmarker = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(SITE / 'vendor' / 'mediapipe' / 'hand_landmarker.task')),
        running_mode=vision.RunningMode.IMAGE, num_hands=2, min_hand_detection_confidence=0.4))
    finder_net = load_finder(finder, device) if finder else None

    data = Path(data)
    before, after, tiles = [], [], []
    kinds = {'nailnet': 0, 'skipped': 0, 'missed': 0}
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
            tile = measure_photo(view, truth, landmarker, net, device, gate, before, after, kinds, sheet and turn == 0, finder_net)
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


def measure_photo(bgr, truth, landmarker, net, device, gate, before, after, kinds, sheet, finder=None):
    """One photo: adds each hand-drawn nail's IoU to `before` (nails from the points) and `after` (the site's drawing);
    returns a sheet tile if asked."""
    count, labels = cv2.connectedComponents(truth.astype(np.uint8))
    regions = [labels == i for i in range(1, count) if (labels == i).sum() >= 30]
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    hands = list(hands_in(rgb, landmarker))
    gs = [g for pts, label, score in hands for g in guesses(pts, label, score, palm=True)]  # the points, MediaPipe's side
    every, nails = [], []
    for pts, label, score in hands:
        all_of_hand, own = hand_nails(rgb, pts, label, score, net, device, gate)
        every += all_of_hand
        nails += own
    if not every:
        return None
    if finder is not None:  # the nails the finder adds (as site_paint), which may also take a finger's place as strays
        from finder import find

        outlined = [g for g, f in nails if f is not None]
        found = find(finder, rgb, device, sides=FINDER_SIDES) if FINDER_SIDES else find(finder, rgb, device)
        nails += free_nails(rgb, found, outlined, net, device, gate)
    # the hand-drawn nails of the hands MediaPipe found: those near the middle of some finger's nail crop
    near = [r for r in regions if any(np.hypot(*(np.argwhere(r).mean(0)[::-1] - roi_of(g)[0])) < 1.1 * g['length'] for g in every)]
    points = [filled(drawn_nail(g), truth.shape) for g in gs]
    site = site_outlines(rgb, nails)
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


# ── Held-out sets of whole photos (phoneset.py) and photos without a hand ─────────────────────────────────────────


def load_set(folder):
    """A test set made by phoneset.py: (name, photo, nails) with nails a mask of 0 (no nail), 1… (one per nail) and
    255 (a spot left out of the score both ways)."""
    folder = Path(folder)
    for image in sorted((folder / 'images').glob('*.jpg')):
        nails = cv2.imread(str(folder / 'masks' / f'{image.stem}.png'), cv2.IMREAD_GRAYSCALE)
        bgr = cv2.imread(str(image))
        if nails is None or bgr is None:
            continue
        yield image.stem, bgr, nails


def load_net(model, device):
    saved = torch.load(model, map_location='cpu')
    net = NailNet(saved['widths'])
    net.load_state_dict(saved['state'])
    return net.to(device).eval()


def hand_landmarker(confidence=0.5):
    """MediaPipe's hand landmarker as the site sets it up (js/live-nails.js: 0.5), for single photos."""
    from mediapipe.tasks.python import BaseOptions, vision

    return vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(SITE / 'vendor' / 'mediapipe' / 'hand_landmarker.task')),
        running_mode=vision.RunningMode.IMAGE, num_hands=2, min_hand_detection_confidence=confidence))


FREE_SURE = 0.85  # js/live-nails.js FREE_SURE: the finder's mean probability over a nail no hand of MediaPipe's holds
FINDER_SIDES = None  # the finder's scales (the frame's short side), as vendor/nails/finder.json gives them; None: finder.SIDES
TAKEN = 0.8  # a found nail within this many nail lengths of a finger's crop is that finger's nail (js TAKEN)
FREE_NAILNET = SURE  # js/live-nails.js FREE_NAILNET: NailNet's mean probability over a found nail's outline
COMPANY = (0.5, 2.0, 5.0)  # js COMPANY: another nail between these times its length, within this many lengths of it (always)
MAX_FREE = 10  # js MAX_FREE: at most this many found nails go to NailNet per frame, the surest
CHECK_FILE = None  # the nail check (train_check.py weights), set by --check: a found nail must pass it too
CHECK_SURE = 0.9  # js/live-nails.js CHECK_SURE: the check's probability that a found nail is a nail at the end of a finger
_checks = {}


def check_net(device):
    """The nail check of --check on this device (loaded once), or None."""
    if CHECK_FILE is None:
        return None
    key = (str(CHECK_FILE), str(device))
    if key not in _checks:
        from model import NailCheck

        saved = torch.load(CHECK_FILE, map_location='cpu')
        net = NailCheck(saved['widths'])
        net.load_state_dict(saved['state'])
        _checks[key] = net.to(device).eval()
    return _checks[key]


def site_angle(n):
    """The direction a found nail points on the site (js/live-nails.js findNails): the finder's where it knows it, else up
    the frame."""
    a = n['angle']
    return a if n['pointed'] or math.sin(a) < 0 else a + math.pi


def check_of(rgb, n, angle, check, device):
    """The nail check's probability for a found nail: its crop of CONTEXT nail lengths, the nail pointing up."""
    from train_check import check_crop

    x = check_crop(rgb, n['centre'], angle, n['length']).astype(np.float32).transpose(2, 0, 1)[None] / 127.5 - 1
    with torch.no_grad():
        return float(torch.sigmoid(check(torch.from_numpy(x).to(device)))[0])


def in_company(n, others):
    """company: whether another nail (a dict with centre and length) of about the same size lies near this one; a hand
    shows its nails side by side, while a lone lip, eye, badge or lamp has none."""
    return any(o is not n and COMPANY[0] <= n['length'] / max(o['length'], 1e-6) <= COMPANY[1]
               and np.hypot(*(np.float32(n['centre']) - np.float32(o['centre']))) <= COMPANY[2] * max(n['length'], o['length'])
               for o in others)
def free_nails(rgb, found, fingers, net, device, gate=SIZE_GATE):
    """The nails the finder sees where none of `fingers` is (MediaPipe's fingers with an outline; a hand it misses, a
    finger out of its view, a crop its points put beside the nail), as
    the site paints them: NailNet's outline in a crop around each, as for a finger, kept when NailNet is sure of it (SURE)
    and its size fits the finder's nail. Returns [(guess, (shape, roi) or None)] like hand_nails."""
    out = []
    free = [n for n in found if n['sure'] >= FREE_SURE
            and not any(np.hypot(*(n['centre'] - roi_of(g)[0])) < TAKEN * max(g['length'], n['length']) for g in fingers)]
    check = check_net(device)
    for n in sorted(free, key=lambda n: -n['sure'])[:MAX_FREE]:
        angle = site_angle(n)
        u = np.float32([math.cos(angle), math.sin(angle)])
        g = {'finger': -1, 'length': n['length'], 'width': n['width'], 'axis': u, 'cuticle': n['centre'] - u * n['length'] / 2,
             'centre': n['centre'], 'sure': n['sure']}
        roi = roi_of(g)
        shape = nail_shape(answers(rgb, [roi], net, device)[0])
        ok = shape is not None and paintable(g, shape, roi, gate) and shape['sure'] >= FREE_NAILNET
        if ok and check is not None:  # and a finger around it
            g['check'] = check_of(rgb, n, angle, check, device)
            ok = g['check'] >= CHECK_SURE
        out.append((g, (shape, roi) if ok else None))
    # a found nail is painted only in company (another painted nail of about its size near it: a finger's of MediaPipe or
    # another found one), however sure the models are of it: the last mistakes on the photos with no hand were lone lamps
    # and lights at the frame's edge that all three models were sure of
    anchors = [{'centre': roi_of(g)[0], 'length': g['length']} for g in fingers] + [g for g, f in out if f is not None]
    return [(g, f if f is None or in_company(g, anchors) else None) for g, f in out]


def site_paint(rgb, landmarker, net, device, gate=SIZE_GATE, finder=None):
    """The nails the site paints on a photo (MediaPipe's hands, NailNet's outlines, the site's checks, and with a finder
    the nails it sees where MediaPipe has no finger), as masks."""
    from finder import find

    nails = []
    for pts, label, score in hands_in(rgb, landmarker):
        nails += hand_nails(rgb, pts, label, score, net, device, gate)[1]
    if finder is not None:
        outlined = [g for g, f in nails if f is not None]  # a finger the found nail would double: only one with an outline
        found = find(finder, rgb, device, sides=FINDER_SIDES) if FINDER_SIDES else find(finder, rgb, device)
        nails += free_nails(rgb, found, outlined, net, device, gate)
    return [mask for kind, mask in site_outlines(rgb, nails) if mask is not None]


def score_photo(painted, nails, scores, false):
    """Each nail of the photo adds its best IoU with a painted mask (0: missed) to `scores`; each painted mask that
    matches no nail (IoU < 0.3) and lies mostly outside the spots left out adds to `false`. Returns the photo's misses."""
    ids = [i for i in np.unique(nails) if 0 < i < 255]
    ignore = nails == 255
    misses = 0
    for i in ids:
        best = best_iou(nails == i, painted)
        scores.append(best)
        misses += best < 0.5
    for mask in painted:
        if max((best_iou(mask, [nails == i]) for i in ids), default=0.0) < 0.3 and np.logical_and(mask, ignore).sum() < 0.5 * mask.sum():
            false.append(1)
    return misses


def crop_scores(rgb, nails, net, device):
    """NailNet on the crop around each nail, as prepare.py measures (common.standard_crop): its IoU per nail."""
    from common import standard_crop
    from model import predict as both_ways

    out = []
    for i in [i for i in np.unique(nails) if 0 < i < 255]:
        cnts, _ = cv2.findContours((nails == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        if not cnts:
            continue
        poly = max(cnts, key=cv2.contourArea).reshape(-1, 2).astype(np.float32)
        if len(poly) < 3:
            continue
        patch, truth = standard_crop(rgb, [poly], 0)
        x = torch.from_numpy(patch.astype(np.float32).transpose(2, 0, 1) / 127.5 - 1)[None].to(device)
        with torch.no_grad():
            pred = (both_ways(net, x)[0, 0] > 0.5).cpu().numpy()
        inter, union = np.logical_and(pred, truth).sum(), np.logical_or(pred, truth).sum()
        out.append(1.0 if union == 0 else float(inter / union))
    return out


def load_finder(path, device):
    saved = torch.load(path, map_location='cpu')
    net = NailNet(saved['widths'], out=saved.get('out', 1))
    net.load_state_dict(saved['state'])
    return net.to(device).eval()


def phone(model, folder, painter=None, finder=None):
    """A phoneset.py test set, the whole chain as the site runs it: every nail counts, also those of hands MediaPipe
    does not find. nails; recall (nails painted with IoU ≥ 0.5); iou (each nail's best IoU, 0 when missed); false
    (painted nails where there is none, per photo); crop_iou (NailNet alone on a crop around each nail)."""
    device = torch.device('mps' if torch.backends.mps.is_available() else 'cuda' if torch.cuda.is_available() else 'cpu')
    net = load_net(model, device)
    landmarker = hand_landmarker()
    finder_net = load_finder(finder, device) if finder else None
    painter = painter or (lambda rgb: site_paint(rgb, landmarker, net, device, finder=finder_net))
    scores, false, crops, photos = [], [], [], 0
    for _, bgr, nails in load_set(folder):
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        photos += 1
        score_photo(painter(rgb), nails, scores, false)
        crops += crop_scores(rgb, nails, net, device)
    return {'photos': photos, 'nails': len(scores), 'recall': round(float(np.mean([s >= 0.5 for s in scores])), 4) if scores else None,
            'iou': round(float(np.mean(scores)), 4) if scores else None,
            'iou_found': round(float(np.mean([s for s in scores if s >= 0.5])), 4) if any(s >= 0.5 for s in scores) else None,
            'false_per_photo': round(len(false) / max(photos, 1), 4), 'crop_iou': round(float(np.mean(crops)), 4) if crops else None}


def user_points(model, points_file, folder, finder=None):
    """The user's own phone frames (testsets/user-src) with each nail's middle marked by eye (user-points.json): how
    many of those nails the site paints (a painted nail covering the point)."""
    device = torch.device('mps' if torch.backends.mps.is_available() else 'cuda' if torch.cuda.is_available() else 'cpu')
    net = load_net(model, device)
    landmarker = hand_landmarker()
    finder_net = load_finder(finder, device) if finder else None
    marks = json.loads(Path(points_file).read_text())
    found, total, painted_all = 0, 0, 0
    per = {}
    for name, pts in marks.items():
        if name.startswith('_'):
            continue
        bgr = cv2.imread(str(Path(folder) / f'{name}.jpg'))
        masks = site_paint(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), landmarker, net, device, finder=finder_net)
        hit = sum(any(m[int(y), int(x)] for m in masks) for x, y, _ in pts)
        per[name] = f'{hit}/{len(pts)} ({len(masks)} painted)'
        found += hit
        total += len(pts)
        painted_all += len(masks)
    return {'found': found, 'nails': total, 'painted': painted_all, 'frames': per}


def finder_only(finder, phone_folder=None, no_hand_folder=None, thresholds=(0.5, 0.7, 0.85, 0.9, 0.95)):
    """The nail finder alone (finder.find, as the site runs it), at several thresholds: on a phoneset.py set, its
    precision and recall against the drawn nails (finder.match); on photos with no hand, the nails it finds per photo."""
    from finder import find, match

    device = torch.device('mps' if torch.backends.mps.is_available() else 'cuda' if torch.cuda.is_available() else 'cpu')
    net = load_finder(finder, device)
    out = {}
    if phone_folder:
        stats = {t: [0, 0, 0] for t in thresholds}
        for _, bgr, nails in load_set(phone_folder):
            found = find(net, cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), device, **({'sides': FINDER_SIDES} if FINDER_SIDES else {}))
            for t in thresholds:
                right, wrong, drawn = match([n for n in found if n['sure'] >= t], nails)
                stats[t] = [stats[t][0] + right, stats[t][1] + wrong, stats[t][2] + drawn]
        out['phone'] = {str(t): {'precision': round(r / max(r + w, 1), 4), 'recall': round(r / max(d, 1), 4)} for t, (r, w, d) in stats.items()}
    if no_hand_folder:
        counts = {t: [] for t in thresholds}
        for image in sorted(Path(no_hand_folder).glob('*.jpg')):
            bgr = cv2.imread(str(image))
            if bgr is None:
                continue
            found = find(net, cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), device, **({'sides': FINDER_SIDES} if FINDER_SIDES else {}))
            for t in thresholds:
                counts[t].append(sum(n['sure'] >= t for n in found))
        out['no_hands'] = {str(t): round(float(np.mean(c)), 4) for t, c in counts.items()}
    return out


def no_hands(model, folder, painter=None, finder=None):
    """Photos with no hand at all (faces, make-up, rooms …): how many nails the site paints on them."""
    device = torch.device('mps' if torch.backends.mps.is_available() else 'cuda' if torch.cuda.is_available() else 'cpu')
    net = load_net(model, device)
    landmarker = hand_landmarker()
    finder_net = load_finder(finder, device) if finder else None
    painter = painter or (lambda rgb: site_paint(rgb, landmarker, net, device, finder=finder_net))
    counts = []
    for image in sorted(Path(folder).glob('*.jpg')):
        bgr = cv2.imread(str(image))
        if bgr is None:
            continue
        s = min(1.0, 1280 / max(bgr.shape[:2]))
        if s < 1:
            bgr = cv2.resize(bgr, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        counts.append(len(painter(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))))
    return {'photos': len(counts), 'false_nails': int(sum(counts)), 'photos_with_false': int(sum(c > 0 for c in counts)),
            'false_per_photo': round(float(np.mean(counts)), 4) if counts else None}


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
    ap.add_argument('--phone', nargs='*', default=[], help='phoneset.py test sets (testsets/…) to measure too')
    ap.add_argument('--no-hands', nargs='*', default=[], help='folders of photos with no hand, for nails painted where there are none')
    ap.add_argument('--user', nargs=2, metavar=('POINTS', 'FOLDER'), help="the user's own frames: user-points.json and their folder")
    ap.add_argument('--finder', help='the nail finder (train_finder.py best.pt): the site with it')
    ap.add_argument('--no-vpapenko', action='store_true')
    ap.add_argument('--sides', type=int, nargs='+', help="the finder's scales (default: finder.SIDES)")
    ap.add_argument('--free', type=float, nargs=2, metavar=('FINDER', 'NAILNET'),
                    help='how sure the finder and NailNet must be of a found nail (default: FREE_SURE and FREE_NAILNET)')
    ap.add_argument('--check', help='the nail check (train_check.py best.pt): a found nail must pass it too')
    ap.add_argument('--check-sure', type=float, help='how sure the check must be (default: CHECK_SURE)')
    args = ap.parse_args()
    global FINDER_SIDES, FREE_SURE, FREE_NAILNET, CHECK_FILE, CHECK_SURE
    FINDER_SIDES = tuple(args.sides) if args.sides else None
    if args.free:
        FREE_SURE, FREE_NAILNET = args.free
    if args.check:
        CHECK_FILE = Path(args.check) if Path(args.check).is_absolute() else HERE / args.check
    if args.check_sure is not None:
        CHECK_SURE = args.check_sure
    model = Path(args.model) if Path(args.model).is_absolute() else HERE / args.model
    report = {} if args.no_vpapenko else {'vpapenko': system(model, args.data, args.test_share, args.sheet, tuple(args.gate), tuple(args.turns),
                                                             finder=args.finder)}
    for folder in args.phone:
        report[Path(folder).name] = phone(model, folder, finder=args.finder)
    for folder in args.no_hands:
        report[Path(folder).name] = no_hands(model, folder, finder=args.finder)
    if args.user:
        report['user'] = user_points(model, args.user[0], args.user[1], finder=args.finder)
    if args.finder:
        report['finder_alone'] = finder_only(args.finder, args.phone[0] if args.phone else None, args.no_hands[0] if args.no_hands else None)
    print(json.dumps(report))


if __name__ == '__main__':
    main()
