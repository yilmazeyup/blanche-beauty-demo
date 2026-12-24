# NailNet: the nail model behind "Live op je hand"

On the live page, MediaPipe finds the visitor's hand. Each finger's last bone says roughly where its nail is, and a
96 × 96 crop around that spot goes to NailNet. The crop is turned so the nail points up and spans about twice the
nail's length. NailNet answers with that nail's own outline, and the page paints the chosen colour, finish and nail art
inside it (`site/website/js/live-nails.js`). On a photo it looks at the crop twice, as it is and mirrored, and averages
the two answers; on the camera it looks once and blends each answer with the last one, for half the work.

The model is a small U-Net: about 150 k weights, run by TensorFlow.js on the phone's GPU, all on the device
(`js/nail-model.js`). When it is not loaded yet, or it finds no nail in the crop, or its outline is far from the size
the finger's points expect, that nail is drawn from the finger's points as before.

Since 22 December 2026 a second network, the **nail finder** (`finder.py`, `train_finder.py`), looks at the whole
frame every few frames and finds nails without MediaPipe: where it finds no hand (a hand seen from behind and above, a
close-up of the fingers, the wrist out of the frame) or misses a finger. It is the same U-Net, started from NailNet's
weights, with three outputs: every nail's probability and the direction from its cuticle to its free edge. A third, the
**nail check** (`train_check.py`), looks at a wider crop around each nail it finds: a nail at the end of a finger, or a
lamp, an eye or a logo. Each found nail that no finger of MediaPipe's holds goes to NailNet like a finger's nail, and is
painted only when all three are sure of it and another painted nail lies near it (see "The nail finder" below).

The data, the tools and the models' code are open, and the models are our own. Labelling and training ran on a
rented GPU in December 2026 (see "On Lambda"); the rest needs no account.

## Where it stands

| | Round 1 (30 Nov 2026) | Round 2 (1 Dec), not used | Round 3 (1 Dec) | Round 4 (1 Dec), not used | Round 4b (1 Dec) | Round 5w (1 Dec), on the site |
|---|---|---|---|---|---|---|
| Nails it trained on | 124 | 434, 26 of them from Blanche's own work photos | 404, 26 of them Blanche's | 699 | 699 | 699 |
| "No nail here" examples it trained on | – | 300, 78 of them spots on hands away from the nails | 222, no spots | 255 | 255 | 255 |
| IoU on the test set: 169 hand-drawn nails it never saw, crop by crop | 0.857 | 0.819 | 0.852 | 0.853 | 0.854 | 0.873 |
| … on the crops the live page itself takes there (27, from MediaPipe's points) | 0.780 | 0.696 | 0.810 | 0.803 | 0.807 | 0.821 |
| IoU on the validation set (78 nails) | 0.863 | 0.863 | 0.873 | 0.884 | 0.883 | 0.887 |
| Draws a nail where there is none (105 checked crops: bottle caps, buttons, eyes, windows) | 99 % | 69 % | 67 % | 62 % | 61 % | 57 % |
| The whole page as the site paints a photo (`evaluate.py`: the 28 hand-drawn nails of the 6 test photos where MediaPipe finds the hand, each photo also turned a quarter both ways, 82 in all; the nails from the points alone: 0.397) | 0.752 | 0.690 | 0.788 | 0.771 | 0.778 | 0.786 |
| … with the size check the site had until 1 Dec (an outline over 2.6 × the expected area counted as a miss) | 0.744 | 0.683 | 0.757 | 0.731 | 0.716 | 0.730 |

IoU is the overlap of the model's nail with the hand-drawn one, divided by their union: 1 is a perfect fit. All
numbers are measured on the same sets (round 4's), the way the site runs the model: each crop and its mirror image,
averaged. Without the mirror, round 1 scores 0.846 on the test set.

The whole-page numbers follow the site step by step (`js/live-nails.js`): the crop from MediaPipe's points, NailNet,
the outline (the region most in the middle of the crop, as its convex hull), the check for outlines that overlap a
neighbour's, and the check that the outline is of a believable size, else the nail is drawn from the points. Measured
this way, the size check was the largest fault left: a real nail covers about twice the area the points expect and a
long one three or four times, so the old limit of 2.6 swapped one nail in five for a short round nail, and that fit
worse every time, on these photos and on 78 nails of the other photos with a whole hand in view. The better a round
outlined long nails, the more it lost; round 4b went on the site at 0.716 on this measure. The limit is now 0.2 to 6
(only absurd sizes), and the same rounds score as in the row above it.

Only 6 of the 32 test photos show a hand MediaPipe finds, and where its points put a crop is partly luck: one hard nail
moves the mean of 28 by 0.02. So each photo is measured as it is and turned a quarter both ways; MediaPipe answers
anew, the crops land elsewhere, and the mean of the 82 measurements depends less on luck (`--turns 0` measures the
photos only as they are).

Those 6 were the photos where MediaPipe also called the hand's back the back. On 22 December 2026 a phone's back
camera showed the reason it is so few: with the thumb out of sight, the back of one hand has the outline of the other
hand's palm, and MediaPipe called a left hand, nails in full view, a right hand's palm at 0.94; the page asked to turn
the hand. Since then the site looks at every finger's nail with NailNet, and nails it is sure of (mean probability 0.9)
on two fingers, or on one when only one finger is held out, overrule MediaPipe. A nail NailNet does not see is no
longer drawn from the points (a finger out of sight, a thumb tucked away), and a small faint outline is no nail.
`evaluate.py` follows. Round 5w on the same 82 measurements: 0.790 (0.786 before). With the hands MediaPipe took for a
palm, which the site now paints and before did not, 227 measurements: 0.774.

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

Round 5w is round 4b's data on a wider network (`--widths 24 48 80 112 160`: 150 k weights and 88 M multiply-adds per
crop, against 100 k and 50 M). Round 4b fit its own training crops at 0.898, hardly better than the validation crops,
so it was short of room rather than of examples. Round 5w is clearly better on the hand-drawn test crops and the
page's own crops and draws fewer nails where there are none; on the whole page it is level with rounds 3 and 4b. It
passed the bar and went on the site. So that the phone does no more work than before, the camera looks at each crop
once (0.867 on the test crops, still above round 4b with its mirror image) and only photos are also looked at
mirrored. In Chrome on a Mac, five nails take 15 to 19 ms on the camera, where round 4b took 20 to 25 ms, and a photo
30 ms.

Round 5ws tried the wide network with training crops cut the way the page cuts them (`train.py --crop-scale 1.0 2.4
--crop-shift 0.25`): the page's crop is about 1.4 × the nail and sits towards the cuticle, where the random training
crops had been 1.5 to 2.8 ×. It stopped at epoch 70 of 90, behind round 5w at the same epoch on every set, the page's
own crops too, so the old crops stay the default.

## The nail finder (22 December 2026)

On 22 December 2026 the user tried the page with a phone's back camera on their own hand (natural nails, the hand seen
from behind and above): MediaPipe found no hand, so no nail was painted. A held-out set of photos the way a phone sees
hands (`testsets/phone`, below) showed it was no accident: the page found 18 % of their nails.

