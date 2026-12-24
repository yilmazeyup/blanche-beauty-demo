"""Trains the nail check (model.NailCheck): is a nail the finder found a nail at the end of a finger?

  python ml/nails/train_check.py --frames data/oi-hands-auto data/hands-video-auto data/vpapenko \\
      --partial data/openverse-auto data/openverse2-auto data/openverse-closeup data/openverse-closeup-2 data/blanche-closeup \\
      --negatives data/oi-negatives data/oi-lights \\
      --hard data/oi-negatives-fp data/oi-negatives-fp2 data/oi-negatives-fp3 data/oi-lights-fp \\
      --chain data/oi-negatives-ck1 data/oi-lights-ck1 \
      --finder runs/finder-c2/last.pt --init runs/finder-c2/last.pt --name check-2

A whole frame holds Christmas lights, eyes and logos that the finder and NailNet are both sure are nails; what they lack
is a finger around them. The check sees model.CHECK × CHECK pixels of model.CONTEXT nail lengths around a found nail,
the nail pointing up where the finder knows its direction (js/live-nails.js cuts the same crop).

Crops
- a nail: every drawn nail of the training frames (the partial datasets' too), as the finder would find it: off by up to
  a fifth of its length, its size by a quarter, its direction by 25°, sometimes turned any way;
- not a nail: what a finder took for a nail on the photos with no hand (--hard, mine_negatives.py), the outlines in
  wrong.txt, and spots of a nail's size anywhere on the photos with no hand and on the hand frames away from their nails.
Each crop comes from a patch of SPAN nail lengths around its spot, cut once (the bank), then turned, scaled, recoloured
and given a phone's faults afresh at every step. Photos split as train_finder.py splits them; only the training share
goes in the bank.

Validation, the way the site uses it: the finder (--finder) looks at the validation frames and the validation photos
with no hand; its nails (sure >= 0.5) on a drawn nail are nails, the rest are not (one on a spot left out does not
count). Reported every --eval-every steps: the AUC, and at several thresholds the share of the real nails kept and the
mistakes kept, for the finder's nails it is at least 0.85 sure of. The best AUC's weights are kept (runs/<name>/best.pt).
"""
import argparse
import json
import math
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from torch.utils.data import DataLoader, Dataset

from common import crop_matrix, nail_frame
from finder import find, match
from model import CHECK, CONTEXT, NailCheck, NailNet
from train import colour_jitter, repaint
from train_finder import instance_mask, load_frames, load_hard, load_negatives, phone, read

P = 128  # a bank patch's side, in pixels
SPAN = 8.0  # … in nail lengths: room to turn, move and scale a crop of CONTEXT lengths
SITE_SIDES = (256, 192, 128)  # the finder's scales on the site
# 'hand': a spot on a hand frame away from its nails; 'room': on a photo with no hand; 'chain': what the whole chain (the
# finder, NailNet and an earlier check) still took for a nail (mine_negatives.py --check); 'light': a bright blob of a
# nail's size on a photo with no hand (a lamp, a window, a string of lights: the finder's most stubborn mistake); 'edge':
# a spot on such a photo at its edge, the crop part black beyond it (fingers often come in from the edge of a photo of
# hands, so without these the check takes black beyond the edge for a sign of a finger)
KINDS = ('nail', 'hard', 'chain', 'light', 'edge', 'wrong', 'hand', 'room')
SHARES = {'hard': 0.27, 'chain': 0.18, 'light': 0.15, 'edge': 0.1, 'wrong': 0.1, 'hand': 0.08, 'room': 0.12}  # of the crops that are not nails (half of all)


def site_angle(n):
    """The direction a found nail points on the site (js/live-nails.js findNails): the finder's where it knows it, else
    up the frame."""
    a = n['angle']
    return a if n['pointed'] or math.sin(a) < 0 else a + math.pi


