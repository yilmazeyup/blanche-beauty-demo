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

export const SHAPES = ['round', 'squoval', 'almond', 'coffin'];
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
const REACH = { round: 0.08, squoval: 0.12, almond: 0.38, coffin: 0.4 };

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
    const length = Math.max(bone - start + REACH[shape] * bone, width * 0.5);
    return { finger, x: a.x + ux * start, y: a.y + uy * start, angle: Math.atan2(uy, ux), length, width, z: b.z };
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
  if (shape === 'squoval') {
    const k = Math.min(r * 0.5, L * 0.25);
    ctx.lineTo(L - k, -r);
    ctx.quadraticCurveTo(L, -r, L, -r + k);
    ctx.lineTo(L, r - k);
    ctx.quadraticCurveTo(L, r, L - k, r);
  } else if (shape === 'almond') {
    const s = L * 0.5;
    ctx.lineTo(s, -r);
    ctx.bezierCurveTo(s + (L - s) * 0.55, -r, L - (L - s) * 0.1, -r * 0.34, L, 0);
    ctx.bezierCurveTo(L - (L - s) * 0.1, r * 0.34, s + (L - s) * 0.55, r, s, r);
  } else if (shape === 'coffin') {
    const s = L * 0.45;
    const t = r * 0.44;
    const k = r * 0.14;
    ctx.lineTo(s, -r);
    ctx.lineTo(L - k, -t);
    ctx.quadraticCurveTo(L, -t, L, -t + k);
    ctx.lineTo(L, t - k);
    ctx.quadraticCurveTo(L, t, L - k, t);
    ctx.lineTo(s, r);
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

/** One nail: the colour with a soft shadow under it, the design, the curve of the nail, light, a fine edge. */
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
  if (design === 'french') ctx.fillStyle = css(NUDE);
  else if (finish === 'chrome') {
    const g = ctx.createLinearGradient(0, -r, L, r);
    g.addColorStop(0, css(mix(colour, WHITE, 0.55)));
    g.addColorStop(0.35, css(colour));
    g.addColorStop(0.55, css(mix(colour, WHITE, 0.7)));
    g.addColorStop(0.8, css(mix(colour, BLACK, 0.28)));
    g.addColorStop(1, css(mix(colour, WHITE, 0.35)));
    ctx.fillStyle = g;
  } else ctx.fillStyle = css(colour);
  ctx.globalAlpha = finish === 'milky' ? 0.84 : design === 'french' ? 0.8 : 0.96;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.globalAlpha = 1;

  // Everything else stays on the nail.
  ctx.save();
  outline(ctx, L, width, look.shape);
  ctx.clip();
  if (design && design !== 'none') art(ctx, design, L, r, colour, nail.finger);
  if (finish === 'shimmer') {
    const rand = seeded(nail.finger * 31 + 3);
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
  ctx.restore();

  // A fine edge.
  outline(ctx, L, width, look.shape);
  ctx.lineWidth = Math.max(0.7, width * 0.022);
  ctx.strokeStyle = css(mix(design === 'french' ? NUDE : colour, BLACK, 0.45), 0.38);
  ctx.stroke();
  ctx.restore();
}

// ── The stage: camera or photo underneath, the nails on a canvas on top ──────────────────────────────────────────

/**
 * @param {HTMLElement} stage  an element with a size; the video, photo and canvas go inside (styles: css/live.css)
 * @param {{ onStatus?: (status: string) => void, points?: boolean }} [options]  points: draw MediaPipe's 21 points too
 */
export function liveNails(stage, { onStatus = () => {}, points = false } = {}) {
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
    for (const nail of nails) paintNail(ctx, nail, look, light);
    say(nails.length ? 'tracking' : palms ? 'palm' : 'searching');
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
        draw(stamp, true);
      }
      handle = requestAnimationFrame(step);
    };
    handle = requestAnimationFrame(step);
  }

  /** A photo instead of the camera: the nails go on the hand in the photo. */
  async function photo(src) {
    stopStream();
    mode = null;
    const lm = await ready();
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
    draw(0, false);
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