Two networks were added; NailNet (round 5w) and MediaPipe's hands stay as they were:

- **The finder** (`finder.py`, `train_finder.py`, `vendor/nails/finder.*`) is NailNet's network over the whole frame
  (it is fully convolutional), started from round 5w's weights, with three outputs per pixel: the probability of a
  nail, and where there is one the direction from its cuticle to its free edge (`model.NailNet(out=3)`). It looks at the
  frame scaled so its short side is 256, 192 and 128 pixels (a nail can be clear at one size and missed at the next):
  on a photo at all three, on the camera at one per look, in turn. Every region above 0.5 of a nail's size is a nail.
- **The check** (`model.NailCheck`, `train_check.py`, `vendor/nails/check.*`) is NailNet's encoder alone on a 64 × 64
  crop of 4 nail lengths around a nail the finder found, the nail pointing up, averaged to one answer: a nail at the end
  of a finger, or a lamp, an eye or a logo. A whole frame holds Christmas lights, eyes and logos that the finder and
  NailNet are both sure are nails; what they lack is a finger around them.

**On the page** (`js/live-nails.js`). Every 2nd frame (every 6th while MediaPipe holds a hand) the finder looks at the
frame; the nails it finds are followed from look to look, and on the camera painted after their second look. After each
look the check sees the surest ten (its answer blended with the last one on the camera). A found nail that no finger of
MediaPipe's with an outline holds goes to NailNet in a crop around it, like a finger's nail, and is painted only when
all three are sure of it, the finder 0.85, NailNet 0.9 and the check 0.9 (FREE_SURE, FREE_NAILNET, CHECK_SURE), and
when another painted nail of about its size lies near it (0.5 to 2 times its length, within 5 lengths: COMPANY). A hand
shows its nails side by side; the last mistakes on the photos with no hand were lone lamps and lights at the frame's
edge that all three models were sure of, so a found nail needs that company however sure they are. Once painted, a nail
stays while the models are a little less sure (finder and check 0.1 below, NailNet 0.15 below), so a nail near a
threshold does not flicker. Without the check (an older browser, a missing file) no found nail is painted: the page is
then as it was.

**How the finder learnt** (`train_finder.py`, 256 × 256 tiles, 20,000 steps from round 5w: finder c1, its last weights):
- nails: the reviewed Open Images photos and video frames (`oi-hands-auto`, `hands-video-auto`) and vpapenko's
  training photos, every nail drawn (359 frames, 714 nails); and, from rounds 1 to 5, the photos with only some nails
  drawn (`--partial`, 345 frames, 651 nails), which teach only near their outlines;
- no nail: 2,740 photos with no hand (1,962 of faces, make-up, rooms and anything, 778 of lights, lamps and night
  scenes) and, half of those tiles, what an earlier finder took for a nail on them (`oi-negatives-fp`, `-fp2`: 1,047
  things on 441 photos);
- out-of-focus lights painted into a quarter of the tiles (`--bokeh`);
- every tile scaled so the nails are 12 to 64 pixels long, turned any way, in other light and colours, with a phone's
  faults (motion blur, out of focus, low light, video compression, a small camera).

