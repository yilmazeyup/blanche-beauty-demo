// Writes site/website/img/coat.svg: the mask that paints a new page on like a coat of gel polish. A nail is painted in
// three strokes from the cuticle to the tip: the middle first, then the left, then the right; the mask does the same over
// the whole screen. It is a strip of frames side by side; CSS steps through them (mask-position, steps()), so the
// strokes grow without any script. Each frame is 100 × 100 and stretched to the screen (preserveAspectRatio none).
// Usage: node scripts/coat-mask.mjs
import fs from 'node:fs';

const FRAMES = 24;
// Three strokes: where each one runs, how wide it is, and when in the coat it is drawn (0 → 1).
const STROKES = [
  { d: 'M51 118 C 48 72, 54 30, 50 -16', width: 46, from: 0, to: 0.5 },
  { d: 'M18 120 C 14 74, 21 28, 16 -18', width: 48, from: 0.24, to: 0.76 },
  { d: 'M84 119 C 80 70, 87 32, 83 -17', width: 48, from: 0.48, to: 1 },
];
const LENGTH = 140; // longer than every path, so a full dash always covers it

const ease = (t) => 1 - (1 - t) ** 1.6; // a brush starts fast and slows towards the tip
const frames = [];
for (let k = 0; k < FRAMES; k++) {
  const t = k / (FRAMES - 1);
  const paths = STROKES.map((s) => {
    const p = Math.min(1, Math.max(0, (t - s.from) / (s.to - s.from)));
    if (p <= 0) return '';
    const dash = p >= 1 ? `${LENGTH} 0` : `${(ease(p) * LENGTH).toFixed(1)} ${LENGTH}`;
    return `<path d="${s.d}" stroke-width="${s.width}" stroke-dasharray="${dash}" pathLength="${LENGTH}"/>`;
  }).join('');
  frames.push(`<g transform="translate(${k * 100} 0)" clip-path="url(#f)">${paths}</g>`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FRAMES * 100} 100" width="${FRAMES * 100}" height="100" preserveAspectRatio="none">
<!-- ${FRAMES} frames of three gel-polish strokes, written by scripts/coat-mask.mjs -->
<defs><clipPath id="f"><rect width="100" height="100"/></clipPath></defs>
<g fill="none" stroke="#000" stroke-linecap="round">
${frames.join('\n')}
</g>
</svg>
`;
const out = new URL('../site/website/img/coat.svg', import.meta.url);
fs.writeFileSync(out, svg);
console.log(`coat.svg: ${FRAMES} frames, ${svg.length} bytes`);
