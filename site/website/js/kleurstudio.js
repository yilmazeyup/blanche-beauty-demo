/**
 * Blanche Beauty's shade studio for the website: a real hand photo with each nail painted in the chosen gel colour, and the
 * studio's colour wall as swatches to pick from. A port of the app's shade studio (apps/app/src/components/TryOn.tsx and
 * apps/app/src/app/(studio)/kleurstudio.tsx). No dependencies and no network calls: the page passes in the photo's URL and
 * the shades (data/content.json → polish). The look lives in css/kleurstudio.css.
 *
 *   import { tryOn, palette } from './js/kleurstudio.js';
 *   const hand = tryOn(document.querySelector('#hand'), { photo: 'img/nails-hand.webp', alt: 'Een hand met gelnagels' });
 *   const wall = palette(document.querySelector('#wall'), { shades: polish, selected: 'truered', onPick: (shade) => hand.set(shade) });
 *   hand.set(polish.find((shade) => shade.id === 'truered'));
 */

const SVG = 'http://www.w3.org/2000/svg';

// The nails on the hand photo (img/nails-hand.webp, 752 × 1200), traced in the coordinates of a 600 × 957 copy. Each nail has
// its outline, the middle of its free edge (tip) and of its cuticle (base), and how much of it shows (the thumb is out of
// focus). The overlay draws in that same 600 × 957 box with "xMidYMid slice", which crops exactly like the photo's
// object-fit: cover, so the colour stays on the nails at any frame size.
const NAILS = [
  {
    outline: [[94, 617], [99, 606], [110, 602], [121, 606], [125, 618], [136, 668], [137, 681], [131, 689], [117, 691], [104, 688], [99, 676]],
    tip: [110, 604],
    base: [119, 689],
    width: 26,
    strength: 1,
  },
  {
    outline: [[138, 522], [144, 512], [158, 508], [173, 510], [182, 518], [212, 571], [219, 588], [214, 600], [200, 606], [186, 604], [175, 596], [146, 545]],
    tip: [160, 509],
    base: [202, 603],
    width: 36,
    strength: 1,
  },
  {
    outline: [[218, 513], [226, 500], [240, 491], [255, 489], [265, 496], [305, 555], [312, 573], [306, 585], [290, 592], [274, 591], [262, 584]],
    tip: [243, 491],
    base: [290, 590],
    width: 42,
    strength: 1,
  },
  {
    outline: [[390, 520], [398, 505], [413, 499], [428, 500], [441, 510], [462, 543], [470, 562], [466, 575], [452, 584], [433, 584], [418, 577], [400, 553]],
    tip: [414, 500],
    base: [445, 583],
    width: 40,
    strength: 1,
  },
  {
    outline: [[456, 452], [463, 445], [472, 447], [482, 462], [497, 495], [500, 512], [494, 522], [484, 519], [474, 502], [462, 474]],
    tip: [467, 446],
    base: [492, 520],
    width: 28,
    strength: 0.7,
  },
];

