# NailNet: the nail model behind "Live op je hand"

On the live page, MediaPipe finds the visitor's hand. Each finger's last bone says roughly where its nail is, and a
96 × 96 crop around that spot goes to NailNet. The crop is turned so the nail points up and spans about twice the
nail's length. NailNet looks at the crop twice, as it is and mirrored, and the two answers are averaged into that nail's
own outline; the page paints the chosen colour, finish and nail art inside it (`site/website/js/live-nails.js`).

The model is a small U-Net: about 100 k weights, run by TensorFlow.js on the phone's GPU, all on the device
(`js/nail-model.js`). When it is not loaded yet, or it finds no nail in the crop, or its outline is far from the size
the finger's points expect, that nail is drawn from the finger's points as before.

Everything here is free and needs no account. The data, the tools and the model's code are open, and the model is our
own.

## Where it stands

| | Round 1 (30 Nov 2026) | Round 2 (1 Dec), not used | Round 3 (1 Dec) | Round 4 (1 Dec), not used | Round 4b (1 Dec), on the site |
|---|---|---|---|---|---|
| Nails it trained on | 124 | 434, 26 of them from Blanche's own work photos | 404, 26 of them Blanche's | 699 | 699 |
| "No nail here" examples it trained on | – | 300, 78 of them spots on hands away from the nails | 222, no spots | 255 | 255 |
| IoU on the test set: 169 hand-drawn nails it never saw, crop by crop | 0.857 | 0.819 | 0.852 | 0.853 | 0.854 |
| … on the crops the live page itself takes there (27, from MediaPipe's points) | 0.780 | 0.696 | 0.810 | 0.803 | 0.807 |
| IoU on the validation set (78 nails) | 0.863 | 0.863 | 0.873 | 0.884 | 0.883 |
| Draws a nail where there is none (105 checked crops: bottle caps, buttons, eyes, windows) | 99 % | 69 % | 67 % | 62 % | 61 % |
| The whole page as the site paints it (`evaluate.py`: 28 hand-drawn nails on 6 test photos where MediaPipe finds the hand; the nails from the points alone: 0.402) | 0.731 | 0.681 | 0.763 | 0.755 | 0.762 |
| … with the size check the site had until 1 Dec (an outline over 2.6 × the expected area counted as a miss) | 0.725 | 0.669 | 0.742 | 0.727 | 0.705 |

IoU is the overlap of the model's nail with the hand-drawn one, divided by their union: 1 is a perfect fit. All
numbers are measured on the same sets (round 4's), the way the site runs the model: each crop and its mirror image,
averaged. Without the mirror, round 1 scores 0.846 on the test set.

The whole-page numbers follow the site step by step (`js/live-nails.js`): the crop from MediaPipe's points, NailNet,
the outline (the region most in the middle of the crop, as its convex hull), the check for outlines that overlap a
neighbour's, and the check that the outline is of a believable size, else the nail is drawn from the points. Measured
this way, the size check was the largest fault left: a real nail covers about twice the area the points expect and a
long one three or four times, so the old limit of 2.6 swapped one nail in five for a short round nail, and that fit
worse every time, on these photos and on 78 nails of the other photos with a whole hand in view. The better a round
outlined long nails, the more it lost; round 4b went on the site at 0.705 on this measure. The limit is now 0.2 to 6
(only absurd sizes), and the same rounds score as in the first row.

Round 2 learnt to say "no nail here", but it fit the nails less well. The spots next to the nails taught it to pass
over a nail that sits a little off the middle of its crop, and on the live page the crop seldom sits exactly on the
nail. The bar in `export.py` kept round 1 on the site; the spots are off since (`prepare.py --spots`, default 0).

Round 3 left the spots out and drew half of its training crops the way the live page crops: on those crops it fits the
nails clearly better, and the whole page goes from 0.731 to 0.763, while on the standard test crops it stays within
0.005 of round 1. On long nails it also paints the free edge, which round 1 often left bare.

Round 4 added a second batch of Openverse close-ups (322 nails after review) and left out a photo of a child's hands
that had slipped into rounds 1 to 3. Round 4b is the same data, trained longer on a moving average of the weights
(`train.py --ema 0.99`). Both fit the validation nails better than round 3 and draw fewer nails where there are none;
on the page's own crops and on the whole page they are level with it, one or two of the 28 nails either way. Round 4b
passed the bar against round 3 and went on the site. On the hardest photos, a thumb seen from the side and a fist
seen from the palm, every round still struggles.

## The data

| Folder (`ml/nails/data/`, not in git) | What | Licence |
|---|---|---|
| `vpapenko/` | [nails-segmentation-dataset](https://github.com/vpapenko/nails-segmentation-dataset): 52 photos with hand-drawn nail masks. Half of the photos (by a hash of the name) are the **test set**, 16 % validate, the rest trains. | CC0 |
| `openverse/` | 2,150 photos of manicured nails from [Openverse](https://openverse.org), fetched by `collect_openverse.py`, with `credits.json` (title, author, licence, source page). | CC0, Public Domain Mark, CC BY |
| `openverse-auto/`, `openverse2-auto/` | Outlines on the Openverse photos that show whole hands, drawn by `autolabel.py`: MediaPipe finds the hand, SAM 2.1 tiny draws each nail from a box and a point, and rules leave out what does not look like a nail. | |
| `openverse-closeup/`, `openverse-closeup-2/` | Outlines on Openverse close-ups, where no whole hand is in view, drawn by `closeups.py`, one folder per batch: SAM proposes every object, NailNet confirms the nails. | |
| `stock/`, `stock-auto/`, `stock-closeup/` | The site's own nail photos from Unsplash and Pexels (sources in `apps/app/assets/photos/CREDITS.md`) and their outlines. | Unsplash, Pexels |
| `blanche/`, `blanche-closeup/` | Blanche's own work photos, as they come (see "Keep learning"), and their outlines. | Blanche's |

Every automatic outline is checked by eye before it trains (`review.py`, below). The CC BY photos that are used are
credited in `site/website/vendor/nails/CREDITS.md`, written on export.

## Train and publish

Use Python 3.12 with torch, torchvision, opencv-python, numpy, pillow, transformers and mediapipe. On this Mac that is
`~/Projects/pure-ivy/ml/huidscan/.venv`. SAM 2.1 tiny (Apache-2.0) goes in `ml/nails/tools/`, which is not in git:

```bash
python -c "from huggingface_hub import snapshot_download as s; s('facebook/sam2.1-hiera-tiny', local_dir='ml/nails/tools/sam2.1-hiera-tiny', allow_patterns=['*.json','model.safetensors'])"
```

Then, from `ml/nails/`:

```bash
python collect_openverse.py                                   # photos and credits.json
python autolabel.py --images data/openverse/images --out data/openverse-auto
python closeups.py --images data/openverse/images --credits data/openverse/credits.json --skip-used data --model runs/round4b/best.pt --out data/openverse-closeup-3 --limit 500
python review.py data/openverse-closeup                       # review-1.jpg …: one tile per photo
python review.py data/openverse-closeup --outlines            # outlines-1.jpg …: one tile per outline
python prepare.py
python train.py --epochs 90 --ema 0.99 --weight vpapenko=2 --name round5
python evaluate.py --model runs/round5/best.pt
python export.py runs/round5
```

1. `review.py` makes numbered contact sheets. The verdicts go in two lists in the dataset's folder, one entry per
   line, a photo (`00012`) or one outline of it (`00012:3`):
   - `exclude.txt`: left out. People or faces as the subject, children, feet, costumes, anything unpleasant, nails that
     are not on a hand; outlines that cover only part of a nail or spill onto the skin. French manicures need a close
     look: the automatic outline often stops where the tip begins.
   - `wrong.txt`: not a nail (a bottle cap, a button, an eye, a window). These train as "no nail here", which is what
     stops the model from seeing nails everywhere.
2. `prepare.py` drops duplicates, including mirrored and turned copies, and cuts a patch around every nail and every
   "no nail" example. Where MediaPipe finds the hand on a photo, it also keeps the crop the live page would take
   around each nail, from the points: a little off the nail and not quite its size, as on the page.
3. `train.py` draws fresh crops every step: half of them the page's own crop where there is one, the rest off centre,
   scaled, turned, mirrored; other light, and the nail repainted in a random colour. A share (`--not-nails`) is around
   something that is not a nail, with an empty mask. It keeps the weights with the best validation IoU and reports the
   IoU on the page's own crops and how often the model draws a nail on the held-out "no nail" crops. With `--ema`,
   it measures and keeps a moving average of the weights instead, which moves less from epoch to epoch. Even 5 % of
   the first random weights left in that average ruins the model's answers, so the average follows the weights closely
   at first.
4. `evaluate.py` measures the whole chain the way the site runs it, on the test photos: MediaPipe's points, the crop,
   the model's outline and the site's checks on it, against the hand-drawn nails. When `js/live-nails.js` changes
   how it turns the model's answer into a nail, `evaluate.py` changes with it.
5. `export.py` writes `site/website/vendor/nails/` only when the new model is better than the one on the site. It
   measures both anew on the same sets (`--cache`, the folder `prepare.py` wrote): the new one needs a higher
   validation score, a test IoU at most 0.005 lower and a whole-page IoU at most 0.01 lower. Before writing, it checks
   that a plain NumPy run of the exported weights gives the same answers as PyTorch.

## Keep learning

Each round's model labels the next batch of photos better than the last, because it has learnt from more nails and
from more things that are not nails. A round:

1. Label a new batch. Close-ups: `python closeups.py --images data/openverse/images --credits data/openverse/credits.json --skip-used data --model runs/<last round>/best.pt --out data/openverse-closeup-<n> --limit 500`.
   `--skip-used data` passes over every photo a dataset already holds, so no photo is labelled twice. (The first batch
   was picked with an earlier, looser title filter; `closeups.py`'s list now also skips titles with "girl", "boy",
   "school" and the like.)
   Blanche's own photos: put photos of hands, with the nails visible, in `data/blanche/images/` and run
   `closeups.py --images data/blanche/images --out data/blanche-closeup` (close-ups) or `autolabel.py` (whole hands).
   An outline can also be drawn by hand: a white-on-black mask with the photo's name in `data/blanche/masks/`. Hand-made
   masks always win over automatic ones.
2. Check it: `review.py` for the photos, then `review.py --outlines`, and fill `exclude.txt` and `wrong.txt`.
3. Run `prepare.py`, `train.py`, `evaluate.py` and `export.py` as above. The site's model is only replaced when the new
   one measures better on the same test set.
4. Commit `site/website/vendor/nails/` and push, after asking: a push publishes.

Nothing here runs in the cloud or costs money.
