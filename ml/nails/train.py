"""Trains NailNet on the cache from prepare.py and keeps the best weights by validation IoU.

  python ml/nails/train.py [--cache ml/nails/cache] [--runs ml/nails/runs] [--epochs 40] [--name 2026-12-01]

Every step draws a fresh crop around each nail the way the browser will see it. Where prepare.py stored the live
page's own crop of a nail (from MediaPipe's points), half of the time it is that one, moved, turned and scaled a
little; otherwise a crop a little off centre, larger or smaller, turned up to 20° either way, sometimes upside down or
mirrored. Colours, light, blur and noise vary too. Some steps
(--not-nails) draw a crop around something that is not a nail instead (prepare.py's negatives), with an empty mask, so
the model learns to answer "no nail here". The loss is binary cross-entropy plus Dice.

After every epoch it measures the mean IoU of the nail masks on the fixed crops of the validation and test sets (masks
at 0.5), the same on the site's own crops where there are some (val_site, test_site), and how often it still draws a
nail on the validation crops around things that are not nails (val_false). It keeps the epoch with the best
validation IoU, the mean of both kinds of crop when there are site crops: runs/<name>/best.pt and metrics.json.
Masks are measured the way the site runs the model: each crop and its mirror image, averaged.

With --ema (e.g. 0.99) it also keeps a moving average of the weights, step by step, and measures and keeps that one: it
moves less from epoch to epoch than the weights of a single step, so the epoch picked on a small validation set
depends less on luck.
"""
import argparse
import copy
import json
import math
import random
import time
from datetime import date
from pathlib import Path

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from torch.utils.data import DataLoader, Dataset

from common import SIZE, crop, crop_matrix, iou, nail_frame
from model import WIDTHS, NailNet, predict


def to_tensor(rgb):
    return torch.from_numpy(rgb.astype(np.float32).transpose(2, 0, 1) / 127.5 - 1.0)


def repaint(rgb, mask, rng):
    """The nail in another gel colour: the nail's own light and shade kept, its colour replaced, so the model sees every
    colour on every kind of nail."""
    if not mask.any():
        return rgb
    colour = rng.uniform(0, 255, 3)
    light = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)[..., None]
    mean = max(float(light[mask > 0].mean()), 1.0)
    painted = np.clip(colour * (0.55 + 0.45 * light / mean) + (light - mean) * 0.35, 0, 255)
    alpha = cv2.GaussianBlur(mask.astype(np.float32), (3, 3), 0)[..., None] * rng.uniform(0.75, 1.0)
    return (rgb * (1 - alpha) + painted * alpha).astype(np.uint8)


def colour_jitter(rgb, rng):
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.float32)
    hsv[..., 0] = (hsv[..., 0] + rng.uniform(-8, 8)) % 180
    hsv[..., 1] *= rng.uniform(0.6, 1.4)
    hsv[..., 2] *= rng.uniform(0.6, 1.35)
    rgb = cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32)
    mean = rgb.mean()
    rgb = (rgb - mean) * rng.uniform(0.75, 1.25) + mean
    if rng.random() < 0.25:
        rgb = cv2.GaussianBlur(rgb, (3, 3) if rng.random() < 0.6 else (5, 5), 0)
    if rng.random() < 0.25:
        rgb = rgb + rng.normal(0, rng.uniform(2, 7), rgb.shape)
    if rng.random() < 0.05:
        rgb = np.repeat(rgb.mean(2, keepdims=True), 3, 2)
    return np.clip(rgb, 0, 255).astype(np.uint8)


def load(path):
    return cv2.cvtColor(cv2.imread(str(path)), cv2.COLOR_BGR2RGB)


def view(rng, centre, angle, length, scale=(1.5, 2.8), shift=0.15):
    """A random crop like the browser's: `scale` × the nail's length, its middle off the nail's by up to `shift` × the
    crop along the nail and 0.15 × across, turned up to 20° either way, sometimes upside down or mirrored."""
    side = max(length * rng.uniform(*scale), 8)
    along = np.float32([math.cos(angle), math.sin(angle)])
    across = np.float32([-along[1], along[0]])
    centre = centre + (along * rng.uniform(-shift, shift) + across * rng.uniform(-0.15, 0.15)) * side
    angle = angle + math.radians(rng.uniform(-20, 20)) + (math.pi if rng.random() < 0.5 else 0)
    return crop_matrix(centre, angle, side, SIZE, mirror=rng.random() < 0.5)


