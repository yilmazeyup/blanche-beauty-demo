/**
 * Live op je hand. The visitor's own hand appears in the camera, and every nail that faces the camera gets a gel colour,
 * a nail shape and nail art.
 *
 * MediaPipe's hand landmarker (vendor/mediapipe, Apache-2.0) finds 21 points per hand on the device itself. The camera
 * image is never stored and never leaves the phone. MediaPipe would also post usage statistics to Google once a minute
 * (see vendor/mediapipe/README.md); this file answers that request before it goes out.
 *
 *   import { liveNails } from './live-nails.js';
 *   const live = liveNails(document.querySelector('#stage'), { onStatus: (status) => … });
 *   live.set({ shade: { hex: '#C8102E', finish: 'gloss' }, shape: 'almond', art: 'french' });
 *   await live.camera('environment');            // the back camera; 'user' for the front camera
 *   await live.photo('../img/nails-red.webp');   // a photo instead of the camera
 *   const blob = await live.capture();           // the picture with the nails on it, as a JPEG
 *   live.stop();
 *
 * Status, through onStatus:
 * - 'loading': MediaPipe is coming in.
 * - 'starting': waiting for the camera.
 * - 'searching': no hand in view.
 * - 'palm': only the palm faces the camera.
 * - 'tracking': the nails are on.
 * - when it cannot start: 'denied' (no permission), 'no-camera' (none found) or 'unsupported' (this browser cannot run it).
 */

const VENDOR = new URL('../vendor/mediapipe/', import.meta.url);
const LOG_HOST = 'odml.pa.googleapis.com';
const MODEL = new URL('hand_landmarker.task', VENDOR).href;
/** Where the browser keeps the model; a newer model (vendor/mediapipe/README.md) gets the next number. */
const KEEP = 'live-op-je-hand-1';

/** Hawin's four shapes ("Nail shapes", 6 Dec 2026), as the booking and the app have them. */
export const SHAPES = ['square', 'round', 'oval', 'almond'];
/** Shapes of older links and looks, as one of hers. */
const OLD_SHAPES = { squoval: 'square', coffin: 'square', ballerina: 'square', stiletto: 'almond' };
const shapeOf = (shape) => (SHAPES.includes(shape) ? shape : (OLD_SHAPES[shape] ?? 'round'));
export const ARTS = ['none', 'french', 'chrome', 'sparkle', 'dots', 'stripes', 'flowers', 'mixed'];
/** Mixed art: a different design per finger, thumb first. */
const MIXED = ['french', 'dots', 'none', 'sparkle', 'stripes'];

// ── MediaPipe, on the device ──────────────────────────────────────────────────────────────────────────────────────

/**
 * The hand model (7.8 MB) from what the browser kept the first time. The ordinary cache of a web view in an app is too
 * small for it: Android's downloaded it again at every visit. Where nothing can be kept, it simply loads.
 */
async function keptModel(load) {
  let store = null;
  try {
    store = await caches.open(KEEP);
    const here = await store.match(MODEL);
    if (here) return here;
  } catch {
    store = null;
  }
  const answer = await load();
  if (store && answer.ok) store.put(MODEL, answer.clone()).catch(() => {});
  return answer;
}

let guarded = false;
/**
 * Two of MediaPipe's requests are answered here. Its usage log gets a 403 that never touched the network: its logger then
 * stops, and nothing is posted to Google. And its model comes from keptModel. Every other request passes unchanged.
 */
function guardRequests() {
  if (guarded || typeof window.fetch !== 'function') return;
  guarded = true;
  const real = window.fetch.bind(window);
  window.fetch = (input, init) => {
    let url = null;
    try {
      url = new URL(typeof input === 'string' || input instanceof URL ? String(input) : input?.url, location.href);
    } catch {
      // not a URL we can read: let fetch itself decide
    }
    if (url?.hostname === LOG_HOST) return Promise.resolve(new Response(null, { status: 403 }));
    if (url?.href === MODEL) return keptModel(() => real(input, init));
    return real(input, init);
  };
}

let loading = null;
/** The hand landmarker, loaded once per page: on the GPU where the browser allows it, else on the CPU. */
function landmarker() {
  if (!loading) {
    loading = (async () => {
      guardRequests();
      const { HandLandmarker } = await import(new URL('vision_bundle.js', VENDOR).href);
      const fileset = {
        wasmLoaderPath: new URL('wasm/vision_wasm_internal.js', VENDOR).href,
        wasmBinaryPath: new URL('wasm/vision_wasm_internal.wasm', VENDOR).href,
      };
      const options = (delegate) => ({
        baseOptions: { modelAssetPath: MODEL, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      try {
        return await HandLandmarker.createFromOptions(fileset, options('GPU'));
      } catch {
        return HandLandmarker.createFromOptions(fileset, options('CPU'));
      }
    })();
    loading.catch(() => {
      loading = null; // a later try may work, e.g. after the network comes back
    });
  }
  return loading;
}

// ── Steady points: a One Euro filter per coordinate (calm when the hand rests, quick when it moves) ─────────────────

class OneEuro {
  constructor(minCutoff = 1.6, beta = 0.012, dCutoff = 1) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.value = null;
    this.speed = 0;
    this.time = 0;
  }

  static alpha(cutoff, dt) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(value, time) {
    if (this.value === null) {
      this.value = value;
      this.time = time;
      return value;
    }
    const dt = Math.max((time - this.time) / 1000, 1e-3);
    this.time = time;
    this.speed += OneEuro.alpha(this.dCutoff, dt) * ((value - this.value) / dt - this.speed);
    this.value += OneEuro.alpha(this.minCutoff + this.beta * Math.abs(this.speed), dt) * (value - this.value);
    return this.value;
  }
}

// ── Where the nails are ───────────────────────────────────────────────────────────────────────────────────────────

// The last bone of each finger (MediaPipe's joint before the tip, and the tip), the nail's width as a share of the
// spacing between the knuckles, and where along that bone the cuticle sits. Thumb first.
const FINGERS = [
  { joint: 3, tip: 4, width: 0.5, cuticle: 0.46 },
  { joint: 7, tip: 8, width: 0.44, cuticle: 0.5 },
  { joint: 11, tip: 12, width: 0.46, cuticle: 0.5 },
  { joint: 15, tip: 16, width: 0.44, cuticle: 0.5 },
  { joint: 19, tip: 20, width: 0.37, cuticle: 0.52 },
];
/** How far each shape reaches past the fingertip, as a share of the last bone. */
const REACH = { square: 0.12, round: 0.08, oval: 0.22, almond: 0.38 };

/** True when the back of the hand faces the camera. MediaPipe names hands as if the image were mirrored; this rule
 *  holds for both hands, mirrored or not, because the name and the turn of wrist, index and pinky flip together. */
function backOfHand(points, label) {
  const [w, i, p] = [points[0], points[5], points[17]];
  const turn = (i.x - w.x) * (p.y - w.y) - (i.y - w.y) * (p.x - w.x);
  return label === 'Right' ? turn < 0 : turn > 0;
}

/**
 * Whether a finger's nail faces the camera. From the back of the hand it does. From the palm side it only does when the
 * finger curls back towards the camera (its last bone folded more than ~100° against its first). The thumb then shows
 * its pad.
 */
function nailShows(points, finger, back) {
  if (back) return true;
  if (finger === 0) return false;
  return bendOf(points, finger) < -0.2;
}

/** How straight a finger (not the thumb) is: the cosine between its first bone and its last, 1 when straight. */
function bendOf(points, finger) {
  const f = FINGERS[finger];
  const [base, middle, joint, tip] = [points[f.joint - 2], points[f.joint - 1], points[f.joint], points[f.tip]];
  const ax = middle.x - base.x;
  const ay = middle.y - base.y;
  const bx = tip.x - joint.x;
  const by = tip.y - joint.y;
  return (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
}

/** One nail per finger: the middle of its cuticle, its angle, length and width, in pixels; z for the drawing order. */
function nailsOf(points, shape, back) {
  const gap = (a, b) => Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y);
  const knuckles = (gap(5, 9) + gap(9, 13) + gap(13, 17)) / 3;
  return FINGERS.filter((_, finger) => nailShows(points, finger, back)).map((f) => {
    const finger = FINGERS.indexOf(f);
    const a = points[f.joint];
    const b = points[f.tip];
    const bone = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const ux = (b.x - a.x) / bone;
    const uy = (b.y - a.y) / bone;
    const width = knuckles * f.width;
    const start = f.cuticle * bone;
    const length = Math.max(bone - start + REACH[shapeOf(shape)] * bone, width * 0.5);
    const natural = Math.max(bone - start + REACH.round * bone, width * 0.5);
    return { finger, x: a.x + ux * start, y: a.y + uy * start, angle: Math.atan2(uy, ux), length, natural, width, z: b.z };
  });
}

// ── Painting a nail ───────────────────────────────────────────────────────────────────────────────────────────────

const rgbOf = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return Number.isFinite(n) ? [n >> 16, (n >> 8) & 255, n & 255] : [200, 16, 46];
};
const css = ([r, g, b], a = 1) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;
const mix = (c, d, t) => c.map((v, i) => v + (d[i] - v) * t);
const lumOf = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];
const NUDE = [244, 212, 204];

/** A small seeded random, so glitter and dots stay put from frame to frame. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The nail's outline along the x axis: the cuticle's middle at 0, the free edge at `length`, `width` across. */
function outline(ctx, length, width, shape) {
  const L = length;
  const r = width / 2;
  const base = Math.min(L * 0.2, r * 0.8); // how far the cuticle's corners sit from its middle
  ctx.beginPath();
  ctx.moveTo(base, -r);
  const form = shapeOf(shape);
  if (form === 'square') {
    // Straight free edge, corners only just softened.
    const k = Math.min(r * 0.22, L * 0.1);
    ctx.lineTo(L - k, -r);
    ctx.quadraticCurveTo(L, -r, L, -r + k);
    ctx.lineTo(L, r - k);
    ctx.quadraticCurveTo(L, r, L - k, r);
  } else if (form === 'almond') {
    const s = L * 0.5;
    ctx.lineTo(s, -r);
    ctx.bezierCurveTo(s + (L - s) * 0.55, -r, L - (L - s) * 0.1, -r * 0.34, L, 0);
    ctx.bezierCurveTo(L - (L - s) * 0.1, r * 0.34, s + (L - s) * 0.55, r, s, r);
  } else if (form === 'oval') {
    // Longer and softer than round, without the almond's point.
    const s = L * 0.55;
    ctx.lineTo(s, -r);
    ctx.bezierCurveTo(s + (L - s) * 0.62, -r, L, -r * 0.62, L, 0);
    ctx.bezierCurveTo(L, r * 0.62, s + (L - s) * 0.62, r, s, r);
  } else {
    const k = Math.min(r * 0.95, L * 0.45);
    ctx.lineTo(L - k, -r);
    ctx.bezierCurveTo(L - k * 0.3, -r, L, -r * 0.55, L, 0);
    ctx.bezierCurveTo(L, r * 0.55, L - k * 0.3, r, L - k, r);
  }
  ctx.lineTo(base, r);
  ctx.bezierCurveTo(base * 0.25, r, 0, r * 0.55, 0, 0);
  ctx.bezierCurveTo(0, -r * 0.55, base * 0.25, -r, base, -r);
  ctx.closePath();
}

/** A soft streak of light: an ellipse of white that fades out, centred at (x, y). */
function streak(ctx, x, y, long, thick, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(long, thick);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  g.addColorStop(0.55, `rgba(255, 255, 255, ${alpha * 0.45})`);
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function dot(ctx, x, y, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/** A rhinestone: a little faceted stone with a glint. */
function stone(ctx, x, y, radius) {
  const g = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.35, radius * 0.1, x, y, radius);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.45, 'rgba(222, 228, 240, 0.95)');
  g.addColorStop(1, 'rgba(150, 160, 185, 0.95)');
  dot(ctx, x, y, radius, g);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = Math.max(0.5, radius * 0.18);
  ctx.beginPath();
  ctx.moveTo(x - radius * 0.55, y);
  ctx.lineTo(x + radius * 0.55, y);
  ctx.moveTo(x, y - radius * 0.55);
  ctx.lineTo(x, y + radius * 0.55);
  ctx.stroke();
}

function flower(ctx, x, y, size) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    dot(ctx, x + Math.cos(a) * size * 0.55, y + Math.sin(a) * size * 0.55, size * 0.42, 'rgba(255, 255, 255, 0.96)');
  }
  dot(ctx, x, y, size * 0.3, 'rgba(247, 205, 90, 1)');
}

