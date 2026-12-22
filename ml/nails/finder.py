"""The nail finder: NailNet over a whole frame (train_finder.py), and the steps that turn its answer into nails, the same
steps js/nail-finder.js runs on the phone.

The finder looks at the frame scaled so its short side is each of SIDES pixels (it was trained on nails 12 to 64 of its
pixels long, and its answer for one nail can differ a lot from one scale to the next). On a photo the site looks at
every scale at once; on the camera each look takes the next scale in turn (js/live-nails.js). Its answer per pixel: how sure it is of a nail, and where
there is one, the direction from its cuticle to its free edge. Each region above 0.5 of a nail's size is a nail:
its middle, its angle (pointing from the cuticle to the free edge), its length and width in the frame's pixels, and
NailNet's mean probability over it ('sure'). Nails found at both sizes count once, the surer one.
"""
import math

import cv2
import numpy as np
import torch

from common import nail_frame

SIDES = (256, 192, 128)  # the frame's short side at each scale the finder looks at (vendor/nails/finder.json 'sides')
MIN_LENGTH, MAX_LENGTH = 9, 80  # a nail's length in the finder's pixels, beyond which a region is not one
MIN_AREA = 30  # pixels of the finder's answer


def padded(rgb, side):
    """The frame scaled so its short side is `side` (its long side at most 2.5 times that), padded with black to a
    multiple of 16 on the right and below; the scale."""
    h, w = rgb.shape[:2]
    k = side / min(h, w)
    k = min(k, 2.5 * side / max(h, w))
    sw, sh = max(1, round(w * k)), max(1, round(h * k))
    small = cv2.resize(rgb, (sw, sh), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)
    pw, ph = -(-sw // 16) * 16, -(-sh // 16) * 16
    out = np.zeros((ph, pw, 3), np.uint8)
    out[:sh, :sw] = small
    return out, k, (sw, sh)


@torch.no_grad()
def answer(net, rgb, side, device):
    """The finder's answer at one scale: probability (h × w), direction (2 × h × w, unit vectors) and the scale."""
    image, k, (sw, sh) = padded(rgb, side)
    x = torch.from_numpy(image.astype(np.float32).transpose(2, 0, 1) / 127.5 - 1)[None].to(device)
    out = net(x)[0].float()
    prob = torch.sigmoid(out[0]).cpu().numpy()[:sh, :sw]
    if out.shape[0] >= 3:
        d = out[1:3]
        d = (d / (d.norm(dim=0, keepdim=True) + 1e-6)).cpu().numpy()[:, :sh, :sw]
    else:
        d = np.zeros((2, sh, sw), np.float32)
    return prob, d, k


def nails_in(prob, direction, k, threshold=0.5):
    """The nails in one answer, in the frame's pixels: dicts with centre, angle, length, width, sure, pointed (whether
    the direction is known: its vectors agree) and region (the pixels, at the finder's scale)."""
    count, labels, stats, _ = cv2.connectedComponentsWithStats((prob > threshold).astype(np.uint8), connectivity=4)
    out = []
    for i in range(1, count):
        if stats[i, cv2.CC_STAT_AREA] < MIN_AREA:
            continue
        x, y, w, h = stats[i, :4]
        region = labels[y : y + h, x : x + w] == i
        ys, xs = np.nonzero(region)
        hull = cv2.convexHull(np.stack([xs + x, ys + y], 1).astype(np.float32))[:, 0]
        if len(hull) < 3:
            continue
        centre, angle, length, width = nail_frame(hull)
        if not MIN_LENGTH <= length <= MAX_LENGTH or width < 4:
            continue
        sure = float(prob[y : y + h, x : x + w][region].mean())
        dx = float(direction[0, y : y + h, x : x + w][region].mean())
        dy = float(direction[1, y : y + h, x : x + w][region].mean())
        pointed = math.hypot(dx, dy) > 0.5
        if pointed and dx * math.cos(angle) + dy * math.sin(angle) < 0:
            angle += math.pi
        out.append({'centre': np.float32(centre) / k, 'angle': angle, 'length': length / k, 'width': width / k, 'sure': sure,
                    'pointed': pointed, 'hull': hull / k})
    return out


def find(net, rgb, device, sides=SIDES, min_sure=0.0):
    """Every nail the finder sees in the frame, at each scale, counted once (the surer where two overlap)."""
    found = []
    for side in sides:
        prob, d, k = answer(net, rgb, side, device)
        found += [n for n in nails_in(prob, d, k) if n['sure'] >= min_sure]
    found.sort(key=lambda n: -n['sure'])
    kept = []
    for n in found:
        if all(np.hypot(*(n['centre'] - m['centre'])) > 0.5 * max(n['length'], m['length']) for m in kept):
            kept.append(n)
    return kept


def match(found, nails, ignore=None):
    """Found nails against the drawn ones (a mask: 0 none, 1… one nail each, 255 left out): a found nail is right when its
    middle lies on a drawn nail not taken yet; one in a left-out spot does not count. Returns (right, wrong, drawn)."""
    ids = [i for i in np.unique(nails) if 0 < i < 255]
    taken, right, wrong = set(), 0, 0
    h, w = nails.shape
    for n in found:
        x, y = int(round(n['centre'][0])), int(round(n['centre'][1]))
        if not (0 <= x < w and 0 <= y < h):
            wrong += 1
            continue
        v = int(nails[y, x])
        if v == 0:
            # near a drawn nail (within a fifth of its length): the same nail, a little off
            r = max(2, int(0.2 * n['length']))
            patch = nails[max(0, y - r) : y + r + 1, max(0, x - r) : x + r + 1]
            near = [int(t) for t in np.unique(patch) if 0 < t < 255 and int(t) not in taken]
            v = near[0] if near else 0
        if v == 255:
            continue
        if v and v not in taken:
            taken.add(v)
            right += 1
        elif not v:
            wrong += 1
    return right, wrong, len(ids)
