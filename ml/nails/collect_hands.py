"""Collects openly licensed photos and videos of hands (and, with --negatives, of things that are not hands) for
NailNet, from Openverse and Wikimedia Commons, into one dataset folder: images/ (photos), videos/ (videos) and
credits.json (title, author, licence and source page of each).

  python ml/nails/collect_hands.py openverse --out ml/nails/data/hands-openverse --queries hands "back of hand" ...
  python ml/nails/collect_hands.py commons --out ml/nails/data/hands-commons --queries "Category:Videos of hands" "filetype:video typing"

- **Licences:** only those that allow any use, ML training included, with credit at most: CC0, the Public Domain Mark
  and public domain, CC BY (any version). Never NC, ND or SA, never GFDL. Pexels, Pixabay and Coverr forbid machine
  learning in their terms (read 22 December 2026), so they are not used.
- **Never:** titles that point at children, feet, costumes or anything unpleasant (common.SKIP_TITLES); photos already
  in another dataset's credits.json (--skip-credits).
- **Openverse:** anonymous use allows about 100 requests a minute and 1000 a day; every search page is one request.
- **Wikimedia Commons:** one request at a time with a pause, and a longer one when the search is busy (HTTP 429);
  photos as 1280-pixel thumbnails, as Wikimedia asks of bulk users; videos as their 720p (or smaller) transcode.
"""
import argparse
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from common import SKIP_TITLES

AGENT = 'nail-model-research/1.0 (open-licence training set)'
OPENVERSE = 'https://api.openverse.org/v1/images/'
COMMONS = 'https://commons.wikimedia.org/w/api.php'
# Commons licence names (extmetadata LicenseShortName) that allow any use with credit at most
FREE = re.compile(r'^(cc0|cc[- ]zero|public domain|pd|pdm|cc[- ]pd|cc[- ]by[- ]?\d(\.\d)?( [a-z]{2,3})?|cc[- ]by)$', re.I)


def get(url, timeout=60, tries=5):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as res:
                return res.read()
        except urllib.error.HTTPError as error:
            if error.code in (429, 503) and attempt < tries - 1:
                wait = error.headers.get('Retry-After') if error.headers else None
                time.sleep(min(float(wait), 900) + 2 if wait and wait.isdigit() else 30 * (attempt + 1))
                continue
            raise
        except (urllib.error.URLError, TimeoutError):
            if attempt < tries - 1:
                time.sleep(5 * (attempt + 1))
                continue
            raise


def known_ids(paths):
    ids = set()
    for p in paths:
        p = Path(p)
        if p.exists():
            ids |= set(json.loads(p.read_text()))
    return ids


def openverse(args, out, credits, skip):
    found = {}
    for q in args.queries:
        for page in range(1, args.pages + 1):
            params = urllib.parse.urlencode({'q': q, 'license': 'cc0,pdm,by', 'page_size': 20, 'page': page,
                                             'mature': 'false', 'category': 'photograph'})
            try:
                data = json.loads(get(f'{OPENVERSE}?{params}', tries=6))
            except Exception as error:  # the last page, or the limit
                print(f'{q} p{page}: {error}')
                break
            for r in data.get('results', []):
                w, h = r.get('width') or 0, r.get('height') or 0
                if (w and h and min(w, h) < args.min_side) or (r.get('filetype') or 'jpg') not in ('jpg', 'jpeg', 'png'):
                    continue
                if r['id'] in skip or SKIP_TITLES.search(r.get('title') or '') or SKIP_TITLES.search(' '.join(t.get('name', '') for t in r.get('tags') or [])):
                    continue
                r['query'] = q
                found.setdefault(r['id'], r)
            if page >= (data.get('page_count') or 0):
                break
            time.sleep(args.pause)
        print(f'{q}: {len(found)} so far', flush=True)
    kept = 0
    for key, r in found.items():
        if args.max and kept >= args.max:
            break
        ext = '.png' if (r.get('filetype') or '').lower() == 'png' else '.jpg'
        file = out / 'images' / f'{key}{ext}'
        if not file.exists():
            wiki = 'wikimedia.org' in (r.get('url') or '')
            try:
                body = get(r['thumbnail'] if wiki and r.get('thumbnail') else r['url'], tries=2)
            except Exception as error:
                print(f'skip {key}: {error}')
                continue
            if len(body) < 20_000:
                continue
            file.write_bytes(body)
            time.sleep(0.7 if wiki else 0.2)
        credits[key] = {k: r.get(k) for k in ('title', 'creator', 'creator_url', 'license', 'license_version', 'license_url', 'foreign_landing_url', 'source')}
        credits[key].update(kind='photo', query=r['query'], provider='openverse')
        kept += 1
        if kept % 100 == 0:
            print(f'{kept} photos', flush=True)
            (out / 'credits.json').write_text(json.dumps(credits, indent=1, ensure_ascii=False))
    return kept


