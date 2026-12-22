"""Shared pieces of the nail model's pipeline: reading datasets, nail outlines, and the crop around one nail.

The crop is what the model sees in the browser too (js/live-nails.js): a square around one nail, turned so the nail's
long axis points up, SIZE pixels wide. The model answers with the mask of that one nail, the one in the middle.
"""
import json
import math
import re
from pathlib import Path

import cv2
import numpy as np

SIZE = 96  # the model's input and output (square)
IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.bmp'}
MIN_NAIL = 12  # nails shorter than this, in source pixels, are too small to learn from
# Titles that point at feet, children, costumes, hardware or anything unpleasant: such photos are never collected or
# labelled (collect_hands.py, closeups.py).
SKIP_TITLES = re.compile(r'\b(feet|foot|toes?|toenails?|pedicures?|child(ren)?|kids?|bab(y|ies)|toddlers?|infants?|girls?|'
                         r'boys?|daughters?|sons?|school|costumes?|cosplay|halloween|zombies?|blood|horror|claws?|'
                         r'mannequins?|dolls?|barbie|sexy|nude|lingerie|bikini|hammer|screws?|rusty|lumber|carpentry|'
                         r'construction|soles?|bare ?f(ee|oo)t|teens?|teenagers?|youth|pupils?|students?|kindergarten|nursery|newborns?|'
                         r'grandchild(ren)?|nieces?|nephews?|fung(us|al)|onychomycosis|injur(y|ies)|wounds?|surgery|'
                         r'disease|infection|psoriasis|eczema|rash|gangrene|leprosy|corpse|autopsy|mummy|skeleton|'
                         r'monkeys?|apes?|chimp(anzee)?s?|gorillas?|orangutans?|statues?|sculptures?)\b', re.I)


# ── Reading datasets ──────────────────────────────────────────────────────────────────────────────────────────────


def read_dataset(root):
    """Yields (image_path, [polygon, ...]) for a dataset folder in one of three layouts.

    - COCO segmentation (a Roboflow export): <split>/_annotations.coco.json next to its images.
    - YOLO segmentation: <split>/images and <split>/labels/*.txt; each line is a class id, then x y pairs between 0 and 1.
    - Image and mask folders: images/ with labels/ or masks/; nail pixels are > 127, one nail per connected region.

    A polygon is a float32 array of shape (n, 2) in the image's pixels.
    """
    root = Path(root)
    cocos = sorted(root.rglob('_annotations.coco.json'))
    if cocos:
        for path in cocos:
            yield from _coco(path)
        return
    label_dirs = sorted(p for p in root.rglob('labels') if p.is_dir() and any(p.glob('*.txt')))
    if label_dirs:
        for labels in label_dirs:
            yield from _yolo(labels)
        return
    for images in sorted(p for p in root.rglob('images') if p.is_dir()):
        for name in ('labels', 'masks'):
            if (images.parent / name).is_dir():
                yield from _masks(images, images.parent / name)


def _coco(path):
    data = json.loads(path.read_text())
    by_image = {}
    for ann in data.get('annotations', []):
        if ann.get('iscrowd'):
            continue
        seg = ann.get('segmentation')
        if not isinstance(seg, list):
            continue
        for flat in seg:
            if len(flat) >= 6:
                by_image.setdefault(ann['image_id'], []).append(np.asarray(flat, np.float32).reshape(-1, 2))
    for img in data.get('images', []):
        file = path.parent / img['file_name']
        if file.exists():
            yield file, by_image.get(img['id'], [])


def _yolo(labels):
    images = labels.parent / 'images'
    for txt in sorted(labels.glob('*.txt')):
        file = next((images / (txt.stem + ext) for ext in IMAGE_EXTS if (images / (txt.stem + ext)).exists()), None)
        if file is None:
            continue
        h, w = cv2.imread(str(file), cv2.IMREAD_REDUCED_GRAYSCALE_2).shape[:2]
        w, h = w * 2, h * 2
        polys = []
        for line in txt.read_text().splitlines():
            values = line.split()
            if len(values) >= 7:
                pts = np.asarray(values[1:], np.float32).reshape(-1, 2) * np.float32([w, h])
                polys.append(pts)
        yield file, polys


