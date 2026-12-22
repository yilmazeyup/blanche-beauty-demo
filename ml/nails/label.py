"""Draws the nails on photos and video frames in one pass, from everything that can point at a nail, for training. It
does what autolabel.py and closeups.py do, with NailNet and a larger SAM together, and keeps why it took each outline,
so the review can look hardest at the doubtful ones.

Where a nail may be:
1. MediaPipe's hands, as on the site. When it finds none, the photo is tried again with a border around it, then
   turned a quarter each way (MediaPipe often misses a hand that fills the frame). Every finger gets a place, as from
   the back of the hand; the outline step decides whether a nail is there.
2. NailNet over the whole photo at four sizes (it is fully convolutional): regions above 0.5 of a nail's size.
3. With --grid, SAM's own proposals on a 12 × 12 grid of points, as in closeups.py, kept when they are nail-shaped,
   skin surrounds them and NailNet draws the same nail.

Each place gets its outline from two models together, the way that fit vpapenko's hand-drawn test nails best
(22 December 2026, 169 nails NailNet never trained on; IoU with the drawn nail, the place shifted a little as a
detector's would be):
- NailNet in its crop around the place, averaged over 9 crops (3 sizes × 3 small turns, each also mirrored): 0.879,
  against 0.876 for one crop;
- SAM 2.1 large, prompted with a tight box around NailNet's outline, a point on its middle and a point on the skin on
  either side, its mask of the size NailNet found: 0.822 (SAM's own first choice: 0.58 to 0.70; it takes the whole
  fingertip);
- the two blended, 0.3 SAM and 0.7 NailNet: 0.884 (0.896 with the place right on the nail). That outline is kept.

Kept are outlines that look like a nail where they are: nail-shaped, NailNet fairly sure of them and SAM in agreement;
where no finger of MediaPipe's supports the place, also with skin around them. Doubtful ones go in the COCO file's
'maybe' list: they train neither way (the nail finder ignores those spots). Each outline carries its evidence:
'evidence' ('hand', 'nailnet' or 'grid'), 'agree' (the IoU of SAM's mask with NailNet's first outline), 'sure'
(NailNet's mean probability over the outline), 'skin' (the share of skin around it) and, from MediaPipe's finger,
'axis' (from the cuticle to the free edge) and 'finger'.

  python ml/nails/label.py --images ml/nails/data/oi-hands/images --out ml/nails/data/oi-hands-label
  python ml/nails/label.py --images ml/nails/data/vpapenko/images --truth ml/nails/data/vpapenko/labels --out /tmp/check

Writes <out>/_annotations.coco.json (as autolabel.py: images as hard links or resized copies in <out>/images, with the
source file's name), report.json and sheet.jpg. The result goes through review.py before it trains.
"""
import argparse
import json
import math
import os
import random
from pathlib import Path

import cv2
import numpy as np
import torch

from autolabel import SITE, guesses, hands_in
from closeups import nail_like, nailnet_agrees, proposals, skin_share
from common import SIZE, SKIP_TITLES, crop_matrix, iou, nail_frame
from model import NailNet, predict

HERE = Path(__file__).parent
SCALES = (320, 480, 640, 960)  # NailNet over the whole photo: its long side at each of these


def turn_points(pts, k, w, h):
    """Points found on the photo turned k quarter turns clockwise (cv2.rotate), back on the photo (w × h)."""
    x, y = pts[:, 0], pts[:, 1]
    if k == 1:
        return np.stack([y, h - 1 - x], 1)
    if k == 2:
        return np.stack([w - 1 - x, h - 1 - y], 1)
    if k == 3:
        return np.stack([w - 1 - y, x], 1)
    return pts


