"""Puts a trained NailNet on the site: site/website/vendor/nails/nailnet.json (layers, shapes, metrics, data) and
nailnet.bin (float32 weights), in the layout js/nail-model.js runs with TensorFlow.js.

  python ml/nails/export.py runs/2026-12-01            # only if it beats the model on the site
  python ml/nails/export.py runs/2026-12-01 --force    # always

- **Batch norm** is folded into the convolutions.
- **Layout:** filters are stored the way TensorFlow.js wants them, conv [kh, kw, in, out] and depthwise [kh, kw, in, 1].
- **Check:** a plain NumPy run of the exported weights (no PyTorch) must match the PyTorch model on test crops,
  otherwise nothing is written.
- **The bar:** both models, the one on the site and the new one, are measured now on the same sets: the crops of the
  validation and test sets in the cache (prepare.py), standard and the site's own, and the whole chain on the test
  photos (evaluate.py). The new one replaces the site's only when its validation score (the mean IoU of both kinds of
  crop) is higher, its test IoU is not lower by more than 0.005 and its whole-chain IoU not lower by more than 0.01.
  (When the site's run folder is gone, its stored numbers stand in.)
"""
import argparse
import json
import sys
from datetime import date
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn

from common import SIZE, listed, read_list
from model import NailNet, Separable

HERE = Path(__file__).parent
SITE = HERE.parent.parent / 'site' / 'website' / 'vendor' / 'nails'


def fold(seq):
    """A ConvBN block as (weights, bias, stride, groups, kernel) with the batch norm folded in."""
    conv, bn = seq[0], seq[1]
    scale = bn.weight.detach() / torch.sqrt(bn.running_var + bn.eps)
    w = conv.weight.detach() * scale[:, None, None, None]
    b = bn.bias.detach() - bn.running_mean * scale
    return w.numpy(), b.numpy(), conv.stride[0], conv.groups, conv.kernel_size[0]


