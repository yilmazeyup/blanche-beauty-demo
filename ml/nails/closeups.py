"""Draws the nails on close-up photos, where no whole hand is in view and autolabel.py has nothing to go on.

0. With --credits (collect_openverse.py's credits.json), photos whose title points at feet, children, costumes or
   hardware are skipped before anything else; with --skip-used, so are photos a dataset in that folder already holds.
1. SAM 2.1 tiny proposes every object it sees: a grid of points, one mask per point.
2. Masks that are not nail-shaped are left out: too small or too large, not compact, too long and thin.
3. A nail sits in a finger: at least --skin (30 %) of a thin ring around the candidate must have the colour of skin.
   On the photos checked by eye this kept 95 % of the nails and dropped half of the things that were not.
4. NailNet, as trained so far, checks the rest. It looks at the crop around each candidate, the way the site does, and
   draws its own outline. A candidate counts as a nail only when the two outlines agree (IoU ≥ --agree, 0.75). Since
   round 2 NailNet has also learnt to answer "no nail here" (prepare.py's wrong.txt), so this check rejects too.

Two different models have to agree, so a candidate passes only when both see a nail there. The result still goes
through review.py before it trains.

  python ml/nails/closeups.py --images ml/nails/data/blanche/images --model runs/round2/best.pt --out ml/nails/data/blanche-closeup

Writes <out>/_annotations.coco.json and hard links to the images, as autolabel.py does, plus sheet.jpg to check by eye,
and report.json with what was dropped at which step. --offset and --limit take a slice of the photos left after step 0
(sorted by name), so a large folder can be labelled in parts, each part into its own --out.
"""
import argparse
import json
import os
import random
import re
from pathlib import Path

import cv2
import numpy as np
import torch

from common import SIZE, crop, crop_matrix, iou, nail_frame
from model import NailNet, predict

HERE = Path(__file__).parent
GRID = 12
BATCH = 48
SKIP_TITLES = re.compile(r'\b(feet|foot|toes?|toenails?|pedicures?|child(ren)?|kids?|bab(y|ies)|toddlers?|infants?|girls?|'
                         r'boys?|daughters?|sons?|school|costumes?|cosplay|halloween|zombies?|blood|horror|claws?|'
                         r'mannequins?|dolls?|barbie|sexy|nude|lingerie|bikini|hammer|screws?|rusty|lumber|carpentry|'
                         r'construction|soles?|bare ?f(ee|oo)t)\b', re.I)


def proposals(rgb, processor, sam, device):
    """SAM's best mask for each point of a GRID × GRID lattice, at 256 × 256, with its score."""
    h, w = rgb.shape[:2]
    points = [[(i + 0.5) * w / GRID, (j + 0.5) * h / GRID] for j in range(GRID) for i in range(GRID)]
    pixel = processor(images=rgb, return_tensors='pt').to(device)
    with torch.no_grad():
        embeddings = sam.get_image_embeddings(pixel['pixel_values'])
    low, scores = [], []
    for s in range(0, len(points), BATCH):
        chunk = points[s : s + BATCH]
        inputs = processor(images=rgb, input_points=[[[p] for p in chunk]], input_labels=[[[1] for _ in chunk]], return_tensors='pt').to(device)
        with torch.no_grad():
            res = sam(input_points=inputs['input_points'], input_labels=inputs['input_labels'], image_embeddings=embeddings, multimask_output=True)
        best = res.iou_scores[0].argmax(-1)
        idx = torch.arange(len(chunk))
        low.append(res.pred_masks[0, idx, best].cpu())
        scores.append(res.iou_scores[0, idx, best].cpu())
    return torch.cat(low), torch.cat(scores), pixel['original_sizes'].cpu()


def nail_like(region):
    """A compact, not too long, mostly convex region."""
    area = float(region.sum())
    contours, _ = cv2.findContours(region.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not contours:
        return None
    contour = max(contours, key=cv2.contourArea)
    if area / max(cv2.contourArea(cv2.convexHull(contour)), 1) < 0.9:
        return None
    poly = cv2.approxPolyDP(contour, 0.8, True).reshape(-1, 2).astype(np.float32)
    if len(poly) < 6:
        return None
    _, _, length, width = nail_frame(poly)
    if width <= 0 or not 1.0 <= length / width <= 3.2:
        return None
    return poly


def skin_share(rgb, region, width):
    """The share of a ring around the candidate (30 % of its width wide) that has the colour of skin in YCrCb, a range
    wide enough for light and dark skin."""
    r = max(3, int(round(width * 0.3)))
    mask = region.astype(np.uint8)
    ring = cv2.dilate(mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))) & (1 - mask)
    if not ring.any():
        return 0.0
    ycc = cv2.cvtColor(rgb, cv2.COLOR_RGB2YCrCb)
    cr, cb = ycc[..., 1], ycc[..., 2]
    skin = (cr >= 133) & (cr <= 180) & (cb >= 77) & (cb <= 135)
    return float(skin[ring > 0].mean())


def nailnet_agrees(rgb, poly, net, device):
    """NailNet's outline in the crop around the candidate, either way up, against the candidate's own."""
    centre, angle, length, _ = nail_frame(poly)
    best = 0.0
    for turn in (0.0, np.pi):
        m = crop_matrix(centre, angle + turn, max(length * 2.0, 8))
        patch, mask = crop(rgb, [poly], 0, m)
        x = torch.from_numpy(patch.astype(np.float32).transpose(2, 0, 1) / 127.5 - 1)[None].to(device)
        with torch.no_grad():
            pred = (predict(net, x)[0, 0] > 0.5).cpu().numpy()
        best = max(best, iou(pred, mask > 0))
    return best


