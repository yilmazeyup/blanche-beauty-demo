"""Trains the nail finder: NailNet over whole frames (finder.py), starting from a crop model's weights (round 5w).

  python ml/nails/train_finder.py --frames data/oi-hands-label data/hands-video-label data/vpapenko \\
      --negatives data/oi-negatives --init runs/round5w/best.pt --name finder1

Data
- Frames with nails drawn (label.py's COCO files, or image and mask folders such as vpapenko): each outline is a nail;
  label.py's 'maybe' outlines and outlines named in exclude.txt are left out of the loss, as nail and as background
  alike; photos named in exclude.txt are not used; outlines in wrong.txt are background. Of vpapenko only the part
  prepare.py trains on (its test and validation photos are never seen); its validation photos validate.
- Frames with only some of their nails drawn (--partial: the rounds-1-to-5 datasets of autolabel.py and closeups.py):
  they only train near their drawn outlines (each nail, a ring of skin around it, the outlines in wrong.txt); the rest
  of such a photo, where an undrawn nail may be, is left out of the loss. They never validate.
- Photos with no nail at all (--negatives; their exclude.txt names photos with a hand in view).
- A share of the other photos validates (--val-share, by a hash of the source photo, or of the video for frames).

Each step draws 256 × 256 tiles. Most are around a drawn nail: scaled so the photo's nails are 12 to 64 pixels long,
turned any way, sometimes mirrored, the nail anywhere in the tile. The rest come from photos with no nail, scaled so
their short side is 128 to 1024 pixels, as the site sees a room or a face. Colours, light, blur and noise vary; nails are
sometimes repainted in another colour (train.repaint); and phone-camera faults are added: motion blur, out of focus,
low light with its noise, video compression, a low-resolution camera. With --bokeh, out-of-focus lights are painted into
a share of the tiles, away from the nails (bokeh).

Outputs: the nail's logit (binary cross-entropy + Dice, the spots left out masked) and, where a nail's direction is
known (label.py's 'axis', from MediaPipe's finger), the direction from its cuticle to its free edge (1 − cos).

With --hard, half of the tiles with no nail (--share-hard) are drawn around what an earlier finder took for a nail on
photos with no hand (mine_negatives.py), at the size a nail would have there: the eyes, buttons, pills and lamps it
must learn to pass over.

Every --eval-every steps the moving average of the weights is measured as the site runs it (finder.find, both scales):
found nails against drawn ones on the validation frames (precision, recall) and nails found on the validation photos
with no nail, at several thresholds. The kept weights have the best F1 at 0.7 less half the false nails per photo with no
nail: runs/<name>/best.pt and metrics.json.
"""
import argparse
import copy
import hashlib
import json
import math
import random
import time
from pathlib import Path

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from torch.utils.data import DataLoader, Dataset

from common import listed, nail_frame, read_dataset, read_list
from finder import SIDES, find, match
from model import WIDTHS, NailNet
from train import colour_jitter, repaint

T = 256  # tile side


def bucket(text):
    return int(hashlib.sha1(text.encode()).hexdigest()[:16], 16) % 100


def source_key(name):
    """What a photo is split by: its video for a video frame ('<video>__<ms>'), else the photo itself."""
    return name.split('__')[0]


