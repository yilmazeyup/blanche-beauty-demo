"""Writes the verdicts of an outline review (review.py sheets) into a dataset's review lists, the careful way round:
an outline that is not a nail ('wrong') goes to wrong.txt and trains as "no nail here"; one that fits badly
('exclude'), one nobody could judge ('unsure'), and a "not a nail" outline that turns out to be a nail ('really_nails')
are left out of training altogether (exclude.txt), never turned into a nail without a fitting outline.

  python ml/nails/apply_review.py data/oi-hands-auto verdicts.json [--key oi]

verdicts.json: {"wrong": ["00012:3", …], "exclude": […], "really_nails": […], "unsure": […]} (or one such object under
--key). Entries are appended with a dated comment; entries already listed are not repeated.
"""
import argparse
import json
from datetime import date
from pathlib import Path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('folder')
    ap.add_argument('verdicts')
    ap.add_argument('--key')
    ap.add_argument('--who', default='outline review')
    args = ap.parse_args()
    folder = Path(args.folder)
    v = json.loads(Path(args.verdicts).read_text())
    if args.key:
        v = v[args.key]
    wrong_file, exclude_file = folder / 'wrong.txt', folder / 'exclude.txt'
    wrong_text = wrong_file.read_text() if wrong_file.exists() else ''
    exclude_text = exclude_file.read_text() if exclude_file.exists() else ''
    listed = lambda text: {w for line in text.splitlines() for w in line.split('#')[0].split()}
    out_of_wrong = set(v.get('really_nails', []))
    # a 'really a nail' outline leaves wrong.txt
    if out_of_wrong:
        lines = []
        for line in wrong_text.splitlines():
            words = line.split('#')[0].split()
            if words and all(w in out_of_wrong for w in words):
                continue
            lines.append(' '.join(w for w in words if w not in out_of_wrong) if words else line)
        wrong_text = '\n'.join(lines) + '\n'
    new_wrong = [w for w in v.get('wrong', []) if w not in listed(wrong_text)]
    new_exclude = [w for w in v.get('exclude', []) + v.get('unsure', []) + v.get('really_nails', []) if w not in listed(exclude_text)]
    stamp = f'# {args.who}, {date.today().isoformat()}'
    if new_wrong:
        wrong_text = wrong_text.rstrip('\n') + f'\n{stamp}: not a nail\n' + '\n'.join(new_wrong) + '\n'
    if new_exclude:
        exclude_text = exclude_text.rstrip('\n') + f'\n{stamp}: a badly fitting outline, one nobody could judge, or a nail taken for none\n' + '\n'.join(new_exclude) + '\n'
    wrong_file.write_text(wrong_text)
    exclude_file.write_text(exclude_text)
    print(f'{folder.name}: {len(new_wrong)} to wrong.txt, {len(new_exclude)} to exclude.txt, {len(out_of_wrong)} out of wrong.txt')


if __name__ == '__main__':
    main()
