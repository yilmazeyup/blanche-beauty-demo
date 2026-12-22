"""Collects photos from Google's Open Images (https://storage.googleapis.com/openimages/web/index.html) for NailNet:
close-ups of hands (to be labelled by autolabel.py / closeups.py) and, with --negatives, photos with no hand at all
(faces, make-up and skin care products, rooms, anything), which teach the nail finder what is not a nail.

  python ml/nails/collect_openimages.py hands --subsets validation test --out ml/nails/data/oi-hands
  python ml/nails/collect_openimages.py negatives --subsets validation --out ml/nails/data/oi-negatives
  python ml/nails/collect_openimages.py negatives --subsets test --kinds lights --per-kind 900 --out ml/nails/data/oi-lights

- **Licence:** every Open Images photo is a Flickr photo listed under CC BY 2.0 (the metadata says so per photo; any
  other licence is skipped). Credit per photo goes in credits.json (title, author, source page), as for Openverse.
  The annotations are Google's, under CC BY 4.0.
- **Which hands:** photos where a hand box (not a drawing or a statue: IsDepiction) covers at least --min-hand of the
  photo, with no box or verified label for a boy, a girl or a foot, and no face larger than the largest hand (a face
  is then the subject).
- **Negatives:** no box and no verified label for a hand, an arm or a person of any kind; per kind (--kinds): 'face'
  (a large adult face), 'product' (cosmetics, lipstick, face powder, bottles, personal care), 'room' (tables, sofas,
  beds, kitchens, shelves), 'any', and 'lights' (verified labels for lights, lamps, candles, Christmas lights, neon,
  fireworks, night and darkness, never with a face, a person or a child's label).
- Metadata CSVs go to data/openimages-meta (fetched once). Photos are stored as Open Images serves them, which is how
  their boxes are drawn, at most 1600 pixels on their long side.
"""
import argparse
import json
import random
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
import pandas as pd

HERE = Path(__file__).parent
META = HERE / 'data' / 'openimages-meta'
GCS = 'https://storage.googleapis.com/openimages'
FILES = {
    'classes': f'{GCS}/v7/oidv7-class-descriptions-boxable.csv',
    'validation': (f'{GCS}/v5/validation-annotations-bbox.csv', f'{GCS}/2018_04/validation/validation-images-with-rotation.csv',
                   f'{GCS}/v5/validation-annotations-human-imagelabels-boxable.csv'),
    'test': (f'{GCS}/v5/test-annotations-bbox.csv', f'{GCS}/2018_04/test/test-images-with-rotation.csv',
             f'{GCS}/v5/test-annotations-human-imagelabels-boxable.csv'),
    'train': (f'{GCS}/v6/oidv6-train-annotations-bbox.csv', f'{GCS}/2018_04/train/train-images-boxable-with-rotation.csv',
              f'{GCS}/v6/oidv6-train-annotations-human-imagelabels.csv'),
}
HAND, FACE, BOY, GIRL, FOOT = '/m/0k65p', '/m/0dzct', '/m/01bl7v', '/m/05r655', '/m/031n1'
PEOPLE = {HAND, BOY, GIRL, FOOT, '/m/01g317', '/m/04yx4', '/m/03bt1vf', '/m/0dzf4', '/m/035r7c', '/m/02p0tk3'}  # + person, man, woman, arm, leg, body
KINDS = {
    'lights': set(),  # by verified image labels (LIGHT_LABELS), not boxes: lamps, candles, Christmas lights, night scenes
    'face': {FACE},
    'product': {'/m/014trl', '/m/06c7f7', '/m/02xb7qb', '/m/02w3_ws', '/m/04dr76w'},  # cosmetics, lipstick, face powder, personal care, bottle
    'room': {'/m/0h8n5zk', '/m/02crq1', '/m/03ssj5', '/m/04bcr3', '/m/0fqfqc', '/m/050gv4'},  # kitchen & dining table, couch, bed, table, drawer, plate
}
LICENCE = 'https://creativecommons.org/licenses/by/2.0/'
# lights, lamps and night scenes, whose out-of-focus spots a whole-frame finder takes for nails (verified image labels;
# needs the full label file, oidv7-<subset>-annotations-human-imagelabels.csv)
LIGHT_LABELS = {'/m/03cg49', '/m/04k84', '/m/019sc6', '/m/01d74z', '/m/01kyr8', '/m/0dtln', '/m/0c06p', '/m/025s4r0', '/m/0g6b5',
                '/m/02y2l_', '/m/08jpwt', '/m/02l215'}