def site_view(rng, v):
    """The live page's own crop of the nail (prepare.py), moved, turned and scaled a little, sometimes mirrored."""
    cx, cy, angle, side = v
    side = side * rng.uniform(0.9, 1.1)
    centre = np.float32([cx, cy]) + rng.uniform(-0.06, 0.06, 2).astype(np.float32) * side
    return crop_matrix(centre, angle + math.radians(rng.uniform(-6, 6)), side, SIZE, mirror=rng.random() < 0.5)


class Train(Dataset):
    """Random crops around each training nail, drawn anew every time; small sets are gone through several times per
    epoch, so an epoch is at least `per_epoch` crops. A `share` of them is a crop around something that is not a nail."""

    def __init__(self, cache, items, per_epoch=4096, negatives=(), share=0.15, length=51.2, scale=(1.5, 2.8), shift=0.15, phone=0.0):
        self.phone = phone
        self.cache = Path(cache)
        self.scale, self.shift = tuple(scale), shift
        self.items = items
        self.repeat = max(1, -(-per_epoch // max(len(items), 1)))
        self.negatives = list(negatives)
        self.share = share if self.negatives else 0.0
        self.length = length  # a nail's length in patch pixels, for background spots (no outline of their own)

    def __len__(self):
        return len(self.items) * self.repeat

    def negative(self, rng):
        """A crop whose middle is not a nail, and its empty mask."""
        item = self.negatives[rng.integers(len(self.negatives))]
        patch = load(self.cache / 'negatives' / f"{item['id']}.jpg")
        if item['poly']:
            centre, angle, length, _ = nail_frame(np.asarray(item['poly'], np.float32))
        else:
            centre, angle, length = np.float32(patch.shape[:2][::-1]) / 2, rng.uniform(0, 2 * math.pi), self.length
        rgb = cv2.warpAffine(patch, view(rng, centre, angle, length), (SIZE, SIZE), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        return to_tensor(self.faults(colour_jitter(rgb, rng), rng)), torch.zeros(1, SIZE, SIZE)

    def faults(self, rgb, rng):
        if self.phone and rng.random() < self.phone:
            from train_finder import phone

            return phone(rgb, rng)
        return rgb

    def __getitem__(self, i):
        rng = np.random.default_rng()
        if rng.random() < self.share:
            return self.negative(rng)
        item = self.items[i % len(self.items)]
        patch = load(self.cache / 'patches' / f"{item['id']}.jpg")
        poly = np.asarray(item['poly'], np.float32)
        if item.get('views') and rng.random() < 0.5:
            m = site_view(rng, item['views'][rng.integers(len(item['views']))])
        else:
            centre, angle, length, _ = nail_frame(poly)
            m = view(rng, centre, angle, length, self.scale, self.shift)
        rgb, mask = crop(patch, [poly], 0, m)
        if rng.random() < 0.4:
            rgb = repaint(rgb, mask, rng)
        return to_tensor(self.faults(colour_jitter(rgb, rng), rng)), torch.from_numpy(mask[None].astype(np.float32))


class Measure(Dataset):
    """The fixed crops of a split (prepare.py), for measuring; with site=True the live page's own crops."""

    def __init__(self, cache, items, site=False):
        self.cache = Path(cache)
        self.items = [i for i in items if (Path(cache) / 'measure' / f"{i['id']}_rt.png").exists()] if site else items
        self.suffix = '_rt' if site else ''

    def __len__(self):
        return len(self.items)

    def __getitem__(self, i):
        name = self.items[i]['id'] + self.suffix
        rgb = load(self.cache / 'measure' / f'{name}.png')
        if not (self.cache / 'measure' / f'{name}_m.png').exists():  # not a nail
            return to_tensor(rgb), torch.zeros(1, SIZE, SIZE)
        mask = (cv2.imread(str(self.cache / 'measure' / f'{name}_m.png'), cv2.IMREAD_GRAYSCALE) > 127).astype(np.float32)
        return to_tensor(rgb), torch.from_numpy(mask[None])


def dice_loss(logits, target):
    p = torch.sigmoid(logits)
    inter = (p * target).sum((1, 2, 3))
    return (1 - (2 * inter + 1) / (p.sum((1, 2, 3)) + target.sum((1, 2, 3)) + 1)).mean()


@torch.no_grad()
def measure(model, loader, device):
    """Mean and median IoU over the nails of a split."""
    model.eval()
    scores = []
    for x, y in loader:
        pred = (predict(model, x.to(device)) > 0.5).cpu().numpy()
        truth = y.numpy() > 0.5
        scores += [iou(p, t) for p, t in zip(pred, truth)]
    model.train()
    return (float(np.mean(scores)), float(np.median(scores))) if scores else (float('nan'), float('nan'))


@torch.no_grad()
def false_rate(model, loader, device, area=0.03):
    """The share of crops around things that are not nails on which the model still draws a nail (≥ 3 % of the crop)."""
    model.eval()
    hits = []
    for x, _ in loader:
        hits += list((predict(model, x.to(device)) > 0.5).float().mean((1, 2, 3)).cpu().numpy() >= area)
    model.train()
    return float(np.mean(hits)) if hits else float('nan')


def main():
    here = Path(__file__).parent
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=str(here / 'cache'))
    ap.add_argument('--runs', default=str(here / 'runs'))
    ap.add_argument('--name', default=date.today().isoformat())
    ap.add_argument('--epochs', type=int, default=40)
    ap.add_argument('--batch', type=int, default=128)
    ap.add_argument('--lr', type=float, default=2e-3)
    ap.add_argument('--workers', type=int, default=6)
    ap.add_argument('--widths', type=int, nargs=5, default=list(WIDTHS))
    ap.add_argument('--limit', type=int, default=0, help='train on this many nails only (a quick check)')
    ap.add_argument('--not-nails', type=float, default=0.08,
                    help='share of the training crops around things that are not nails (rounds 3 and 4: 0.08)')
    ap.add_argument('--weight', nargs='*', default=[], metavar='DATASET=N',
                    help='draw the training nails of a dataset N times as often (e.g. vpapenko=2)')
    ap.add_argument('--ema', type=float, default=0.0, metavar='DECAY',
                    help='measure and keep a moving average of the weights with this decay per step (e.g. 0.99)')
    ap.add_argument('--crop-scale', type=float, nargs=2, default=[1.5, 2.8], metavar=('LOW', 'HIGH'),
                    help="the random crops' side as a multiple of the nail's length (the site's own: 0.9 to 2.0, "
                         'about 1.4 in the middle)')
    ap.add_argument('--init', help="start from these weights (a best.pt of the same widths), e.g. runs/round5w/best.pt")
    ap.add_argument('--phone', type=float, default=0.0,
                    help="share of the training crops that get a phone camera's faults (train_finder.phone: motion blur, "
                         'out of focus, low light, video compression, a small camera)')
    ap.add_argument('--crop-shift', type=float, default=0.15,
                    help="how far the random crops' middle moves along the nail, as a share of the crop (the site's: "
                         'about 0.1 towards the cuticle, give or take 0.11)')
    args = ap.parse_args()

    random.seed(7)
    torch.manual_seed(7)
    index = json.loads((Path(args.cache) / 'index.json').read_text())
    split = {k: [i for i in index['items'] if i['split'] == k] for k in ('train', 'val', 'test')}
    if args.limit:
        split = {k: v[: args.limit] for k, v in split.items()}
    device = torch.device('cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu')
    out = Path(args.runs) / args.name
    out.mkdir(parents=True, exist_ok=True)

    weights = {k: int(v) for k, v in (w.split('=') for w in args.weight)}
    split['train'] = [i for i in split['train'] for _ in range(weights.get(i['dataset'], 1))]
    negatives = {k: [i for i in index.get('negatives', []) if i['split'] == k] for k in ('train', 'val')}
    length = index['patch'] / (2 * index['reach'])
    train = DataLoader(Train(args.cache, split['train'], negatives=negatives['train'], share=args.not_nails, length=length,
                             scale=args.crop_scale, shift=args.crop_shift, phone=args.phone),
                       batch_size=args.batch, shuffle=True, drop_last=True, num_workers=args.workers, persistent_workers=args.workers > 0)
    loaders = {k: DataLoader(Measure(args.cache, split[k]), batch_size=256, num_workers=2, persistent_workers=True) for k in ('val', 'test') if split[k]}
    for k in ('val', 'test'):
        site = Measure(args.cache, split[k], site=True)
        if len(site):
            loaders[f'{k}_site'] = DataLoader(site, batch_size=256, num_workers=2, persistent_workers=True)
    empty = DataLoader(Measure(args.cache, negatives['val']), batch_size=256, num_workers=2, persistent_workers=True) if negatives['val'] else None
    model = NailNet(args.widths)
    if args.init:
        start = torch.load(args.init, map_location='cpu')
        assert list(start['widths']) == list(args.widths), 'the starting weights have other widths'
        model.load_state_dict(start['state'])
    model = model.to(device)
    ema = None
    if args.ema:
        ema = copy.deepcopy(model)
        for p in ema.parameters():
            p.requires_grad_(False)
    judged = ema if ema is not None else model  # the weights that are measured and kept
    step = 0
    steps = max(1, len(train)) * args.epochs
    opt = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=args.lr, total_steps=steps, pct_start=0.15)
    counts = {k: len({i['id'] for i in v}) for k, v in split.items()}
    print(f"{counts['train']} train, {counts['val']} val, {counts['test']} test nails · "
          f"{len(negatives['train'])} + {len(negatives['val'])} not nails · {device} · "
          f"{sum(p.numel() for p in model.parameters()) / 1e3:.0f}k weights")

    best = {'val_iou': -1.0}
    history = []
    for epoch in range(1, args.epochs + 1):
        t0 = time.time()
        total, n = 0.0, 0
        for x, y in train:
            x, y = x.to(device), y.to(device)
            logits = model(x)
            loss = F.binary_cross_entropy_with_logits(logits, y) + dice_loss(logits, y)
            opt.zero_grad(set_to_none=True)
            loss.backward()
            opt.step()
            sched.step()
            if ema is not None:
                # warmed up: early on the average follows the weights closely, because even 5 % of the first random
                # weights left in it ruins the model's answers
                decay = min(args.ema, (1 + step) / (10 + step))
                step += 1
                with torch.no_grad():
                    for e, m in zip(ema.state_dict().values(), model.state_dict().values()):
                        if e.dtype.is_floating_point:
                            e.lerp_(m, 1 - decay)
                        else:
                            e.copy_(m)
            total += loss.item() * len(x)
            n += len(x)
        scores = {k: measure(judged, loader, device) for k, loader in loaders.items()}
        row = {'epoch': epoch, 'loss': total / max(n, 1), 'seconds': round(time.time() - t0, 1)}
        for k, (mean, median) in scores.items():
            row[f'{k}_iou'], row[f'{k}_median'] = round(mean, 4), round(median, 4)
        # the epoch to keep: the mean of the validation IoU on both kinds of crop, when there are site crops
        row['score'] = round((row['val_iou'] + row['val_site_iou']) / 2, 4) if 'val_site_iou' in row else row.get('val_iou', 0)
        if empty is not None:
            row['val_false'] = round(false_rate(judged, empty, device), 4)
        history.append(row)
        print(json.dumps(row), flush=True)
        if row['score'] > best.get('score', -1.0):
            best = dict(row)
            torch.save({'widths': list(args.widths), 'state': judged.state_dict()}, out / 'best.pt')
        (out / 'metrics.json').write_text(json.dumps({
            'best': best,
            'history': history,
            'nails': counts,
            'weights': weights,
            'not_nail_share': args.not_nails,
            'ema': args.ema,
            'crop_scale': args.crop_scale,
            'crop_shift': args.crop_shift,
            'init': args.init,
            'phone': args.phone,
            'not_nails': {k: len(v) for k, v in negatives.items()},
            'datasets': sorted({i['dataset'] for i in index['items']}),
            'widths': list(args.widths),
            'size': SIZE,
        }, indent=2))
    print(f"best: epoch {best.get('epoch')} · val IoU {best.get('val_iou')} · test IoU {best.get('test_iou')} → {out}")


if __name__ == '__main__':
    main()