def canvas_matrix(m):
    """OpenCV's matrix for a crop cut the way a canvas draws it (pixel centres at +0.5, not at whole pixels): half a pixel
    of the crop apart otherwise, several pixels of a large photo."""
    m = m.copy()
    m[:, 2] += m[:, :2] @ np.float32([0.5, 0.5]) - 0.5
    return m


def check_crop(rgb, centre, angle, length):
    """The nail check's crop as the site cuts it (js/live-nails.js, the canvas smoothing at 'high'): CONTEXT nail lengths
    around the nail, the nail pointing up, the photo shrunk with area averaging first, as the bank's patches are."""
    p, _ = patch(rgb, np.float32(centre), max(length, 4.0))
    m = crop_matrix(np.float32([P / 2, P / 2]), angle, CONTEXT * P / SPAN, CHECK)
    return cv2.warpAffine(p, canvas_matrix(m), (CHECK, CHECK), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)


def patch(rgb, centre, length, poly=None):
    """A bank patch: SPAN nail lengths around the spot, upright, P × P; and the nail's mask in it (for a drawn nail)."""
    n = max(int(round(SPAN * length)), 8)
    x0, y0 = int(round(centre[0] - n / 2)), int(round(centre[1] - n / 2))
    pad = max(0, -x0, -y0, x0 + n - rgb.shape[1], y0 + n - rgb.shape[0])
    src = cv2.copyMakeBorder(rgb, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0) if pad else rgb
    sub = src[y0 + pad : y0 + pad + n, x0 + pad : x0 + pad + n]
    out = cv2.resize(sub, (P, P), interpolation=cv2.INTER_AREA if n > P else cv2.INTER_LINEAR)
    mask = None
    if poly is not None:
        mask = np.zeros((P, P), np.uint8)
        cv2.fillPoly(mask, [np.round((poly - np.float32([x0, y0])) * (P / n) * 4).astype(np.int32)], 1, shift=2)
    return out, mask


def bank_of(job):
    """The patches of one photo. job: (path, spots), a spot (kind, centre, length, angle, signed, poly) in the photo's
    own pixels; angle None for a spot with no direction at all."""
    path, spots = job
    rgb, s = read(path)
    if rgb is None:
        return []
    out = []
    for kind, c, length, angle, signed, poly in spots:
        p, m = patch(rgb, np.float32(c) * s, max(length * s, 4.0), None if poly is None else np.float32(poly) * s)
        out.append((kind, p, m, angle, signed))
    return out