def _masks(images, masks):
    for file in sorted(p for p in images.iterdir() if p.suffix.lower() in IMAGE_EXTS):
        mask_file = next((p for p in masks.iterdir() if p.stem == file.stem), None)
        if mask_file is None:
            continue
        mask = cv2.imread(str(mask_file), cv2.IMREAD_GRAYSCALE)
        if mask is None:
            continue
        contours, _ = cv2.findContours((mask > 127).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        polys = [c.reshape(-1, 2).astype(np.float32) for c in contours if cv2.contourArea(c) >= 30 and len(c) >= 3]
        yield file, polys


def read_list(path):
    """The entries of a review list (exclude.txt, wrong.txt): separated by spaces or lines; '#' starts a comment."""
    path = Path(path)
    if not path.exists():
        return set()
    return {word for line in path.read_text().splitlines() for word in line.split('#')[0].split()}


def listed(entries, file, n=None):
    """Whether a review list names this photo (its file name or stem), or, given n, this outline of it: 'stem:n',
    counting the photo's outlines from 1 in the order the dataset lists them (as review.py numbers them)."""
    return file.name in entries or file.stem in entries or (n is not None and f'{file.stem}:{n}' in entries)


# ── One nail: where it is and which way it points ─────────────────────────────────────────────────────────────────


def nail_frame(poly):
    """The nail's centre (from the area of its outline), the angle of its long axis in radians, and its length and
    width along those axes."""
    m = cv2.moments(poly.astype(np.float32))
    if m['m00'] <= 1e-6:
        c = poly.mean(0)
        angle = 0.0
    else:
        c = np.float32([m['m10'] / m['m00'], m['m01'] / m['m00']])
        angle = 0.5 * math.atan2(2 * m['mu11'], m['mu20'] - m['mu02'])
    axis = np.float32([math.cos(angle), math.sin(angle)])
    across = np.float32([-axis[1], axis[0]])
    rel = poly - c
    length = float(np.ptp(rel @ axis))
    width = float(np.ptp(rel @ across))
    if width > length:  # the long axis is the other one
        angle += math.pi / 2
        length, width = width, length
    return c, angle, length, width


def crop_matrix(centre, angle, side, size=SIZE, mirror=False):
    """The affine matrix from the image to a size × size crop of `side` source pixels around `centre`, turned so that
    the direction `angle` points up in the crop (and mirrored left to right if asked)."""
    phi = -math.pi / 2 - angle
    k = size / side
    cos, sin = math.cos(phi) * k, math.sin(phi) * k
    a = np.float32([[cos, -sin], [sin, cos]])
    if mirror:
        a = np.float32([[-1, 0], [0, 1]]) @ a
    t = np.float32([size / 2, size / 2]) - a @ np.float32(centre)
    return np.hstack([a, t[:, None]]).astype(np.float32)


def crop(image, polys, target, matrix, size=SIZE):
    """The crop of the image and the mask of the target nail (0 or 1) in it."""
    patch = cv2.warpAffine(image, matrix, (size, size), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    mask = np.zeros((size, size), np.uint8)
    pts = polys[target] @ matrix[:, :2].T + matrix[:, 2]
    cv2.fillPoly(mask, [np.round(pts * 16).astype(np.int32)], 1, lineType=cv2.LINE_AA, shift=4)
    return patch, (mask > 0).astype(np.uint8)


def standard_crop(image, polys, target, size=SIZE):
    """The crop used for measuring: the nail in the middle, pointing up, the crop twice as long as the nail."""
    centre, angle, length, _ = nail_frame(polys[target])
    return crop(image, polys, target, crop_matrix(centre, angle, max(length * 2.0, 8), size), size)


# ── Near-duplicates ──────────────────────────────────────────────────────────────────────────────────────────────


def dhash(gray):
    """A 64-bit difference hash of a greyscale image."""
    small = cv2.resize(gray, (9, 8), interpolation=cv2.INTER_AREA)
    bits = (small[:, 1:] > small[:, :-1]).flatten()
    return int(''.join('1' if b else '0' for b in bits), 2)


def hashes(gray):
    """The hash of the image and of its mirrored and turned copies, so augmented copies are found too."""
    out = []
    for g in (gray, cv2.flip(gray, 1)):
        for k in range(4):
            out.append(dhash(np.rot90(g, k).copy()))
    return out


def iou(pred, truth):
    """Intersection over union of two 0/1 masks (1 when both are empty)."""
    inter = np.logical_and(pred, truth).sum()
    union = np.logical_or(pred, truth).sum()
    return 1.0 if union == 0 else float(inter / union)