/** The design on top of the colour, inside the nail (the caller clips). */
function art(ctx, kind, L, r, colour, finger) {
  const rand = seeded(finger * 97 + ARTS.indexOf(kind) * 13 + 7);
  if (kind === 'french') {
    const tip = lumOf(colour) > 0.78 ? WHITE : colour;
    ctx.fillStyle = css(tip, 0.97);
    ctx.beginPath();
    ctx.moveTo(L * 0.7, -r * 1.2);
    ctx.quadraticCurveTo(L * 0.5, 0, L * 0.7, r * 1.2);
    ctx.lineTo(L * 1.5, r * 1.2);
    ctx.lineTo(L * 1.5, -r * 1.2);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'chrome') {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(0, -r, L, r);
    for (const [at, a] of [[0, 0.75], [0.42, 0.05], [0.68, 0.55], [1, 0.12]]) g.addColorStop(at, `rgba(255, 255, 255, ${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r * 2, L + r * 2, r * 4);
    ctx.restore();
  } else if (kind === 'sparkle') {
    for (let i = 0; i < 26; i++) {
      dot(ctx, rand() * L, (rand() * 2 - 1) * r, Math.max(0.5, r * (0.025 + rand() * 0.035)), `rgba(255, 255, 255, ${0.55 + rand() * 0.45})`);
    }
    const stones = [[0.22, -0.32, 0.17], [0.2, 0.3, 0.14], [0.34, 0.02, 0.12], [0.12, 0.02, 0.1]];
    for (const [x, y, s] of stones.slice(0, finger === 0 ? 4 : 3)) stone(ctx, L * x, r * y, r * s * 1.6);
  } else if (kind === 'dots') {
    const dotSize = r * 0.13;
    for (let x = L * 0.2; x < L * 1.05; x += r * 0.62) {
      for (let y = -r * 0.9 + ((x / (r * 0.62)) % 2 ? r * 0.31 : 0); y < r; y += r * 0.62) {
        dot(ctx, x, y, dotSize, lumOf(colour) > 0.78 ? css(colour.map((v) => v * 0.55), 0.9) : 'rgba(255, 255, 255, 0.95)');
      }
    }
  } else if (kind === 'stripes') {
    ctx.strokeStyle = lumOf(colour) > 0.78 ? 'rgba(20, 17, 20, 0.85)' : 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = Math.max(0.8, r * 0.09);
    ctx.lineCap = 'round';
    for (const offset of [-0.35, 0.25]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.1, r * (offset - 0.6));
      ctx.bezierCurveTo(L * 0.4, r * (offset + 0.7), L * 0.62, r * (offset - 0.8), L * 1.05, r * (offset + 0.5));
      ctx.stroke();
    }
  } else if (kind === 'flowers') {
    if (finger === 1 || finger === 3) {
      flower(ctx, L * 0.52, -r * 0.05, r * 0.42);
      flower(ctx, L * 0.25, r * 0.45, r * 0.24);
    }
  }
}

/** The coat's fill for a nail drawn along x (cuticle at 0, free edge at L, r to each side). */
function coatStyle(ctx, L, r, colour, finish, design) {
  if (design === 'french') return { fill: css(NUDE), alpha: 0.8 };
  if (finish === 'chrome') {
    const g = ctx.createLinearGradient(0, -r, L, r);
    g.addColorStop(0, css(mix(colour, WHITE, 0.55)));
    g.addColorStop(0.35, css(colour));
    g.addColorStop(0.55, css(mix(colour, WHITE, 0.7)));
    g.addColorStop(0.8, css(mix(colour, BLACK, 0.28)));
    g.addColorStop(1, css(mix(colour, WHITE, 0.35)));
    return { fill: g, alpha: 0.96 };
  }
  return { fill: css(colour), alpha: finish === 'milky' ? 0.84 : 0.96 };
}

/**
 * What goes on the coat, inside a clip or a mask: the design, shimmer, the curve of the nail and its light. With
 * `ownLight`, only the design and shimmer: the curve and the light then come from the real nail (paintMasked).
 */
function decorate(ctx, L, r, colour, finish, design, finger, ownLight = false) {
  if (design && design !== 'none') art(ctx, design, L, r, colour, finger);
  if (finish === 'shimmer') {
    const rand = seeded(finger * 31 + 3);
    for (let i = 0; i < 40; i++) dot(ctx, rand() * L, (rand() * 2 - 1) * r, Math.max(0.4, r * 0.03), `rgba(255, 255, 255, ${0.3 + rand() * 0.4})`);
  }
  if (ownLight) return;
  // The curve: the colour's own deeper tone along both sides and towards the cuticle (black would turn it grey).
  const deep = mix(design === 'french' ? NUDE : colour, BLACK, 0.32);
  const across = ctx.createLinearGradient(0, -r, 0, r);
  across.addColorStop(0, css(deep, 0.5));
  across.addColorStop(0.26, css(deep, 0));
  across.addColorStop(0.74, css(deep, 0));
  across.addColorStop(1, css(deep, 0.55));
  ctx.fillStyle = across;
  ctx.fillRect(-r, -r * 1.2, L + r * 2, r * 2.4);
  const along = ctx.createLinearGradient(0, 0, L, 0);
  along.addColorStop(0, css(deep, 0.3));
  along.addColorStop(0.2, css(deep, 0));
  ctx.fillStyle = along;
  ctx.fillRect(-r, -r * 1.2, L + r * 2, r * 2.4);
  // Light: a streak of gloss along one side and a fainter one on the other.
  const shine = finish === 'chrome' ? 0.9 : finish === 'milky' ? 0.55 : 0.72;
  streak(ctx, L * 0.44, -r * 0.4, L * 0.3, r * 0.14, shine);
  streak(ctx, L * 0.5, r * 0.36, L * 0.2, r * 0.08, shine * 0.35);
}

/** One nail drawn from the finger's points alone: the colour with a soft shadow under it, what goes on it, a fine edge. */
function paintNail(ctx, nail, look, light) {
  const { length: L, width } = nail;
  const r = width / 2;
  const colour = rgbOf(look.shade?.hex);
  const finish = look.shade?.finish ?? 'gloss';
  const design = look.art === 'mixed' ? MIXED[nail.finger] : look.art;
  ctx.save();
  ctx.translate(nail.x, nail.y);
  ctx.rotate(nail.angle);
  if (light !== 1) ctx.filter = `brightness(${light.toFixed(2)})`;

  // The coat, seated on the finger by a soft shadow.
  outline(ctx, L, width, look.shape);
  ctx.shadowColor = 'rgba(60, 28, 28, 0.32)';
  ctx.shadowBlur = Math.max(1.5, width * 0.1);
  ctx.shadowOffsetY = width * 0.02;
  const coat = coatStyle(ctx, L, r, colour, finish, design);
  ctx.fillStyle = coat.fill;
  ctx.globalAlpha = coat.alpha;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.globalAlpha = 1;

  // Everything else stays on the nail.
  ctx.save();
  outline(ctx, L, width, look.shape);
  ctx.clip();
  decorate(ctx, L, r, colour, finish, design, nail.finger);
  ctx.restore();

  // A fine edge.
  outline(ctx, L, width, look.shape);
  ctx.lineWidth = Math.max(0.7, width * 0.022);
  ctx.strokeStyle = css(mix(design === 'french' ? NUDE : colour, BLACK, 0.45), 0.38);
  ctx.stroke();
  ctx.restore();
}

// ── Painting on the nail's own outline, found by NailNet (js/nail-model.js) ───────────────────────────────────────

const CROP = 96; // NailNet's crop
const LAYER = 192; // the nail is painted at twice the crop's size, for smooth edges
const HOLD = 400; // ms a nail NailNet lost on the camera is still painted on its last outline
const canvasOf = (size) => Object.assign(document.createElement('canvas'), { width: size, height: size });

/** The square around a nail the model looks at: centred on the nail, turned so it points up, twice its natural length. */
function roiOf(nail) {
  return {
    cx: nail.x + Math.cos(nail.angle) * nail.natural / 2,
    cy: nail.y + Math.sin(nail.angle) * nail.natural / 2,
    angle: nail.angle,
    side: nail.natural * 2.2,
  };
}

/**
 * The crop of `source` (the video or photo, in its own pixels) for a ROI, drawn into a size × size canvas (CROP for
 * NailNet). `smooth` shrinks with the browser's best filter, as the nail check learnt on crops shrunk with area averaging
 * (ml/nails/train_check.py check_crop); NailNet's crops stay as they always were.
 */
function cropInto(target, source, roi, size = CROP, smooth = false) {
  const g = target.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = smooth ? 'high' : 'low';
  g.clearRect(0, 0, size, size);
  g.translate(size / 2, size / 2);
  g.scale(size / roi.side, size / roi.side);
  g.rotate(-(roi.angle + Math.PI / 2));
  g.translate(-roi.cx, -roi.cy);
  g.drawImage(source, 0, 0);
  return target;
}

/**
 * The nail in NailNet's answer as a clean shape: of the regions above 0.5, the one that lies most in the middle band of
 * the crop, as its convex hull (nails are convex; the hull smooths a ragged edge and fills a missed streak).
 * Returns { hull: [[x, y], …] in crop pixels, area, top, bottom, left, right, sure } or null; sure is NailNet's mean
 * probability over the region.
 */
function nailShape(probs) {
  const n = CROP * CROP;
  const label = new Int32Array(n).fill(-1);
  let best = null;
  const stack = [];
  for (let start = 0; start < n; start++) {
    if (probs[start] <= 0.5 || label[start] !== -1) continue;
    const id = start;
    const pixels = [];
    let middle = 0;
    stack.push(start);
    label[start] = id;
    while (stack.length) {
      const i = stack.pop();
      pixels.push(i);
      const x = i % CROP;
      const y = (i / CROP) | 0;
      if (Math.abs(x + 0.5 - CROP / 2) < CROP / 4) middle += 1;
      for (const j of [x > 0 ? i - 1 : -1, x < CROP - 1 ? i + 1 : -1, y > 0 ? i - CROP : -1, y < CROP - 1 ? i + CROP : -1]) {
        if (j >= 0 && label[j] === -1 && probs[j] > 0.5) {
          label[j] = id;
          stack.push(j);
        }
      }
    }
    if (!best || middle > best.middle) best = { pixels, middle };
  }
  if (!best || best.middle < 8) return null;
  // Monotone-chain hull over the region's pixel corners.
  const pts = [];
  let top = CROP, bottom = 0, left = CROP, right = 0;
  let sure = 0;
  for (const i of best.pixels) {
    const x = i % CROP;
    const y = (i / CROP) | 0;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
    if (x < left) left = x;
    if (x > right) right = x;
    sure += probs[i];
    pts.push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]);
  }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let k = pts.length - 1; k >= 0; k--) {
    const p = pts[k];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  let area = 0;
  for (let k = 0; k < hull.length; k++) {
    const [x1, y1] = hull[k];
    const [x2, y2] = hull[(k + 1) % hull.length];
    area += x1 * y2 - x2 * y1;
  }
  return { hull, area: Math.abs(area) / 2, top, bottom: bottom + 1, left, right: right + 1, sure: sure / best.pixels.length };
}

const shapeCanvas = canvasOf(LAYER);
const layerCanvas = canvasOf(LAYER);

/** A shape's hull (crop pixels) in the frame's pixels: the inverse of cropInto. */
function hullInFrame(shape, roi) {
  const turn = roi.angle + Math.PI / 2;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const s = roi.side / CROP;
  return shape.hull.map(([x, y]) => {
    const dx = (x - CROP / 2) * s;
    const dy = (y - CROP / 2) * s;
    return [roi.cx + dx * cos - dy * sin, roi.cy + dx * sin + dy * cos];
  });
}

function signedArea(poly) {
  let a = 0;
  poly.forEach(([x1, y1], i) => {
    const [x2, y2] = poly[(i + 1) % poly.length];
    a += x1 * y2 - x2 * y1;
  });
  return a / 2;
}

/** The area two convex polygons share (the first clipped by each edge of the second). */
function sharedArea(subject, clip) {
  const sign = Math.sign(signedArea(clip)) || 1;
  let out = subject;
  for (let i = 0; i < clip.length && out.length > 2; i++) {
    const [ax, ay] = clip[i];
    const [bx, by] = clip[(i + 1) % clip.length];
    const ex = bx - ax;
    const ey = by - ay;
    const inside = ([x, y]) => sign * (ex * (y - ay) - ey * (x - ax)) >= 0;
    const input = out;
    out = [];
    input.forEach((p, j) => {
      const q = input[(j + 1) % input.length];
      const pIn = inside(p);
      if (pIn) out.push(p);
      if (pIn !== inside(q)) {
        const t = (ex * (ay - p[1]) - ey * (ax - p[0])) / (ex * (q[1] - p[1]) - ey * (q[0] - p[0]));
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    });
  }
  return out.length > 2 ? Math.abs(signedArea(out)) : 0;
}

/**
 * Nails that would be drawn over another nail NailNet found. A thumb tucked behind the index finger is the usual one:
 * its crop lands on the index finger's nail, or, when NailNet finds nothing there, its nail drawn from the points does.
 * Where two outlines share more than 15 % of the smaller one and at least one of them is NailNet's, the stray is not
 * drawn: a nail drawn from the points before a nail NailNet found, else the outline farther from the middle of its own
 * crop. Nails of neighbouring fingers do not overlap, so they are never compared away.
 */
function strays(nails, outlines) {
  const out = new Set();
  const list = nails.map((nail) => {
    const own = outlines.get(nail);
    if (own) {
      const hull = hullInFrame(own.shape, own.roi);
      const { left, right, top, bottom } = own.shape;
      return { nail, hull, area: Math.abs(signedArea(hull)), off: Math.hypot((left + right) / 2 - CROP / 2, (top + bottom) / 2 - CROP / 2) };
    }
    // the nail from the points, as its box: from the cuticle along the finger, as long and wide as it is drawn
    const ux = Math.cos(nail.angle);
    const uy = Math.sin(nail.angle);
    const h = nail.width / 2;
    const tip = [nail.x + ux * nail.length, nail.y + uy * nail.length];
    const hull = [
      [nail.x + uy * h, nail.y - ux * h],
      [tip[0] + uy * h, tip[1] - ux * h],
      [tip[0] - uy * h, tip[1] + ux * h],
      [nail.x - uy * h, nail.y + ux * h],
    ];
    return { nail, hull, area: nail.length * nail.width, off: Infinity };
  });
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (a.off === Infinity && b.off === Infinity) continue; // two nails from the points: as before
      if (sharedArea(a.hull, b.hull) > 0.15 * Math.min(a.area, b.area)) out.add(a.off > b.off ? a.nail : b.nail);
    }
  }
  return out;
}

/**
 * Whether NailNet's shape has the size of a nail. Only a shape of an absurd size is a miss: then the nail is drawn from
 * the points instead. A real nail covers about twice the area the points expect, a long one three or four times; a
 * tighter limit (2.6 until December 2026) swapped long nails for a short round one, which fit them worse every time
 * (ml/nails/evaluate.py, which runs these steps).
 */
function believable(nail, shape, roi) {
  const ratio = sizeOf(nail, shape, roi);
  return ratio >= 0.2 && ratio <= 6;
}

/** NailNet's shape against the nail the points expect: 1 is the same area. */
function sizeOf(nail, shape, roi) {
  const expected = (Math.PI / 4) * nail.natural * nail.width * (CROP / roi.side) ** 2;
  return shape.area / Math.max(expected, 1);
}

/**
 * Whether NailNet's shape is a nail to paint. A believable size, and not a small faint patch: where a finger is out
 * of sight, its crop shows skin, and NailNet may find a speck there (a hidden thumb on 22 December 2026: 0.3 of the
 * nail's area at a mean probability of 0.69). Real nails it is sure of (0.96 or more); a thumb seen from the side
 * comes out small and faint too, but not both (0.7 of the area at 0.72).
 */
function nailToPaint(nail, shape, roi) {
  if (!believable(nail, shape, roi)) return false;
  return sizeOf(nail, shape, roi) >= 0.5 || shape.sure >= 0.8;
}
/** NailNet's mean probability over a nail it is sure of. */
const SURE = 0.9;

// ── The nail finder: every nail in the frame, also where MediaPipe finds no hand (js/nail-model.js loadNailFinder) ──

/**
 * The finder's mean probability over a nail no finger of MediaPipe's holds, before NailNet is asked about it (ml/nails
 * evaluate.py FREE_SURE). NailNet's outline must then be sure as well (SURE): two models agree before such a nail is
 * painted, because a whole frame holds eyes, brows, buttons and pills.
 */
const FREE_SURE = 0.85;
/** NailNet's mean probability over a found nail's outline (evaluate.py FREE_NAILNET). */
const FREE_NAILNET = SURE;
/**
 * Company (evaluate.py COMPANY): another painted nail between these times a found nail's length, within this many of its
 * lengths. A hand shows its nails side by side; a lone lip, eye, badge or lamp the finder takes for a nail has none. Every
 * found nail needs it, however sure the models are: the last mistakes on the photos with no hand were lone lamps and
 * lights at the frame's edge that all three models were sure of (ml/nails/README.md, "The nail finder").
 */
const COMPANY = [0.5, 2, 5];
/** A found nail within this many nail lengths of a finger's crop is that finger's nail (evaluate.py TAKEN). */
const TAKEN = 0.8;
/** At most this many found nails go to NailNet per frame, the surest (two hands' worth; evaluate.py MAX_FREE): a busy
 *  scene (lights, a pattern) does not slow the page down. */
const MAX_FREE = 10;
/**
 * The nail check's probability that a found nail is a nail at the end of a finger (evaluate.py CHECK_SURE; js/nail-model.js
 * loadNailCheck): Christmas lights, an eye or a logo can make both the finder and NailNet sure, but have no finger
 * around them. Without the check, no found nail is painted.
 */
const CHECK_SURE = 0.9;
/** Frames between the finder's looks on the camera (each at one of its scales): with no hand in MediaPipe's view, and with
 *  one. */
const FIND_EVERY = { none: 2, hand: 6 };
/** ms a found nail lives on after the finder last saw it. */
const FOUND_HOLD = 700;
/** A nail's length in the finder's pixels beyond which a region is not one, and the least pixels (finder.py). */
const FOUND_LENGTH = [9, 80];
const FOUND_AREA = 30;

/** The frame scaled for the finder: its short side `side` pixels (its long side at most 2.5 × that), padded with black to
 *  sides divisible by 16 (ml/nails/finder.py padded). */
function finderCanvas(target, source, side) {
  const sw0 = source.videoWidth || source.naturalWidth || source.width;
  const sh0 = source.videoHeight || source.naturalHeight || source.height;
  const k = Math.min(side / Math.min(sw0, sh0), (2.5 * side) / Math.max(sw0, sh0));
  const sw = Math.max(1, Math.round(sw0 * k));
  const sh = Math.max(1, Math.round(sh0 * k));
  target.width = Math.ceil(sw / 16) * 16;
  target.height = Math.ceil(sh / 16) * 16;
  const g = target.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, target.width, target.height);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(source, 0, 0, sw0, sh0, 0, 0, sw, sh);
  return { canvas: target, k, sw, sh };
}

/** The convex hull (monotone chain) of [x, y] points. */
function hullOf(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let k = pts.length - 1; k >= 0; k--) {
    const p = pts[k];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** A polygon's middle, the angle of its long axis, and its length and width along those axes (common.py nail_frame). */
function frameOf(poly) {
  let a = 0, m10 = 0, m01 = 0, m20 = 0, m02 = 0, m11 = 0;
  poly.forEach(([x1, y1], i) => {
    const [x2, y2] = poly[(i + 1) % poly.length];
    const c = x1 * y2 - x2 * y1;
    a += c;
    m10 += (x1 + x2) * c;
    m01 += (y1 + y2) * c;
    m20 += (x1 * x1 + x1 * x2 + x2 * x2) * c;
    m02 += (y1 * y1 + y1 * y2 + y2 * y2) * c;
    m11 += (x1 * y2 + 2 * x1 * y1 + 2 * x2 * y2 + x2 * y1) * c;
  });
  a /= 2;
  let cx, cy, angle;
  if (Math.abs(a) < 1e-6) {
    cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    angle = 0;
  } else {
    cx = m10 / (6 * a);
    cy = m01 / (6 * a);
    const mu20 = m20 / (12 * a) - cx * cx;
    const mu02 = m02 / (12 * a) - cy * cy;
    const mu11 = m11 / (24 * a) - cx * cy;
    angle = 0.5 * Math.atan2(2 * mu11, mu20 - mu02);
  }
  let [lo, hi, lo2, hi2] = [Infinity, -Infinity, Infinity, -Infinity];
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  for (const [x, y] of poly) {
    const along = (x - cx) * ux + (y - cy) * uy;
    const across = -(x - cx) * uy + (y - cy) * ux;
    lo = Math.min(lo, along);
    hi = Math.max(hi, along);
    lo2 = Math.min(lo2, across);
    hi2 = Math.max(hi2, across);
  }
  let length = hi - lo;
  let width = hi2 - lo2;
  if (width > length) {
    angle += Math.PI / 2;
    [length, width] = [width, length];
  }
  return { cx, cy, angle, length, width };
}

/**
 * The nails in one answer of the finder, in the frame's pixels (finder.py nails_in): each region above 0.5 of a nail's
 * size; its middle, its angle (from the cuticle to the free edge where the finder knows the direction: `pointed`), its
 * length and width, and the finder's mean probability over it (`sure`).
 */
function nailsFound({ prob, dir, width: w, height: h }, k, sw, sh) {
  const label = new Int32Array(w * h).fill(-1);
  const out = [];
  const stack = [];
  for (let start = 0; start < w * h; start++) {
    if (prob[start] <= 0.5 || label[start] !== -1 || start % w >= sw || start / w >= sh) continue;
    const pixels = [];
    stack.push(start);
    label[start] = start;
    while (stack.length) {
      const i = stack.pop();
      pixels.push(i);
      const x = i % w;
      const y = (i / w) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < sw - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < sh - 1 ? i + w : -1]) {
        if (j >= 0 && label[j] === -1 && prob[j] > 0.5) {
          label[j] = start;
          stack.push(j);
        }
      }
    }
    if (pixels.length < FOUND_AREA) continue;
    let sure = 0, dx = 0, dy = 0;
    const pts = [];
    for (const i of pixels) {
      sure += prob[i];
      const vx = dir[i * 2];
      const vy = dir[i * 2 + 1];
      const n = Math.hypot(vx, vy) + 1e-6;
      dx += vx / n;
      dy += vy / n;
      pts.push([i % w, (i / w) | 0]);
    }
    const f = frameOf(hullOf(pts));
    if (f.length < FOUND_LENGTH[0] || f.length > FOUND_LENGTH[1] || f.width < 4) continue;
    dx /= pixels.length;
    dy /= pixels.length;
    const pointed = Math.hypot(dx, dy) > 0.5;
    let angle = f.angle;
    if (pointed && dx * Math.cos(angle) + dy * Math.sin(angle) < 0) angle += Math.PI;
    out.push({ x: f.cx / k, y: f.cy / k, angle, length: f.length / k, width: f.width / k, sure: sure / pixels.length, pointed });
  }
  return out;
}

/** Nails found at several scales, counted once: the surer where two lie within half a length (finder.py find). */
function onceEach(found) {
  found.sort((a, b) => b.sure - a.sure);
  const kept = [];
  for (const n of found) if (kept.every((m) => Math.hypot(n.x - m.x, n.y - m.y) > 0.5 * Math.max(n.length, m.length))) kept.push(n);
  return kept;
}

const sampleCanvas = canvasOf(LAYER);
const readable = (canvas) => canvas.getContext('2d', { willReadFrequently: true });
const LINEAR = Float32Array.from({ length: 256 }, (_, v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const SRGB = Uint8Array.from({ length: 4097 }, (_, i) => {
  const l = i / 4096;
  return Math.round((l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055) * 255);
});
const srgb = (l) => SRGB[Math.round(Math.min(Math.max(l, 0), 1) * 4096)];
const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a || 1), 0), 1);
  return t * t * (3 - 2 * t);
};
/** How strongly each finish shows the nail's glints: a milky gel has the same glossy top coat as a coloured one. */
const SHINE = { gloss: 0.9, chrome: 1, milky: 0.85, shimmer: 0.8 };
/**
 * The largest a nail's layer gets. It is painted at the frame's own scale (never below LAYER): a photo up to 512
 * pixels, the camera, every frame, up to 256 (a 720p frame's nail is seldom larger). Until 23 December 2026 every nail
 * was painted at 192 and stretched, which blurred a close-up's edge.
 */
const LAYER_MOST = { photo: 512, camera: 256 };

/** Room on the shared canvases for an n × n layer (they only grow). */
function roomFor(n) {
  for (const c of [shapeCanvas, layerCanvas, sampleCanvas]) if (c.width < n) c.width = c.height = n;
}

/** What each nail on the camera wears (bareNail's answer), by the nail's key, and how many more paints it holds. */
const worn = new Map();

/** Each pixel's saturation (0–1) of a box's RGBA bytes, into scratch. */
function satOf(U, N) {
  const sat = buf('tip-sat', N);
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    const hi = Math.max(U[o], U[o + 1], U[o + 2]);
    sat[i] = hi ? (hi - Math.min(U[o], U[o + 1], U[o + 2])) / hi : 0;
  }
  return sat;
}

/** Scratch arrays the painting reuses (the camera paints every nail every frame): one per name, grown, never shrunk. */
const scratch = new Map();
function buf(name, n, Type = Float32Array) {
  let b = scratch.get(name);
  if (!b || b.length < n) {
    b = new Type(Math.max(n, 4096));
    scratch.set(name, b);
  }
  return b.subarray(0, n);
}

/**
 * One nail painted on its own outline, in the real nail's light. NailNet's answer (CROP × CROP probabilities, the nail
 * pointing up) becomes a clean shape (nailShape), rounded and drawn at the frame's own scale, its edge as soft for the
 * nail's size as a photo's; on a bare nail its white free edge is added where NailNet stopped short of it (freeEdge).
 * The colour and design are painted in the nail's frame and lit pixel by pixel like a coat on that nail would be:
 * - the light falling on the nail, apart from what the nail itself is: a smooth surface fitted to its brightness
 *   (fitLight), without its glints, the white free edge, the half-moon, ridges, cracks, old polish or glitter, which an
 *   opaque coat hides; a milky (sheer) coat lets a little of them through;
 * - the curve: a coat turns away from the light towards both sides, and dips at the cuticle;
 * - reflections, by what the nail wears (bareNail): on one even colour of polish the photo's reflections are a gloss
 *   coat's own and go over as they are, broad and small, near the edge too (not glitter's tiny sparks); on nail art
 *   none; on anything else (a bare nail, a nude polish) only a small, true glint on the middle part, as one clean
 *   patch (glintPatches), since a bare nail's pale spots, ridges and white free edge are no reflections; where a nail
 *   shows little light, a soft streak of the room's light (from above) on the side towards it;
 * - the camera's own grain, so the coat is as noisy as the photo around it;
 * - the room's tint, and a hairline of bare nail at the cuticle, as a real coat leaves.
 * A chosen shape longer than the real nail (almond, oval) adds its outline beyond the free edge. Until 22 December 2026
 * the coat was a flat colour with drawn-on shine (the user: "çok yapay duruyor"); until 23 December it took half of the
 * nail's brightness pixel by pixel, which carried the old nail's pattern into the coat (cracks, glitter, nail art, the
 * white free edge as a glint) and left the free edge bare. In blind pairs against that version (fresh judges who did
 * not know which was which) a first rework lost, 22 to 11, as too matte, too sharp and with dark rims; this one is the
 * rework after their notes. Returns false when the answer holds no nail of a believable size, so the caller draws the
 * nail from the points instead.
 */
function paintMasked(ctx, nail, look, light, shape, roi, source, tint = [1, 1, 1], most = LAYER, reuse = false) {
  if (!shape || !believable(nail, shape, roi)) return false;
  const size = Math.min(most, Math.max(LAYER, Math.ceil(roi.side / 8) * 8));
  roomFor(size);
  const k = size / roi.side; // frame pixels → layer pixels
  const f = size / CROP; // crop pixels → layer pixels

  const cx = ((shape.left + shape.right) / 2) * f;
  const base = shape.bottom * f;
  const realL = Math.max(base - shape.top * f, 1);
  let L = realL;
  const W = (shape.right - shape.left) * f;

  // The mask at the layer's size; a longer chosen shape reaches past the real nail.
  const s = readable(shapeCanvas);
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(0, 0, size, size);
  // The hull with its corners rounded: cut twice (Chaikin), then through the middle of each edge, curving past each
  // corner, so a close-up shows no polygon.
  let pts = shape.hull.map(([x, y]) => [x * f, y * f]);
  for (let pass = 0; pass < 2 && pts.length >= 3; pass++) {
    pts = pts.flatMap((p, i) => {
      const q = pts[(i + 1) % pts.length];
      return [[0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]], [0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1]]];
    });
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const first = mid(pts[pts.length - 1], pts[0]);
  s.beginPath();
  s.moveTo(first[0], first[1]);
  pts.forEach((p, i) => {
    const m = mid(p, pts[(i + 1) % pts.length]);
    s.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  });
  s.closePath();
  s.fillStyle = '#fff';
  s.fill();
  const want = nail.length * k;
  const longer = (shapeOf(look.shape) === 'almond' || shapeOf(look.shape) === 'oval') && want > L;
  // Only the nail's own box of the layer is read, lit and written (a fifth of it): the camera does this every frame.
  const pad = Math.max(6, Math.round(size / 24)); // room round the nail: its softened edge and the skin beside it
  const bx = Math.max(0, Math.floor(Math.min(shape.left * f, cx - W / 2) - pad));
  const by = Math.max(0, Math.floor(Math.min(shape.top * f, longer ? base - want : base) - pad));
  const bw = Math.min(size, Math.ceil(Math.max(shape.right * f, cx + W / 2) + pad)) - bx;
  const bh = Math.min(size, Math.ceil(base + pad)) - by;
  if (bw < 4 || bh < 4) return false;
  const N = bw * bh;
  const soft = Math.max(1, Math.round(size / 96)); // the edge as soft, for the nail's size, as the photo's own
  const real = softAlpha(s.getImageData(bx, by, bw, bh).data, bw, bh, soft, 'real'); // NailNet's nail
  let extra = null; // the chosen shape beyond the real nail
  if (longer) {
    s.save();
    s.translate(cx, base);
    s.rotate(-Math.PI / 2);
    outline(s, want, W, look.shape);
    s.fillStyle = '#fff';
    s.fill();
    s.restore();
    L = want;
    const full = softAlpha(s.getImageData(bx, by, bw, bh).data, bw, bh, soft, 'full');
    extra = buf('extra', N);
    for (let i = 0; i < N; i++) extra[i] = Math.max(0, full[i] - real[i]);
  }

  // The colour and design, in the nail's frame: x from the cuticle (bottom) up to the free edge (top).
  const colour = rgbOf(look.shade?.hex);
  const finish = look.shade?.finish ?? 'gloss';
  const design = look.art === 'mixed' ? MIXED[nail.finger] : look.art;
  const r = Math.max(W / 2, 1);
  const g = readable(layerCanvas);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, size, size);
  g.save();
  g.translate(cx, base);
  g.rotate(-Math.PI / 2);
  const coat = coatStyle(g, L, r, colour, finish, design);
  g.fillStyle = coat.fill;
  // Two coats of gel cover the nail; only a milky (sheer) shade and the French base let it show.
  g.globalAlpha = finish === 'milky' || design === 'french' ? coat.alpha : 1;
  g.fillRect(-r, -r * 1.6, L + r * 2, r * 3.2);
  g.globalAlpha = 1;
  decorate(g, L, r, colour, finish, design, nail.finger, true);
  g.restore();
  const layer = g.getImageData(bx, by, bw, bh);
  const P = layer.data;

  // The real nail under it, in the same frame.
  const u = readable(sampleCanvas);
  u.setTransform(1, 0, 0, 1, 0, 0);
  u.clearRect(0, 0, size, size);
  u.translate(size / 2, size / 2);
  u.scale(k, k);
  u.rotate(-(roi.angle + Math.PI / 2));
  u.translate(-roi.cx, -roi.cy);
  // Only the part of the frame around the nail (the square turned any way fits in a box 1.42 × its side).
  const sw = source.videoWidth || source.naturalWidth || source.width;
  const sh = source.videoHeight || source.naturalHeight || source.height;
  const half = roi.side * 0.72;
  const sx = Math.max(0, Math.floor(roi.cx - half));
  const sy = Math.max(0, Math.floor(roi.cy - half));
  const sx2 = Math.min(sw, Math.ceil(roi.cx + half));
  const sy2 = Math.min(sh, Math.ceil(roi.cy + half));
  if (sx2 - sx < 2 || sy2 - sy < 2) return false;
  u.drawImage(source, sx, sy, sx2 - sx, sy2 - sy, sx, sy, sx2 - sx, sy2 - sy);
  const U = u.getImageData(bx, by, bw, bh).data;

  // Its brightness in linear light (and, for the edge on a photo, its square root, nearer to how an edge is seen).
  const Y = buf('Y', N);
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    Y[i] = 0.2126 * LINEAR[U[o]] + 0.7152 * LINEAR[U[o + 1]] + 0.0722 * LINEAR[U[o + 2]];
  }
  // Is the nail bare (its colour near the skin's, and even) or does it wear polish, nail art or glitter? On a bare nail
  // the white free edge past NailNet's outline joins the nail.
  // What it wears changes slowly: on the camera it is worked out anew every fourth paint of the same nail (`reuse`).
  const known = reuse && nail.key !== undefined ? worn.get(nail.key) : null;
  let kind;
  if (known && known.left > 0) {
    known.left -= 1;
    kind = known.kind ? { ...known.kind, sat: known.kind.sat ? satOf(U, N) : undefined } : null;
  } else {
    kind = bareNail(Y, U, real, extra, bx, by, bw, bh, base, cx, Math.max(W / 2, 1));
    if (reuse && nail.key !== undefined) {
      if (worn.size > 200) worn.clear(); // nails come and go; the store stays small
      worn.set(nail.key, { kind: kind && { ...kind, sat: kind.sat ? true : undefined }, left: 3 });
    }
  }
  const polish = !!kind?.polish;
  const bare = kind && !polish ? kind : null;
  const tip = bare ? freeEdge(Y, real, bw, bh, realL, W, bare) : null;
  if (tip) for (let i = 0; i < N; i++) real[i] = Math.max(real[i], tip[i]);
  const edge = real;

  // The light on the nail (fitLight), as a value per pixel; past the real nail's free edge it holds still.
  const fit = fitLight(Y, real, bx, by, bw, bh, base, realL, cx, r);
  const S = buf('S', N);
  let count = 0;
  if (fit.c) {
    const [c0, c1, c2, c3, c4] = fit.c;
    for (let yy = 0, i = 0; yy < bh; yy++) {
      const uu = Math.min(Math.max((base - (by + yy)) / realL, 0), 0.75);
      const rowA = c0 + c1 * uu;
      const rowB = c2 + c4 * uu;
      for (let xx = 0; xx < bw; xx++, i++) {
        const vv = Math.min(Math.max((bx + xx - cx) / r, -1.1), 1.1);
        S[i] = Math.min(Math.max(rowA + rowB * vv + c3 * vv * vv, fit.lo), fit.hi);
        if (real[i] > 0.8) count += 1;
      }
    }
  } else {
    const flat = fit.at(0, 0);
    for (let i = 0; i < N; i++) {
      S[i] = flat;
      if (real[i] > 0.8) count += 1;
    }
  }
  const middle = Math.max(fit.at(0.45, 0), 1e-4);
  const shine = SHINE[finish] ?? 0.85;
  const milky = finish === 'milky';
  // How far each pixel stands out from the light: a glint is far brighter; at the free edge, far brighter still, since
  // the white free edge itself is about 1.3 to 1.8 × the light and is no glint, and so at the cuticle.
  const glow = buf('glow', N);
  // On anything but polish, a glint is among the brightest twentieth of the nail against its light (the 95th
  // percentile of how far it stands out): a few small crisp spots, where the light catches the nail.
  let top20 = 1.45;
  if (!polish) {
    const hist = buf('glint-hist', 256, Uint32Array).fill(0);
    let n = 0;
    for (let i = 0; i < N; i++) {
      if (real[i] <= 0.8) continue;
      hist[Math.min(255, Math.floor((Y[i] / Math.max(S[i], 1e-4)) * 64))] += 1;
      n += 1;
    }
    for (let b = 255, seen = 0; b >= 0 && n; b--) {
      seen += hist[b];
      if (seen >= n * 0.05) {
        top20 = Math.max(1.45, b / 64);
        break;
      }
    }
  }
  for (let yy = 0, i = 0; yy < bh; yy++) {
    const along = (base - (by + yy)) / realL;
    // On clearly coloured polish the photo's glints are a gloss coat's own, near its edge too. On anything else (a bare
    // nail, a nude polish, what cannot be told) only a true glint, far brighter, on the middle part: a bare nail's pale
    // spots, ridges, white free edge and the cuticle's shine are no reflections a gel coat would show.
    const middlePart = polish ? 1 : smooth(0.08, 0.14, along);
    for (let xx = 0; xx < bw; xx++, i++) {
      glow[i] = real[i] > 0.5 ? smooth(polish ? 1.35 : top20, polish ? 2.0 : top20 + 0.35, Y[i] / Math.max(S[i], 1e-4)) * middlePart : 0;
    }
  }
  const inner = boxMean(real, bw, bh, Math.max(1, Math.round(realL * (polish ? 0.012 : 0.025))), 'inner');
  // A glint is one patch of light, or a few (a flash and a lamp, a window's panes); glitter, rhinestones and specks of
  // old polish light up many, which an opaque coat hides. A gel top coat is also smoother than a bare nail: a lamp's
  // light on it is one clean patch where the bare nail shows broken specks along its ridges, so the specks are merged
  // first (a small blur), except on glitter.
  let spots = glow;
  let kept = glintPatches(glow, inner, bw, bh, count, polish ? 1 : 0.06);
  // Plain polish: one hue all over, or nearly so with few lit spots (nail art has many hues or many bright details).
  const plain = polish && (kind.oneHue > 0.975 || (kind.oneHue > 0.9 && kept.patches < 6));
  if (plain) {
    // One even colour of polish: its reflections are a gloss coat's own, broad and small, and go onto the new coat as
    // they are; only glitter's many small sparks (each under 1 % of the nail) stay behind with the old coat.
    for (let i = 0; i < N; i++) glow[i] = real[i] > 0.5 ? smooth(1.3, 1.9, Y[i] / Math.max(S[i], 1e-4)) : 0;
    kept = glintPatches(glow, inner, bw, bh, count, 1, kept.patches >= 8 ? 0.01 : 0, 99);
  } else if (polish || kept.patches >= 6) {
    // nail art, glitter, stones: lit spots that are the old nail, not reflections
    kept = { mask: null, patches: kept.patches };
  } else if (kept.patches && polish) {
    const merged = boxMean(glow, bw, bh, Math.max(1, Math.round(realL * 0.02)), 'merged');
    for (let i = 0; i < N; i++) merged[i] = Math.max(glow[i], smooth(0.12, 0.35, merged[i]));
    spots = merged;
    kept = glintPatches(merged, inner, bw, bh, count, polish ? 1 : 0.06);
  }
  // A gel coat is a mirror: even where the bare nail showed little of the light, it shows the room's brightest part as
  // a soft streak along the nail, on the side the light comes from (and on both coats of a photo the same side). Where
  // the nail's own glints already show it, the streak is faint.
  let litShare = 0;
  if (kept.mask) for (let i = 0; i < N; i++) litShare += kept.mask[i] * spots[i];
  litShare /= Math.max(count, 1);
  const sheenAmp = litShare < 0.002 ? shine * 0.12 : 0;
  // Where on the nail the room's light shows: a room is lit from above, so the streak lies on the nail's side towards
  // the top of the picture and nearer its free edge when it points up (the frame's up in the nail's frame: across it
  // −cos, along it −sin of its angle). Every nail of a hand then shows it the same way round.
  const sheenAt = 0.42 * -Math.cos(roi.angle);
  const sheenU = 0.5 + 0.2 * -Math.sin(roi.angle);

  // The photo's grain: its finest detail, against its own blur, as large as the skin around the nail shows it (the
  // median of the skin's, from a histogram).
  const near = boxMean(Y, bw, bh, 1, 'grain');
  const fine = buf('fine', N);
  const hist = buf('grain-hist', 256, Uint32Array).fill(0);
  let skin = 0;
  for (let i = 0; i < N; i++) {
    const v = (Y[i] - near[i]) / Math.max(near[i], 1e-4);
    fine[i] = v;
    if (real[i] < 0.02 && edge[i] < 0.05 && (!extra || extra[i] < 0.02)) {
      hist[Math.min(255, Math.floor(Math.abs(v) * 2560))] += 1;
      skin += 1;
    }
  }
  let grain = 0;
  for (let b = 0, seen = 0; skin > 30 && b < 256; b++) {
    seen += hist[b];
    if (seen >= skin / 2) {
      grain = Math.min(((b + 0.5) / 2560) * 1.4826 * 2.5, 0.08);
      break;
    }
  }

  const cuticle = realL * 0.04;
  const level = light * 0.94;
  const mask = kept.mask;
  for (let yy = 0, i = 0; yy < bh; yy++) {
    const y = by + yy;
    const uu = (base - y) / realL;
    // The coat stops a hair short of the cuticle, and dips there with the nail.
    const atCuticle = smooth(base, base - cuticle, y);
    const dip = 1 - 0.12 * (1 - smooth(0, 0.2, uu));
    const band = sheenAmp ? smooth(sheenU - 0.36, sheenU - 0.14, uu) * (1 - smooth(sheenU + 0.14, sheenU + 0.36, uu)) * smooth(0.08, 0.2, uu) * (1 - smooth(0.82, 0.95, uu)) : 0;
    for (let xx = 0; xx < bw; xx++, i++) {
      const o = i * 4;
      const a = extra ? Math.min(1, edge[i] + extra[i]) : edge[i];
      if (a < 0.02 || P[o + 3] === 0) {
        P[o + 3] = 0;
        continue;
      }
      const vv = (bx + xx - cx) / r;
      const cover = smooth(0.42, 0.92, a) * atCuticle;
      const onNail = real[i] > 0.15 || edge[i] > 0.5;
      // The light on the coat: the fitted light against its middle, a little stronger (≈ q^1.1: an opaque coat shows
      // the light more than a translucent nail), the curve towards both sides (≈ across^2.2), deeper where the coat
      // thickens at its edge.
      const q = S[i] / middle;
      const qm = q - 1;
      let lit = level * Math.min(Math.max(q * (1 + 0.1 * qm - 0.045 * qm * qm), 0.45), 1.3);
      const across = Math.min(Math.abs(vv), 1);
      lit *= (1 - 0.22 * across * across * (0.82 + 0.18 * across)) * dip * (1 - (1 - smooth(0.45, 0.95, a)) * 0.06);
      const glint = mask ? smooth(0.06, 0.5, spots[i]) * mask[i] * smooth(0.75, 0.97, inner[i]) * shine : 0;
      const off = (vv - sheenAt) / 0.15;
      const sheen = band && off < 3 && off > -3 ? sheenAmp * band * Math.exp(-off * off) : 0;
      const noise = onNail && grain ? Math.min(Math.max(fine[i], -grain), grain) : 0;
      // A milky coat is sheer: a little of the nail's own pattern (its white free edge) shows through.
      const through = milky && onNail ? Math.min(Math.max(Y[i] / Math.max(S[i], 1e-4) - 1, -0.3), 0.5) * (bare ? 0.4 : 0.15) * (1 - glint) : 0;
      const top = glint ? Math.max(LINEAR[U[o]], LINEAR[U[o + 1]], LINEAR[U[o + 2]], 1e-4) : 1;
      const gain = lit * (1 + through) * (1 + noise);
      for (let c = 0; c < 3; c++) {
        let v = LINEAR[P[o + c]] * gain * tint[c];
        if (sheen) v += (1 - v) * sheen;
        if (glint) v += (0.62 + (0.38 * LINEAR[U[o + c]]) / top - v) * glint;
        P[o + c] = srgb(v);
      }
      P[o + 3] = Math.round(P[o + 3] * cover);
    }
  }
  g.clearRect(0, 0, size, size);
  g.putImageData(layer, bx, by);

  ctx.save();
  ctx.translate(roi.cx, roi.cy);
  ctx.rotate(roi.angle + Math.PI / 2);
  ctx.scale(1 / k, 1 / k);
  ctx.drawImage(layerCanvas, 0, 0, size, size, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}

/**
 * The patches of light on a nail a coat keeps as its glints: of the connected patches where `glow` is over 0.3 on the
 * inner nail, the three largest (`keepN`), if at least 0.1 % of the nail (with six or more, glitter, the two largest
 * if at least 1.5 %; or `least`) and at most `most` of it. Returns { mask: 0–1 values with a soft edge, or null when none is kept, patches: how many there were }.
 */
function glintPatches(glow, inner, w, h, area, most = 1, least = 0, keepN = 0) {
  const N = w * h;
  const label = buf('patch-label', N, Int32Array).fill(0);
  const sizes = [0];
  const stack = [];
  for (let s = 0; s < N; s++) {
    if (label[s] || glow[s] <= 0.3 || inner[s] <= 0.75) continue;
    const id = sizes.length;
    let size = 0;
    label[s] = id;
    stack.push(s);
    while (stack.length) {
      const i = stack.pop();
      size += 1;
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const j = ny * w + nx;
          if (!label[j] && glow[j] > 0.3 && inner[j] > 0.75) {
            label[j] = id;
            stack.push(j);
          }
        }
      }
    }
    sizes.push(size);
  }
  const blobs = sizes.length - 1;
  if (!blobs) return { mask: null, patches: 0 };
  const smallest = area * (least || (blobs >= 6 ? 0.015 : 0.001));
  const order = sizes.map((size, id) => [size, id]).slice(1).sort((a, b) => b[0] - a[0]);
  const keep = new Uint8Array(sizes.length);
  let any = false;
  for (const [size, id] of order.slice(0, keepN || (blobs >= 6 ? 2 : 3))) {
    if (size >= smallest && size <= area * most) {
      keep[id] = 1;
      any = true;
    }
  }
  if (!any) return { mask: null, patches: blobs };
  const out = buf('patch-keep', N);
  for (let i = 0; i < N; i++) out[i] = keep[label[i]];
  return { mask: boxMean(out, w, h, Math.max(1, Math.round(Math.sqrt(area) / 40)), 'patch-mask'), patches: blobs };
}

/**
 * Whether a nail is bare, from the photo in the nail's own box: its chromaticity near that of the finger's skin just
 * below the cuticle, and its brightness not too uneven (polish, nail art and glitter are not). Returns the skin's and the nail bed's brightness and how
 * coloured they are (with `sat`, each pixel's); { polish: true, oneHue } for a colour far from the skin's (clearly
 * coloured polish; oneHue near 1 when it is one hue all over); null when it cannot tell (a nude polish, too little
 * skin below the cuticle).
 */
function bareNail(Y, U, real, extra, bx, by, bw, bh, base, cx, r) {
  const N = bw * bh;
  const sat = satOf(U, N);
  // The skin: the finger just below the cuticle (in the nail's frame, under it), which is skin whatever lies beside
  // the finger; where too little of it is in view, all round the nail.
  let below = 0;
  for (let yy = 0; yy < bh; yy++) {
    if (by + yy <= base + 1) continue;
    for (let xx = 0; xx < bw; xx++) if (Math.abs(bx + xx - cx) < r * 0.9 && real[yy * bw + xx] < 0.02) below += 1;
  }
  const isSkin = (i) => {
    if (real[i] >= 0.02 || (extra && extra[i] >= 0.02)) return false;
    if (below < 30) return true;
    const yy = Math.floor(i / bw);
    return by + yy > base + 1 && Math.abs(bx + (i - yy * bw) - cx) < r * 0.9;
  };
  const acc = { skinY: 0, skinS: 0, skinR: 0, skinG: 0, skin: 0, nailY: 0, nailY2: 0, nailS: 0, nailR: 0, nailG: 0, nail: 0, hueX: 0, hueY: 0, hueW: 0, col: 0 };
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    const sum = U[o] + U[o + 1] + U[o + 2] || 1;
    if (isSkin(i)) {
      acc.skinY += Y[i];
      acc.skinS += sat[i];
      acc.skinR += U[o] / sum;
      acc.skinG += U[o + 1] / sum;
      acc.skin += 1;
    } else if (real[i] > 0.95) {
      acc.nailY += Y[i];
      acc.nailY2 += Y[i] * Y[i];
      acc.nailS += sat[i];
      acc.nailR += U[o] / sum;
      acc.nailG += U[o + 1] / sum;
      acc.nail += 1;
    }
  }
  if (acc.skin < 20 || acc.nail < 30) return null;
  const nailY = acc.nailY / acc.nail;
  const cv = Math.sqrt(Math.max(acc.nailY2 / acc.nail - nailY * nailY, 0)) / Math.max(nailY, 1e-4);
  const dr = Math.abs(acc.nailR / acc.nail - acc.skinR / acc.skin);
  const dg = Math.abs(acc.nailG / acc.nail - acc.skinG / acc.skin);
  // clearly coloured polish: a colour far from the skin's (a nude polish or a bare nail is not); plain when it is one
  // hue all over, nail art when its hues differ
  if (dr > 0.06 || dg > 0.05) {
    // One hue all over, whatever its shading: plain; nail art has many. Its hue where it is a colour and not lit up (a
    // glint, a reflection of the skin, deep shadow are greyer or take other colours whatever the polish): the
    // direction of its chromaticity from grey, as unit vectors weighed by how coloured each pixel is, nearly all one way.
    for (let i = 0; i < N; i++) {
      if (real[i] <= 0.95 || sat[i] <= 0.12 || Y[i] <= 0.004 || Y[i] > nailY * 1.3) continue;
      const o = i * 4;
      const sum = U[o] + U[o + 1] + U[o + 2] || 1;
      const dx = U[o] / sum - 1 / 3;
      const dy = U[o + 1] / sum - 1 / 3;
      const len = Math.hypot(dx, dy) || 1;
      acc.hueX += (dx / len) * sat[i];
      acc.hueY += (dy / len) * sat[i];
      acc.hueW += sat[i];
      acc.col += 1;
    }
    const oneHue = Math.hypot(acc.hueX, acc.hueY) / Math.max(acc.hueW, 1e-6);
    return { polish: true, oneHue: acc.col > acc.nail * 0.4 ? oneHue : 0 };
  }
  // a bare nail (or a nude polish, which is treated alike): on the test photos and the user's frames a bare nail
  // stays within 0.05 and 0.035 of its finger's skin; its white free edge and half-moon make it uneven
  if (dr > 0.05 || dg > 0.035 || cv > 0.75) return null;
  return { skinY: acc.skinY / acc.skin, skinS: acc.skinS / acc.skin, nailY, bedS: acc.nailS / acc.nail, sat };
}

/**
 * The white free edge past NailNet's outline. NailNet often stops where the pink of a bare nail meets its white free
 * edge, a sharp line in the photo, and the coat then leaves the free edge bare (on the phone set, 21 of 74 painted nails
 * showed a rim of it, 23 December 2026). From the outline's top (the free edge, in the layer's frame), each column is
 * followed outwards while the photo there stays whiter than the skin round the nail and than the nail bed (brighter,
 * less coloured), for at most a third of the nail's length; a run that goes that far in a fifth of the columns is a
 * white background rather than a free edge, and then nothing is added. Only on a bare nail (bareNail, whose numbers it
 * takes): polish, nail art and long false nails are outlined whole. Returns the added part (0–1) or null.
 */
function freeEdge(Y, real, bw, bh, L, W, { skinY, skinS, nailY, bedS, sat }) {
  const most = Math.max(2, Math.round(L / 3));
  const runs = buf('tip-runs', bw, Int32Array).fill(-1);
  const tops = buf('tip-tops', bw, Int32Array).fill(-1);
  const brighter = Math.max(skinY * 1.06, nailY);
  const paler = Math.min(skinS, bedS) * 0.85;
  for (let xx = 0; xx < bw; xx++) {
    let top = -1;
    for (let yy = 0; yy < bh; yy++) {
      if (real[yy * bw + xx] >= 0.5) {
        top = yy;
        break;
      }
    }
    if (top < 1) continue;
    let run = 0;
    let ended = false;
    for (let yy = top - 1; yy >= 0 && run < most; yy--) {
      const i = yy * bw + xx;
      if (Y[i] < brighter || sat[i] > paler) {
        ended = true;
        break;
      }
      run += 1;
    }
    tops[xx] = top;
    // a run still white where the box ends has no free edge in view: as far as a white background
    runs[xx] = ended ? run : most;
  }
  const cols = [];
  for (let xx = 0; xx < bw; xx++) if (runs[xx] >= 0) cols.push(xx);
  if (cols.length < 4) return null;
  const far = cols.filter((xx) => runs[xx] >= most).length;
  if (far > cols.length * 0.2) return null; // a white background, not a free edge
  // The free edge's outer line is a smooth curve: where each column's run ends (its top minus the run, steadied by a
  // median over a tenth of the nail's width each way), fitted with a quadratic across the columns.
  const half = Math.max(1, Math.round(W * 0.1));
  const window = [];
  const A = new Float64Array(9);
  const rhs = new Float64Array(3);
  const mid = (cols[0] + cols[cols.length - 1]) / 2;
  const span = Math.max(1, (cols[cols.length - 1] - cols[0]) / 2);
  for (const xx of cols) {
    window.length = 0;
    for (let d = -half; d <= half; d++) if (runs[xx + d] >= 0) window.push(tops[xx + d] - runs[xx + d]);
    window.sort((a, b) => a - b);
    const end = window[window.length >> 1];
    const z = (xx - mid) / span;
    const phi = [1, z, z * z];
    for (let p = 0; p < 3; p++) {
      rhs[p] += phi[p] * end;
      for (let q = 0; q < 3; q++) A[p * 3 + q] += phi[p] * phi[q];
    }
  }
  for (let p = 0; p < 3; p++) A[p * 3 + p] += 1e-6;
  const c = solve(A, rhs, 3);
  if (!c) return null;
  const added = buf('tip-added', bw * bh).fill(0);
  let any = 0;
  for (const xx of cols) {
    const z = (xx - mid) / span;
    const end = Math.round(Math.min(Math.max(c[0] + c[1] * z + c[2] * z * z, tops[xx] - most), tops[xx]));
    for (let yy = Math.max(0, end); yy < tops[xx]; yy++) {
      added[yy * bw + xx] = 1;
      any += 1;
    }
  }
  if (any < 4) return null;
  return boxMean(added, bw, bh, Math.max(1, Math.round(W / 40)), 'tip');
}

/**
 * The light falling on a nail, apart from what the nail itself is: a smooth surface over its brightness Y (1, u, v,
 * v², uv, with u from the cuticle (0) to the free edge (1) and v across, −1 to 1: a slope along the nail and the curve
 * across it), fitted on the inner nail with the glints, the white free edge and the half-moon at the cuticle weighed
 * little, then fitted twice more without what still stands out (cracks, old polish, glitter; Tukey's weights on the
 * relative difference). A large nail is sampled at every other pixel each way. Returns { c, at(u, v) }; c is null (a
 * flat light) on too little nail.
 */
function fitLight(Y, inside, bx, by, bw, bh, base, L, cx, r) {
  const N = bw * bh;
  const hist = buf('fit-hist', 512, Uint32Array).fill(0);
  let count = 0;
  for (let i = 0; i < N; i++) {
    if (inside[i] > 0.95) {
      hist[Math.min(511, Math.floor(Math.sqrt(Y[i]) * 512))] += 1;
      count += 1;
    }
  }
  let median = 0.2;
  for (let b = 0, seen = 0; b < 512 && count; b++) {
    seen += hist[b];
    if (seen >= count / 2) {
      median = Math.max(((b + 0.5) / 512) ** 2, 0.004);
      break;
    }
  }
  const flat = { c: null, at: () => median };
  if (count < 40) return flat;
  const step = N > 6000 ? 2 : 1;
  let c = null;
  const A = new Float64Array(25);
  const b = new Float64Array(5);
  const phi = new Float64Array(5);
  for (let pass = 0; pass < 3; pass++) {
    A.fill(0);
    b.fill(0);
    let total = 0;
    for (let yy = 0; yy < bh; yy += step) {
      const uu = (base - (by + yy)) / L;
      const prior = uu > 0.7 ? 0.04 : uu < 0.12 ? 0.5 : 1;
      for (let xx = 0; xx < bw; xx += step) {
        const i = yy * bw + xx;
        if (inside[i] <= 0.95 || Y[i] > 1.6 * median) continue;
        const vv = (bx + xx - cx) / r;
        let wi = prior;
        if (c) {
          const fitted = c[0] + c[1] * uu + c[2] * vv + c[3] * vv * vv + c[4] * uu * vv;
          const d = (Y[i] - fitted) / Math.max(fitted, 1e-4) / 0.3;
          if (d >= 1 || d <= -1) continue;
          const t = 1 - d * d;
          wi *= t * t;
        }
        phi[0] = 1;
        phi[1] = uu;
        phi[2] = vv;
        phi[3] = vv * vv;
        phi[4] = uu * vv;
        for (let p = 0; p < 5; p++) {
          const wp = wi * phi[p];
          b[p] += wp * Y[i];
          for (let q = p; q < 5; q++) A[p * 5 + q] += wp * phi[q];
        }
        total += wi;
      }
    }
    if (total < 20 / (step * step)) break;
    for (let p = 0; p < 5; p++) {
      for (let q = 0; q < p; q++) A[p * 5 + q] = A[q * 5 + p];
      A[p * 5 + p] += total * 1e-4; // a little ridge: a narrow nail cannot pin every term
    }
    const next = solve(A, b, 5);
    if (!next) break;
    c = next;
  }
  if (!c) return flat;
  const lo = median * 0.25;
  const hi = median * 2.5;
  return {
    c,
    lo,
    hi,
    at: (uu, vv) => Math.min(Math.max(c[0] + c[1] * uu + c[2] * vv + c[3] * vv * vv + c[4] * uu * vv, lo), hi),
  };
}

/** An n × n linear system (row-major), by elimination with partial pivoting; null when it is singular. */
function solve(A0, b0, n) {
  const A = Float64Array.from(A0);
  const b = Float64Array.from(b0);
  for (let col = 0; col < n; col++) {
    let p = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(A[row * n + col]) > Math.abs(A[p * n + col])) p = row;
    if (Math.abs(A[p * n + col]) < 1e-12) return null;
    if (p !== col) {
      for (let j = 0; j < n; j++) [A[p * n + j], A[col * n + j]] = [A[col * n + j], A[p * n + j]];
      [b[p], b[col]] = [b[col], b[p]];
    }
    for (let row = col + 1; row < n; row++) {
      const m = A[row * n + col] / A[col * n + col];
      for (let j = col; j < n; j++) A[row * n + j] -= m * A[col * n + j];
      b[row] -= m * b[col];
    }
  }
  const x = new Float64Array(n);
  for (let row = n - 1; row >= 0; row--) {
    let acc = b[row];
    for (let j = row + 1; j < n; j++) acc -= A[row * n + j] * x[j];
    x[row] = acc / A[row * n + row];
  }
  return x.every(Number.isFinite) ? x : null;
}

/** The mean over a (2r + 1) square around each pixel of a w × h array, the border repeated, into scratch `name`. */
function boxMean(src, w, h, radius, name) {
  const t = buf('box-pass', w * h);
  const out = buf(name, w * h);
  const span = radius * 2 + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let x = -radius; x <= radius; x++) acc += src[row + Math.min(Math.max(x, 0), w - 1)];
    for (let x = 0; x < w; x++) {
      t[row + x] = acc / span;
      acc += src[row + Math.min(x + radius + 1, w - 1)] - src[row + Math.max(x - radius, 0)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -radius; y <= radius; y++) acc += t[Math.min(Math.max(y, 0), h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / span;
      acc += t[Math.min(y + radius + 1, h - 1) * w + x] - t[Math.max(y - radius, 0) * w + x];
    }
  }
  return out;
}

/** A mask's alpha (RGBA bytes of a w × h box) as 0–1 values, softened by a box blur of `radius`, into scratch `name`. */
function softAlpha(rgba, w, h, radius, name) {
  const a = buf('alpha', w * h);
  for (let i = 0; i < w * h; i++) a[i] = rgba[i * 4 + 3] / 255;
  return boxMean(a, w, h, radius, name);
}

// ── The stage: camera or photo underneath, the nails on a canvas on top ──────────────────────────────────────────

/**
 * @param {HTMLElement} stage  an element with a size; the video, photo and canvas go inside (styles: css/live.css)
 * @param {{ onStatus?: (status: string) => void, points?: boolean, model?: boolean }} [options]
 *   points: draw MediaPipe's 21 points too; model: false draws every nail from the finger's points alone
 */
export function liveNails(stage, { onStatus = () => {}, points = false, model: useModel = true } = {}) {
  const video = document.createElement('video');
  video.className = 'live-video';
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  const picture = new Image();
  picture.className = 'live-photo';
  picture.alt = '';
  picture.decoding = 'async';
  const canvas = document.createElement('canvas');
  canvas.className = 'live-nails';
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(video, picture, canvas);
  const ctx = canvas.getContext('2d');
  const probe = document.createElement('canvas');
  probe.width = probe.height = 24;
  const probeCtx = probe.getContext('2d', { willReadFrequently: true });

  let look = { shade: { hex: '#C8102E', finish: 'gloss' }, shape: 'round', art: 'none' };
  let mode = null; // 'camera' or 'photo'
  let stream = null;
  let facing = 'environment';
  let frame = 0;
  let lastFrame = -1;
  let lastStamp = 0;
  let handle = 0;
  let status = '';
  let result = null;
  let light = 1;
  let tint = [1, 1, 1]; // the room's light colour (measureTint)
  const hands = new Map(); // MediaPipe's hand name → { filters, back }
  // NailNet: each nail's own outline, from a crop around it (js/nail-model.js); loaded alongside MediaPipe.
  let nailModel = null;
  let modelLoading = null;
  let busy = false; // one run of the model at a time; the frames in between use its last answer
  const masks = new Map(); // "hand:finger" → { probs, time }
  let lookAt = []; // the last frame's nails of every finger, painted or not, for NailNet
  const crops = [];
  // The nail finder: the nails it sees, followed from look to look; those no finger of MediaPipe's holds are painted too.
  let finder = null;
  let check = null;
  const checkCanvases = [];
  let finding = false;
  let seenNails = []; // { id, x, y, angle, length, width, sure, pointed, seen, last }
  let foundId = 0;
  const finderCanvases = [canvasOf(16), canvasOf(16), canvasOf(16)];
  stage.dataset.model = useModel ? 'loading' : 'off';

  function loadModel() {
    if (!useModel) return Promise.resolve(null);
    modelLoading ??= import('./nail-model.js')
      .then(({ loadNailModel, loadNailFinder, loadNailCheck }) => Promise.all([loadNailModel(), loadNailFinder(), loadNailCheck()]))
      .then(([m, f, c]) => {
        nailModel = m;
        // the finder's nails are painted only after the check: without it, the finder is not used
        finder = m && c ? f : null;
        check = finder ? c : null;
        stage.dataset.model = m ? 'on' : 'off';
        stage.dataset.finder = finder ? 'on' : 'off';
        return m;
      })
      .catch(() => {
        stage.dataset.model = 'off';
        return null;
      });
    return modelLoading;
  }

  /**
   * The finder's look at the frame; the nails it sees join those found before: the same nail (within half a length)
   * moves to where it is now and counts one look more, a new one starts at one look, and one not seen for FOUND_HOLD ms
   * is let go. On a photo it looks at every scale at once and the list is simply what it sees; on the camera each look
   * takes the next scale in turn, so one look costs a third (a nail seen at one scale only still comes back within
   * FOUND_HOLD).
   */
  let looks = 0;
  async function findNails(source, { keep = true } = {}) {
    if (!finder || finding) return;
    finding = true;
    try {
      let all = [];
      const sides = keep ? [finder.sides[looks++ % finder.sides.length]] : finder.sides;
      for (const [i, side] of sides.entries()) {
        const { canvas: c, k, sw, sh } = finderCanvas(finderCanvases[i], source, side);
        all = all.concat(nailsFound(await finder.run(c), k, sw, sh));
      }
      const now = performance.now();
      const fresh = onceEach(all);
      if (!keep) seenNails = [];
      const taken = new Set();
      for (const n of fresh) {
        let best = null;
        let bestDist = Infinity;
        for (const f of seenNails) {
          const d = Math.hypot(n.x - f.x, n.y - f.y);
          if (!taken.has(f) && d < 0.6 * Math.max(n.length, f.length) && d < bestDist) [best, bestDist] = [f, d];
        }
        if (best) {
          taken.add(best);
          // calmer: half way to the new place and size; the direction only where this look knows it
          best.x += (n.x - best.x) * 0.6;
          best.y += (n.y - best.y) * 0.6;
          best.length += (n.length - best.length) * 0.5;
          best.width += (n.width - best.width) * 0.5;
          if (n.pointed) best.angle = n.angle;
          else if (Math.cos(n.angle - best.angle) < 0) best.angle = n.angle + Math.PI;
          else best.angle = n.angle;
          best.pointed ||= n.pointed;
          // the looks take the scales in turn and one scale may be far less sure of a nail than another: the track keeps
          // its sureness, fading slowly, unless a look is surer
          best.sure = Math.max(n.sure, best.sure - 0.04);
          best.seen += 1;
          best.last = now;
        } else {
          // without a direction, the nail points up the frame (a hand held up to a phone)
          const angle = n.pointed || Math.sin(n.angle) < 0 ? n.angle : n.angle + Math.PI;
          const f = { ...n, angle, id: (foundId += 1), seen: 1, last: now };
          seenNails.push(f);
          taken.add(f);
        }
      }
      const gone = seenNails.filter((f) => now - f.last >= FOUND_HOLD);
      for (const f of gone) masks.delete(`found:${f.id}`);
      seenNails = seenNails.filter((f) => now - f.last < FOUND_HOLD);
      // the check, on the nails that may be painted: on the camera its answer is blended with the last one
      const want = seenNails.filter((f) => f.sure >= FREE_SURE - 0.1).sort((a, b) => b.sure - a.sure).slice(0, MAX_FREE);
      if (check && want.length) {
        const crops = want.map((f, i) =>
          cropInto((checkCanvases[i] ??= canvasOf(check.size)), source, { cx: f.x, cy: f.y, angle: f.angle, side: check.context * f.length }, check.size, true));
        const sure = await check.run(crops);
        want.forEach((f, i) => {
          f.check = f.check === undefined || !keep ? sure[i] : (f.check + sure[i]) / 2;
        });
      }
    } catch {
      // the finder failed on this frame: the hand's own nails go on as before
    } finally {
      finding = false;
    }
  }

  /** The found nails that none of these nails (MediaPipe's, with an outline) holds, as nails to paint (key 'found:<id>'),
   *  for the chosen shape. */
  function freeNails(fingers) {
    const rois = fingers.map(roiOf);
    // On the camera a found nail needs two looks before it is painted; once painted it stays while the finder is fairly
    // sure of it (a nail near the threshold does not flicker).
    return seenNails
      .filter((f) => (mode !== 'camera' || f.seen >= 2) && f.sure >= (f.shown ? FREE_SURE - 0.1 : FREE_SURE))
      .filter((f) => (f.check ?? 0) >= (f.shown ? CHECK_SURE - 0.1 : CHECK_SURE))
      .filter((f) => !rois.some((r) => Math.hypot(f.x - r.cx, f.y - r.cy) < TAKEN * Math.max(r.side / 2.2, f.length)))
      .sort((a, b) => b.sure - a.sure)
      .slice(0, MAX_FREE)
      .map((f) => {
        const ux = Math.cos(f.angle);
        const uy = Math.sin(f.angle);
        const natural = f.length;
        const bone = natural / 0.58; // a finger's last bone, as nailsOf measures from the cuticle (0.5) past the tip (0.08)
        const length = Math.max(natural + (REACH[shapeOf(look.shape)] - REACH.round) * bone, f.width * 0.5);
        return { key: `found:${f.id}`, finger: f.id % 5, free: true, judged: true, x: f.x - (ux * natural) / 2, y: f.y - (uy * natural) / 2,
          angle: f.angle, length, natural, width: f.width, z: 0, track: f };
      });
  }

  /**
   * Runs NailNet on a crop around every nail; its answer is kept per nail and used until a newer one comes. The camera
   * looks at each crop once and blends the answer with the last one (`keep`), which steadies it the way the mirror
   * image does for a photo; a photo is looked at as it is and mirrored, for the best outline (`mirror`).
   */
  async function findOutlines(source, nails, { keep = 0.6, mirror = false } = {}) {
    if (!nailModel || busy || !nails.length) return;
    busy = true;
    try {
      const rois = nails.map(roiOf);
      const probs = await nailModel.run(rois.map((roi, i) => cropInto((crops[i] ??= canvasOf(CROP)), source, roi)), { mirror });
      const now = performance.now();
      probs.forEach((p, i) => {
        const nail = nails[i];
        const prev = masks.get(nail.key);
        const next = new Float32Array(p);
        // Calm the edge: blend with the last answer for the same nail while it is fresh.
        if (prev && now - prev.time < 400 && keep > 0) for (let j = 0; j < next.length; j++) next[j] = next[j] * keep + prev.probs[j] * (1 - keep);
        // The nail in the answer, if it holds one of a believable size; the last one found is kept as `held`.
        let shape = nailShape(next);
        if (shape && !nailToPaint(nail, shape, roiOf(nail))) shape = null;
        masks.set(nail.key, {
          probs: next,
          time: now,
          shape,
          held: shape ?? prev?.held, // the last nail found, for a painted nail NailNet loses for a moment
          hits: shape ? (prev?.hits ?? 0) + 1 : 0, // answers in a row with a nail
          answers: (prev?.answers ?? 0) + 1,
          paintedAt: prev?.paintedAt, // when the nail was last painted on a fresh answer
        });
      });
    } catch {
      // keep drawing from the points
    } finally {
      busy = false;
    }
  }

  const say = (next) => {
    if (next === status) return;
    status = next;
    stage.dataset.status = next;
    onStatus(next);
  };

  const sizeTo = (w, h) => {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  /** How bright the hand is lit, so the coat is not brighter than the skin around it (0.8–1.04). */
  function measureLight(source, marks) {
    const centre = marks?.landmarks?.[0]?.[9];
    if (!centre || !canvas.width) return light;
    const box = canvas.width * 0.12;
    const sx = Math.min(Math.max(centre.x * canvas.width - box / 2, 0), canvas.width - box);
    const sy = Math.min(Math.max(centre.y * canvas.height - box / 2, 0), canvas.height - box);
    try {
      probeCtx.drawImage(source, sx, sy, box, box, 0, 0, 24, 24);
      const { data } = probeCtx.getImageData(0, 0, 24, 24);
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      const lum = sum / (data.length / 4) / 255;
      return Math.min(Math.max(lum / 0.5, 0.8), 1.04);
    } catch {
      return light;
    }
  }

  /**
   * The colour of the room's light, as a gentle tint for the coat (each channel 0.93–1.07): the whole picture averaged
   * (warm lamp light comes out warm), a fifth of the way, so a red sofa or a blue screen does not colour the nails.
   */
  function measureTint(source) {
    if (!canvas.width) return tint;
    try {
      probeCtx.drawImage(source, 0, 0, canvas.width, canvas.height, 0, 0, 24, 24);
      const { data } = probeCtx.getImageData(0, 0, 24, 24);
      const sum = [0, 0, 0];
      for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += LINEAR[data[i + c]];
      const grey = (sum[0] + sum[1] + sum[2]) / 3 || 1;
      return sum.map((v) => Math.min(Math.max(1 + (v / grey - 1) / 5, 0.93), 1.07));
    } catch {
      return tint;
    }
  }

  /** The landmarks in pixels, steadied over time for the camera (as they are for a photo). */
  function pointsOf(name, marks, time, steady) {
    let hand = hands.get(name);
    if (!hand) {
      hand = { filters: marks.map(() => [new OneEuro(), new OneEuro(), new OneEuro(1, 0)]), back: 1 };
      hands.set(name, hand);
    }
    return marks.map((m, i) => {
      const x = m.x * canvas.width;
      const y = m.y * canvas.height;
      if (!steady) return { x, y, z: m.z };
      const [fx, fy, fz] = hand.filters[i];
      return { x: fx.filter(x, time), y: fy.filter(y, time), z: fz.filter(m.z, time) };
    });
  }

  function draw(time = 0, steady = false) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const found = result?.landmarks ?? [];
    stage.dataset.hands = String(found.length);
    lookAt = [];
    if (!found.length) hands.clear();
    if (!found.length && !seenNails.length) {
      say('searching');
      return;
    }
    const now = performance.now();
    const nails = [];
    // nail → NailNet's outline of it: from its fresh answer, or, for a moment after it lost the nail (a finger moving
    // fast blurs), the last one it found
    const outlines = new Map();
    let palms = 0;
    const seen = new Set();
    found.forEach((marks, i) => {
      const category = result.handedness?.[i]?.[0];
      const name = category?.categoryName ?? `hand${i}`;
      seen.add(name);
      const pts = pointsOf(name, marks, time, steady);
      const hand = hands.get(name);
      // Every finger's nail as if the back of the hand faced the camera. NailNet looks at all of them, also when the
      // points say palm: the nails it finds tell which side of the hand is in view.
      const all = nailsOf(pts, look.shape, true);
      // Until NailNet has looked at this hand once, its nails are drawn from the points, as without NailNet.
      const judged = all.some((nail) => (masks.get(`${name}:${nail.finger}`)?.answers ?? 0) > 0);
      let shown = 0; // fingers, the thumb left out, where NailNet is sure of a nail
      for (const nail of all) {
        nail.key = `${name}:${nail.finger}`;
        nail.judged = judged;
        const mask = masks.get(nail.key);
        let shape = mask && (mode === 'photo' || now - mask.time < 900) ? mask.shape : null;
        let held = false;
        if (mode === 'camera' && mask) {
          // On the camera a nail neither flickers on nor off: one that comes into view later waits for NailNet's second
          // look, and one painted a moment ago stays on its last outline while NailNet loses it (a moving finger blurs).
          const showing = now - (mask.paintedAt ?? -Infinity) < HOLD;
          if (shape && !showing && mask.hits < 2 && mask.answers > 1) shape = null;
          if (!shape && showing && mask.held) [shape, held] = [mask.held, true];
        }
        if (!shape) continue;
        outlines.set(nail, { shape, roi: roiOf(nail), held });
        if (nail.finger > 0 && shape.sure >= SURE) shown += 1;
      }
      lookAt.push(...all);
      // An unsure left/right call says nothing about the side; then trust the visitor to show the back of the hand.
      const told = (category?.score ?? 0) < 0.6 ? true : backOfHand(pts, name);
      // MediaPipe can also be sure and wrong. With the thumb out of sight, the back of one hand has the outline of the
      // other hand's palm: on 22 December 2026 a left hand on a phone's back camera, nails in full view, was called a
      // right hand's palm at 0.94, and the page asked to turn the hand. Nails NailNet is sure of on two fingers settle it,
      // or on one when only one finger is held out (the user: a client may show a single finger).
      const straight = [1, 2, 3, 4].filter((finger) => bendOf(pts, finger) > 0.5).length;
      const back = told || shown >= Math.max(1, Math.min(2, straight));
      hand.back = steady ? Math.min(Math.max(hand.back + (back ? 1 : -1), -2), 2) : back ? 1 : -1;
      const own = hand.back > 0 ? all : all.filter((nail) => nailShows(pts, nail.finger, false));
      // Turned around by MediaPipe, the points are off: that hand's pinky lay on the ring finger's edge and its thumb across
      // the back of the hand, where NailNet found faint shapes (0.83 and 0.69). Then only the nails it is sure of count.
      // A nail painted a moment ago stays while NailNet is fairly sure of it, so a nail near the bar does not flicker.
      if (!told && hand.back > 0) {
        for (const nail of own) {
          const sure = outlines.get(nail)?.shape.sure ?? 1;
          const was = masks.get(nail.key)?.paintedAt ?? -Infinity;
          if (sure < (now - was < HOLD ? SURE - 0.15 : SURE)) outlines.delete(nail);
        }
      }
      if (own.length) nails.push(...own);
      // "Turn your hand" only once NailNet has looked at this hand (or cannot run): until then MediaPipe's word alone
      // would ask the visitor to turn a hand that already shows its nails.
      else if (stage.dataset.model === 'off' || all.some((nail) => (masks.get(nail.key)?.answers ?? 0) >= 3)) palms += 1;
      if (points) {
        // For checking: the 21 points, each finger's last bone in yellow, and the tips numbered thumb (0) to pinky (4).
        ctx.save();
        ctx.lineWidth = Math.max(1.5, canvas.width / 500);
        ctx.strokeStyle = 'rgba(255, 210, 0, 0.95)';
        ctx.font = `${Math.max(12, canvas.width / 45)}px sans-serif`;
        FINGERS.forEach((f, n) => {
          ctx.beginPath();
          ctx.moveTo(pts[f.joint].x, pts[f.joint].y);
          ctx.lineTo(pts[f.tip].x, pts[f.tip].y);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 210, 0, 1)';
          ctx.fillText(String(n), pts[f.tip].x + 6, pts[f.tip].y);
        });
        for (const p of pts) dot(ctx, p.x, p.y, Math.max(2, canvas.width / 300), 'rgba(111, 79, 232, 0.9)');
        ctx.fillStyle = 'rgba(111, 79, 232, 1)';
        const side = `${told ? 'back' : 'palm'}, ${straight} straight${shown ? `, ${shown} nails` : ''}${back && !told ? ' → back' : ''}`;
        ctx.fillText(`${name} ${(category?.score ?? 0).toFixed(2)} ${side}`, pts[0].x + 8, pts[0].y + 16);
        ctx.restore();
      }
    });
    for (const name of [...hands.keys()]) if (!seen.has(name)) hands.delete(name);
    // The nails the finder sees where no finger of MediaPipe's has an outline (a hand it misses, a finger out of its view,
    // a crop the points put beside the nail): NailNet outlines them like a finger's nail, and only a nail NailNet is sure
    // of is painted (two models agree).
    const free = freeNails([...outlines.keys()]);
    for (const nail of free) {
      const mask = masks.get(nail.key);
      let shape = mask && (mode === 'photo' || now - mask.time < 900) ? mask.shape : null;
      let held = false;
      if (mode === 'camera' && mask) {
        const showing = now - (mask.paintedAt ?? -Infinity) < HOLD;
        if (shape && !showing && mask.hits < 2 && mask.answers > 1) shape = null;
        if (!shape && showing && mask.held) [shape, held] = [mask.held, true];
      }
      // a nail painted before stays while NailNet is fairly sure of it, as a finger's held nail does
      if (shape && shape.sure >= (held || nail.track.shown ? FREE_NAILNET - 0.15 : FREE_NAILNET)) outlines.set(nail, { shape, roi: roiOf(nail), held });
    }
    // Only in company: another painted nail of about the same size near it (a nail painted before keeps its place).
    const withOutline = [...outlines.keys()].map((n) => ({ n, roi: roiOf(n) }));
    for (const nail of free) {
      const own = outlines.get(nail);
      if (!own || nail.track.shown) continue;
      const me = roiOf(nail);
      const company = withOutline.some(({ n, roi }) => n !== nail && nail.natural / n.natural >= COMPANY[0] && nail.natural / n.natural <= COMPANY[1] &&
        Math.hypot(me.cx - roi.cx, me.cy - roi.cy) <= COMPANY[2] * Math.max(nail.natural, n.natural));
      if (!company) outlines.delete(nail);
    }
    lookAt.push(...free);
    nails.push(...free);
    stage.dataset.found = String(free.length);
    nails.sort((a, b) => b.z - a.z); // farthest first, so nearer fingers cover them
    // With NailNet, only the nails it sees are painted: a finger out of the picture, a thumb tucked behind the hand or a
    // nail turned away gets none (the points would put one where MediaPipe guesses the finger is; the user, 22 December
    // 2026: not all five fingers are always in view). Without NailNet (still loading, or this browser cannot run it),
    // and on a hand it has not looked at yet, every nail is drawn from the points, as before.
    const fromPoints = (nail) => !nailModel || !nail.judged;
    const drawn = nails.filter((nail) => outlines.has(nail) || fromPoints(nail));
    const skip = strays(drawn, outlines);
    let outlined = 0;
    let painted = 0;
    for (const nail of drawn) {
      if (skip.has(nail)) continue;
      const own = outlines.get(nail);
      if (own && paintMasked(ctx, nail, look, light, own.shape, own.roi, mode === 'camera' ? video : picture, tint, LAYER_MOST[mode] ?? LAYER, mode === 'camera')) {
        outlined += 1;
        painted += 1;
        const mask = masks.get(nail.key);
        if (mask && !own.held) mask.paintedAt = now;
        if (nail.track) nail.track.shown = true;
      } else if (fromPoints(nail)) {
        paintNail(ctx, nail, look, light);
        painted += 1;
      }
    }
    if (points) {
      // For checking: per nail, the finger, NailNet's size against the nail the points expect, its mean probability,
      // and its distance from the middle of the crop.
      ctx.save();
      ctx.font = `${Math.max(11, canvas.width / 55)}px sans-serif`;
      for (const nail of lookAt) {
        const own = outlines.get(nail);
        const expected = (Math.PI / 4) * nail.natural * nail.width * (CROP / (own?.roi.side ?? 1)) ** 2;
        const text = own
          ? `${nail.finger} ×${(own.shape.area / Math.max(expected, 1)).toFixed(1)} p${own.shape.sure.toFixed(2)} ↔${Math.round(Math.hypot((own.shape.left + own.shape.right) / 2 - CROP / 2, (own.shape.top + own.shape.bottom) / 2 - CROP / 2))}`
          : `${nail.finger} –`;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(nail.x - 4, nail.y - 14, ctx.measureText(text).width + 8, 18);
        ctx.fillStyle = '#7CFC9A';
        ctx.fillText(text, nail.x, nail.y);
      }
      ctx.restore();
    }
    if (points) {
      // For checking: what the finder sees, cyan (a line from the cuticle to the free edge where it knows the direction).
      ctx.save();
      ctx.lineWidth = Math.max(1.5, canvas.width / 500);
      ctx.font = `${Math.max(11, canvas.width / 55)}px sans-serif`;
      for (const f of seenNails) {
        ctx.strokeStyle = f.sure >= FREE_SURE ? 'rgba(0, 220, 255, 0.95)' : 'rgba(0, 220, 255, 0.4)';
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, f.length / 2, f.width / 2, f.angle, 0, Math.PI * 2);
        ctx.stroke();
        if (f.pointed) {
          ctx.beginPath();
          ctx.moveTo(f.x, f.y);
          ctx.lineTo(f.x + (Math.cos(f.angle) * f.length) / 2, f.y + (Math.sin(f.angle) * f.length) / 2);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(0, 220, 255, 1)';
        ctx.fillText(`f${f.sure.toFixed(2)}×${f.seen}${f.check === undefined ? '' : ` c${f.check.toFixed(2)}`}`, f.x + f.length / 2, f.y);
      }
      ctx.restore();
    }
    stage.dataset.outlined = String(outlined); // nails painted on NailNet's outline (the rest, if any, from the points)
    stage.dataset.painted = String(painted);
    say(painted ? 'tracking' : palms ? 'palm' : 'searching');
    return nails;
  }

  function stopStream() {
    cancelAnimationFrame(handle);
    handle = 0;
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    video.srcObject = null;
  }

  async function ready() {
    say('loading');
    try {
      return await landmarker();
    } catch (error) {
      say('unsupported');
      throw error;
    }
  }

  /** Starts (or switches to) a camera: 'environment' (back) or 'user' (front). */
  async function camera(want = facing) {
    stopStream();
    if (!navigator.mediaDevices?.getUserMedia) {
      say('no-camera');
      throw new Error('no-camera');
    }
    const lm = await ready();
    loadModel();
    say('starting');
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: want }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    } catch (error) {
      say(error?.name === 'NotAllowedError' || error?.name === 'SecurityError' ? 'denied' : 'no-camera');
      throw error;
    }
    facing = want;
    // A laptop's camera does not say which way it looks: it looks at you, so it is shown like a mirror.
    const reported = stream.getVideoTracks()[0]?.getSettings?.().facingMode;
    stage.classList.toggle('mirrored', reported ? reported === 'user' : true);
    video.srcObject = stream;
    await video.play();
    await lm.setOptions({ runningMode: 'VIDEO' });
    mode = 'camera';
    stage.dataset.mode = 'camera';
    hands.clear();
    seenNails = [];
    say('searching');
    const step = () => {
      if (mode !== 'camera') return;
      if (video.readyState >= 2 && video.currentTime !== lastFrame && video.videoWidth) {
        lastFrame = video.currentTime;
        sizeTo(video.videoWidth, video.videoHeight);
        const stamp = Math.max(performance.now(), lastStamp + 1);
        lastStamp = stamp;
        try {
          result = lm.detectForVideo(video, stamp);
        } catch {
          result = null;
        }
        if (frame++ % 12 === 0) {
          light = measureLight(video, result);
          tint = measureTint(video);
        }
        draw(stamp, true);
        if (lookAt.length) findOutlines(video, lookAt);
        if (finder && frame % (result?.landmarks?.length ? FIND_EVERY.hand : FIND_EVERY.none) === 0) findNails(video);
      }
      handle = requestAnimationFrame(step);
    };
    handle = requestAnimationFrame(step);
  }

  /** A photo instead of the camera: the nails go on the hand in the photo. */
  async function photo(src) {
    stopStream();
    mode = null;
    const [lm] = await Promise.all([ready(), loadModel()]);
    picture.src = src;
    await picture.decode();
    stage.classList.remove('mirrored');
    sizeTo(picture.naturalWidth, picture.naturalHeight);
    await lm.setOptions({ runningMode: 'IMAGE' });
    result = lm.detect(picture);
    hands.clear();
    light = measureLight(picture, result);
    tint = measureTint(picture);
    mode = 'photo';
    stage.dataset.mode = 'photo';
    masks.clear();
    seenNails = [];
    if (finder) await findNails(picture, { keep: false });
    draw(0, false);
    if (nailModel && lookAt.length) {
      await findOutlines(picture, lookAt, { keep: 0, mirror: true });
      draw(0, false);
    }
  }

  /** The look: { shade: { hex, finish }, shape: one of SHAPES, art: one of ARTS }; parts left out stay as they were. */
  function set(next = {}) {
    look = {
      shade: next.shade?.hex ? next.shade : look.shade,
      shape: SHAPES.includes(next.shape) ? next.shape : look.shape,
      art: ARTS.includes(next.art) ? next.art : look.art,
    };
    if (mode === 'photo') draw(0, false);
  }

  /** The picture as the visitor sees it (mirrored for the front camera), with the nails, as a JPEG Blob. */
  function capture() {
    const source = mode === 'camera' ? video : mode === 'photo' ? picture : null;
    if (!source || !canvas.width) return Promise.resolve(null);
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const c = out.getContext('2d');
    if (mode === 'camera' && stage.classList.contains('mirrored')) {
      c.translate(out.width, 0);
      c.scale(-1, 1);
    }
    c.drawImage(source, 0, 0, out.width, out.height);
    c.drawImage(canvas, 0, 0);
    return new Promise((resolve) => out.toBlob(resolve, 'image/jpeg', 0.92));
  }

  function stop() {
    stopStream();
    mode = null;
    delete stage.dataset.mode;
  }

  return {
    camera,
    photo,
    set,
    capture,
    stop,
    preload: () => ready().then(() => undefined),
    get facing() {
      return facing;
    },
    get mode() {
      return mode;
    },
  };
}