PAUSE = 2.5  # seconds between Commons requests: Wikimedia answers a faster anonymous client with HTTP 429


def commons_api(params):
    url = COMMONS + '?' + urllib.parse.urlencode({**params, 'format': 'json', 'formatversion': 2})
    for attempt in range(8):
        time.sleep(PAUSE)
        data = json.loads(get(url, tries=8))
        if 'error' in data and 'busy' in data['error'].get('code', ''):
            time.sleep(30 * (attempt + 1))
            continue
        return data
    return data


def plain(html):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', html or '')).strip()


def files_of(source, limit, depth):
    """File titles for one source: 'Category:Name' (with its subcategories, `depth` levels down) or a search query."""
    titles = []
    if source.startswith('Category:'):
        todo, done = [(source, 0)], set()
        while todo and len(titles) < limit:
            cat, level = todo.pop(0)
            if cat in done:
                continue
            done.add(cat)
            cont = {}
            while len(titles) < limit:
                data = commons_api({'action': 'query', 'list': 'categorymembers', 'cmtitle': cat, 'cmtype': 'file|subcat',
                                    'cmlimit': 500, **cont})
                for m in data.get('query', {}).get('categorymembers', []):
                    if m['ns'] == 14 and level < depth:
                        todo.append((m['title'], level + 1))
                    elif m['ns'] == 6:
                        titles.append(m['title'])
                cont = data.get('continue', {})
                if 'cmcontinue' not in cont:
                    break
                cont = {'cmcontinue': cont['cmcontinue']}
    else:
        offset = 0
        while len(titles) < limit:
            data = commons_api({'action': 'query', 'list': 'search', 'srsearch': source, 'srnamespace': 6, 'srlimit': 50, 'sroffset': offset})
            batch = [s['title'] for s in data.get('query', {}).get('search', [])]
            titles += batch
            offset = data.get('continue', {}).get('sroffset')
            if not batch or offset is None:
                break
    return list(dict.fromkeys(titles))[:limit]


