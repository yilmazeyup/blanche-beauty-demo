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

/** Hawin's four shapes ("Nail shapes", 6 Dec 2026), as the booking and the app have them. */
export const SHAPES = ['square', 'round', 'oval', 'almond'];
/** Shapes of older links and looks, as one of hers. */
const OLD_SHAPES = { squoval: 'square', coffin: 'square', ballerina: 'square', stiletto: 'almond' };
const shapeOf = (shape) => (SHAPES.includes(shape) ? shape : (OLD_SHAPES[shape] ?? 'round'));
export const ARTS = ['none', 'french', 'chrome', 'sparkle', 'dots', 'stripes', 'flowers', 'mixed'];
/** Mixed art: a different design per finger, thumb first. */
const MIXED = ['french', 'dots', 'none', 'sparkle', 'stripes'];

// ── MediaPipe, on the device ──────────────────────────────────────────────────────────────────────────────────────

let guarded = false;
/**
 * MediaPipe's usage log gets its answer here, a 403 that never touched the network. Its logger then stops, and nothing is
 * posted to Google. Every other request passes through unchanged.
 */
function keepLogOnDevice() {
  if (guarded || typeof window.fetch !== 'function') return;
  guarded = true;
  const real = window.fetch.bind(window);
  window.fetch = (input, init) => {
    let host = '';
    try {
      const url = typeof input === 'string' || input instanceof URL ? String(input) : input?.url;
      host = new URL(url, location.href).hostname;
    } catch {
      // not a URL we can read: let fetch itself decide
    }
    if (host === LOG_HOST) return Promise.resolve(new Response(null, { status: 403 }));
    return real(input, init);
  };
}

