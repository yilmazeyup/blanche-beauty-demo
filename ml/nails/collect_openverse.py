"""Collects openly licensed photos of manicured nails from Openverse (api.openverse.org, no account needed) into
data/openverse/: the images plus credits.json, which holds title, creator, licence and source page for each photo.

  python ml/nails/collect_openverse.py [--out ml/nails/data/openverse] [--max 1200]

- **Licences:** only CC0, Public Domain Mark and CC BY, all of which allow commercial use. CC BY asks for credit;
  credits.json holds it and the site names the collection.
- **Limits:** anonymous use of the API allows 100 requests a minute and 1000 a day. This script makes about
  150 requests.
- **Images:** only images at least 480 pixels on their short side are kept.
"""
import argparse
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

QUERIES = [
    'manicure', 'manicured nails', 'nail polish', 'nail art', 'fingernails', 'painted nails', 'gel nails',
    'french manicure', 'nail salon', 'nails hand', 'red nails', 'pink nails',
]
LICENCES = 'cc0,pdm,by'
API = 'https://api.openverse.org/v1/images/'
AGENT = 'nail-model-research/1.0 (open-licence training set)'


def get(url, timeout=30):
    req = urllib.request.Request(url, headers={'User-Agent': AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return res.read()


def main():
    here = Path(__file__).parent
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(here / 'data' / 'openverse'))
    ap.add_argument('--max', type=int, default=1200)
    ap.add_argument('--queries', nargs='*', default=QUERIES)
    args = ap.parse_args()
    out = Path(args.out)
    (out / 'images').mkdir(parents=True, exist_ok=True)
    credits_file = out / 'credits.json'
    credits = json.loads(credits_file.read_text()) if credits_file.exists() else {}

    found = {}
    for q in args.queries:
        for page in range(1, 13):
            params = urllib.parse.urlencode({'q': q, 'license': LICENCES, 'page_size': 20, 'page': page, 'mature': 'false'})
            try:
                data = json.loads(get(f'{API}?{params}'))
            except Exception as error:  # the last page, or the limit
                print(f'{q} p{page}: {error}')
                break
            for r in data.get('results', []):
                w, h = r.get('width') or 0, r.get('height') or 0
                if min(w, h) < 480 or (r.get('filetype') or 'jpg') not in ('jpg', 'jpeg', 'png'):
                    continue
                found.setdefault(r['id'], r)
            if page >= (data.get('page_count') or 0):
                break
            time.sleep(0.7)
        print(f'{q}: {len(found)} so far', flush=True)

    kept = 0
    for i, (key, r) in enumerate(found.items()):
        if kept >= args.max:
            break
        ext = '.png' if (r.get('filetype') or '').lower() == 'png' else '.jpg'
        file = out / 'images' / f'{key}{ext}'
        if not file.exists():
            # Wikimedia asks bulk users for thumbnails; Openverse serves one (within its own rate limit).
            wiki = 'wikimedia.org' in (r.get('url') or '')
            try:
                body = get(r['thumbnail'] if wiki and r.get('thumbnail') else r['url'])
            except Exception as error:
                print(f'skip {key}: {error}')
                continue
            if len(body) < 20_000:
                continue
            file.write_bytes(body)
            time.sleep(0.7 if wiki else 0.25)
        credits[key] = {k: r.get(k) for k in ('title', 'creator', 'creator_url', 'license', 'license_version', 'license_url', 'foreign_landing_url', 'source')}
        kept += 1
        if i % 100 == 0:
            print(f'{kept} images', flush=True)
    credits_file.write_text(json.dumps(credits, indent=1, ensure_ascii=False))
    size = sum(p.stat().st_size for p in (out / 'images').iterdir()) / 1e6
    print(f'done: {kept} images, {size:.0f} MB → {out}')


if __name__ == '__main__':
    main()