def load_frames(folders, val_share, partial=()):
    """Frame records from dataset folders: path, nails (polygons), axes, ignore and wrong polygons, split. Folders named in
    `partial` have only some of their nails drawn: they all train, and only near their drawn outlines."""
    out = []
    for folder in map(Path, folders):
        some = folder.name in {Path(p).name for p in partial}
        exclude, wrong = read_list(folder / 'exclude.txt'), read_list(folder / 'wrong.txt')
        coco_file = folder / '_annotations.coco.json'
        if coco_file.exists():
            coco = json.loads(coco_file.read_text())
            anns, maybes = {}, {}
            for a in coco['annotations']:
                anns.setdefault(a['image_id'], []).append(a)
            for a in coco.get('maybe', []):
                maybes.setdefault(a['image_id'], []).append(a)
            for img in coco['images']:
                file = folder / img['file_name']
                if listed(exclude, file):
                    continue
                nails, axes, ignore, bad = [], [], [], []
                for n, a in enumerate(anns.get(img['id'], []), 1):
                    poly = np.asarray(a['segmentation'][0], np.float32).reshape(-1, 2)
                    if listed(wrong, file, n):
                        bad.append(poly)
                    elif listed(exclude, file, n):
                        ignore.append(poly)
                    else:
                        nails.append(poly)
                        axes.append(np.float32(a['axis']) if a.get('axis') else None)
                ignore += [np.asarray(a['segmentation'][0], np.float32).reshape(-1, 2) for a in maybes.get(img['id'], [])]
                src = Path(img.get('source', file.name)).stem
                split = 'val' if bucket(f'{folder.name}/{source_key(src)}') < val_share and not some else 'train'
                out.append({'path': str(file), 'nails': nails, 'axes': axes, 'ignore': ignore, 'wrong': bad, 'split': split,
                            'dataset': folder.name, 'partial': some})
        else:  # image and mask folders (vpapenko): prepare.py's split, its test half never used
            for file, polys in read_dataset(folder):
                if listed(exclude, file):
                    continue
                b = bucket(f'{folder.name}/{file.relative_to(folder)}')
                if b < 50:
                    continue
                split = 'val' if b < 66 else 'train'
                out.append({'path': str(file), 'nails': [p for p in polys if len(p) >= 3], 'axes': [None] * len(polys), 'ignore': [],
                            'wrong': [], 'split': split, 'dataset': folder.name})
    return out


def load_negatives(folders, val_share):
    out = []
    for folder in map(Path, folders):
        exclude = read_list(folder / 'exclude.txt')
        for file in sorted((folder / 'images').glob('*.jpg')):
            if listed(exclude, file):
                continue
            out.append({'path': str(file), 'split': 'val' if bucket(f'{folder.name}/{file.stem}') < val_share else 'train'})
    return out


def load_hard(folders):
    """What an earlier finder took for a nail on photos with no hand (mine_negatives.py): (image path, [(centre, length)])."""
    out = []
    for folder in map(Path, folders):
        coco = json.loads((folder / '_annotations.coco.json').read_text())
        exclude = read_list(folder / 'exclude.txt')
        coco['images'] = [img for img in coco['images'] if not listed(exclude, folder / img['file_name'])]
        spots = {}
        for a in coco['annotations']:
            c, _, length, _ = nail_frame(np.asarray(a['segmentation'][0], np.float32).reshape(-1, 2))
            spots.setdefault(a['image_id'], []).append((c, max(length, 4.0)))
        out += [(str(folder / img['file_name']), spots[img['id']]) for img in coco['images'] if img['id'] in spots]
    return out


def read(path, longest=1280):
    bgr = cv2.imread(path)
    if bgr is None:
        return None, 1.0
    s = min(1.0, longest / max(bgr.shape[:2]))
    if s < 1:
        bgr = cv2.resize(bgr, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    return cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), s