CHILD_LABELS = {'/m/0ldpy', '/m/0jnvp', '/m/0h8q07j', '/m/01bl7v', '/m/0ytgt', '/m/0bgmt1', '/m/0f571', '/m/0167gd', '/m/05r655',
                '/m/01ft5b', '/m/02pv0pf', '/m/06wtgq', '/m/01h_1n', '/m/0jy7g', '/m/014cnc', '/m/01bgsw', '/m/0138tl', '/m/021dfr'}


def fetch(url, file):
    if not file.exists():
        META.mkdir(parents=True, exist_ok=True)
        print('fetching', url, flush=True)
        urllib.request.urlretrieve(url, file)
    return file


def tables(subset):
    boxes, meta, labels = (fetch(u, META / Path(u).name) for u in FILES[subset])
    bb = pd.read_csv(boxes, usecols=['ImageID', 'LabelName', 'XMin', 'XMax', 'YMin', 'YMax', 'IsDepiction'])
    bb['area'] = (bb.XMax - bb.XMin) * (bb.YMax - bb.YMin)
    meta = pd.read_csv(meta, usecols=['ImageID', 'OriginalLandingURL', 'License', 'AuthorProfileURL', 'Author', 'Title', 'Rotation'])
    lab = pd.read_csv(labels, usecols=['ImageID', 'LabelName', 'Confidence'])
    return bb, meta.set_index('ImageID'), lab


def pick_hands(bb, lab, min_hand):
    hands = bb[(bb.LabelName == HAND) & (bb.IsDepiction != 1)].groupby('ImageID').area.max()
    hands = hands[hands >= min_hand]
    banned = set(bb[bb.LabelName.isin({BOY, GIRL, FOOT})].ImageID) | set(lab[lab.LabelName.isin({BOY, GIRL, FOOT}) & (lab.Confidence == 1)].ImageID)
    faces = bb[bb.LabelName == FACE].groupby('ImageID').area.max()
    out = [i for i, area in hands.items() if i not in banned and faces.get(i, 0) <= area]
    return out


def pick_negatives(bb, lab, kinds, per_kind, rng, labels_file=''):
    people = set(bb[bb.LabelName.isin(PEOPLE)].ImageID) | set(lab[lab.LabelName.isin(PEOPLE) & (lab.Confidence == 1)].ImageID)
    chosen = {}
    for kind in kinds:
        if kind == 'lights':
            full = META / f"oidv7-{'val' if 'validation' in str(labels_file) else 'test'}-annotations-human-imagelabels.csv"
            lab_all = pd.read_csv(full, usecols=['ImageID', 'LabelName', 'Confidence'])
            lit = set(lab_all[lab_all.LabelName.isin(LIGHT_LABELS) & (lab_all.Confidence == 1)].ImageID)
            kids = set(lab_all[lab_all.LabelName.isin(CHILD_LABELS) & (lab_all.Confidence == 1)].ImageID)
            pool = sorted(lit - people - kids - set(bb[bb.LabelName == FACE].ImageID))
        elif kind == 'face':
            big = bb[(bb.LabelName == FACE) & (bb.area >= 0.05)].ImageID
            hands = set(bb[bb.LabelName.isin(PEOPLE - {'/m/01g317', '/m/04yx4', '/m/03bt1vf'})].ImageID) | \
                set(lab[lab.LabelName.isin({HAND, BOY, GIRL}) & (lab.Confidence == 1)].ImageID)
            pool = sorted(set(big) - hands)
        elif kind == 'any':
            pool = sorted(set(bb.ImageID) - people)
        else:
            pool = sorted(set(bb[bb.LabelName.isin(KINDS[kind]) & (bb.area >= 0.03)].ImageID) - people)
        rng.shuffle(pool)
        fresh = [p for p in pool if p not in chosen][:per_kind]
        chosen.update({i: kind for i in fresh})
    return chosen


