"""Contact sheets of an automatically labelled dataset, numbered, for checking by eye before training.

  python ml/nails/review.py ml/nails/data/openverse-closeup              → review-1.jpg, review-2.jpg, … in that folder
  python ml/nails/review.py ml/nails/data/openverse-closeup --outlines   → outlines-1.jpg, …

First the photos: each tile shows a photo with its outlines and its name. Then, for the photos still in, every outline
on its own, labelled 'photo:n' (n counts the photo's outlines from 1). Two lists in the same folder take the verdicts,
one entry per line ('#' starts a comment), a photo ('00012') or one outline ('00012:3'); prepare.py reads them:

  exclude.txt   leave out: people or faces as the subject, children, feet, costumes, anything unpleasant, nails that
                are not on a hand; for an outline, one that misses part of the nail or spills onto the skin
  wrong.txt     not a nail (a bottle cap, a button, an eye, a window): trains as "no nail here"

Tiles already named in a list are labelled in red (exclude) or orange (wrong).
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np

from common import listed, nail_frame, read_list

GREEN, RED, ORANGE, WHITE = (60, 220, 60), (60, 60, 230), (40, 150, 255), (255, 255, 255)


def label(tile, text, colour, scale):
    (w, h), _ = cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, scale, 1)
    cv2.rectangle(tile, (0, 0), (w + 8, h + 8), (0, 0, 0), -1)
    cv2.putText(tile, text, (4, h + 4), cv2.FONT_HERSHEY_SIMPLEX, scale, colour, 1 if scale < 0.5 else 2, cv2.LINE_AA)


def sheets(tiles, cols, rows, size, folder, stem):
    per = cols * rows
    for n, start in enumerate(range(0, len(tiles), per), 1):
        page = tiles[start : start + per]
        while len(page) % cols:
            page.append(np.full((size, size, 3), 30, np.uint8))
        sheet = np.vstack([np.hstack(page[i : i + cols]) for i in range(0, len(page), cols)])
        cv2.imwrite(str(folder / f'{stem}-{n}.jpg'), sheet, [cv2.IMWRITE_JPEG_QUALITY, 85])
        print(folder / f'{stem}-{n}.jpg')


def photo_tile(bgr, polys, name, colour, size=300):
    cv2.polylines(bgr, [p.astype(np.int32) for p in polys], True, GREEN, max(1, bgr.shape[1] // 300))
    s = size / max(bgr.shape[:2])
    bgr = cv2.resize(bgr, (round(bgr.shape[1] * s), round(bgr.shape[0] * s)), interpolation=cv2.INTER_AREA)
    tile = np.full((size, size, 3), 30, np.uint8)
    tile[: bgr.shape[0], : bgr.shape[1]] = bgr
    label(tile, name, colour, 0.6)
    return tile


def outline_tile(bgr, poly, name, colour, size=150):
    """The outline in the middle of a square 2.6 times its length, with the photo around it."""
    centre, _, length, width = nail_frame(poly)
    side = max(length * 2.6, width * 3, 24)
    k = size / side
    m = np.float32([[k, 0, size / 2 - k * centre[0]], [0, k, size / 2 - k * centre[1]]])
    tile = cv2.warpAffine(bgr, m, (size, size), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(30, 30, 30))
    pts = poly @ m[:, :2].T + m[:, 2]
    cv2.polylines(tile, [np.round(pts * 4).astype(np.int32)], True, GREEN, 1, cv2.LINE_AA, shift=2)
    label(tile, name, colour, 0.42)
    return tile


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('folder')
    ap.add_argument('--outlines', action='store_true', help='one tile per outline, for the photos still in')
    ap.add_argument('--skip-wrong', action='store_true', help="with --outlines: leave out the outlines wrong.txt already calls 'not a nail'")
    args = ap.parse_args()
    folder = Path(args.folder)
    coco = json.loads((folder / '_annotations.coco.json').read_text())
    polys = {}
    for ann in coco['annotations']:  # in the order common.read_dataset reads them, so the numbers match
        if ann.get('iscrowd') or not isinstance(ann.get('segmentation'), list):
            continue
        for flat in ann['segmentation']:
            if len(flat) >= 6:
                polys.setdefault(ann['image_id'], []).append(np.asarray(flat, np.float32).reshape(-1, 2))
    exclude, wrong = read_list(folder / 'exclude.txt'), read_list(folder / 'wrong.txt')
    tiles = []
    for img in coco['images']:
        file = folder / img['file_name']
        if args.outlines and (listed(exclude, file) or listed(wrong, file)):
            continue
        bgr = cv2.imread(str(file))
        if bgr is None:
            continue
        if not args.outlines:
            colour = RED if listed(exclude, file) else ORANGE if listed(wrong, file) else WHITE
            tiles.append(photo_tile(bgr, polys.get(img['id'], []), file.stem, colour))
            continue
        for n, poly in enumerate(polys.get(img['id'], []), 1):
            if args.skip_wrong and listed(wrong, file, n):
                continue
            colour = RED if listed(exclude, file, n) else ORANGE if listed(wrong, file, n) else WHITE
            tiles.append(outline_tile(bgr, poly, f'{file.stem}:{n}', colour))
    if args.outlines:
        sheets(tiles, 10, 10, 150, folder, 'outlines')
    else:
        sheets(tiles, 6, 6, 300, folder, 'review')


if __name__ == '__main__':
    main()
