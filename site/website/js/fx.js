// The moving layer's small scripts (the rest is css/motion.css). Nothing here is needed to use the site: every part
// checks that the device has a fine pointer and that the visitor did not ask for less motion.

const GLOSS = '.hero-photo, .craft-photo, .look-photo, .detail-photo, .more-card, .insta a, .menu-side';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

/** The colour of the coat that paints the next page: the visitor's last gel colour, kept in this browser. Each page's
 *  head reads it back before the first paint, so a new page arrives in it. */
export function coat(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? '')) return;
  document.documentElement.style.setProperty('--coat', hex);
  try {
    localStorage.setItem('blanche-coat', hex);
  } catch {
    // private mode: this page only
  }
}

/** Light sliding over a photo with the pointer, like a streak of light on a glossy nail. */
function gloss() {
  let on = null;
  let frame = 0;
  let last = null;
  const move = () => {
    frame = 0;
    const el = last?.target instanceof Element ? last.target.closest(GLOSS) : null;
    if (el !== on) {
      on?.classList.remove('gloss-on');
      el?.classList.add('gloss-on');
      on = el;
    }
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = ((last.clientX - r.left) / Math.max(1, r.width)) * 100;
    el.style.setProperty('--gx', `${Math.max(-20, Math.min(120, x)).toFixed(1)}%`);
  };
  addEventListener(
    'pointermove',
    (e) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(move);
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    on?.classList.remove('gloss-on');
    on = null;
  });
}

/** The Club card and the gift card lean towards the pointer, and the light on them follows it. */
function tilt() {
  addEventListener(
    'pointermove',
    (e) => {
      const card = e.target instanceof Element ? e.target.closest('.club-card, .gift-card') : null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.classList.add('tilting');
      card.style.setProperty('--rx', `${(-y * 12).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${(x * 16).toFixed(2)}deg`);
      card.style.setProperty('--px', `${((x + 0.5) * 100).toFixed(1)}%`);
      card.style.setProperty('--py', `${((y + 0.5) * 100).toFixed(1)}%`);
    },
    { passive: true },
  );
  addEventListener(
    'pointerout',
    (e) => {
      const card = e.target instanceof Element ? e.target.closest('.club-card, .gift-card') : null;
      if (!card || card.contains(e.relatedTarget)) return;
      card.classList.remove('tilting');
      for (const v of ['--rx', '--ry']) card.style.removeProperty(v);
    },
    { passive: true },
  );
}

export function fx() {
  if (calm()) return;
  if (fine()) {
    gloss();
    tilt();
  }
}