def commons(args, out, credits, skip):
    kept = 0
    for q in args.queries:
        titles = files_of(q, args.per_query, args.depth)
        took = 0
        for start in range(0, len(titles), 25):
            chunk = titles[start : start + 25]
            data = commons_api({'action': 'query', 'titles': '|'.join(chunk), 'prop': 'imageinfo|videoinfo',
                                'iiprop': 'url|size|mime|extmetadata', 'iiurlwidth': 1280,
                                'viprop': 'derivatives|size|mime'})
            for page in data.get('query', {}).get('pages', []):
                info = (page.get('imageinfo') or [{}])[0]
                meta = info.get('extmetadata') or {}
                licence = (meta.get('LicenseShortName') or {}).get('value', '')
                title = page['title'][5:]
                key = re.sub(r'[^A-Za-z0-9]+', '_', title.rsplit('.', 1)[0])[:80] + f"_{page.get('pageid', 0)}"
                desc = plain((meta.get('ImageDescription') or {}).get('value', ''))
                if key in skip or key in credits or not FREE.match(licence.strip()):
                    continue
                if SKIP_TITLES.search(title) or SKIP_TITLES.search(desc[:300]):
                    continue
                mime = info.get('mime', '')
                if mime.startswith('video/') or mime in ('application/ogg',):
                    if args.photos_only:
                        continue
                    derivs = (page.get('videoinfo') or [{}])[0].get('derivatives') or []
                    by_height = sorted((d for d in derivs if d.get('height')), key=lambda d: d['height'])
                    pick = [d for d in by_height if d['height'] <= 720 and 'webm' in d.get('type', '') + d.get('src', '')]
                    pick = pick or [d for d in by_height if d['height'] <= 720]
                    if not pick:
                        continue
                    src, ext, kind = pick[-1]['src'], '.webm' if 'webm' in pick[-1]['src'] else '.mp4', 'video'
                    file = out / 'videos' / f'{key}{ext}'
                else:
                    if args.videos_only or mime not in ('image/jpeg', 'image/png') or min(info.get('width', 0), info.get('height', 0)) < args.min_side:
                        continue
                    src, kind = info.get('thumburl') or info.get('url'), 'photo'
                    file = out / 'images' / f'{key}.jpg'
                if not file.exists():
                    try:
                        time.sleep(PAUSE / 2)
                        body = get(src, timeout=180, tries=6)
                    except Exception as error:
                        print(f'skip {title}: {error}', flush=True)
                        continue
                    if len(body) < 20_000:
                        continue
                    file.write_bytes(body)
                lic = licence.strip()
                version = re.search(r'\d(\.\d)?', lic)
                credits[key] = {
                    'title': title, 'creator': plain((meta.get('Artist') or {}).get('value', ''))[:200] or None,
                    'license': 'cc0' if re.match(r'cc0|cc[- ]zero', lic, re.I) else 'by' if re.match(r'cc[- ]by', lic, re.I) else 'pdm',
                    'license_version': version.group(0) if version and 'by' in lic.lower() else None,
                    'license_url': (meta.get('LicenseUrl') or {}).get('value'),
                    'foreign_landing_url': info.get('descriptionurl'), 'source': 'wikimedia', 'provider': 'commons',
                    'kind': kind, 'query': q, 'file': file.name, 'description': desc[:300],
                }
                kept += 1
                took += 1
            (out / 'credits.json').write_text(json.dumps(credits, indent=1, ensure_ascii=False))
        print(f'{q}: {len(titles)} files looked at, {took} kept ({kept} in all)', flush=True)
    return kept


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('provider', choices=('openverse', 'commons'))
    ap.add_argument('--out', required=True)
    ap.add_argument('--queries', nargs='+', required=True)
    ap.add_argument('--pages', type=int, default=12, help='Openverse: search pages of 20 per query')
    ap.add_argument('--per-query', type=int, default=150, help='Commons: files looked at per query or category')
    ap.add_argument('--depth', type=int, default=1, help='Commons: subcategory levels to follow')
    ap.add_argument('--videos-only', action='store_true')
    ap.add_argument('--photos-only', action='store_true')
    ap.add_argument('--max', type=int, default=0)
    ap.add_argument('--pause', type=float, default=3.0, help='Openverse: seconds between search pages')
    ap.add_argument('--min-side', type=int, default=480)
    ap.add_argument('--skip-credits', nargs='*', default=[], help="other datasets' credits.json: their photos are not taken again")
    args = ap.parse_args()
    out = Path(args.out)
    (out / 'images').mkdir(parents=True, exist_ok=True)
    (out / 'videos').mkdir(parents=True, exist_ok=True)
    credits_file = out / 'credits.json'
    credits = json.loads(credits_file.read_text()) if credits_file.exists() else {}
    skip = known_ids(args.skip_credits)
    kept = (openverse if args.provider == 'openverse' else commons)(args, out, credits, skip)
    credits_file.write_text(json.dumps(credits, indent=1, ensure_ascii=False))
    print(f'done: {kept} new, {len(credits)} in {credits_file}')


if __name__ == '__main__':
    main()
