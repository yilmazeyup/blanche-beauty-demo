"""Builds a held-out test set of whole photos or video frames with every nail outlined, checked by eye, for measuring
NailNet and the nail finder the way the site meets them: a phone in front of a hand. Nothing in a test set is ever
trained on (prepare.py reads only data/; test sets live in testsets/, which git ignores).

The outlines come from SAM 2.1 alone, never from NailNet, so the test does not lean towards the model it measures:
NailNet only says where to look. Every nail is then checked by eye on numbered sheets, and a nail no outline fits is
left out of the score both ways (an 'ignore' region).

  1. python ml/nails/phoneset.py propose --pick testsets/phone-work/pick.txt --labels data/oi-hands-label data/... --out testsets/phone-work
     pick.txt: one source photo per line (a path). Places come from label.py's outlines of those photos (kept and
     doubtful), from MediaPipe's fingers, and from clicks.txt in the work folder ('<photo stem> x y', for a nail nothing
     else found). For each place SAM draws three outlines: A (a tight box, a point on the nail and one on the skin on
     either side), B (the tight box and the point), C (a looser box and the point, SAM's first choice).
     Writes nails-1.jpg … (each nail: A, B and C side by side, numbered 'photo:place') and photos-1.jpg … (each photo
     with every place numbered, to spot a nail no place found).
  2. choices.txt in the work folder, one line per place: '<photo stem>:<place> A|B|C' for the outline that fits, 'x'
     for a nail none fits (ignored in the score) and '-' for no nail. A place with no line counts as A.
  3. python ml/nails/phoneset.py build --work testsets/phone-work --out testsets/phone
     Writes images/, masks/ (PNG: 0 background, 1… one nail each, 255 ignore) and index.json (photos, nails, credits).
"""
import argparse
import json
import math
import shutil
from pathlib import Path

import cv2
import numpy as np
import torch

from common import nail_frame

HERE = Path(__file__).parent
TILE = 150


def frames_of(label_dirs, stems, min_judge=0.5):
    """The outlines label.py drew on these photos (kept and doubtful) that SigLIP takes for a nail (judge.py), as nail
    frames, by photo stem."""
    out = {}
    for d in label_dirs:
        coco = json.loads((Path(d) / '_annotations.coco.json').read_text())
        src = {img['id']: Path(img['source']).stem for img in coco['images']}
        for ann in coco['annotations'] + coco.get('maybe', []):
            stem = src.get(ann['image_id'])
            if stem in stems and ann.get('judge', 1.0) >= min_judge:
                poly = np.asarray(ann['segmentation'][0], np.float32).reshape(-1, 2)
                out.setdefault(stem, []).append(nail_frame(poly))
    return out


def variants(frame, w, h):
    c, a, length, width = frame
    u = np.float32([math.cos(a), math.sin(a)])
    n = np.float32([-u[1], u[0]])

    def box(along, across):
        corners = [c + su * u * length * along / 2 + sn * n * width * across / 2 for su in (-1, 1) for sn in (-1, 1)]
        return [float(np.clip(min(p[0] for p in corners), 0, w - 1)), float(np.clip(min(p[1] for p in corners), 0, h - 1)),
                float(np.clip(max(p[0] for p in corners), 0, w - 1)), float(np.clip(max(p[1] for p in corners), 0, h - 1))]

    sides = [(c + n * 0.85 * width).tolist(), (c - n * 0.85 * width).tolist()]
    return {'A': (box(1.15, 1.2), [c.tolist()] + sides, [1, 0, 0]), 'B': (box(1.15, 1.2), [c.tolist()], [1]),
            'C': (box(1.4, 1.5), [c.tolist()], [1])}