def spots_of(frames, negatives, hard, chain=(), seed=0):
    """Every bank spot, per photo: [(path, spots)]."""
    rng = np.random.default_rng(seed)
    jobs = {}
    for rec in frames:
        spots = jobs.setdefault(rec['path'], [])
        lengths = []
        for poly, axis in zip(rec['nails'], rec['axes']):
            c, a, length, _ = nail_frame(poly)
            lengths.append(length)
            if axis is not None:
                spots.append(('nail', c, length, math.atan2(float(axis[1]), float(axis[0])), True, poly))
            else:
                spots.append(('nail', c, length, a, False, poly))
        for poly in rec['wrong']:
            c, a, length, _ = nail_frame(poly)
            spots.append(('wrong', c, max(length, 4.0), a, False, None))
        if lengths and not rec.get('partial'):
            # spots of a nail's size away from every drawn, wrong and left-out outline: skin, knuckles, sleeves, the room
            taken = [nail_frame(p)[0] for p in rec['nails'] + rec['wrong'] + rec['ignore'] if len(p) >= 3]
            med = float(np.median(lengths))
            w, h = cv2.imread(rec['path'], cv2.IMREAD_REDUCED_GRAYSCALE_8).shape[::-1]
            w, h = w * 8, h * 8
            for _ in range(12):
                c = np.float32([rng.uniform(0, w), rng.uniform(0, h)])
                if all(np.hypot(*(c - t)) > 2.0 * med for t in taken):
                    spots.append(('hand', c, med * math.exp(rng.uniform(math.log(0.6), math.log(1.6))), None, False, None))
                    if sum(1 for s in spots if s[0] == 'hand') >= 2:
                        break
    for rec in negatives:
        small = cv2.imread(rec['path'], cv2.IMREAD_REDUCED_COLOR_4)
        if small is None:
            continue
        h, w = small.shape[0] * 4, small.shape[1] * 4
        spots = jobs.setdefault(rec['path'], [])
        for _ in range(3):
            length = min(w, h) * math.exp(rng.uniform(math.log(0.015), math.log(0.12)))
            spots.append(('room', np.float32([rng.uniform(0, w), rng.uniform(0, h)]), length, None, False, None))
        for _ in range(2):
            length = min(w, h) * math.exp(rng.uniform(math.log(0.015), math.log(0.12)))
            off = rng.uniform(-0.3, 0.8) * length  # from the edge, inward
            side = rng.integers(4)
            c = [np.float32([off, rng.uniform(0, h)]), np.float32([w - off, rng.uniform(0, h)]),
                 np.float32([rng.uniform(0, w), off]), np.float32([rng.uniform(0, w), h - off])][side]
            spots.append(('edge', c, length, None, False, None))
        # bright blobs of a nail's size: lamps, windows, lights
        count, _, stats, centres = cv2.connectedComponentsWithStats((small.max(2) >= 235).astype(np.uint8), connectivity=8)
        short = min(small.shape[:2])
        blobs = [i for i in range(1, count) if stats[i, 4] >= 6 and 0.01 * short <= max(stats[i, 2], stats[i, 3]) <= 0.12 * short]
        for i in rng.permutation(blobs)[:4]:
            size = 4 * max(stats[i, 2], stats[i, 3]) * math.exp(rng.uniform(math.log(0.8), math.log(1.5)))
            spots.append(('light', np.float32(centres[i]) * 4, size, None, False, None))
    for kind, sets in (('hard', hard), ('chain', chain)):
        for path, found in sets:
            spots = jobs.setdefault(path, [])
            for c, length in found:
                spots.append((kind, c, length, None, False, None))
    return list(jobs.items())


class Crops(Dataset):
    def __init__(self, bank, length):
        self.length = length
        self.by = {k: [i for i, b in enumerate(bank) if b[0] == k] for k in KINDS}
        self.bank = bank
        kinds = [k for k in SHARES if self.by[k]]
        total = sum(SHARES[k] for k in kinds)
        self.kinds, self.shares = kinds, [SHARES[k] / total for k in kinds]

    def __len__(self):
        return self.length

    def __getitem__(self, i):
        rng = np.random.default_rng()
        positive = rng.random() < 0.5
        kind = 'nail' if positive else self.kinds[rng.choice(len(self.kinds), p=self.shares)]
        _, p, mask, angle, signed = self.bank[self.by[kind][rng.integers(len(self.by[kind]))]]
        L = P / SPAN
        if angle is not None and rng.random() < 0.8:
            a = angle + (0.0 if signed or rng.random() < 0.5 else math.pi) + math.radians(rng.uniform(-25, 25))
        else:
            a = rng.uniform(0, 2 * math.pi)
        c = np.float32([P / 2, P / 2]) + rng.uniform(-0.2, 0.2, 2).astype(np.float32) * L
        m = crop_matrix(c, a, CONTEXT * L * math.exp(rng.uniform(math.log(0.8), math.log(1.25))), CHECK, mirror=rng.random() < 0.5)
        crop = cv2.warpAffine(p, canvas_matrix(m), (CHECK, CHECK), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        if mask is not None and rng.random() < 0.35:
            nail = cv2.warpAffine(mask, m, (CHECK, CHECK), flags=cv2.INTER_NEAREST)
            if nail.any():
                crop = repaint(crop, nail, rng)
        if rng.random() < 0.9:
            crop = colour_jitter(crop, rng)
        if rng.random() < 0.3:  # a little sharper or softer than the patch: browsers smooth a shrunk frame their own way
            crop = cv2.GaussianBlur(crop, (0, 0), float(rng.uniform(0.3, 1.0)))
        if rng.random() < 0.5:
            crop = phone(crop, rng)
        x = torch.from_numpy(crop.astype(np.float32).transpose(2, 0, 1) / 127.5 - 1.0)
        return x, torch.tensor(1.0 if positive else 0.0)


def val_crops(fnet, frames, negatives, device):
    """The finder's nails on the validation photos, as the site would check them: crops, labels (1 a drawn nail, 0 not)
    and the finder's sureness."""
    crops, labels, sure = [], [], []
    for rec in frames:
        rgb, s = read(rec['path'])
        if rgb is None:
            continue
        truth = instance_mask(rec, rgb.shape[:2], s)
        for n in find(fnet, rgb, device, sides=SITE_SIDES, min_sure=0.5):
            right, wrong, _ = match([n], truth)
            if right or wrong:
                crops.append(check_crop(rgb, n['centre'], site_angle(n), n['length']))
                labels.append(1 if right else 0)
                sure.append(n['sure'])
    for rec in negatives:
        rgb, _ = read(rec['path'])
        if rgb is None:
            continue
        for n in find(fnet, rgb, device, sides=SITE_SIDES, min_sure=0.5):
            crops.append(check_crop(rgb, n['centre'], site_angle(n), n['length']))
            labels.append(0)
            sure.append(n['sure'])
    x = torch.from_numpy(np.stack(crops).astype(np.float32).transpose(0, 3, 1, 2) / 127.5 - 1.0)
    return x, np.array(labels), np.array(sure)


def auc(scores, labels):
    pos, neg = scores[labels == 1], scores[labels == 0]
    if not len(pos) or not len(neg):
        return float('nan')
    order = np.argsort(np.concatenate([pos, neg]))
    ranks = np.empty(len(order))
    ranks[order] = np.arange(1, len(order) + 1)
    return float((ranks[: len(pos)].sum() - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg)))