def find_hands(rgb, landmarker):
    """MediaPipe's hands: as the photo is; if none, with a border; if none, turned a quarter, three quarters and half
    (with the border). A list of (21 points, label, score) and how they were found."""
    h, w = rgb.shape[:2]
    found = list(hands_in(rgb, landmarker))
    if found:
        return found, 'as is'
    pad = int(0.3 * max(h, w))
    framed = cv2.copyMakeBorder(rgb, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0))
    found = [(pts - pad, label, score) for pts, label, score in hands_in(framed, landmarker)]
    if found:
        return found, 'border'
    for k, code in ((1, cv2.ROTATE_90_CLOCKWISE), (3, cv2.ROTATE_90_COUNTERCLOCKWISE), (2, cv2.ROTATE_180)):
        for pts, label, score in hands_in(cv2.rotate(framed, code), landmarker):
            found.append(((turn_points(pts, k, framed.shape[1], framed.shape[0]) - pad).astype(np.float32), label, score))
        if found:
            return found, f'turned {k}'
    return [], None


def nailnet_places(rgb, net, device, scales=SCALES, low=12, high=72):
    """NailNet over the whole photo at several sizes: each region above 0.5 whose length (at that size) is that of a
    nail in its crops. A list of dicts with centre, angle, length and width in the photo's pixels, and 'sure'."""
    h, w = rgb.shape[:2]
    out = []
    for side in scales:
        k = side / max(h, w)
        sw, sh = max(16, int(round(w * k / 16)) * 16), max(16, int(round(h * k / 16)) * 16)
        small = cv2.resize(rgb, (sw, sh), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)
        x = torch.from_numpy(small.astype(np.float32).transpose(2, 0, 1) / 127.5 - 1)[None].to(device)
        with torch.no_grad():
            prob = predict(net, x)[0, 0].cpu().numpy()
        count, labels, stats, _ = cv2.connectedComponentsWithStats((prob > 0.5).astype(np.uint8), connectivity=4)
        for i in range(1, count):
            if stats[i, cv2.CC_STAT_AREA] < 40:
                continue
            region = labels == i
            ys, xs = np.nonzero(region)
            hull = cv2.convexHull(np.stack([xs, ys], 1).astype(np.float32))[:, 0]
            centre, angle, length, width = nail_frame(hull)
            if not low <= length <= high or width < 4 or length / max(width, 1) > 3.5:
                continue
            fx, fy = w / sw, h / sh
            out.append({'centre': np.float32([centre[0] * fx, centre[1] * fy]), 'angle': angle,
                        'length': length * (fx + fy) / 2, 'width': width * (fx + fy) / 2, 'sure': float(prob[region].mean())})
    out.sort(key=lambda p: -p['sure'])  # one place per nail: the surest of those within half a length of each other
    kept = []
    for p in out:
        if all(np.hypot(*(p['centre'] - q['centre'])) > 0.5 * max(p['length'], q['length']) for q in kept):
            kept.append(p)
    return kept


def tta_prob(rgb, places, net, device, turns=(-8, 0, 8), sizes=(0.87, 1.0, 1.18)):
    """NailNet's probability around each place (centre, angle, length): the mean over its crops at 3 sizes and 3 small
    turns, each also mirrored (model.predict); crops are 2.2 × the length, as on the site. Per place (probabilities,
    x0, y0): a window of the photo around the place, at (x0, y0), which holds all of its crops."""
    if not places:
        return []
    h, w = rgb.shape[:2]
    mats, patches, windows = [], [], []
    for c, a, length in places:
        half = int(math.ceil(length * max(sizes) * 2.2 * 0.75)) + 2
        x0, y0 = max(0, int(c[0]) - half), max(0, int(c[1]) - half)
        x1, y1 = min(w, int(c[0]) + half + 1), min(h, int(c[1]) + half + 1)
        windows.append((x0, y0, max(x1 - x0, 1), max(y1 - y0, 1)))
        for d in turns:
            for k in sizes:
                m = crop_matrix(c, a + math.radians(d), max(length * k * 2.2, 8))
                mats.append(m)
                patches.append(cv2.warpAffine(rgb, m, (SIZE, SIZE), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT))
    x = torch.from_numpy(np.stack(patches).astype(np.float32).transpose(0, 3, 1, 2) / 127.5 - 1).to(device)
    with torch.no_grad():
        probs = torch.cat([predict(net, x[i : i + 512]) for i in range(0, len(x), 512)])[:, 0].cpu().numpy()
    n = len(turns) * len(sizes)
    out = []
    for i, (x0, y0, ww, hh) in enumerate(windows):
        acc = np.zeros((hh, ww), np.float32)
        for j in range(i * n, (i + 1) * n):
            m = mats[j]
            shifted = np.hstack([m[:, :2], (m[:, :2] @ np.float32([x0, y0]) + m[:, 2])[:, None]]).astype(np.float32)
            acc += cv2.warpAffine(probs[j], shifted, (ww, hh), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderValue=0)
        out.append((acc / n, x0, y0))
    return out