def phone(rgb, rng):
    """One to three faults of a phone's camera."""
    out = rgb.astype(np.float32)
    for kind in rng.choice(['motion', 'focus', 'dark', 'jpeg', 'small', 'balance'], size=rng.integers(1, 4), replace=False):
        if kind == 'motion':
            n = int(rng.integers(3, 12))
            k = np.zeros((n, n), np.float32)
            k[n // 2, :] = 1
            k = cv2.warpAffine(k, cv2.getRotationMatrix2D((n / 2 - 0.5, n / 2 - 0.5), float(rng.uniform(0, 180)), 1.0), (n, n))
            out = cv2.filter2D(out, -1, k / max(k.sum(), 1e-6))
        elif kind == 'focus':
            out = cv2.GaussianBlur(out, (0, 0), float(rng.uniform(0.6, 2.2)))
        elif kind == 'dark':
            out = 255 * (np.clip(out, 0, 255) / 255) ** float(rng.uniform(1.2, 2.2)) * float(rng.uniform(0.45, 0.95))
            out = out + rng.normal(0, rng.uniform(2, 9), out.shape)
        elif kind == 'jpeg':
            ok, buf = cv2.imencode('.jpg', np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, int(rng.integers(18, 70))])
            out = cv2.imdecode(buf, cv2.IMREAD_UNCHANGED).astype(np.float32)
        elif kind == 'small':
            f = float(rng.uniform(0.35, 0.8))
            small = cv2.resize(out, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
            out = cv2.resize(small, (out.shape[1], out.shape[0]), interpolation=cv2.INTER_LINEAR)
        elif kind == 'balance':
            out = out * rng.uniform(0.85, 1.15, 3)[None, None, :]
    return np.clip(out, 0, 255).astype(np.uint8)


def bokeh(rgb, nail, rng):
    """Out-of-focus lights over a tile, away from its nails: soft discs of nail size in bright or random colours, which a
    phone's camera shows behind a hand it focuses on (round 2 of the finder took a cluster of them for twenty nails)."""
    out = rgb.astype(np.float32)
    free = cv2.dilate(nail, np.ones((9, 9), np.uint8)) == 0 if nail.any() else np.ones(nail.shape, bool)
    for _ in range(int(rng.integers(3, 25))):
        r = float(rng.uniform(3, 22))
        cx, cy = rng.uniform(0, T), rng.uniform(0, T)
        layer = np.zeros(rgb.shape[:2], np.float32)
        cv2.ellipse(layer, (int(cx), int(cy)), (int(r), int(r * rng.uniform(0.7, 1.3))), float(rng.uniform(0, 180)), 0, 360, 1.0, -1)
        layer = cv2.GaussianBlur(layer, (0, 0), max(0.6, r / rng.uniform(2.5, 5))) * rng.uniform(0.45, 1.0)
        layer *= free
        colour = rng.uniform(150, 255, 3) if rng.random() < 0.7 else rng.uniform(0, 255, 3)
        out = out * (1 - layer[..., None]) + colour[None, None, :] * layer[..., None]
    return np.clip(out, 0, 255).astype(np.uint8)


def warp_polys(polys, m):
    return [p @ m[:, :2].T + m[:, 2] for p in polys]


class Tiles(Dataset):
    def __init__(self, frames, negatives, length, share_negative=0.35, hard=(), share_hard=0.5, bokeh=0.0):
        self.bokeh = bokeh
        self.frames = [f for f in frames if f['nails']]
        self.negatives = negatives
        self.hard = list(hard)
        self.share_hard = share_hard if self.hard else 0.0
        self.length = length
        self.share = share_negative if negatives else 0.0

    def __len__(self):
        return self.length

    def positive(self, rng):
        rec = self.frames[rng.integers(len(self.frames))]
        rgb, s = read(rec['path'])
        if rgb is None:
            return None
        nails = [p * s for p in rec['nails']]
        lengths = [max(nail_frame(p)[2], 4.0) for p in nails]
        k = math.exp(rng.uniform(math.log(12), math.log(64))) / float(np.median(lengths))
        if k < 0.9:  # scale down first, for an image without aliasing
            rgb = cv2.resize(rgb, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
            pre, k = k, 1.0
        else:
            pre = 1.0
        if rng.random() < 0.85:
            c = nail_frame(nails[rng.integers(len(nails))])[0] * pre + rng.uniform(-0.45, 0.45, 2) * T / k
        else:
            c = np.float32([rng.uniform(0, rgb.shape[1]), rng.uniform(0, rgb.shape[0])])
        theta = rng.uniform(0, 360)
        m = cv2.getRotationMatrix2D((float(c[0]), float(c[1])), theta, k)
        m[:, 2] += np.float32([T / 2, T / 2]) - np.float32(c)
        flip = rng.random() < 0.5
        if flip:
            m = np.float32([[-1, 0, T - 1], [0, 1, 0]]) @ np.vstack([m, [0, 0, 1]])
        tile = cv2.warpAffine(rgb, m, (T, T), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        full = np.hstack([m[:, :2] * pre, m[:, 2:]])  # original photo → tile
        nail = np.zeros((T, T), np.uint8)
        ignore = np.zeros((T, T), np.uint8)
        direction = np.zeros((2, T, T), np.float32)
        has_dir = np.zeros((T, T), np.uint8)
        for poly, axis in zip(warp_polys(nails, full), rec['axes']):
            pts = np.round(poly * 4).astype(np.int32)
            cv2.fillPoly(nail, [pts], 1, shift=2)
            if axis is not None:
                v = full[:, :2] @ axis
                v = v / (np.linalg.norm(v) + 1e-6)
                region = np.zeros((T, T), np.uint8)
                cv2.fillPoly(region, [pts], 1, shift=2)
                direction[0][region > 0], direction[1][region > 0] = v[0], v[1]
                has_dir |= region
        for poly in warp_polys([p * s for p in rec['ignore']], full):
            cv2.fillPoly(ignore, [np.round(poly * 4).astype(np.int32)], 1, shift=2)
        if ignore.any():
            ignore = cv2.dilate(ignore, np.ones((5, 5), np.uint8))
        if rec.get('partial'):
            # only some nails drawn: what is known is each drawn nail, a ring of skin around it, and the things marked
            # as not nails; the rest of the photo may hold nails nobody drew, so it does not count
            known = np.zeros((T, T), np.uint8)
            r = max(3, int(round(0.35 * float(np.median([nail_frame(p)[2] for p in warp_polys(nails, full)])))))
            known[cv2.dilate(nail, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))) > 0] = 1
            for poly in warp_polys([p * s for p in rec['wrong']], full):
                cv2.fillPoly(known, [np.round(poly * 4).astype(np.int32)], 1, shift=2)
            ignore = np.maximum(ignore, 1 - known)
        ignore[nail > 0] = 0
        if rng.random() < 0.35 and nail.any():
            tile = repaint(tile, nail, rng)
        return tile, nail, ignore, direction, has_dir

    def hard_negative(self, rng):
        """A tile around something an earlier finder took for a nail, at the size a nail would have there."""
        path, spots = self.hard[rng.integers(len(self.hard))]
        rgb, s = read(path)
        if rgb is None:
            return None
        c, length = spots[rng.integers(len(spots))]
        k = math.exp(rng.uniform(math.log(12), math.log(64))) / (length * s)
        rgb = cv2.resize(rgb, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)
        c = np.float32(c) * s * k + rng.uniform(-0.35, 0.35, 2) * T
        theta = float(rng.uniform(0, 360))
        m = cv2.getRotationMatrix2D((float(c[0]), float(c[1])), theta, 1.0)
        m[:, 2] += np.float32([T / 2, T / 2]) - c
        if rng.random() < 0.5:
            m = np.float32([[-1, 0, T - 1], [0, 1, 0]]) @ np.vstack([m, [0, 0, 1]])
        tile = cv2.warpAffine(rgb, m, (T, T), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        z = np.zeros((T, T), np.uint8)
        return tile, z, z.copy(), np.zeros((2, T, T), np.float32), z.copy()

    def negative(self, rng):
        if self.share_hard and rng.random() < self.share_hard:
            return self.hard_negative(rng)
        rec = self.negatives[rng.integers(len(self.negatives))]
        rgb, _ = read(rec['path'], 1600)
        if rgb is None:
            return None
        k = math.exp(rng.uniform(math.log(128), math.log(1024))) / min(rgb.shape[:2])
        rgb = cv2.resize(rgb, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)
        c = np.float32([rng.uniform(0, rgb.shape[1]), rng.uniform(0, rgb.shape[0])])
        theta = float(rng.choice([0, 90, 180, 270]) + rng.uniform(-15, 15))
        m = cv2.getRotationMatrix2D((float(c[0]), float(c[1])), theta, 1.0)
        m[:, 2] += np.float32([T / 2, T / 2]) - c
        if rng.random() < 0.5:
            m = np.float32([[-1, 0, T - 1], [0, 1, 0]]) @ np.vstack([m, [0, 0, 1]])
        tile = cv2.warpAffine(rgb, m, (T, T), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        z = np.zeros((T, T), np.uint8)
        return tile, z, z.copy(), np.zeros((2, T, T), np.float32), z.copy()

    def __getitem__(self, i):
        rng = np.random.default_rng()
        got = None
        while got is None:
            got = self.negative(rng) if rng.random() < self.share else self.positive(rng)
        tile, nail, ignore, direction, has_dir = got
        if rng.random() < self.bokeh:
            tile = bokeh(tile, nail, rng)
        if rng.random() < 0.9:
            tile = colour_jitter(tile, rng)
        if rng.random() < 0.6:
            tile = phone(tile, rng)
        x = torch.from_numpy(tile.astype(np.float32).transpose(2, 0, 1) / 127.5 - 1.0)
        return x, torch.from_numpy(nail.astype(np.float32)), torch.from_numpy(ignore.astype(np.float32)), \
            torch.from_numpy(direction), torch.from_numpy(has_dir.astype(np.float32))


def instance_mask(rec, shape, scale):
    """The drawn nails of a validation frame as finder.match wants them (0 none, 1… nails, 255 left out)."""
    m = np.zeros(shape, np.uint8)
    for poly in rec['ignore']:
        cv2.fillPoly(m, [np.round(poly * scale).astype(np.int32)], 255)
    for i, poly in enumerate(rec['nails'], 1):
        cv2.fillPoly(m, [np.round(poly * scale).astype(np.int32)], min(i, 254))
    return m


@torch.no_grad()
def evaluate(net, frames, negatives, device, thresholds=(0.5, 0.7, 0.85)):
    net.eval()
    stats = {t: [0, 0, 0] for t in thresholds}
    for rec in frames:
        rgb, s = read(rec['path'])
        if rgb is None:
            continue
        truth = instance_mask(rec, rgb.shape[:2], s)
        found = find(net, rgb, device)
        for t in thresholds:
            right, wrong, drawn = match([n for n in found if n['sure'] >= t], truth)
            stats[t][0] += right
            stats[t][1] += wrong
            stats[t][2] += drawn
    false = {t: 0 for t in thresholds}
    for rec in negatives:
        rgb, _ = read(rec['path'])
        if rgb is None:
            continue
        found = find(net, rgb, device)
        for t in thresholds:
            false[t] += sum(n['sure'] >= t for n in found)
    net.train()
    out = {}
    for t in thresholds:
        right, wrong, drawn = stats[t]
        p = right / max(right + wrong, 1)
        r = right / max(drawn, 1)
        out[str(t)] = {'precision': round(p, 4), 'recall': round(r, 4), 'f1': round(2 * p * r / max(p + r, 1e-6), 4),
                       'false_per_negative': round(false[t] / max(len(negatives), 1), 4)}
    return out


def main():
    here = Path(__file__).parent
    ap = argparse.ArgumentParser()
    ap.add_argument('--frames', nargs='+', required=True)
    ap.add_argument('--partial', nargs='*', default=[], help='frame folders with only some nails drawn (autolabel.py, closeups.py rounds)')
    ap.add_argument('--negatives', nargs='*', default=[])
    ap.add_argument('--init', default=str(here / 'runs' / 'round5w' / 'best.pt'))
    ap.add_argument('--runs', default=str(here / 'runs'))
    ap.add_argument('--name', required=True)
    ap.add_argument('--steps', type=int, default=30000)
    ap.add_argument('--batch', type=int, default=64)
    ap.add_argument('--lr', type=float, default=1e-3)
    ap.add_argument('--workers', type=int, default=16)
    ap.add_argument('--val-share', type=int, default=8)
    ap.add_argument('--eval-every', type=int, default=2000)
    ap.add_argument('--ema', type=float, default=0.999)
    ap.add_argument('--share-negative', type=float, default=0.35)
    ap.add_argument('--hard', nargs='*', default=[], help="mine_negatives.py folders: what an earlier finder took for nails")
    ap.add_argument('--share-hard', type=float, default=0.5, help='share of the tiles with no nail drawn around those')
    ap.add_argument('--pos-weight', type=float, default=2.0)
    ap.add_argument('--bokeh', type=float, default=0.0, help='share of tiles with out-of-focus lights painted in (bokeh)')
    args = ap.parse_args()
    torch.manual_seed(7)
    random.seed(7)
    torch.backends.cudnn.benchmark = True
    device = torch.device('cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu')
    frames = load_frames(args.frames + args.partial, args.val_share, args.partial)
    negatives = load_negatives(args.negatives, 10)
    train_frames = [f for f in frames if f['split'] == 'train']
    val_frames = [f for f in frames if f['split'] == 'val' and f['nails']]
    train_neg = [n for n in negatives if n['split'] == 'train']
    val_neg = [n for n in negatives if n['split'] == 'val']
    print(f"{len(train_frames)} train frames ({sum(len(f['nails']) for f in train_frames)} nails), {len(val_frames)} val frames "
          f"({sum(len(f['nails']) for f in val_frames)} nails), {len(train_neg)} + {len(val_neg)} photos with no nail", flush=True)
    out = Path(args.runs) / args.name
    out.mkdir(parents=True, exist_ok=True)

    saved = torch.load(args.init, map_location='cpu')
    net = NailNet(saved['widths'], out=3)
    if saved.get('out', 1) == 3:  # an earlier finder: go on from it
        net.load_state_dict(saved['state'])
    else:  # a crop model (round 5w): its nail channel, and the direction starting small
        state = net.state_dict()
        for k, v in saved['state'].items():
            if k.startswith('head.'):
                state[k][:1] = v
            else:
                state[k] = v
        with torch.no_grad():
            state['head.weight'][1:] *= 0.1
            state['head.bias'][1:] = 0
        net.load_state_dict(state)
    net = net.to(device)
    ema = copy.deepcopy(net)
    for p in ema.parameters():
        p.requires_grad_(False)

    hard = load_hard(args.hard)
    print(f'{sum(len(h[1]) for h in hard)} things an earlier finder took for nails, on {len(hard)} photos', flush=True)
    data = Tiles(train_frames, train_neg, args.steps * args.batch, args.share_negative, hard, args.share_hard, args.bokeh)
    loader = DataLoader(data, batch_size=args.batch, num_workers=args.workers, persistent_workers=True, prefetch_factor=4, drop_last=True)
    opt = torch.optim.AdamW(net.parameters(), lr=args.lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=args.lr, total_steps=args.steps, pct_start=0.08)
    amp = device.type == 'cuda'
    best, history, t0 = {'score': -9}, [], time.time()
    first = evaluate(ema, val_frames, val_neg, device)
    print(json.dumps({'step': 0, 'eval': first}), flush=True)
    for step, (x, nail, ignore, direction, has_dir) in enumerate(loader, 1):
        x, nail, ignore, direction, has_dir = (t.to(device, non_blocking=True) for t in (x, nail, ignore, direction, has_dir))
        with torch.autocast('cuda', dtype=torch.bfloat16, enabled=amp):
            outp = net(x)
        outp = outp.float()
        logit = outp[:, 0]
        valid = 1 - ignore
        bce = F.binary_cross_entropy_with_logits(logit, nail, reduction='none', pos_weight=torch.tensor(args.pos_weight, device=device))
        bce = (bce * valid).sum() / valid.sum().clamp(min=1)
        p = torch.sigmoid(logit) * valid
        dice = (1 - (2 * (p * nail).sum((1, 2)) + 1) / (p.sum((1, 2)) + nail.sum((1, 2)) + 1)).mean()
        d = outp[:, 1:3]
        d = d / (d.norm(dim=1, keepdim=True) + 1e-6)
        cos = (d * direction).sum(1)
        dloss = ((1 - cos) * has_dir).sum() / has_dir.sum().clamp(min=1)
        loss = bce + dice + 0.3 * dloss
        opt.zero_grad(set_to_none=True)
        loss.backward()
        opt.step()
        sched.step()
        decay = min(args.ema, (1 + step) / (10 + step))
        with torch.no_grad():
            for e, m in zip(ema.state_dict().values(), net.state_dict().values()):
                if e.dtype.is_floating_point:
                    e.lerp_(m, 1 - decay)
                else:
                    e.copy_(m)
        if step % 200 == 0:
            print(json.dumps({'step': step, 'loss': round(loss.item(), 4), 'bce': round(bce.item(), 4), 'dice': round(dice.item(), 4),
                              'dir': round(dloss.item(), 4), 'seconds': round(time.time() - t0)}), flush=True)
        if step % args.eval_every == 0 or step == args.steps:
            ev = evaluate(ema, val_frames, val_neg, device)
            score = ev['0.7']['f1'] - 0.5 * ev['0.7']['false_per_negative']
            row = {'step': step, 'eval': ev, 'score': round(score, 4)}
            history.append(row)
            print(json.dumps(row), flush=True)
            torch.save({'widths': list(net.widths), 'out': 3, 'state': ema.state_dict(), 'step': step}, out / 'last.pt')
            if score > best['score']:
                best = row
                torch.save({'widths': list(net.widths), 'out': 3, 'state': ema.state_dict(), 'step': step}, out / 'best.pt')
            (out / 'metrics.json').write_text(json.dumps({'best': best, 'history': history, 'start': first, 'args': vars(args),
                                                         'frames': {'train': len(train_frames), 'val': len(val_frames)},
                                                         'negatives': {'train': len(train_neg), 'val': len(val_neg)}}, indent=1))
        if step >= args.steps:
            break
    print('best', json.dumps(best))


if __name__ == '__main__':
    main()