@torch.no_grad()
def evaluate(net, x, labels, sure, device):
    net.eval()
    p = torch.cat([torch.sigmoid(net(x[i : i + 512].to(device))).float().cpu() for i in range(0, len(x), 512)]).numpy()
    net.train()
    out = {'auc': round(auc(p, labels), 4), 'nails': int((labels == 1).sum()), 'mistakes': int((labels == 0).sum())}
    strong = sure >= 0.85
    out['auc_sure'] = round(auc(p[strong], labels[strong]), 4)
    for t in (0.3, 0.5, 0.7, 0.9):
        keep = p >= t
        out[str(t)] = {'nails_kept': round(float(keep[strong & (labels == 1)].mean()), 4) if (strong & (labels == 1)).any() else None,
                       'mistakes_kept': int((keep & strong & (labels == 0)).sum()), 'mistakes': int((strong & (labels == 0)).sum())}
    return out, p


def main():
    here = Path(__file__).parent
    ap = argparse.ArgumentParser()
    ap.add_argument('--frames', nargs='+', required=True)
    ap.add_argument('--partial', nargs='*', default=[])
    ap.add_argument('--negatives', nargs='*', default=[])
    ap.add_argument('--hard', nargs='*', default=[])
    ap.add_argument('--chain', nargs='*', default=[], help='mine_negatives.py --check folders: what the whole chain took for a nail')
    ap.add_argument('--finder', required=True, help="a finder's weights: its nails on the validation photos are the test")
    ap.add_argument('--init', default='', help="weights to start the encoder from (a finder's or NailNet's)")
    ap.add_argument('--runs', default=str(here / 'runs'))
    ap.add_argument('--name', required=True)
    ap.add_argument('--steps', type=int, default=4000)
    ap.add_argument('--batch', type=int, default=256)
    ap.add_argument('--lr', type=float, default=1e-3)
    ap.add_argument('--workers', type=int, default=16)
    ap.add_argument('--eval-every', type=int, default=500)
    args = ap.parse_args()
    torch.backends.cudnn.benchmark = True
    device = torch.device('cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu')
    out = Path(args.runs) / args.name
    out.mkdir(parents=True, exist_ok=True)

    frames = load_frames(args.frames + args.partial, 8, args.partial)
    negatives = load_negatives(args.negatives, 10)
    train_frames = [f for f in frames if f['split'] == 'train']
    t0 = time.time()
    jobs = spots_of(train_frames, [n for n in negatives if n['split'] == 'train'], load_hard(args.hard), load_hard(args.chain))
    with ProcessPoolExecutor(args.workers) as pool:
        bank = [b for part in pool.map(bank_of, jobs, chunksize=8) for b in part]
    counts = {k: sum(1 for b in bank if b[0] == k) for k in KINDS}
    print(f'bank: {counts} in {time.time() - t0:.0f} s', flush=True)

    saved = torch.load(args.finder, map_location='cpu')
    fnet = NailNet(saved['widths'], out=saved.get('out', 3))
    fnet.load_state_dict(saved['state'])
    fnet = fnet.to(device).eval()
    vx, vlabels, vsure = val_crops(fnet, [f for f in frames if f['split'] == 'val' and f['nails']],
                                   [n for n in negatives if n['split'] == 'val'], device)
    print(f'validation: {int(vlabels.sum())} nails and {int((vlabels == 0).sum())} mistakes of the finder', flush=True)
    del fnet

    net = NailCheck()
    if args.init:
        state = torch.load(args.init, map_location='cpu')['state']
        try:  # an earlier check: go on from all of it
            net.load_state_dict(state)
            print('all weights from', args.init, flush=True)
        except RuntimeError:  # a finder or a crop model: its encoder, a new head
            enc = {k: v for k, v in state.items() if k.split('.')[0] in ('stem', 'e1', 'e2', 'e3', 'e4', 'e5')}
            missing = net.load_state_dict(enc, strict=False).missing_keys
            print('encoder from', args.init, '; new:', missing, flush=True)
    net = net.to(device)
    opt = torch.optim.AdamW(net.parameters(), lr=args.lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=args.lr, total_steps=args.steps, pct_start=0.1)
    loader = DataLoader(Crops(bank, args.steps * args.batch), batch_size=args.batch, num_workers=args.workers,
                        persistent_workers=True, prefetch_factor=4, drop_last=True)
    ev, _ = evaluate(net, vx, vlabels, vsure, device)
    print(json.dumps({'step': 0, 'eval': ev}), flush=True)
    best, history, t0 = {'auc': -1}, [], time.time()
    amp = device.type == 'cuda'
    for step, (x, y) in enumerate(loader, 1):
        x, y = x.to(device, non_blocking=True), y.to(device, non_blocking=True)
        with torch.autocast('cuda', dtype=torch.bfloat16, enabled=amp):
            logit = net(x)
        loss = F.binary_cross_entropy_with_logits(logit.float(), y)
        opt.zero_grad(set_to_none=True)
        loss.backward()
        opt.step()
        sched.step()
        if step % 100 == 0:
            print(json.dumps({'step': step, 'loss': round(loss.item(), 4), 'seconds': round(time.time() - t0)}), flush=True)
        if step % args.eval_every == 0 or step == args.steps:
            ev, _ = evaluate(net, vx, vlabels, vsure, device)
            row = {'step': step, 'eval': ev}
            history.append(row)
            print(json.dumps(row), flush=True)
            state = {'widths': net.widths, 'check': CHECK, 'context': CONTEXT, 'state': net.state_dict(), 'step': step}
            torch.save(state, out / 'last.pt')
            if ev['auc'] >= best['auc']:
                best = {'auc': ev['auc'], **row}
                torch.save(state, out / 'best.pt')
        if step >= args.steps:
            break
    (out / 'metrics.json').write_text(json.dumps({'best': best, 'history': history, 'args': vars(args), 'bank': counts,
                                                  'validation': {'nails': int(vlabels.sum()), 'mistakes': int((vlabels == 0).sum())}}, indent=1))
    print('best', json.dumps(best), flush=True)


if __name__ == '__main__':
    main()