/** A closed outline through the points, smoothed with Catmull-Rom curves so the nail has soft, rounded corners. */
function smooth(points) {
  const n = points.length;
  const p = (i) => points[(i + n) % n];
  let d = `M${p(0)[0]},${p(0)[1]}`;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = p(i - 1);
    const [x1, y1] = p(i);
    const [x2, y2] = p(i + 1);
    const [x3, y3] = p(i + 2);
    const c1 = [x1 + (x2 - x0) / 6, y1 + (y2 - y0) / 6];
    const c2 = [x2 - (x3 - x1) / 6, y2 - (y3 - y1) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${x2},${y2}`;
  }
  return `${d} Z`;
}

/** A thin streak of light along the nail, a little to one side, the way gel catches a window. */
function highlight(nail, offset, thickness, from = 0.16, to = 0.68) {
  const [tx, ty] = nail.tip;
  const [bx, by] = nail.base;
  const len = Math.hypot(bx - tx, by - ty);
  const u = [(bx - tx) / len, (by - ty) / len];
  const nrm = [-u[1], u[0]];
  const at = (s, side) => [tx + u[0] * len * s + nrm[0] * nail.width * side, ty + u[1] * len * s + nrm[1] * nail.width * side];
  const a = at(from, offset - thickness);
  const b = at(from, offset + thickness);
  const c = at(to, offset + thickness * 0.6);
  const e = at(to, offset - thickness * 0.6);
  return smooth([a, b, c, e].map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]));
}

const PATHS = NAILS.map((nail) => ({ nail, d: smooth(nail.outline), gloss: highlight(nail, -0.22, 0.07), soft: highlight(nail, 0.2, 0.05, 0.3, 0.6) }));

/**
 * How each finish sits on the nail, as in the app. The colour is first multiplied into the photo (`tint`), so the nail keeps
 * its own light and shade; then a coat of the colour goes on top (`coat`): thinner for milky, so the nail shows through, and
 * for chrome, which also gets a mirror sheen (`sheen`) and a brighter streak of light (`gloss`). A faint second streak
 * (`soft`) sits on every finish. Gloss and shimmer share the plain gel look.
 */
function look(finish) {
  const milky = finish === 'milky';
  const chrome = finish === 'chrome';
  return { tint: 0.55, coat: milky ? 0.72 : chrome ? 0.8 : 0.9, sheen: chrome ? 0.75 : 0, gloss: chrome ? 0.7 : 0.5, soft: 0.18 };
}

/** "#c8102e" or "#C12" as "#C8102E"; anything else as null, so nothing but a colour ever reaches a style. */
function hexOf(value) {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value ?? '').trim());
  if (!match) return null;
  const digits = match[1].length === 3 ? match[1].replace(/./g, (c) => c + c) : match[1];
  return `#${digits.toUpperCase()}`;
}

/** Darker by a share, for the edge of a nail. */
function shadeOf(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.round(v * (1 - amount)));
  return `rgb(${ch(n >> 16)}, ${ch((n >> 8) & 255)}, ${ch(n & 255)})`;
}

/** Ink or white, whichever reads better on the colour (for the tick on a chosen swatch). */
function readableOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return (lum + 0.05) / 0.056 >= 1.05 / (lum + 0.05) ? '#141114' : '#FFFFFF';
}

let count = 0;
/** An id prefix no other studio on the page (or another copy of this file) will use. */
const nextKey = () => `ks${++count}${Math.random().toString(36).slice(2, 7)}`;

function html(tag, className) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function svg(name, attrs = {}) {
  const el = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}

/**
 * The shade studio's hand: the photo with each nail painted in the chosen gel colour. The colour only goes on once the photo
 * has loaded, never floating on an empty frame; a new colour eases over the old one (CSS, ~250 ms, none with reduced motion).
 *
 * @param {HTMLElement} container  where the figure goes (appended)
 * @param {{ photo: string, alt?: string }} options  the URL of img/nails-hand.webp (the nails are traced on that photo)
 * @returns {{ set: (shade: { hex: string, finish?: string } | null) => void, el: HTMLElement }}  set(null) takes the colour off
 */