def main():
    from transformers import Sam2Model, Sam2Processor

    ap = argparse.ArgumentParser()
    ap.add_argument('--images', required=True)
    ap.add_argument('--model', required=True, help='NailNet weights (runs/<name>/best.pt)')
    ap.add_argument('--out', required=True)
    ap.add_argument('--agree', type=float, default=0.75)
    ap.add_argument('--skin', type=float, default=0.3, help='share of the ring around a candidate that must look like skin')
    ap.add_argument('--credits', help="collect_openverse.py's credits.json, to skip photos by their title")
    ap.add_argument('--skip-used', help='a data folder: skip photos that one of its datasets already holds')
    ap.add_argument('--device', choices=('mps', 'cpu'), help='where SAM and NailNet run (default: the GPU when there is one)')
    ap.add_argument('--offset', type=int, default=0)
    ap.add_argument('--limit', type=int, default=0)
    args = ap.parse_args()

    device = torch.device(args.device or ('mps' if torch.backends.mps.is_available() else 'cpu'))
    sam_dir = HERE / 'tools' / 'sam2.1-hiera-tiny'
    processor = Sam2Processor.from_pretrained(sam_dir)
    sam = Sam2Model.from_pretrained(sam_dir).to(device).eval()
    saved = torch.load(HERE / args.model if not Path(args.model).is_absolute() else args.model, map_location='cpu')
    net = NailNet(saved['widths'])
    net.load_state_dict(saved['state'])
    net = net.to(device).eval()

    out = Path(args.out)
    (out / 'images').mkdir(parents=True, exist_ok=True)
    files = sorted(p for p in Path(args.images).iterdir() if p.suffix.lower() in ('.jpg', '.jpeg', '.png'))
    titles = {k: v.get('title') or '' for k, v in json.loads(Path(args.credits).read_text()).items()} if args.credits else {}
    used = set()
    for path in Path(args.skip_used).glob('*/_annotations.coco.json') if args.skip_used else ():
        used |= {Path(i.get('source', '')).stem for i in json.loads(path.read_text())['images']}
    seen = {'images': 0, 'skipped_by_title': 0, 'skipped_as_used': 0, 'candidates': 0, 'not_nail_shaped': 0, 'no_skin_around': 0,
            'nailnet_disagrees': 0, 'kept': 0}
    keep = []
    for file in files:
        if SKIP_TITLES.search(titles.get(file.stem, '')):
            seen['skipped_by_title'] += 1
        elif file.stem in used:
            seen['skipped_as_used'] += 1
        else:
            keep.append(file)
    files = keep[args.offset : args.offset + args.limit if args.limit else None]
    coco = {'images': [], 'annotations': [], 'categories': [{'id': 1, 'name': 'nail'}]}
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
        low, scores, sizes = proposals(rgb, processor, sam, device)
        masks = (low > 0).numpy()
        order = np.argsort(-scores.numpy())
        chosen = []
        for i in order:
            if scores[i] < 0.88:
                break
            frac = masks[i].mean()
            if not 0.002 <= frac <= 0.2:
                continue
            if any(np.logical_and(masks[i], masks[j]).sum() / max(np.logical_or(masks[i], masks[j]).sum(), 1) > 0.6 for j in chosen):
                continue
            chosen.append(i)
        if not chosen:
            continue
        full = processor.post_process_masks(low[chosen][None, :, None], sizes)[0][:, 0].numpy()
        polys = []
        for k in range(len(chosen)):
            seen['candidates'] += 1
            poly = nail_like(full[k])
            if poly is None:
                seen['not_nail_shaped'] += 1
                continue
            if args.skin and skin_share(rgb, full[k], nail_frame(poly)[3]) < args.skin:
                seen['no_skin_around'] += 1
                continue
            if nailnet_agrees(rgb, poly, net, device) < args.agree:
                seen['nailnet_disagrees'] += 1
                continue
            polys.append(poly)
        if not polys:
            continue
        image_id = len(coco['images']) + 1
        name = f'{image_id:05d}{file.suffix.lower()}'
        target = out / 'images' / name
        if scale < 1:
            cv2.imwrite(str(target), bgr, [cv2.IMWRITE_JPEG_QUALITY, 92])
        elif not target.exists():
            os.link(file.resolve(), target)
        coco['images'].append({'id': image_id, 'file_name': f'images/{name}', 'width': w, 'height': h, 'source': file.name})
        for poly in polys:
            x, y, bw, bh = cv2.boundingRect(poly.astype(np.int32))
            coco['annotations'].append({'id': len(coco['annotations']) + 1, 'image_id': image_id, 'category_id': 1, 'iscrowd': 0,
                                        'segmentation': [poly.flatten().round(1).tolist()],
                                        'area': float(cv2.contourArea(poly)), 'bbox': [x, y, bw, bh]})
        seen['kept'] += len(polys)
        if len(examples) < 400:
            examples.append((bgr, polys))
        if seen['images'] % 50 == 0:
            print(json.dumps(seen), flush=True)

    (out / '_annotations.coco.json').write_text(json.dumps(coco))
    (out / 'report.json').write_text(json.dumps(seen, indent=2))
    print(json.dumps(seen))
    if examples:
        random.seed(4)
        tiles = []
        for bgr, polys in random.sample(examples, min(36, len(examples))):
            view = bgr.copy()
            cv2.polylines(view, [p.astype(np.int32) for p in polys], True, (60, 220, 60), max(1, view.shape[1] // 400))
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