let loading = null;
/** The hand landmarker, loaded once per page: on the GPU where the browser allows it, else on the CPU. */
function landmarker() {
  if (!loading) {
    loading = (async () => {
      keepLogOnDevice();
      const { HandLandmarker } = await import(new URL('vision_bundle.js', VENDOR).href);
      const fileset = {
        wasmLoaderPath: new URL('wasm/vision_wasm_internal.js', VENDOR).href,
        wasmBinaryPath: new URL('wasm/vision_wasm_internal.wasm', VENDOR).href,
      };
      const options = (delegate) => ({
        baseOptions: { modelAssetPath: new URL('hand_landmarker.task', VENDOR).href, delegate },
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
  const f = FINGERS[finger];
  const [base, middle, joint, tip] = [points[f.joint - 2], points[f.joint - 1], points[f.joint], points[f.tip]];
  const ax = middle.x - base.x;
  const ay = middle.y - base.y;
  const bx = tip.x - joint.x;
  const by = tip.y - joint.y;
  return (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1) < -0.2;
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

/** What goes on the coat, inside a clip or a mask: the design, shimmer, the curve of the nail and its light. */
function decorate(ctx, L, r, colour, finish, design, finger) {
  if (design && design !== 'none') art(ctx, design, L, r, colour, finger);
  if (finish === 'shimmer') {
    const rand = seeded(finger * 31 + 3);
    for (let i = 0; i < 40; i++) dot(ctx, rand() * L, (rand() * 2 - 1) * r, Math.max(0.4, r * 0.03), `rgba(255, 255, 255, ${0.3 + rand() * 0.4})`);
  }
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

/** The crop of `source` (the video or photo, in its own pixels) for a ROI, drawn into a CROP × CROP canvas. */
function cropInto(target, source, roi) {
  const g = target.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, CROP, CROP);
  g.translate(CROP / 2, CROP / 2);
  g.scale(CROP / roi.side, CROP / roi.side);
  g.rotate(-(roi.angle + Math.PI / 2));
  g.translate(-roi.cx, -roi.cy);
  g.drawImage(source, 0, 0);
  return target;
}

/**
 * The nail in NailNet's answer as a clean shape: of the regions above 0.5, the one that lies most in the middle band of
 * the crop, as its convex hull (nails are convex; the hull smooths a ragged edge and fills a missed streak).
 * Returns { hull: [[x, y], …] in crop pixels, area, top, bottom, left, right } or null.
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
  for (const i of best.pixels) {
    const x = i % CROP;
    const y = (i / CROP) | 0;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
    if (x < left) left = x;
    if (x > right) right = x;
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
  return { hull, area: Math.abs(area) / 2, top, bottom: bottom + 1, left, right: right + 1 };
}

const shapeCanvas = canvasOf(LAYER);
const layerCanvas = canvasOf(LAYER);

/**
 * One nail painted on its own outline. NailNet's answer (CROP × CROP probabilities, the nail pointing up) becomes a clean
 * shape (nailShape), and the coat, design, curve and light are painted in the nail's frame and cut to it. A chosen shape
 * longer than the real nail (almond, oval) adds its outline beyond the free edge. Returns false when the answer holds
 * no nail of a believable size, so the caller draws the nail from the finger's points instead.
 */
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

function paintMasked(ctx, nail, look, light, shape, roi) {
  if (!shape) return false;
  const k = LAYER / roi.side; // frame pixels → layer pixels
  const f = LAYER / CROP; // crop pixels → layer pixels
  // Only a shape of an absurd size is a miss: then the nail is drawn from the points instead. A real nail covers about
  // twice the area the points expect, a long one three or four times; a tighter limit (2.6 until December 2026) swapped
  // long nails for a short round one, which fit them worse every time (ml/nails/evaluate.py, which runs these steps).
  const expected = (Math.PI / 4) * nail.natural * nail.width * (CROP / roi.side) ** 2;
  const ratio = shape.area / Math.max(expected, 1);
  if (ratio < 0.2 || ratio > 6) return false;

  const cx = ((shape.left + shape.right) / 2) * f;
  const base = shape.bottom * f;
  let L = base - shape.top * f;
  const W = (shape.right - shape.left) * f;

  // The mask at the layer's size; a longer chosen shape reaches past the real nail.
  const s = shapeCanvas.getContext('2d');
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(0, 0, LAYER, LAYER);
  // The hull with its corners rounded: through the middle of each edge, curving past each corner.
  const pts = shape.hull.map(([x, y]) => [x * f, y * f]);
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
  if ((shapeOf(look.shape) === 'almond' || shapeOf(look.shape) === 'oval') && want > L) {
    s.save();
    s.translate(cx, base);
    s.rotate(-Math.PI / 2);
    outline(s, want, W, look.shape);
    s.fillStyle = '#fff';
    s.fill();
    s.restore();
    L = want;
  }

  // The paint, in the nail's frame: x from the cuticle (bottom) up to the free edge (top).
  const colour = rgbOf(look.shade?.hex);
  const finish = look.shade?.finish ?? 'gloss';
  const design = look.art === 'mixed' ? MIXED[nail.finger] : look.art;
  const r = W / 2;
  const g = layerCanvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, LAYER, LAYER);
  g.save();
  g.translate(cx, base);
  g.rotate(-Math.PI / 2);
  const coat = coatStyle(g, L, r, colour, finish, design);
  g.fillStyle = coat.fill;
  g.globalAlpha = coat.alpha;
  g.fillRect(-r, -r * 1.6, L + r * 2, r * 3.2);
  g.globalAlpha = 1;
  decorate(g, L, r, colour, finish, design, nail.finger);
  g.restore();
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(shapeCanvas, 0, 0);
  g.globalCompositeOperation = 'source-over';

  // Onto the frame: a soft shadow of the outline first, then the nail.
  ctx.save();
  ctx.translate(roi.cx, roi.cy);
  ctx.rotate(roi.angle + Math.PI / 2);
  ctx.scale(1 / k, 1 / k);
  ctx.filter = `brightness(0) blur(${Math.max(1, LAYER / 110).toFixed(1)}px)`;
  ctx.globalAlpha = 0.22;
  ctx.drawImage(shapeCanvas, -LAYER / 2, -LAYER / 2 + LAYER * 0.012);
  ctx.globalAlpha = 1;
  ctx.filter = light !== 1 ? `brightness(${light.toFixed(2)})` : 'none';
  ctx.drawImage(layerCanvas, -LAYER / 2, -LAYER / 2);
  ctx.restore();
  return true;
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
  const hands = new Map(); // MediaPipe's hand name → { filters, back }
  // NailNet: each nail's own outline, from a crop around it (js/nail-model.js); loaded alongside MediaPipe.
  let nailModel = null;
  let modelLoading = null;
  let busy = false; // one run of the model at a time; the frames in between use its last answer
  const masks = new Map(); // "hand:finger" → { probs, time }
  const crops = [];
  stage.dataset.model = useModel ? 'loading' : 'off';

  function loadModel() {
    if (!useModel) return Promise.resolve(null);
    modelLoading ??= import('./nail-model.js')
      .then(({ loadNailModel }) => loadNailModel())
      .then((m) => {
        nailModel = m;
        stage.dataset.model = m ? 'on' : 'off';
        return m;
      })
      .catch(() => {
        stage.dataset.model = 'off';
        return null;
      });
    return modelLoading;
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
        const prev = masks.get(nails[i].key);
        const next = new Float32Array(p);
        // Calm the edge: blend with the last answer for the same nail while it is fresh.
        if (prev && now - prev.time < 400 && keep > 0) for (let j = 0; j < next.length; j++) next[j] = next[j] * keep + prev.probs[j] * (1 - keep);
        masks.set(nails[i].key, { probs: next, time: now });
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
    if (!found.length) {
      hands.clear();
      say('searching');
      return;
    }
    const nails = [];
    let palms = 0;
    const seen = new Set();
    found.forEach((marks, i) => {
      const category = result.handedness?.[i]?.[0];
      const name = category?.categoryName ?? `hand${i}`;
      seen.add(name);
      const pts = pointsOf(name, marks, time, steady);
      const hand = hands.get(name);
      // An unsure left/right call says nothing about the side; then trust the visitor to show the back of the hand.
      const back = (category?.score ?? 0) < 0.6 ? true : backOfHand(pts, name);
      hand.back = steady ? Math.min(Math.max(hand.back + (back ? 1 : -1), -2), 2) : back ? 1 : -1;
      const own = nailsOf(pts, look.shape, hand.back > 0);
      for (const nail of own) nail.key = `${name}:${nail.finger}`;
      if (own.length) nails.push(...own);
      else palms += 1;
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
        ctx.fillText(`${name} ${(category?.score ?? 0).toFixed(2)} ${back ? 'back' : 'palm'}`, pts[0].x + 8, pts[0].y + 16);
        ctx.restore();
      }
    });
    for (const name of [...hands.keys()]) if (!seen.has(name)) hands.delete(name);
    nails.sort((a, b) => b.z - a.z); // farthest first, so nearer fingers cover them
    const now = performance.now();
    const outlines = new Map(); // nail → its outline from NailNet, while the mask is fresh
    for (const nail of nails) {
      const mask = masks.get(nail.key);
      const shape = mask && (mode === 'photo' || now - mask.time < 900) ? nailShape(mask.probs) : null;
      if (shape) outlines.set(nail, { shape, roi: roiOf(nail) });
    }
    const skip = strays(nails, outlines);
    let outlined = 0;
    for (const nail of nails) {
      if (skip.has(nail)) continue;
      const own = outlines.get(nail);
      if (own && paintMasked(ctx, nail, look, light, own.shape, own.roi)) outlined += 1;
      else paintNail(ctx, nail, look, light);
    }
    stage.dataset.outlined = String(outlined); // nails painted on NailNet's outline (the rest from the points)
    say(nails.length ? 'tracking' : palms ? 'palm' : 'searching');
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
        if (frame++ % 12 === 0) light = measureLight(video, result);
        const nails = draw(stamp, true);
        if (nails?.length) findOutlines(video, nails);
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
    mode = 'photo';
    stage.dataset.mode = 'photo';
    masks.clear();
    const nails = draw(0, false);
    if (nailModel && nails?.length) {
      await findOutlines(picture, nails, { keep: 0, mirror: true });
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
