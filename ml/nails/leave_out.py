"""Takes out of an Open Images folder (collect_openimages.py) the photos no dataset may hold, before anything labels them:
a verified label for a child, a baby, a toddler, a youth or a toy (Open Images' full human-verified label file of the
subset), and the photos and authors of the held-out phone test set (testsets/phone-held-out.json), so no photo of the
same author leans the test.

  python ml/nails/leave_out.py data/oi-train --subset train      → data/oi-train/leave-out.json, the photos moved to
                                                                    data/oi-train/left-out/ (never labelled)

The full label file of the train subset is large (about 2.6 GB); it is fetched once into data/openimages-meta.
"""
import argparse
import json
import shutil
from pathlib import Path

import pandas as pd

from collect_openimages import CHILD_LABELS, GCS, META, fetch

HERE = Path(__file__).parent
LABELS = {
    'train': f'{GCS}/v7/oidv7-train-annotations-human-imagelabels.csv',
    'validation': f'{GCS}/v7/oidv7-val-annotations-human-imagelabels.csv',
    'test': f'{GCS}/v7/oidv7-test-annotations-human-imagelabels.csv',
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('folder')
    ap.add_argument('--subset', required=True, choices=sorted(LABELS))
    ap.add_argument('--held-out', default=str(HERE / 'testsets' / 'phone-held-out.json'))
    args = ap.parse_args()
    folder = Path(args.folder)
    credits = json.loads((folder / 'credits.json').read_text())
    held = json.loads(Path(args.held_out).read_text())
    held_photos, held_authors = set(held.get('openimages', [])), set(held.get('authors', []))

    labels = fetch(LABELS[args.subset], META / Path(LABELS[args.subset]).name)
    ids = set(credits)
    kids = set()
    for chunk in pd.read_csv(labels, usecols=['ImageID', 'LabelName', 'Confidence'], chunksize=2_000_000):
        hit = chunk[chunk.ImageID.isin(ids) & chunk.LabelName.isin(CHILD_LABELS) & (chunk.Confidence == 1)]
        kids |= set(hit.ImageID)
    by_author = {i for i, c in credits.items() if (c.get('creator') or '') in held_authors}
    out = {'children': sorted(kids), 'phone_set': sorted(ids & held_photos), 'phone_set_authors': sorted(by_author - held_photos)}
    every = set(out['children']) | set(out['phone_set']) | set(out['phone_set_authors'])
    (folder / 'left-out').mkdir(exist_ok=True)
    for i in sorted(every):
        image = folder / 'images' / f'{i}.jpg'
        if image.exists():
            shutil.move(str(image), str(folder / 'left-out' / image.name))
    (folder / 'leave-out.json').write_text(json.dumps(sorted(every), indent=1))
    print({k: len(v) for k, v in out.items()}, f'→ {len(every)} left out of {len(ids)}')


if __name__ == '__main__':
    main()
