"""NailNet: a small U-Net that finds the nail in the middle of a SIZE × SIZE crop.

Built from operations TensorFlow.js runs on a phone's GPU: 3 × 3 convolutions (the first plain, the rest depthwise,
each followed by a 1 × 1 one), batch norm (folded into the convolutions on export), ReLU, ×2 bilinear upsampling and
concatenation. About 0.15 M weights and 88 M multiply-adds per crop (rounds 1 to 4b were narrower: WIDTHS
(16, 32, 64, 96, 128), 0.1 M and 50 M). The browser runs the same graph from the exported weights (export.py,
js/nail-model.js).

Input: RGB in [-1, 1] (x / 127.5 - 1), N × 3 × SIZE × SIZE. Output: logits, N × 1 × SIZE × SIZE.

The nail finder (train_finder.py) is the same network over a whole frame (any size divisible by 16), with three
outputs (out=3): every nail's logit, and where a nail is, the direction from its cuticle to its free edge (x, y).

The nail check (NailCheck, train_check.py) is NailNet's encoder alone, on a wider crop around a nail the finder found,
averaged to one logit: is it a nail at the end of a finger?
"""
import torch
import torch.nn as nn
import torch.nn.functional as F

WIDTHS = (24, 48, 80, 112, 160)  # round 5w on


class ConvBN(nn.Sequential):
    def __init__(self, cin, cout, k=3, stride=1, groups=1):
        super().__init__(
            nn.Conv2d(cin, cout, k, stride, k // 2, groups=groups, bias=False),
            nn.BatchNorm2d(cout),
            nn.ReLU(inplace=True),
        )


class Separable(nn.Sequential):
    """A depthwise 3 × 3 convolution, then a 1 × 1 one; each with batch norm and ReLU."""

    def __init__(self, cin, cout, stride=1):
        super().__init__(ConvBN(cin, cin, 3, stride, groups=cin), ConvBN(cin, cout, 1))


def predict(net, x):
    """Nail probabilities the way the site computes them (js/nail-model.js): the mean of the answer for the crop and
    for its mirror image, flipped back. On the test set this is about a point of IoU better than the crop alone."""
    return (torch.sigmoid(net(x)) + torch.sigmoid(net(torch.flip(x, [3]))).flip([3])) / 2


class NailNet(nn.Module):
    def __init__(self, widths=WIDTHS, out=1):
        super().__init__()
        w1, w2, w3, w4, w5 = widths
        self.widths = tuple(widths)
        self.out = out
        self.stem = ConvBN(3, w1, 3, 1)
        self.e1 = Separable(w1, w1)
        self.e2 = nn.Sequential(Separable(w1, w2, 2), Separable(w2, w2))
        self.e3 = nn.Sequential(Separable(w2, w3, 2), Separable(w3, w3))
        self.e4 = nn.Sequential(Separable(w3, w4, 2), Separable(w4, w4))
        self.e5 = nn.Sequential(Separable(w4, w5, 2), Separable(w5, w5))
        self.d4 = Separable(w5 + w4, w4)
        self.d3 = Separable(w4 + w3, w3)
        self.d2 = Separable(w3 + w2, w2)
        self.d1 = Separable(w2 + w1, w1)
        self.head = nn.Conv2d(w1, out, 1)

    @staticmethod
    def up(x):
        return F.interpolate(x, scale_factor=2, mode='bilinear', align_corners=False)

    def forward(self, x):
        x1 = self.e1(self.stem(x))
        x2 = self.e2(x1)
        x3 = self.e3(x2)
        x4 = self.e4(x3)
        x5 = self.e5(x4)
        y = self.d4(torch.cat([self.up(x5), x4], 1))
        y = self.d3(torch.cat([self.up(y), x3], 1))
        y = self.d2(torch.cat([self.up(y), x2], 1))
        y = self.d1(torch.cat([self.up(y), x1], 1))
        return self.head(y)


CHECK = 64  # the nail check's crop side, in pixels
CONTEXT = 4.0  # … and how many nail lengths it spans: the nail and the finger around it


class NailCheck(nn.Module):
    """The nail check: NailNet's encoder over a CHECK × CHECK crop of CONTEXT nail lengths around a found nail (the nail
    pointing up where the finder knows its direction), averaged over the crop, one logit: a nail at the end of a finger,
    or something else. A whole frame holds Christmas lights, eyes and logos that the finder and NailNet are both sure
    are nails; what those lack is a finger around them."""

    def __init__(self, widths=WIDTHS):
        super().__init__()
        w1, w2, w3, w4, w5 = widths
        self.widths = tuple(widths)
        self.stem = ConvBN(3, w1, 3, 1)
        self.e1 = Separable(w1, w1)
        self.e2 = nn.Sequential(Separable(w1, w2, 2), Separable(w2, w2))
        self.e3 = nn.Sequential(Separable(w2, w3, 2), Separable(w3, w3))
        self.e4 = nn.Sequential(Separable(w3, w4, 2), Separable(w4, w4))
        self.e5 = nn.Sequential(Separable(w4, w5, 2), Separable(w5, w5))
        self.head = nn.Conv2d(w5, 1, 1)

    def forward(self, x):
        x5 = self.e5(self.e4(self.e3(self.e2(self.e1(self.stem(x))))))
        return self.head(x5.mean((2, 3), keepdim=True)).flatten()