| Finder | Validation: precision / recall at 0.85 (27 frames, 109 nails) | Found where there is no nail (321 validation photos with no hand), per photo |
|---|---|---|
| 5w over the whole frame | 0.62 / 0.44 | 0.81 |
| c1, step 10,000 (its best validation score) | 0.88 / 0.70 | 0.09 |
| c1, step 20,000: **on the site** | 0.82 / 0.72 | 0.17 |
| c2: c1 trained on with what c1 itself took for a nail (`oi-negatives-fp3`, `oi-lights-fp`: 409 things), not used | 0.85 / 0.74 | 0.13 |

c1's last weights find the most nails; the check takes out what it finds wrongly. With the check, c2 found fewer nails
on the validation photos at the same false nails (71 against 74 of 109), so c1 stays.

**How the check learnt** (`train_check.py`, from c1's encoder, 6,000 steps; check-4 on the site, its best step, 3,500).
Half the crops are nails: every drawn nail of the finder's training frames, moved, scaled and turned the way the finder
gets them wrong. The other half: what a finder took for a nail on the photos with no hand (1,456), what the whole chain
(finder, NailNet and an earlier check) still took for one (`mine_negatives.py --check`: `oi-negatives-ck1`, `-ck2`,
`oi-lights-ck1`, `-ck2`, 149), bright blobs of a nail's size on those photos (lamps, windows, strings of lights: 8,267),
spots at a photo's edge where the crop is partly black beyond it (5,480), the outlines in `wrong.txt` (1,431), skin and
knuckles on the hand frames away from their nails (467) and anything on the photos with no hand (8,220). It is measured
the way the site uses it: c1's nails on the validation photos (79 nails, 96 mistakes) at AUC 0.953; at 0.9 it keeps
99 % of the nails the finder is sure of and lets 8 of its 69 sure mistakes through.

| Check | What changed | AUC | Not used because |
|---|---|---|---|
| 1 | first | 0.951 | its crops were cut unlike the site's (below) |
| 2 | the site's crops; what the whole chain still took for a nail | 0.941 | |
| 3 | + bright blobs | 0.953 | took lights at the frame's edge, half black, for nails |
| 4 | + spots at the edge: **on the site** | 0.953 | |

The check's crop must be cut the way the browser cuts it. A canvas puts pixel centres at +0.5 where OpenCV puts them at
whole pixels (half a pixel of the crop apart, several pixels of a large photo), and it shrinks with its own filter: the
same nail gave 0.55 in the browser and 0.85 in Python. Now the page draws the check's crops with
`imageSmoothingQuality = 'high'`, and Python cuts them the way the training patches are cut (shrunk with area averaging,
the canvas's pixel centres: `train_check.check_crop`); the two differ by 2 to 5 grey levels in 255, against 8 to 14.

**Rounds 1 to 3 of the finder, not used.** The first three finder rounds (each started from the last) trained on photos
with no hand that still held 36 with an Open Images label for a child, a baby, a toddler, a youth, a toy or play, and 21
face photos that a check by eye took out afterwards (a person who may be a child, a painting of a girl, blood). All 57
are out of every set now (`data/oi-negatives/exclude.txt`), with what the finders had mined on them, and c1 starts
again from round 5w. Round 3 had found 78 % of the phone set's nails but painted 23 nails on 4 of the 572 test photos
with no hand.

**Thresholds** were chosen on the validation sets only (the finder's 27 validation frames with 109 nails, 321
validation photos with no hand): the most nails found with no nail painted on the photos with no hand. The test sets
were measured once, with those.

**The results** (`evaluate.py --model runs/round5w/best.pt --finder runs/finder-c1/last.pt --sides 256 192 128 --free
0.85 0.9 --check runs/check-4/best.pt --check-sure 0.9`, both on the same Mac; crop model 5w in both):

| Test | Before (5w, MediaPipe only) | With the finder and the check |
|---|---|---|
| vpapenko's test photos, whole page: IoU (227 nails) | 0.774 | 0.774 |
| Phone set (26 photos, 99 nails): nails found | 18 (18 %) | 72 (73 %) |
| … IoU over every nail (0 where missed) | 0.156 | 0.648 |
| … IoU where found | 0.802 | 0.866 |
| The user's two phone frames: nails painted | 0 of 8 | 6 of 8 |
| No-hand test set (572 photos): nails painted | 0 | 0 |
| NailNet alone on the phone set's crops: IoU | 0.847 | 0.847 |

The phone set counts 0.73 painted nails per photo that match no drawn nail, against 0.50 before: the set does not draw
every nail, and each of the new ones is a real nail it left out (a thumb, a finger at the keyboard).

In Chrome (`scratchpad` tests of 22 December 2026) photo mode paints the same nails as `evaluate.py`; on the camera,
the user's frame shown as a moving camera keeps 3 nails painted (62 of 68 samples), and a frame full of out-of-focus
lights paints none, at full speed.

**Speed** (Chrome on the Mac): one look of the finder takes 36 ms at 256, 22 ms at 192 and 14 ms at 128 (a 1280 × 720
frame); NailNet on 5 crops 17 ms. With a hand in view the camera ran as fast as before (7.5 against 7.4 frames a second,
measured while another program held the GPU); with none in view, where the page used to paint nothing, it now finds and
paints nails at 12 frames a second against 23. NailNet and the check run in batches of 5 crops (`js/nail-model.js`
CHUNK): WebGL compiled all of a network's programs anew for every new number of crops, a stall of one to six seconds
each time (10.7 s of a 13 s profile on a frame full of lights), and with the finder that number changes from frame to
frame. (WEBGL_USE_SHAPES_UNIFORMS, the other way round it, made the finder answer 0 everywhere at 256 and 192.) TF.js
also keeps every freed GPU texture for reuse, one set per shape: after the finder's three frame sizes that came to 1.6 GB
(the crop model's every batch size before had come to 2.6 GB); above 256 MB a freed texture is now deleted
(WEBGL_DELETE_TEXTURE_THRESHOLD), at the same speed. Not measured on a phone.

## The coat (23 and 24 December 2026)

The user asked for more data and a more realistic coat ("evet tırnağı bulup boyayalım ama daha gerçekçi hale de
getirelim"). Where the nail is found stays as it was; how the colour is laid on it (`paintMasked` in
`js/live-nails.js`) was redone and judged blind against the coat it replaced.

What the old coat did wrong on the held-out photos: it took half of the nail's own brightness pixel by pixel, so the old
nail's pattern showed through an opaque coat (cracks and streaks of old polish, glitter, nail art, a bare nail's white
free edge drawn as a glint); it left a French manicure's white tips bare; every nail was painted at 192 pixels and
stretched.

What it does now:
- **The light, apart from the nail.** A smooth surface fitted to the nail's brightness (a slope along it and the curve
  across it, `fitLight`), with the glints, the white free edge and the half-moon weighed little and what still stands
  out (cracks, old polish, glitter) left out on two more passes; only that light shades the coat. Gloss coats are
  opaque (two coats of gel); a milky shade lets a little of the nail through.
- **Reflections, by what the nail wears** (`bareNail`, from the colour of the finger's skin just below the cuticle):
  on one even colour of polish the photo's clear reflections are a gloss coat's own and go over as they are; on nail
  art (many hues) or glitter, none; on a bare nail or a nude polish, its brightest twentieth as a few small crisp spots
  (`glintPatches`), where the light catches it. Where a nail shows no light at all, a faint streak of the room's light,
  from above, on the side towards it.
- **The white free edge.** On a bare nail, where NailNet stopped at the line between the pink and the white free edge,
  the white beyond is added (`freeEdge`): each column followed outwards while it stays whiter than the skin and the
  nail bed, its outer line a smooth curve; nothing is added where the white runs on to the box's edge (a white table).
- **The edge.** The outline rounded (Chaikin) and as soft, for the nail's size, as the photo's; the layer at the
  frame's own scale (a photo up to 512 pixels, the camera up to 256); the camera's grain on the coat.

**Where the coat sits** is still NailNet's outline (`paint_check.py`: the coat layer as Chrome paints it, against the
hand-checked outlines; deep red, phone set / vpapenko's test photos). The softness of its edge was set so that cover
and spill match the old coat; which nails are painted did not change (the same counts on all 180 test renders).

| | Old coat | New coat |
|---|---|---|
| Inner nail under the coat | 0.945 / 0.967 | 0.945 / 0.969 |
| Edge band under the coat (where not, a rim of the old nail shows) | 0.845 / 0.937 | 0.842 / 0.937 |
| Coat on the skin, per nail area | 0.086 / 0.099 | 0.084 / 0.100 |
| The old nail's pattern still in the coat (0 none, 1 all) | 0.69 / 0.33 | 0.42 / 0.26 |

**How it looks** was judged blind: 39 pairs (the phone set, the user's two frames and vpapenko's photos, in deep red,
a milky nude and wine), the unpainted photo beside the old and the new coat in a random order, shown to judges who
knew neither which was which nor what had changed (fresh Claude agents, two a round, each set in its own order;
`blind_pairs.py`). The first rework lost, too matte, sharper than the photo and with dark rims; each later round
fixed what the judges named. Old coat against new, per judge (the rest "the same"):

| Round | What changed | Old | New |
|---|---|---|---|
| 1 | the first rework | 23, 23 | 12, 10 |
| 2 | softer edge, gel sheen, no dark rim | 13, 18 | 20, 17 |
| 3 | no edge filter, rounded outline, reflections by what the nail wears | 17, 16 | 19, 18 |
| 4 | plain polish keeps its reflections | 12, 13 | 18, 18 |
| 5 | a soft sheen from the bare nail's own light (blotchy: dropped) | 21, 16 | 14, 14 |
| 6 | crisp spots from the bare nail's brightest twentieth | 10, 8 | 24, 21 |
| 6, alongside | round 4's coat with the white-table fix | 13, 13 | 21, 20 |
| 7 | that, with the edge set to match the old coat's cover and spill: **on the site** | 9, 13 | 25, 21 |

Neither coat gets right what NailNet and the finder get wrong: a coat on a knuckle or on the skin above a nail, a
fingertip capped whole, the old tips of some French manicures, rhinestones of nail art. Milky nudes still look a
little too even.

**Speed** (headless Chrome on the Mac, the camera path on a 720p frame; runs vary by a frame or two): three nails 26.7
frames a second against 29.1, five nails 25.2 against 28.9. The coat takes about 2 ms a nail on the Mac; on the camera
what a nail wears (bareNail) is worked out every fourth paint of the same nail.

## More photos of hands: round 7, finders c3 and c4, checks 5 and 6 (23 and 24 December 2026), not used

Open Images' train subset holds 4,447 more photos with a hand box of at least 3 % (`collect_openimages.py hands
--subsets train`); `leave_out.py` took out 221 with a verified label for a child, a baby, a toddler, a youth or a toy
and 26 by the phone set's authors, before anything labelled them. `label.py` and `judge.py` (on Lambda) outlined 1,655
nails on 884 of them (`oi-train-auto`). Three reviewers looked at every photo and left out 538 (a face or a person as
the subject, possible children, bodies, weapons, smoking, animals, drawings, collages); two looked at every one of the
745 outlines left: 471 fit, 98 were no nail (fingertip pads seen from the palm side, knuckles, objects: they train as
"no nail here"), 176 fitted badly. The 5,218 outlines both judges had called "not a nail" were not reviewed: of 200
checked by eye, 22 were nails, too many to train as "no nail", so they are left out (`wrong-unreviewed.txt`).

With them, measured as above (export.py's sets on the new cache, and the site's chain on the held-out sets):
- **NailNet round 7** (from 5w, 1,749 training nails against 1,097): validation IoU 0.891 against 5w's 0.885, but test
  0.869 against 0.873, the page's own test crops 0.811 against 0.821, the whole page 0.767 against 0.774, and nails
  drawn on more "no nail" crops. Not better everywhere: 5w stays.
- **Finder c3** (from c1, the new photos as fully drawn frames): phone set 69 % of the nails against c1's 73 %, the
  user's frames 5 of 8 against 6. Label.py misses some nails of a photo, which then trained as "no nail".
- **Check 5** (on c1's candidates): phone set 71 % against 73 %. **Check 6** (the new photos as partly drawn frames,
  `--partial`): 73 % as before, the user's frames 6 of 8 as before, no false nail on the 572 photos without a hand, but
  IoU 0.639 against 0.648. Neither is better everywhere: check 4 stays.
- **Finder c4** (from c1, the new photos as partly drawn frames): stopped at step 200 of 6,000 and not measured; the
  only GPU free that morning (an RTX 6000) would have needed hours. For the next round, as it was run:

```bash
F="--frames data/oi-hands-auto data/hands-video-auto data/vpapenko \
   --partial data/oi-train-auto data/openverse-auto data/openverse2-auto data/openverse-closeup data/openverse-closeup-2 data/blanche-closeup \
   --negatives data/oi-negatives data/oi-lights"
H="--hard data/oi-negatives-fp data/oi-negatives-fp2 data/oi-negatives-fp3 data/oi-lights-fp"
python train_check.py $F $H --chain data/oi-negatives-ck1 data/oi-lights-ck1 data/oi-negatives-ck2 data/oi-lights-ck2 \
    --finder runs/finder-c1/last.pt --init runs/check-4/best.pt --name check-6 --steps 4000 --batch 256
python train_finder.py $F $H --pos-weight 1.5 --share-negative 0.45 --share-hard 0.5 --bokeh 0.25 \
    --init runs/finder-c1/last.pt --steps 6000 --lr 4e-4 --name finder-c4
```

The reviewed photos stay in `data/oi-train-auto` for a later round.

## Round 6 (22 December 2026), not used

Round 6 is round 5w fine-tuned on the new reviewed data (1,097 nails, 1,485 "not a nail" crops, 30 % of the training
crops with a phone's faults: `train.py --init runs/round5w/best.pt --phone 0.3`). It is level with 5w on the old test
crops (0.873 both) and the whole page (0.773 both), better on the phone set's crops placed on the nail (0.856 against
0.847) and on the page's own test crops (0.824 against 0.821), but worse on the new validation set's page crops (0.802
against 0.849), so its validation score is lower and `export.py`'s bar keeps 5w. Variants with more "not a nail" crops
(6b: `--not-nails 0.25`) or a gentler fine-tune with reviewer B's photos (6c, 6d) were no better. The crop model on the
site stays round 5w.

## The data

| Folder (`ml/nails/data/`, not in git) | What | Licence |
|---|---|---|
| `vpapenko/` | [nails-segmentation-dataset](https://github.com/vpapenko/nails-segmentation-dataset): 52 photos with hand-drawn nail masks. Half of the photos (by a hash of the name) are the **test set**, 16 % validate, the rest trains. | CC0 |
| `openverse/` | 2,150 photos of manicured nails from [Openverse](https://openverse.org), fetched by `collect_openverse.py`, with `credits.json` (title, author, licence, source page). | CC0, Public Domain Mark, CC BY |
| `openverse-auto/`, `openverse2-auto/` | Outlines on the Openverse photos that show whole hands, drawn by `autolabel.py`: MediaPipe finds the hand, SAM 2.1 tiny draws each nail from a box and a point, and rules leave out what does not look like a nail. | |
| `openverse-closeup/`, `openverse-closeup-2/` | Outlines on Openverse close-ups, where no whole hand is in view, drawn by `closeups.py`, one folder per batch: SAM proposes every object, NailNet confirms the nails. | |
| `stock/`, `stock-auto/`, `stock-closeup/` | The site's own nail photos from Unsplash and Pexels (sources in `apps/app/assets/photos/CREDITS.md`) and their outlines, in rounds 1 to 5w. Left out since 22 December 2026 (`prepare.py --skip stock-auto stock-closeup`): Pexels' terms forbid machine learning, and which of the seven came from Pexels is no longer on record. | Unsplash, Pexels |
| `oi-hands/` | 2,023 photos of hands from Google's [Open Images](https://storage.googleapis.com/openimages/web/index.html) (validation and test subsets): a hand box covering at least 3 % of the photo, no box or label for a boy, a girl or a foot, no face larger than the hand; fetched by `collect_openimages.py hands`, with `credits.json` per photo. 59 photos with a verified label for a child, a toddler, a baby, a youth or a toy, the 38 photos of the phone test set and 27 more by their authors are left out (`leave-out.json`). | CC BY 2.0 |
| `oi-hands-auto/` | Their nails, outlined by `label.py`, judged by `judge.py`, merged by `merge_labels.py --nails-only`: 444 photos with a nail, 120 of them left out after review by eye (a face or person as the subject, possible children, bodies, weapons, rude gestures, feet, statues, collages), and every outline checked on `review.py --outlines` sheets (`apply_review.py`). | CC BY 2.0 |
| `oi-train/`, `oi-train-auto/` | 4,446 more photos of hands from Open Images' train subset (`collect_openimages.py hands --subsets train`, credits.json; the photos themselves are fetched again from Open Images' bucket when needed), 246 left out before labelling (`leave_out.py`: child labels, the phone set's authors). Their nails by `label.py` and `judge.py`: 884 photos; after review 346 photos, 471 nails and 98 checked "no nail" outlines (see "More photos of hands"). | CC BY 2.0 |
| `hands-commons/`, `hands-video/`, `hands-video-auto/` | 110 videos from [Wikimedia Commons](https://commons.wikimedia.org) (`collect_hands.py commons`, the categories of hands, hand washing, origami, cooking …), 1,876 frames (`frames.py`); 27 videos where hands are the subject (465 frames) were labelled, 46 frames hold a nail, 42 after review. The typing video is the phone test set's. | CC0, public domain, CC BY |
| `oi-negatives/` | 2,321 Open Images photos with no box and no verified label for a hand, an arm or a person (faces, make-up and skin care products, rooms, anything; `collect_openimages.py negatives`, test subset). Left out (`exclude.txt`): 76 in which MediaPipe finds a hand, 36 with a verified label for a child, a baby, a toddler, a youth, a toy or play, and 21 face photos taken out after a check by eye (a person who may be a child, a painting of a girl, blood). Only the nail finder trains on them. | CC BY 2.0 |
| `oi-lights/` | 875 Open Images photos of lights, lamps, candles, fireworks and night scenes with no person, no hand and no child label (`collect_openimages.py negatives --kinds lights`, test subset); 2 in which MediaPipe finds a hand are left out. Out-of-focus lights were the finder's worst mistake. | CC BY 2.0 |
| `oi-negatives-fp/`, `oi-negatives-fp2/`, `oi-negatives-fp3/`, `oi-lights-fp/` | What a finder took for a nail on those photos (`mine_negatives.py`, never on the finder's validation share): eyes, noses, lips, small faces, pool balls, lamps, polish bottles. All "not a nail" (`wrong.txt`), for the crop model and for the finder's hard tiles. fp and fp2 were mined by finder rounds 1 and 2 (893 and 196 outlines on 372 and 91 photos); the photos mined from the 57 photos left out later are left out too (`exclude.txt`). fp3 and lights-fp were mined by the clean finder c1 (see "The nail finder"). | CC BY 2.0 |
| `oi-negatives-ck1/`, `-ck2/`, `oi-lights-ck1/`, `-ck2/` | What the whole chain of the site (finder c1 or c2, NailNet and check 1, `mine_negatives.py --check`) still took for a nail on those photos: 149 things on 115 photos, for the check's next round. | CC BY 2.0 |
| `blanche/`, `blanche-closeup/` | Blanche's own work photos, as they come (see "Keep learning"), and their outlines. | Blanche's |

Every automatic outline is checked by eye before it trains (`review.py`, below). The CC BY photos that are used are
credited in `site/website/vendor/nails/CREDITS.md`, written on export.

Licences checked on 22 December 2026: Pexels, Pixabay and Coverr forbid machine learning in their terms (Pexels and
Pixabay: "strictly prohibited for all unauthorised purposes, including without limitation for machine learning
purposes"), so none of them is used. Openverse now allows an anonymous client 10 searches a day; Open Images (all CC BY
2.0, made for machine learning) took its place for photos of hands.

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
python closeups.py --images data/openverse/images --credits data/openverse/credits.json --skip-used data --model runs/round5w/best.pt --out data/openverse-closeup-3 --limit 500
python review.py data/openverse-closeup                       # review-1.jpg …: one tile per photo
python review.py data/openverse-closeup --outlines            # outlines-1.jpg …: one tile per outline
python prepare.py
python train.py --epochs 90 --ema 0.99 --weight vpapenko=2 --name round6
python evaluate.py --model runs/round6/best.pt
python export.py runs/round6
```

Photos of hands and the nail finder (22 December 2026; SAM 2.1 large and SigLIP on a GPU, see "On Lambda"):

```bash
python collect_openimages.py hands --subsets validation test --out data/oi-hands          # photos of hands, credits.json
python collect_openimages.py negatives --subsets test --per-kind 600 --out data/oi-negatives
python collect_hands.py commons --out data/hands-commons --videos-only --depth 2 --queries "Category:Videos of hands" …
python frames.py data/hands-commons                                                       # a frame every 1.5 s
python label.py --images data/oi-hands/images --credits data/oi-hands/credits.json --out work/oi-hands-label
python judge.py --maybe work/oi-hands-label                                               # SigLIP's verdict on each outline
python merge_labels.py work/oi-hands-label --out data/oi-hands-auto --exclude-sources data/oi-hands/leave-out.json --nails-only
python review.py data/oi-hands-auto; python review.py data/oi-hands-auto --outlines         # then exclude.txt, apply_review.py
python collect_openimages.py negatives --subsets test --kinds lights --out data/oi-lights --skip-credits data/oi-negatives/credits.json
F="--frames data/oi-hands-auto data/hands-video-auto data/vpapenko \
   --partial data/openverse-auto data/openverse2-auto data/openverse-closeup data/openverse-closeup-2 data/blanche-closeup \
   --negatives data/oi-negatives data/oi-lights --pos-weight 1.5 --share-negative 0.45 --share-hard 0.5 --bokeh 0.25"
python train_finder.py $F --hard data/oi-negatives-fp data/oi-negatives-fp2 --init runs/round5w/best.pt --steps 20000 --name finder-c1
python mine_negatives.py --finder runs/finder-c1/last.pt --images data/oi-negatives --out data/oi-negatives-fp3
python mine_negatives.py --finder runs/finder-c1/last.pt --images data/oi-lights --out data/oi-lights-fp
python train_finder.py $F --hard data/oi-negatives-fp data/oi-negatives-fp2 data/oi-negatives-fp3 data/oi-lights-fp \
    --init runs/finder-c1/last.pt --steps 8000 --lr 4e-4 --name finder-c2
for d in oi-negatives oi-lights; do python mine_negatives.py --finder runs/finder-c1/last.pt --images data/$d \
    --out data/$d-ck1 --min-sure 0.7 --model runs/round5w/best.pt --check runs/check-1/best.pt; done          # the chain's mistakes
python train_check.py --frames data/oi-hands-auto data/hands-video-auto data/vpapenko \
    --partial data/openverse-auto data/openverse2-auto data/openverse-closeup data/openverse-closeup-2 data/blanche-closeup \
    --negatives data/oi-negatives data/oi-lights --hard data/oi-negatives-fp data/oi-negatives-fp2 data/oi-negatives-fp3 data/oi-lights-fp \
    --chain data/oi-negatives-ck1 data/oi-lights-ck1 data/oi-negatives-ck2 data/oi-lights-ck2 \
    --finder runs/finder-c1/last.pt --init runs/finder-c1/last.pt --steps 6000 --name check-4
python evaluate.py --model runs/round5w/best.pt --finder runs/finder-c1/last.pt --sides 256 192 128 --free 0.85 0.9 \
    --check runs/check-4/best.pt --check-sure 0.9 --phone testsets/phone --no-hands testsets/no-hands \
    --user testsets/user-points.json testsets/user-src
python export.py runs/finder-c1 --finder --weights last.pt      # vendor/nails/finder.json, .bin, and the finder's part of CREDITS.md
python export.py runs/check-4 --check                           # vendor/nails/check.json, .bin
```

More photos of hands and the coat's tests (23 and 24 December 2026):

```bash
python collect_openimages.py hands --subsets train --out data/oi-train --skip-credits data/oi-hands/credits.json data/oi-negatives/credits.json data/oi-lights/credits.json
python leave_out.py data/oi-train --subset train            # child labels, the phone set's authors: moved out before labelling
python review.py data/oi-train-auto --outlines --skip-wrong  # outline sheets of the nails only
node paint_render.mjs work/coat-new /website/js/live-nails.js "#A81E3C" gloss round /_site/livetest/phone/*.jpg   # the site on localhost:8188
python paint_check.py work/coat-new --set phone              # cover, edge band, spill, the old nail's pattern, glints, grain
python blind_pairs.py work/coat-old work/coat-new work/pairs work/pairs-key.json 7 phone:a7902401b49e899d:glam …
```

- `label.py` (instead of `autolabel.py` and `closeups.py` together): places from MediaPipe (tried again with a border and
  turned when it finds no hand) and from NailNet over the whole photo; each outline is 0.3 SAM 2.1 large + 0.7 NailNet
  averaged over 9 crops, which fit vpapenko's hand-drawn test nails best (0.884, against 0.876 for NailNet alone and
  0.58 to 0.85 for SAM alone, whose own first choice takes the whole fingertip). Doubtful outlines go in a 'maybe' list
  that trains neither way. Work folders go in `work/` (git-ignored), never in `data/`: `prepare.py` reads every folder in
  `data/`.
- `judge.py`: SigLIP (google/siglip-base-patch16-224, Apache-2.0), zero-shot, on the crop around each outline. On the
  outlines reviewed in rounds 1 to 5 it separates nails from what NailNet took for one at AUC 0.96. NailNet over a
  busy photo finds dice dots, pets' eyes and pills; only outlines both accept become nails (`merge_labels.py`), and the
  ones NailNet is sure of and SigLIP is sure are not nails train as "not a nail".
- `apply_review.py`: an outline review's verdicts into the lists, the careful way round: a bad fit, an unsure one or a
  "not a nail" that turns out to be a nail is left out, never turned into a nail.
- `train_finder.py`, `finder.py`, `train_check.py`, `mine_negatives.py`, `phoneset.py`: see "The nail finder" and
  "Held-out test sets". The finder and the check ran on a GPU (see "On Lambda"); a check trains in five minutes there.
- `export.py --finder` also writes the finder's part of `vendor/nails/CREDITS.md`: every Open Images photo (CC BY 2.0)
  and Commons video it trained on, by name (`finder.json` keeps the run's dataset folders).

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

Training on the Mac costs nothing; the round of 22 December 2026 ran on Lambda (below).

## Held-out test sets (22 December 2026)

Three sets the models never train on (`ml/nails/testsets/`, git-ignored; the photos keep their own licences):

| Set | What | How it was made |
|---|---|---|
| `phone` | 26 photos (21 Open Images hand close-ups and 5 frames of a typing video), 99 nails measured, 28 left out of the score | `phoneset.py`: NailNet and MediaPipe only say where to look; the outlines are SAM 2.1 large's alone (three prompts per nail), every one checked by eye, so the test does not lean towards NailNet. Nails no outline fits are left out both ways. Not every nail of every photo is drawn, so its count of false nails is only a hint. |
| `no-hands` | 572 Open Images photos with no hand: 124 faces, 149 make-up and skin care products, 150 rooms, 149 anything | `collect_openimages.py negatives` (validation subset); every photo checked by eye, 28 with a hand, a child or an ape left out. |
| `user-src` | the user's own two phone frames of 22 December 2026 (back camera, natural nails), with each nail's middle marked by eye (`user-points.json`, 8 nails) | SAM cannot outline these natural nails (its masks take the whole fingertip), so they count found or not found. |

The phone set's photos, their authors and the typing video are left out of every training set
(`data/oi-hands/leave-out.json`, `testsets/phone-held-out.json`).

## On Lambda (22 to 24 December 2026)

Labelling (SAM 2.1 large, SigLIP) and training ran on a Lambda Cloud GPU, two instances one after the other
(gpu_1x_h100_pcie, $3.79 an hour); the rest runs on the Mac as before. From here an upload runs at about 0.6 MB/s: the
Open Images photos can be fetched on the instance from Open Images' own bucket instead (`collect_openimages.download`,
the same files). The instance is set up from the Lambda Stack image:

```bash
python3 -m venv --system-site-packages venv && . venv/bin/activate   # the image's own torch, with CUDA
pip install "pip<24.1"            # the image's Debian flatbuffers has a version newer pip refuses
pip install "transformers>=4.56" mediapipe huggingface_hub safetensors sentencepiece "pillow>=10"
pip install "numpy<2" "opencv-contrib-python==4.10.0.84"   # the image's TensorFlow (imported by MediaPipe) needs NumPy 1
sudo apt-get update && sudo apt-get install -y libegl1 libgles2 libgl1                      # MediaPipe
python -c "from huggingface_hub import snapshot_download as s; s('facebook/sam2.1-hiera-large', local_dir='ml/nails/tools/sam2.1-hiera-large', allow_patterns=['*.json','model.safetensors']); s('google/siglip-base-patch16-224', local_dir='ml/nails/tools/siglip-base-patch16-224', allow_patterns=['*.json','*.safetensors','*.model','*.txt'])"
```

Only free-licensed internet data and the data already in `ml/nails/data/` go up; nothing from Huidly or from clients.
Instances are named `blanche-nails-…` and terminated as soon as their job ends.

| Instance | Type | Price | From (UTC) | To (UTC) | Hours | Cost |
|---|---|---|---|---|---|---|
| blanche-nails-label-1 | gpu_1x_h100_pcie, us-west-3 | $3.79/h | 22 Dec 15:34 | 22 Dec 18:46 | 3.19 | $12.10 |
| blanche-nails-train-2 | gpu_1x_h100_pcie, us-west-3 | $3.79/h | 22 Dec 18:54 | 22 Dec 21:18 | 2.39 | $9.07 |
| blanche-nails-label-3 | gpu_1x_a100, us-south-2 | $1.99/h | 23 Dec 13:29 | 23 Dec 14:11 | 0.69 | $1.37 |
| blanche-nails-train-4 | gpu_1x_gh200, us-east-3 | $2.59/h | 23 Dec 15:02 | 23 Dec 15:47 | 0.75 | $1.95 |
| blanche-nails-train-5 (idle: the upload stalled when the Mac lost its network overnight; nothing ran) | gpu_1x_gh200, us-east-3 | $2.59/h | 23 Dec 15:52 | 24 Dec 06:06 | 14.22 | $36.84 |
| blanche-nails-train-6 | gpu_1x_rtx6000, us-south-2 | $0.69/h | 24 Dec 06:07 | 24 Dec 07:06 | 0.97 | $0.67 |
| **Total** | | | | | **22.21** | **$62.00** |

Since train-5, every instance runs with a watchdog on the Mac that terminates it through the API after a set time,
whatever else happens (an instance bills until it is terminated), and an upload is checked byte for byte before a job
starts.

Everything else on Lambda's account (it is shared) is left alone.