export function tryOn(container, { photo, alt = '' } = {}) {
  if (!container) throw new TypeError('tryOn() needs a container element');
  if (!photo) throw new TypeError('tryOn() needs the URL of the hand photo (img/nails-hand.webp)');
  const key = nextKey();

  const figure = html('figure', 'ks-tryon');
  figure.dir = 'ltr'; // a photo: it never mirrors on a right-to-left page
  const img = html('img', 'ks-tryon-photo');
  img.alt = alt;
  img.decoding = 'async';

  const layer = (name) => svg('svg', { class: `ks-tryon-layer ${name}`, viewBox: '0 0 600 957', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true', focusable: 'false' });
  // The colour multiplied into the photo; its own layer, so the blend reaches the photo underneath.
  const tint = layer('ks-tryon-tint');
  // The coat on top: colour, chrome sheen and the streaks of light.
  const coat = layer('ks-tryon-coat');
  const sheenId = `${key}-chrome`;
  const defs = svg('defs');
  const gradient = svg('linearGradient', { id: sheenId, x1: 0, y1: 0, x2: 1, y2: 1 });
  for (const [offset, opacity] of [[0, 0.9], [0.45, 0.05], [0.7, 0.55], [1, 0.1]]) {
    gradient.append(svg('stop', { offset, 'stop-color': '#FFFFFF', 'stop-opacity': opacity }));
  }
  defs.append(gradient);
  coat.append(defs);

  const add = (parent, attrs) => parent.appendChild(svg('path', { class: 'ks-nail', ...attrs }));
  const tints = PATHS.map(({ d }) => add(tint, { d }));
  const coats = PATHS.map(({ d }) => add(coat, { d, 'stroke-width': 1, 'stroke-opacity': 0.35 }));
  const sheens = PATHS.map(({ d }) => add(coat, { d, fill: `url(#${sheenId})` }));
  const glosses = PATHS.map(({ gloss }) => add(coat, { d: gloss, fill: '#FFFFFF' }));
  const softs = PATHS.map(({ soft }) => add(coat, { d: soft, fill: '#FFFFFF' }));

  for (const el of [tint, coat]) el.style.opacity = '0';
  figure.append(img, tint, coat);
  container.append(figure);

  let loaded = false;
  let current = null;
  const show = () => {
    const on = Boolean(loaded && current);
    for (const el of [tint, coat]) el.style.opacity = on ? '1' : '0';
    figure.classList.toggle('ks-painted', on);
  };
  img.addEventListener('load', () => {
    loaded = img.naturalWidth > 0;
    show();
  });
  img.addEventListener('error', () => {
    loaded = false;
    show();
  });
  img.src = photo;
  if (img.complete && img.naturalWidth > 0) loaded = true;

  const paint = (path, opacity, fill, stroke) => {
    if (fill) path.style.fill = fill;
    if (stroke) path.style.stroke = stroke;
    path.style.opacity = String(Math.round(opacity * 1000) / 1000);
  };

  function set(shade) {
    const hex = hexOf(shade?.hex);
    if (!hex) {
      current = null;
      show();
      return;
    }
    // A coat nobody sees yet goes on at once; the hand then fades in with it.
    const instant = !(loaded && current);
    if (instant) figure.classList.add('ks-instant');
    const l = look(shade.finish);
    const edge = shadeOf(hex, 0.35);
    PATHS.forEach(({ nail }, i) => {
      paint(tints[i], l.tint * nail.strength, hex);
      paint(coats[i], l.coat * nail.strength, hex, edge);
      paint(sheens[i], l.sheen);
      paint(glosses[i], l.gloss * nail.strength);
      paint(softs[i], l.soft * nail.strength);
    });
    figure.dataset.finish = shade.finish ?? '';
    current = shade;
    if (instant) {
      void figure.getBoundingClientRect(); // settle the new colour before easing comes back
      figure.classList.remove('ks-instant');
    }
    show();
  }

  return { set, el: figure };
}

/** The tick on the chosen swatch. */
function tick() {
  const mark = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  mark.append(svg('path', { d: 'M5 12.5l4.5 4.5L19 7.5', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  return mark;
}

/**
 * The colour wall: one swatch button per shade, grouped by family in the order the shades come in, each with its name and
 * finish. A radiogroup: Tab lands on the chosen shade, the arrow keys (mirrored on a right-to-left page), Home and End move
 * and choose, so the hand follows along.
 *
 * @param {HTMLElement} container  where the colour wall goes (appended)
 * @param {object} options
 * @param {Array<{ id: string, name: string, hex: string, finish: string, family: string }>} options.shades  content.json → polish
 * @param {string} [options.selected]  id of the shade chosen at the start
 * @param {(shade: object) => void} [options.onPick]  called when the visitor picks another shade (not on select())
 * @param {(shade: object) => string} [options.label]  the swatch's name, e.g. translated
 * @param {(family: string) => string} [options.familyLabel]  a family's heading, e.g. 'red' → 'Rood'
 * @param {(finish: string) => string} [options.finishLabel]  a finish under the name, e.g. 'milky' → 'Melkachtig'
 * @param {string} [options.groupLabel]  the accessible name of the radiogroup, e.g. 'Gelkleuren'
 * @returns {{ select: (id: string) => object | null, el: HTMLElement }}  select() marks a shade without calling onPick
 */
export function palette(
  container,
  { shades = [], selected = null, onPick, label = (s) => s.name, familyLabel = (f) => f, finishLabel = (f) => f, groupLabel = '' } = {},
) {
  if (!container) throw new TypeError('palette() needs a container element');
  const key = nextKey();
  const root = html('div', 'ks-palette');
  root.setAttribute('role', 'radiogroup');
  if (groupLabel) root.setAttribute('aria-label', groupLabel);

  const families = new Map();
  for (const shade of shades) {
    if (!families.has(shade.family)) families.set(shade.family, []);
    families.get(shade.family).push(shade);
  }

  const radios = [];
  let current = null;

  const mark = (id) => {
    let hit = null;
    for (const radio of radios) {
      const on = radio.shade.id === id;
      radio.el.setAttribute('aria-checked', String(on));
      radio.el.tabIndex = on ? 0 : -1;
      if (on) hit = radio.shade;
    }
    if (!hit && radios.length) radios[0].el.tabIndex = 0;
    current = hit ? hit.id : null;
    return hit;
  };

  const choose = (shade) => {
    if (shade.id === current) return;
    mark(shade.id);
    if (typeof onPick === 'function') onPick(shade);
  };

  let f = 0;
  for (const [family, members] of families) {
    const block = html('div', 'ks-family');
    block.dataset.family = family;
    const heading = html('p', 'ks-family-name');
    heading.id = `${key}-family-${f++}`;
    heading.textContent = familyLabel(family);
    const row = html('div', 'ks-swatches');
    for (const shade of members) {
      const radio = html('button', 'ks-swatch');
      radio.type = 'button';
      radio.setAttribute('role', 'radio');
      radio.setAttribute('aria-checked', 'false');
      radio.setAttribute('aria-describedby', heading.id);
      radio.tabIndex = -1;
      radio.dataset.id = shade.id;
      radio.dataset.finish = shade.finish;
      const chip = html('span', 'ks-chip');
      chip.setAttribute('aria-hidden', 'true');
      const hex = hexOf(shade.hex);
      if (hex) {
        chip.style.setProperty('--ks-chip', hex);
        chip.style.setProperty('--ks-on', readableOn(hex));
      }
      chip.append(tick());
      const name = html('span', 'ks-swatch-name');
      name.textContent = label(shade);
      const finish = html('span', 'ks-swatch-finish');
      finish.textContent = finishLabel(shade.finish);
      radio.append(chip, name, finish);
      radio.addEventListener('click', () => choose(shade));
      row.append(radio);
      radios.push({ shade, el: radio });
    }
    block.append(heading, row);
    root.append(block);
  }

  root.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const at = radios.findIndex((radio) => radio.el === event.target);
    if (at < 0) return;
    const rtl = getComputedStyle(root).direction === 'rtl';
    const step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
    let to;
    if (step) to = (at + step + radios.length) % radios.length;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = radios.length - 1;
    else return;
    event.preventDefault();
    radios[to].el.focus();
    choose(radios[to].shade);
  });

  mark(selected && typeof selected === 'object' ? selected.id : selected);
  container.append(root);

  return { select: (id) => mark(id), el: root };
}