def tile_of(bgr, frame, mask, label, colour=(60, 220, 60)):
    c, _, length, width = frame
    side = max(length * 2.4, width * 3, 24)
    s = TILE / side
    m = np.float32([[s, 0, TILE / 2 - s * c[0]], [0, s, TILE / 2 - s * c[1]]])
    tile = cv2.warpAffine(bgr, m, (TILE, TILE), flags=cv2.INTER_LINEAR, borderValue=(30, 30, 30))
    if mask is not None:
        small = cv2.warpAffine(mask.astype(np.uint8) * 255, m, (TILE, TILE), flags=cv2.INTER_LINEAR)
        cnts, _ = cv2.findContours((small > 127).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(tile, cnts, -1, colour, 1, cv2.LINE_AA)
    cv2.rectangle(tile, (0, 0), (TILE - 1, 13), (0, 0, 0), -1)
    cv2.putText(tile, label, (3, 10), cv2.FONT_HERSHEY_SIMPLEX, 0.36, (255, 255, 255), 1, cv2.LINE_AA)
    return tile


def sheets(tiles, cols, rows, folder, stem):
    for old in folder.glob(f'{stem}-*.jpg'):
        old.unlink()
    per = cols * rows
    for k, start in enumerate(range(0, len(tiles), per), 1):
        page = tiles[start : start + per]
        while len(page) % cols:
            page.append(np.full_like(tiles[0], 30))
        cv2.imwrite(str(folder / f'{stem}-{k}.jpg'), np.vstack([np.hstack(page[i : i + cols]) for i in range(0, len(page), cols)]),
                    [cv2.IMWRITE_JPEG_QUALITY, 88])


def propose(args):
    from mediapipe.tasks.python import BaseOptions, vision
    from transformers import Sam2Model, Sam2Processor

    from autolabel import SITE, guesses
    from label import find_hands

    device = torch.device('cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu')
    processor = Sam2Processor.from_pretrained(HERE / 'tools' / args.sam)
    sam = Sam2Model.from_pretrained(HERE / 'tools' / args.sam).to(device).eval()
    landmarker = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(SITE / 'vendor' / 'mediapipe' / 'hand_landmarker.task')),
        running_mode=vision.RunningMode.IMAGE, num_hands=2, min_hand_detection_confidence=0.4))
    work = Path(args.out)
    work.mkdir(parents=True, exist_ok=True)
    picks = [Path(line.strip()) for line in Path(args.pick).read_text().splitlines() if line.strip() and not line.startswith('#')]
    stems = {p.stem for p in picks}
    labelled = frames_of(args.labels, stems)
    clicks = {}
    if (work / 'clicks.txt').exists():
        for line in (work / 'clicks.txt').read_text().splitlines():
            parts = line.split('#')[0].split()
            if len(parts) >= 3:
                clicks.setdefault(parts[0], []).append((float(parts[1]), float(parts[2]), float(parts[3]) if len(parts) > 3 else 0))
    cands, nail_tiles, photo_tiles = {}, [], []
    for file in picks:
        bgr = cv2.imread(str(file))
        h, w = bgr.shape[:2]
        scale = min(1.0, 1600 / max(h, w))
        if scale < 1:
            bgr = cv2.resize(bgr, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
            h, w = bgr.shape[:2]
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        places = [(np.float32(c) * scale, a, L * scale, W * scale) for c, a, L, W in labelled.get(file.stem, [])]
        hands, _ = find_hands(rgb, landmarker)
        for pts, label, score in hands:
            for g in guesses(pts, label, 0.0):
                c = g['cuticle'] + g['axis'] * g['length'] / 2
                if all(np.hypot(*(c - p[0])) > 0.6 * max(g['length'], p[2]) for p in places):
                    places.append((c, float(np.arctan2(g['axis'][1], g['axis'][0])), g['length'], g['width']))
        for x, y, length in clicks.get(file.stem, []):
            L = length * scale or 0.06 * max(h, w)
            places.append((np.float32([x * scale, y * scale]), 0.0, L, L * 0.7))
        pixel = processor(images=rgb, return_tensors='pt').to(device)
        with torch.no_grad():
            emb = sam.get_image_embeddings(pixel['pixel_values'])
        entries = []
        for k, frame in enumerate(places, 1):
            outs = {}
            for name, (box, pts, labs) in variants(frame, w, h).items():
                inputs = processor(images=rgb, input_boxes=[[box]], input_points=[[pts]], input_labels=[[labs]], return_tensors='pt').to(device)
                with torch.no_grad():
                    res = sam(input_boxes=inputs['input_boxes'], input_points=inputs['input_points'], input_labels=inputs['input_labels'],
                              image_embeddings=emb, multimask_output=True)
                masks = processor.post_process_masks(res.pred_masks.cpu(), inputs['original_sizes'].cpu())[0].numpy()[0]
                scores = res.iou_scores.cpu().numpy()[0, 0]
                if name == 'C':
                    j = int(np.argmax(scores))
                else:  # the mask of the size the place expects
                    expected = math.pi / 4 * frame[2] * frame[3]
                    j = int(np.argmin([abs(math.log(max(float(m.sum()), 1.0) / max(expected, 1.0))) for m in masks]))
                mask = masks[j] > 0
                cnts, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
                outs[name] = [c.reshape(-1, 2).tolist() for c in cnts if cv2.contourArea(c) >= 4]
            key = f'{file.stem}:{k}'
            entries.append({'place': k, 'frame': [frame[0].tolist(), float(frame[1]), float(frame[2]), float(frame[3])], 'outlines': outs})
            row = []
            for name in 'ABC':
                m = np.zeros((h, w), np.uint8)
                for poly in outs[name]:
                    cv2.fillPoly(m, [np.int32(poly)], 1)
                row.append(tile_of(bgr, frame, m, f'{key} {name}'))
            nail_tiles.append(np.hstack(row))
        cands[file.stem] = {'file': str(file), 'scale': scale, 'size': [w, h], 'places': entries}
        view = bgr.copy()
        for e in entries:
            for poly in e['outlines']['A']:
                cv2.polylines(view, [np.int32(poly)], True, (60, 220, 60), max(1, w // 600))
            c = e['frame'][0]
            cv2.putText(view, str(e['place']), (int(c[0]), int(c[1])), cv2.FONT_HERSHEY_SIMPLEX, max(0.5, w / 1200), (0, 255, 255), max(1, w // 600))
        s = 400 / max(h, w)
        view = cv2.resize(view, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        tile = np.full((400, 400, 3), 30, np.uint8)
        tile[: view.shape[0], : view.shape[1]] = view
        cv2.putText(tile, file.stem[:30], (3, 395), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1, cv2.LINE_AA)
        photo_tiles.append(tile)
        print(file.stem, len(entries), 'places', flush=True)
    (work / 'candidates.json').write_text(json.dumps(cands))
    sheets(nail_tiles, 3, 10, work, 'nails')
    sheets(photo_tiles, 4, 4, work, 'photos')


def build(args):
    work, out = Path(args.work), Path(args.out)
    cands = json.loads((work / 'candidates.json').read_text())
    choice = {}
    if (work / 'choices.txt').exists():
        for line in (work / 'choices.txt').read_text().splitlines():
            parts = line.split('#')[0].split()
            if len(parts) >= 2:
                choice[parts[0]] = parts[1]
    drop = set()
    if (work / 'drop.txt').exists():
        drop = {line.split('#')[0].strip() for line in (work / 'drop.txt').read_text().splitlines() if line.split('#')[0].strip()}
    shutil.rmtree(out, ignore_errors=True)
    (out / 'images').mkdir(parents=True)
    (out / 'masks').mkdir()
    index = {'photos': {}, 'nails': 0, 'ignored': 0}
    credits = {}
    for path in args.credits:
        credits.update(json.loads(Path(path).read_text()))
    for stem, c in cands.items():
        if stem in drop:
            continue
        bgr = cv2.imread(c['file'])
        w, h = c['size']
        if bgr.shape[1] != w:
            bgr = cv2.resize(bgr, (w, h), interpolation=cv2.INTER_AREA)
        mask = np.zeros((h, w), np.uint8)
        ignore = np.zeros((h, w), bool)
        n = 0
        for e in c['places']:
            pick = choice.get(f"{stem}:{e['place']}", 'A')
            if pick == '-':
                continue
            m = np.zeros((h, w), np.uint8)
            for poly in e['outlines']['A' if pick == 'x' else pick]:
                cv2.fillPoly(m, [np.int32(poly)], 1)
            if pick == 'x':
                ignore |= cv2.dilate(m, np.ones((5, 5), np.uint8)) > 0
                index['ignored'] += 1
                continue
            n += 1
            mask[(m > 0) & (mask == 0)] = n
        mask[ignore & (mask == 0)] = 255
        cv2.imwrite(str(out / 'images' / f'{stem}.jpg'), bgr, [cv2.IMWRITE_JPEG_QUALITY, 95])
        cv2.imwrite(str(out / 'masks' / f'{stem}.png'), mask)
        index['photos'][stem] = {'nails': n, 'credit': credits.get(stem.split('__')[0]) or credits.get(stem)}
        index['nails'] += n
    (out / 'index.json').write_text(json.dumps(index, indent=1, ensure_ascii=False))
    print(f"{len(index['photos'])} photos, {index['nails']} nails, {index['ignored']} ignored → {out}")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('propose')
    p.add_argument('--pick', required=True)
    p.add_argument('--labels', nargs='*', default=[])
    p.add_argument('--out', required=True)
    p.add_argument('--sam', default='sam2.1-hiera-large')
    b = sub.add_parser('build')
    b.add_argument('--work', required=True)
    b.add_argument('--out', required=True)
    b.add_argument('--credits', nargs='*', default=[])
    args = ap.parse_args()
    propose(args) if args.cmd == 'propose' else build(args)


if __name__ == '__main__':
    main()