def layers_of(model):
    """The network as a flat list of steps, in the order the browser runs them."""
    steps = []

    def add_conv(seq, name):
        w, b, stride, groups, k = fold(seq)
        if groups > 1:
            steps.append({'name': name, 'op': 'depthwise', 'w': w.transpose(2, 3, 0, 1), 'b': b, 'stride': stride, 'pad': k // 2})
        else:
            steps.append({'name': name, 'op': 'conv', 'w': w.transpose(2, 3, 1, 0), 'b': b, 'stride': stride, 'pad': k // 2})

    def add_separable(block, name):
        add_conv(block[0], f'{name}.dw')
        add_conv(block[1], f'{name}.pw')

    add_conv(model.stem, 'stem')
    add_separable(model.e1, 'e1')
    for name in ('e2', 'e3', 'e4', 'e5'):
        for i, block in enumerate(getattr(model, name)):
            add_separable(block, f'{name}.{i}')
    for name in ('d4', 'd3', 'd2', 'd1'):
        add_separable(getattr(model, name), name)
    head = model.head
    steps.append({'name': 'head', 'op': 'conv', 'w': head.weight.detach().numpy().transpose(2, 3, 1, 0),
                  'b': head.bias.detach().numpy(), 'stride': 1, 'pad': 0, 'relu': False})
    return steps


# ── A NumPy run of the exported steps, the same graph js/nail-model.js builds ─────────────────────────────────────


def np_conv(x, w, b, stride, pad, depthwise):
    """x: H × W × C. w: kh × kw × in × out (conv) or kh × kw × C × 1 (depthwise)."""
    kh, kw = w.shape[:2]
    x = np.pad(x, ((pad, pad), (pad, pad), (0, 0)))
    h_out = (x.shape[0] - kh) // stride + 1
    w_out = (x.shape[1] - kw) // stride + 1
    cols = np.stack([x[i : i + stride * h_out : stride, j : j + stride * w_out : stride] for i in range(kh) for j in range(kw)], 2)
    if depthwise:
        out = np.einsum('hwkc,kc->hwc', cols, w.reshape(kh * kw, -1))
    else:
        out = np.einsum('hwkc,kco->hwo', cols, w.reshape(kh * kw, w.shape[2], w.shape[3]))
    return out + b


def np_up(x):
    """×2 bilinear, half-pixel centres (PyTorch align_corners=False, TF.js halfPixelCenters=true)."""
    def axis(n):
        src = (np.arange(2 * n) + 0.5) / 2 - 0.5
        lo = np.clip(np.floor(src).astype(int), 0, n - 1)
        hi = np.clip(lo + 1, 0, n - 1)
        frac = np.clip(src - np.floor(src), 0, 1)
        frac[src < 0] = 0
        return lo, hi, frac

    lo, hi, f = axis(x.shape[0])
    x = x[lo] * (1 - f)[:, None, None] + x[hi] * f[:, None, None]
    lo, hi, f = axis(x.shape[1])
    return x[:, lo] * (1 - f)[None, :, None] + x[:, hi] * f[None, :, None]


def np_forward(steps, rgb):
    by = {s['name']: s for s in steps}
    run = lambda x, n: np.maximum(np_conv(x, by[n]['w'], by[n]['b'], by[n]['stride'], by[n]['pad'], by[n]['op'] == 'depthwise'), 0)
    sep = lambda x, n: run(run(x, f'{n}.dw'), f'{n}.pw')
    x1 = sep(run(rgb, 'stem'), 'e1')
    x2 = sep(sep(x1, 'e2.0'), 'e2.1')
    x3 = sep(sep(x2, 'e3.0'), 'e3.1')
    x4 = sep(sep(x3, 'e4.0'), 'e4.1')
    x5 = sep(sep(x4, 'e5.0'), 'e5.1')
    y = sep(np.concatenate([np_up(x5), x4], 2), 'd4')
    y = sep(np.concatenate([np_up(y), x3], 2), 'd3')
    y = sep(np.concatenate([np_up(y), x2], 2), 'd2')
    y = sep(np.concatenate([np_up(y), x1], 2), 'd1')
    h = by['head']
    return np_conv(y, h['w'], h['b'], 1, 0, False)[..., 0]


def credits(datasets):
    """CREDITS.md for the site: where the training data comes from, and every CC BY photo by name."""
    data = HERE / 'data'
    lines = [
        '# NailNet: training data',
        '',
        'NailNet (`vendor/nails`) finds the outline of each nail for "Live op je hand". It was trained for Blanche Beauty',
        'on the data below. The photos are used for training only; none of them is shown on the site.',
        '',
    ]
    if 'vpapenko' in datasets:
        lines += ['- [vpapenko/nails-segmentation-dataset](https://github.com/vpapenko/nails-segmentation-dataset):'
                  ' 52 photos with hand-drawn nail masks, CC0 1.0.', '']
    if any(d.startswith('blanche') for d in datasets):
        lines += ["- Blanche Beauty's own work photos.", '']
    if any(d.startswith('stock') for d in datasets):
        lines += ["- The site's own nail photos from Unsplash and Pexels (Unsplash and Pexels licences).", '']
    used = set()
    for folder in sorted(p.parent for p in data.glob('openverse*/_annotations.coco.json') if p.parent.name in datasets):
        coco = json.loads((folder / '_annotations.coco.json').read_text())
        exclude = read_list(folder / 'exclude.txt')
        used |= {Path(i.get('source', '')).stem for i in coco['images'] if not listed(exclude, Path(i['file_name']))}
    credit_file = data / 'openverse' / 'credits.json'
    if used and credit_file.exists():
        info = json.loads(credit_file.read_text())
        rows = [info[k] | {'id': k} for k in sorted(used) if k in info]
        lines += [f'## Photos from Openverse ({len(rows)})', '',
                  'Found through [Openverse](https://openverse.org), under CC0, the Public Domain Mark or CC BY.', '',
                  '| Photo | By | Licence |', '|---|---|---|']
        for r in sorted(rows, key=lambda r: (r.get('creator') or '').lower()):
            title = (r.get('title') or 'Untitled').replace('|', '/')
            by = (r.get('creator') or 'unknown').replace('|', '/')
            lic = f"{(r.get('license') or '').upper()} {r.get('license_version') or ''}".strip()
            lines.append(f"| [{title}]({r.get('foreign_landing_url')}) | {by} | [{lic}]({r.get('license_url')}) |")
    return '\n'.join(lines) + '\n'


def measure_now(weights, cache=HERE / 'cache'):
    """A model's numbers on today's sets: IoU on the validation and test crops, how often it draws a nail on the
    validation crops around things that are not nails, and the whole chain on the test photos."""
    from torch.utils.data import DataLoader

    from evaluate import system
    from train import Measure, false_rate, measure

    device = torch.device('mps' if torch.backends.mps.is_available() else 'cpu')
    saved = torch.load(weights, map_location='cpu')
    net = NailNet(saved['widths'])
    net.load_state_dict(saved['state'])
    net = net.to(device).eval()
    index = json.loads((Path(cache) / 'index.json').read_text())
    out = {}
    for split in ('val', 'test'):
        items = [i for i in index['items'] if i['split'] == split]
        if items:
            mean, median = measure(net, DataLoader(Measure(cache, items), batch_size=256), device)
            out[f'{split}_iou'], out[f'{split}_median'] = round(mean, 4), round(median, 4)
            site = Measure(cache, items, site=True)
            if len(site):
                out[f'{split}_site_iou'] = round(measure(net, DataLoader(site, batch_size=256), device)[0], 4)
    out['score'] = round((out['val_iou'] + out['val_site_iou']) / 2, 4) if 'val_site_iou' in out else out.get('val_iou', 0)
    empty = [i for i in index.get('negatives', []) if i['split'] == 'val']
    if empty:
        out['val_false'] = round(false_rate(net, DataLoader(Measure(cache, empty), batch_size=256), device), 4)
    try:
        chain = system(weights)
        out['system_iou'], out['system_points_iou'], out['system_nails'] = chain['nailnet_iou'], chain['drawn_from_points_iou'], chain['nails']
    except Exception as error:  # MediaPipe missing: the crops alone decide
        print('whole chain not measured:', error)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('run', help='the run folder with best.pt and metrics.json')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--credits-only', action='store_true', help="only rewrite CREDITS.md, for the run's datasets")
    ap.add_argument('--out', default=str(SITE))
    ap.add_argument('--cache', default=str(HERE / 'cache'),
                    help='the prepared sets both models are measured on (the folder prepare.py --out wrote)')
    args = ap.parse_args()
    run = Path(args.run) if Path(args.run).is_absolute() else HERE / args.run
    metrics = json.loads((run / 'metrics.json').read_text())
    best = metrics['best']
    out = Path(args.out)
    if args.credits_only:
        (out / 'CREDITS.md').write_text(credits(metrics.get('datasets') or []))
        print('wrote', out / 'CREDITS.md')
        return
    current = out / 'nailnet.json'
    new = measure_now(run / 'best.pt', args.cache)
    print('new model:', json.dumps(new))
    if current.exists() and not args.force:
        old_manifest = json.loads(current.read_text())
        old_run = HERE / 'runs' / old_manifest.get('run', '-') / 'best.pt'
        old = measure_now(old_run, args.cache) if old_run.exists() else old_manifest.get('metrics', {})
        print('site model:', json.dumps(old))
        worse = []
        if (new.get('score') or new.get('val_iou') or 0) <= (old.get('score') or old.get('val_iou') or 0):
            worse.append(f"validation score {new.get('score')} vs {old.get('score')}")
        if (new.get('test_iou') or 0) < (old.get('test_iou') or 0) - 0.005:
            worse.append(f"test IoU {new.get('test_iou')} vs {old.get('test_iou')}")
        if old.get('system_iou') and (new.get('system_iou') or 0) < old['system_iou'] - 0.01:
            worse.append(f"whole-chain IoU {new.get('system_iou')} vs {old.get('system_iou')}")
        if worse:
            sys.exit('not better than the model on the site (' + '; '.join(worse) + '); nothing written')

    saved = torch.load(run / 'best.pt', map_location='cpu')
    model = NailNet(saved['widths'])
    model.load_state_dict(saved['state'])
    model.eval()
    steps = layers_of(model)

    rng = np.random.default_rng(1)
    for _ in range(3):
        rgb = rng.uniform(-1, 1, (SIZE, SIZE, 3)).astype(np.float32)
        with torch.no_grad():
            ref = model(torch.from_numpy(rgb.transpose(2, 0, 1))[None])[0, 0].numpy()
        mine = np_forward(steps, rgb.astype(np.float64))
        err = float(np.abs(ref - mine).max())
        if err > 1e-3:
            sys.exit(f'the exported weights do not reproduce the model (max error {err}); nothing written')
    print(f'NumPy run matches PyTorch (max error {err:.1e})')

    out.mkdir(parents=True, exist_ok=True)
    blob, layers, offset = [], [], 0
    for s in steps:
        w = np.ascontiguousarray(s['w'], np.float32)
        b = np.ascontiguousarray(s['b'], np.float32)
        layers.append({'name': s['name'], 'op': s['op'], 'stride': s['stride'], 'pad': s['pad'], 'relu': s.get('relu', True),
                       'shape': list(w.shape), 'offset': offset, 'bias': offset + w.size})
        blob += [w.ravel(), b.ravel()]
        offset += w.size + b.size
    weights = np.concatenate(blob).astype('<f4')
    (out / 'nailnet.bin').write_bytes(weights.tobytes())
    sample = rng.uniform(-1, 1, (SIZE, SIZE, 3)).astype(np.float32)
    with torch.no_grad():
        logits = model(torch.from_numpy(sample.transpose(2, 0, 1))[None])[0, 0].numpy()
    manifest = {
        'format': 'nailnet/1',
        'size': SIZE,
        'input': 'RGB, x / 127.5 - 1, nail axis pointing up, crop twice as long as the nail',
        'widths': saved['widths'],
        'layers': layers,
        'weights': int(weights.size),
        'metrics': {'epoch': best.get('epoch'), **new},
        'nails': metrics.get('nails'),
        'datasets': metrics.get('datasets'),
        'trained': date.today().isoformat(),
        'run': run.name,
        # the browser checks its own run against these: the corner of a fixed random input (seeded) and its logits
        'check': {'seed_input_first': sample.ravel()[:6].round(6).tolist(), 'logits_corner': logits[:2, :2].round(4).tolist()},
    }
    current.write_text(json.dumps(manifest, indent=1))
    np.save(run / 'check_input.npy', sample)
    (out / 'CREDITS.md').write_text(credits(metrics.get('datasets') or []))
    print(f"exported {weights.size} weights ({weights.nbytes / 1024:.0f} KB) · {json.dumps(new)} → {out}")


if __name__ == '__main__':
    main()