def download(subset, image_id, file, longest=1600):
    """The photo as stored, which is how its boxes are drawn (the metadata's Rotation does not apply to it)."""
    if file.exists():
        return True
    try:
        with urllib.request.urlopen(f'https://open-images-dataset.s3.amazonaws.com/{subset}/{image_id}.jpg', timeout=60) as res:
            body = res.read()
    except Exception as error:
        print('skip', image_id, error, flush=True)
        return False
    image = cv2.imdecode(np.frombuffer(body, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        return False
    scale = longest / max(image.shape[:2])
    if scale < 1:
        image = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(file), image, [cv2.IMWRITE_JPEG_QUALITY, 92])
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('what', choices=('hands', 'negatives'))
    ap.add_argument('--subsets', nargs='+', default=['validation', 'test'])
    ap.add_argument('--out', required=True)
    ap.add_argument('--min-hand', type=float, default=0.03, help='share of the photo the largest hand box covers')
    ap.add_argument('--max', type=int, default=0)
    ap.add_argument('--kinds', nargs='+', default=['face', 'product', 'room', 'any'])
    ap.add_argument('--per-kind', type=int, default=300)
    ap.add_argument('--skip-credits', nargs='*', default=[], help="other datasets' credits.json: their photos are not taken again")
    args = ap.parse_args()
    out = Path(args.out)
    (out / 'images').mkdir(parents=True, exist_ok=True)
    credits_file = out / 'credits.json'
    credits = json.loads(credits_file.read_text()) if credits_file.exists() else {}
    skip = set()
    for p in args.skip_credits:
        skip |= set(json.loads(Path(p).read_text()))
    fetch(FILES['classes'], META / Path(FILES['classes']).name)
    rng = random.Random(5)
    jobs = []
    for subset in args.subsets:
        bb, meta, lab = tables(subset)
        if args.what == 'hands':
            picked = {i: 'hand' for i in pick_hands(bb, lab, args.min_hand)}
        else:
            picked = pick_negatives(bb, lab, args.kinds, args.per_kind, rng, FILES[subset][2])
        for image_id, kind in picked.items():
            if image_id in skip or image_id not in meta.index or meta.at[image_id, 'License'] != LICENCE:
                continue
            jobs.append((subset, image_id, kind, meta.loc[image_id]))
        print(f'{subset}: {len(picked)} picked', flush=True)
    rng.shuffle(jobs)
    if args.max:
        jobs = jobs[: args.max]
    with ThreadPoolExecutor(8) as pool:
        done = list(pool.map(lambda j: download(j[0], j[1], out / 'images' / f'{j[1]}.jpg'), jobs))
    for ok, (subset, image_id, kind, row) in zip(done, jobs):
        if ok:
            credits[image_id] = {'title': None if row['Title'] != row['Title'] else str(row['Title'])[:200],
                                 'creator': None if row['Author'] != row['Author'] else str(row['Author']),
                                 'creator_url': None if row['AuthorProfileURL'] != row['AuthorProfileURL'] else row['AuthorProfileURL'],
                                 'license': 'by', 'license_version': '2.0', 'license_url': LICENCE,
                                 'foreign_landing_url': row['OriginalLandingURL'], 'source': 'flickr', 'provider': 'openimages',
                                 'subset': subset, 'kind': kind}
    credits_file.write_text(json.dumps(credits, indent=1, ensure_ascii=False))
    print(f'done: {sum(done)} photos → {out}')


if __name__ == '__main__':
    main()