def middle_region(mask, centre):
    """The region of the mask under the centre point, else its largest."""
    count, labels = cv2.connectedComponents(mask.astype(np.uint8), connectivity=4)
    if count < 2:
        return mask.astype(bool)
    h, w = mask.shape
    lab = labels[min(max(int(centre[1]), 0), h - 1), min(max(int(centre[0]), 0), w - 1)]
    if lab == 0:
        lab = 1 + int(np.argmax([(labels == i).sum() for i in range(1, count)]))
    return labels == lab


def outline_of(region):
    """A region as a polygon, or None."""
    contours, _ = cv2.findContours(region.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not contours:
        return None
    poly = cv2.approxPolyDP(max(contours, key=cv2.contourArea), 0.8, True).reshape(-1, 2).astype(np.float32)
    return poly if len(poly) >= 6 else None


def tight_prompts(frame):
    """SAM's prompt for a nail of this frame: a box 1.15 × its length and 1.2 × its width, a point on its middle and a
    point on the skin on either side."""
    c, a, length, width = frame
    u = np.float32([math.cos(a), math.sin(a)])
    n = np.float32([-u[1], u[0]])
    corners = [c + su * u * length * 1.15 / 2 + sn * n * width * 1.2 / 2 for su in (-1, 1) for sn in (-1, 1)]
    box = [float(min(p[0] for p in corners)), float(min(p[1] for p in corners)),
           float(max(p[0] for p in corners)), float(max(p[1] for p in corners))]
    return box, [c.tolist(), (c + n * 0.85 * width).tolist(), (c - n * 0.85 * width).tolist()], [1, 0, 0]


def sam_masks(sam, processor, embeddings, rgb, boxes, points, labels, device):
    """SAM's three masks and scores for each prompt (a box and its points), at the photo's size."""
    inputs = processor(images=rgb, input_boxes=[boxes], input_points=[points], input_labels=[labels], return_tensors='pt').to(device)
    with torch.no_grad():
        res = sam(input_boxes=inputs['input_boxes'], input_points=inputs['input_points'], input_labels=inputs['input_labels'],
                  image_embeddings=embeddings, multimask_output=True)
    masks = processor.post_process_masks(res.pred_masks.cpu(), inputs['original_sizes'].cpu())[0].numpy()
    return masks, res.iou_scores.cpu().numpy()[0]


def outlines(rgb, places, net, sam, processor, embeddings, device):
    """For each place (centre, angle, length): None, or (polygon, mask, info) from the blend of NailNet and SAM; the
    mask is (window, x0, y0), a window of the photo at (x0, y0)."""
    result = [None] * len(places)
    probs = tta_prob(rgb, places, net, device)
    firsts, frames = [], []
    for (p, x0, y0), (c, _, _) in zip(probs, places):
        region = middle_region(p > 0.5, (c[0] - x0, c[1] - y0))
        firsts.append(region)
        poly = outline_of(region) if region.sum() >= 30 else None
        frames.append(nail_frame(poly + np.float32([x0, y0])) if poly is not None else None)
    todo = [i for i, f in enumerate(frames) if f is not None and f[3] > 2]
    if not todo:
        return result
    prompts = [tight_prompts(frames[i]) for i in todo]
    masks, scores = sam_masks(sam, processor, embeddings, rgb, [p[0] for p in prompts], [p[1] for p in prompts],
                              [p[2] for p in prompts], device)
    for k, i in enumerate(todo):
        p, x0, y0 = probs[i]
        hh, ww = p.shape
        c = frames[i][0]
        expected = max(float(firsts[i].sum()), 1.0)
        j = int(np.argmin([abs(math.log(max(float(masks[k, m].sum()), 1.0) / expected)) for m in range(masks.shape[1])]))
        sam_mask = masks[k, j, y0 : y0 + hh, x0 : x0 + ww] > 0
        blend = middle_region((0.3 * sam_mask + 0.7 * p) > 0.5, (c[0] - x0, c[1] - y0))
        poly = outline_of(blend)
        if poly is None:
            continue
        sure = float(p[blend].mean()) if blend.any() else 0.0
        result[i] = (poly + np.float32([x0, y0]), (blend, x0, y0),
                     {'agree': round(float(iou(sam_mask, firsts[i])), 3), 'sure': round(sure, 3), 'sam': round(float(scores[k, j]), 3)})
    return result


def window_iou(a, b):
    """IoU of two masks given as (window, x0, y0)."""
    (ma, ax, ay), (mb, bx, by) = a, b
    x0, y0 = max(ax, bx), max(ay, by)
    x1, y1 = min(ax + ma.shape[1], bx + mb.shape[1]), min(ay + ma.shape[0], by + mb.shape[0])
    if x1 <= x0 or y1 <= y0:
        return 0.0
    inter = np.logical_and(ma[y0 - ay : y1 - ay, x0 - ax : x1 - ax], mb[y0 - by : y1 - by, x0 - bx : x1 - bx]).sum()
    return float(inter / max(ma.sum() + mb.sum() - inter, 1))


def full_mask(window, shape):
    m, x0, y0 = window
    out = np.zeros(shape, bool)
    out[y0 : y0 + m.shape[0], x0 : x0 + m.shape[1]] = m
    return out


def main():
    from mediapipe.tasks.python import BaseOptions, vision
    from transformers import Sam2Model, Sam2Processor

    ap = argparse.ArgumentParser()
    ap.add_argument('--images', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--model', default='runs/round5w/best.pt', help='NailNet weights, for its places and outlines')
    ap.add_argument('--sam', default='sam2.1-hiera-large', help='the SAM 2.1 model in tools/')
    ap.add_argument('--agree', type=float, default=0.6, help="SAM's IoU with NailNet's outline, where no finger supports the place")
    ap.add_argument('--grid', action='store_true', help="also SAM's own proposals on a grid (slow), as closeups.py")
    ap.add_argument('--credits', help="a credits.json: photos whose title points at children, feet … are skipped")
    ap.add_argument('--truth', help='hand-drawn masks with the same names, to measure the outlines against')
    ap.add_argument('--offset', type=int, default=0)
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--device', choices=('cuda', 'mps', 'cpu'))
    args = ap.parse_args()

    device = torch.device(args.device or ('cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu'))
    sam_dir = HERE / 'tools' / args.sam
    processor = Sam2Processor.from_pretrained(sam_dir)
    sam = Sam2Model.from_pretrained(sam_dir).to(device).eval()
    saved = torch.load(HERE / args.model if not Path(args.model).is_absolute() else args.model, map_location='cpu')
    net = NailNet(saved['widths'])
    net.load_state_dict(saved['state'])
    net = net.to(device).eval()
    landmarker = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(SITE / 'vendor' / 'mediapipe' / 'hand_landmarker.task')),
        running_mode=vision.RunningMode.IMAGE, num_hands=2, min_hand_detection_confidence=0.4))

    out = Path(args.out)
    (out / 'images').mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in Path(args.images).iterdir() if p.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp'))
    if args.credits:
        titles = {k: v.get('title') or '' for k, v in json.loads(Path(args.credits).read_text()).items()}
        files = [f for f in files if not SKIP_TITLES.search(titles.get(f.stem, '') or '')]
    files = files[args.offset : args.offset + args.limit if args.limit else None]
    coco = {'images': [], 'annotations': [], 'categories': [{'id': 1, 'name': 'nail'}], 'maybe': []}
    seen = {'images': 0, 'with_hands': 0, 'hands_found_by': {}, 'places': {'hand': 0, 'nailnet': 0, 'grid': 0},
            'kept': {'hand': 0, 'nailnet': 0, 'grid': 0}, 'maybe': 0, 'photos_kept': 0}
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
        pixel = processor(images=rgb, return_tensors='pt').to(device)
        with torch.no_grad():
            embeddings = sam.get_image_embeddings(pixel['pixel_values'])
        kept, maybe = [], []  # (poly, mask, info); doubtful outlines train neither way

        def keep(poly, mask, info, into):
            for pile in (kept, maybe):
                for i, (_, other, other_info) in enumerate(pile):
                    if window_iou(mask, other) > 0.4:
                        if pile is into:
                            rank = lambda x: (x['evidence'] == 'hand', x.get('sure', 0))
                            if rank(info) > rank(other_info):
                                pile[i] = (poly, mask, info)
                            return
                        if pile is kept:  # a doubtful outline over a kept one: the kept one stands
                            return
                        del pile[i]  # a kept outline over a doubtful one replaces it
                        break
            into.append((poly, mask, info))

        # 1. MediaPipe's fingers and 2. NailNet over the whole photo
        hands, how = find_hands(rgb, landmarker)
        if hands:
            seen['with_hands'] += 1
            seen['hands_found_by'][how] = seen['hands_found_by'].get(how, 0) + 1
        gs = [g for pts, label, score in hands for g in guesses(pts, label, 0.0)]
        found = [p for p in nailnet_places(rgb, net, device) if p['sure'] >= 0.6][:40]
        seen['places']['hand'] += len(gs)
        seen['places']['nailnet'] += len(found)
        places = [(g['cuticle'] + g['axis'] * g['length'] / 2, float(np.arctan2(g['axis'][1], g['axis'][0])), g['length']) for g in gs]
        places += [(p['centre'], p['angle'], p['length']) for p in found]
        kinds = ['hand'] * len(gs) + ['nailnet'] * len(found)
        for k, res in enumerate(outlines(rgb, places, net, sam, processor, embeddings, device)):
            if res is None:
                continue
            poly, mask, info = res
            info['evidence'] = kinds[k]
            m, x0, y0 = mask
            info['skin'] = round(skin_share(rgb[y0 : y0 + m.shape[0], x0 : x0 + m.shape[1]], m, nail_frame(poly)[3]), 3)
            if kinds[k] == 'hand':
                info['axis'] = [round(float(gs[k]['axis'][0]), 4), round(float(gs[k]['axis'][1]), 4)]
                info['finger'] = gs[k]['finger']
            shaped = nail_like(mask[0]) is not None
            if kinds[k] == 'hand':
                good = shaped and info['sure'] >= 0.6 and info['agree'] >= 0.5
            else:
                good = shaped and info['sure'] >= 0.75 and info['agree'] >= args.agree and info['skin'] >= 0.2
            if good:
                keep(poly, mask, info, kept)
            elif info['sure'] >= 0.4:
                keep(poly, mask, info, maybe)
        # 3. SAM's own proposals, checked by NailNet as in closeups.py
        if args.grid:
            low, sc, sizes = proposals(rgb, processor, sam, device)
            grid = (low > 0).numpy()
            order = [i for i in np.argsort(-sc.numpy()) if sc[i] >= 0.88 and 0.002 <= grid[i].mean() <= 0.2]
            if order:
                full = processor.post_process_masks(low[order][None, :, None], sizes)[0][:, 0].numpy()
                seen['places']['grid'] += len(order)
                for k in range(len(order)):
                    mask = full[k] > 0
                    poly = nail_like(mask)
                    if poly is None or skin_share(rgb, mask, nail_frame(poly)[3]) < 0.3:
                        continue
                    agree = nailnet_agrees(rgb, poly, net, device)
                    if agree >= 0.75:
                        keep(poly, (mask, 0, 0), {'evidence': 'grid', 'agree': round(agree, 3)}, kept)
        if not kept and not maybe:
            continue
        seen['photos_kept'] += 1
        for _, _, info in kept:
            seen['kept'][info['evidence']] += 1
        seen['maybe'] += len(maybe)
        image_id = len(coco['images']) + 1
        name = f'{image_id:05d}{file.suffix.lower()}'
        target = out / 'images' / name
        if scale < 1:
            cv2.imwrite(str(target), bgr, [cv2.IMWRITE_JPEG_QUALITY, 92])
        elif not target.exists():
            os.link(file.resolve(), target)
        coco['images'].append({'id': image_id, 'file_name': f'images/{name}', 'width': w, 'height': h, 'source': file.name,
                               'hands': len(hands), 'hands_found': how})
        for poly, _, info in kept:
            x, y, bw, bh = cv2.boundingRect(poly.astype(np.int32))
            coco['annotations'].append({'id': len(coco['annotations']) + 1, 'image_id': image_id, 'category_id': 1, 'iscrowd': 0,
                                        'segmentation': [poly.flatten().round(1).tolist()],
                                        'area': float(cv2.contourArea(poly)), 'bbox': [x, y, bw, bh], **info})
        for poly, _, info in maybe:
            coco['maybe'].append({'image_id': image_id, 'segmentation': [poly.flatten().round(1).tolist()], **info})
        if len(examples) < 400:
            examples.append((bgr, [p for p, _, _ in kept], [p for p, _, _ in maybe]))
        if args.truth:
            mask_file = next((p for p in Path(args.truth).iterdir() if p.stem == file.stem), None)
            if mask_file is not None:
                truth = cv2.resize(cv2.imread(str(mask_file), cv2.IMREAD_GRAYSCALE), (w, h), interpolation=cv2.INTER_NEAREST) > 127
                count, labels = cv2.connectedComponents(truth.astype(np.uint8))
                regions = [labels == i for i in range(1, count) if (labels == i).sum() >= 30]
                truth_total += len(regions)
                for region in regions:
                    best = max((iou(full_mask(m, region.shape), region) for _, m, _ in kept), default=0.0)
                    if best >= 0.5:
                        truth_found += 1
                        truth_scores.append(best)
        if seen['images'] % 25 == 0:
            print(json.dumps(seen), flush=True)
            (out / '_annotations.coco.json').write_text(json.dumps(coco))

    (out / '_annotations.coco.json').write_text(json.dumps(coco))
    report = dict(seen)
    if args.truth:
        report['truth'] = {'nails': truth_total, 'found': truth_found,
                           'mean_iou_found': round(float(np.mean(truth_scores)), 4) if truth_scores else None}
    (out / 'report.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report))
    if examples:
        random.seed(4)
        tiles = []
        for bgr, polys, doubtful in random.sample(examples, min(36, len(examples))):
            view = bgr.copy()
            cv2.polylines(view, [p.astype(np.int32) for p in polys], True, (60, 220, 60), max(1, view.shape[1] // 400))
            cv2.polylines(view, [p.astype(np.int32) for p in doubtful], True, (0, 200, 255), max(1, view.shape[1] // 500))
            s = 300 / max(view.shape[:2])
            view = cv2.resize(view, (round(view.shape[1] * s), round(view.shape[0] * s)))
            tile = np.full((300, 300, 3), 30, np.uint8)
            tile[: view.shape[0], : view.shape[1]] = view
            tiles.append(tile)
        while len(tiles) % 6:
            tiles.append(np.full((300, 300, 3), 30, np.uint8))
        cv2.imwrite(str(out / 'sheet.jpg'), np.vstack([np.hstack(tiles[i : i + 6]) for i in range(0, len(tiles), 6)]), [cv2.IMWRITE_JPEG_QUALITY, 85])


if __name__ == '__main__':
    main()
