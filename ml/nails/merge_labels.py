"""Turns label.py's outlines, judged by judge.py, into one dataset for review.py and training: the nails both judges
accept, the things only NailNet took for a nail (as "not a nail", in wrong.txt), and the doubtful rest (label.py's
'maybe' list, which trains neither way).

  python ml/nails/merge_labels.py data/oi-hands-label-0 data/oi-hands-label-1 … --out data/oi-hands-auto \\
      [--exclude-sources list.json]

A nail: MediaPipe's finger supports it and SigLIP does not say otherwise (judge ≥ --hand-judge), or NailNet is sure of
it (≥ --sure) and SigLIP agrees (judge ≥ --judge: on the outlines reviewed in rounds 1 to 5 it keeps 95 % of the nails
and 13 % of the things NailNet took for one). Not a nail: NailNet sure of it (≥ --sure) and SigLIP sure it is something
else (judge < --not-judge). Photos whose source is in --exclude-sources (e.g. Open Images photos labelled as showing
children) are left out; with --nails-only, so are photos with no nail.
"""
import argparse
import json
import os
from pathlib import Path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('folders', nargs='+')
    ap.add_argument('--out', required=True)
    ap.add_argument('--hand-judge', type=float, default=0.5)
    ap.add_argument('--judge', type=float, default=0.77)
    ap.add_argument('--sure', type=float, default=0.8)
    ap.add_argument('--not-judge', type=float, default=0.1)
    ap.add_argument('--exclude-sources', help='a JSON list of source photo stems to leave out')
    ap.add_argument('--nails-only', action='store_true', help='only photos with at least one nail (the rest teach nothing that\n'
                    "photos with no hand at all do not, and would need the same review)")
    args = ap.parse_args()
    out = Path(args.out)
    (out / 'images').mkdir(parents=True, exist_ok=True)
    skip = set(json.loads(Path(args.exclude_sources).read_text())) if args.exclude_sources else set()
    merged = {'images': [], 'annotations': [], 'categories': [{'id': 1, 'name': 'nail'}], 'maybe': []}
    wrong, counts = [], {'photos': 0, 'nails': 0, 'not_nails': 0, 'maybe': 0, 'skipped_photos': 0}
    for folder in map(Path, args.folders):
        coco = json.loads((folder / '_annotations.coco.json').read_text())
        anns, maybes = {}, {}
        for a in coco['annotations']:
            anns.setdefault(a['image_id'], []).append(a)
        for a in coco.get('maybe', []):
            maybes.setdefault(a['image_id'], []).append(a)
        for img in coco['images']:
            if Path(img['source']).stem in skip:
                counts['skipped_photos'] += 1
                continue
            nails, others, doubtful = [], [], []
            for a in anns.get(img['id'], []) + maybes.get(img['id'], []):
                j, sure = a.get('judge', 0.0), a.get('sure', 0.0)
                kept = a in anns.get(img['id'], [])
                if kept and ((a['evidence'] == 'hand' and j >= args.hand_judge) or (sure >= args.sure and j >= args.judge)):
                    nails.append(a)
                elif sure >= args.sure and j < args.not_judge:
                    others.append(a)
                elif j >= args.not_judge or kept:
                    doubtful.append(a)
            if not nails and (args.nails_only or not others):
                continue
            image_id = len(merged['images']) + 1
            suffix = Path(img['file_name']).suffix
            name = f'{image_id:05d}{suffix}'
            target = out / 'images' / name
            if not target.exists():
                os.link((folder / img['file_name']).resolve(), target)
            merged['images'].append({**img, 'id': image_id, 'file_name': f'images/{name}', 'labelled_in': folder.name})
            for n, a in enumerate(nails + others, 1):
                merged['annotations'].append({**a, 'id': len(merged['annotations']) + 1, 'image_id': image_id})
                if n > len(nails):
                    wrong.append(f'{image_id:05d}:{n}')
            merged['maybe'] += [{**a, 'image_id': image_id} for a in doubtful]
            counts['photos'] += 1
            counts['nails'] += len(nails)
            counts['not_nails'] += len(others)
            counts['maybe'] += len(doubtful)
    (out / '_annotations.coco.json').write_text(json.dumps(merged))
    (out / 'wrong.txt').write_text('# not a nail: NailNet sure of it, SigLIP (judge.py) sure it is something else\n' + '\n'.join(wrong) + '\n')
    print(json.dumps(counts))


if __name__ == '__main__':
    main()
