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

/** A box that hides what is below it, around one word (or the whole title), with the word inside it. */
function lineBox(content) {
  const box = document.createElement('span');
  box.className = 'ln';
  const word = document.createElement('span');
  if (content) word.append(content);
  box.append(word);
  return box;
}

/** Counts the lines as laid out, so each line rises a beat after the one above it, its words one after the other. */
function countLines(title) {
  let line = -1;
  let word = 0;
  let top = null;
  for (const box of title.querySelectorAll(':scope > .ln')) {
    if (top === null || box.offsetTop > top + 4) {
      line += 1;
      word = 0;
      top = box.offsetTop;
    }
    box.firstChild.style.setProperty('--ln', line);
    box.firstChild.style.setProperty('--w', word++);
  }
}

/**
 * Titles rise line by line out of their own line, as if written onto the page (css/motion.css). Each word goes into a
 * box that hides what is below it; the italic word with its swipe stays one piece. Right-to-left titles rise as one
 * piece: separate boxes would break the order of a Latin name inside an Arabic sentence. The titles that wait for
 * their turn (js/core.js reveal()) and the page's own title get it; the opening on the home page has its own.
 */
export function lines(root = document) {
  if (calm()) return;
  for (const title of root.querySelectorAll('[data-reveal] .title, .page-head .display')) {
    if (title.dataset.lines !== undefined) continue;
    title.dataset.lines = '';
    if (document.documentElement.dir === 'rtl') {
      const box = lineBox();
      box.firstChild.append(...title.childNodes);
      title.append(box);
      continue;
    }
    for (const node of [...title.childNodes]) {
      if (node.nodeType === Node.TEXT_NODE) {
        const words = document.createDocumentFragment();
        for (const part of node.textContent.split(/(\s+)/)) {
          if (part) words.append(/^\s+$/.test(part) ? part : lineBox(document.createTextNode(part)));
        }
        node.replaceWith(words);
      } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'BR') {
        const box = lineBox();
        node.replaceWith(box);
        box.firstChild.append(node);
      }
    }
    countLines(title);
    document.fonts?.ready.then(() => countLines(title));
  }
}

/**
 * Over a price list, the treatment's own photo comes along with the pointer: a little behind it, leaning with its
 * speed, on whichever side has room. Rows carry the photo's URL in data-photo.
 */
function follow() {
  const card = document.createElement('div');
  card.className = 'float-photo';
  card.setAttribute('aria-hidden', 'true');
  const pic = document.createElement('img');
  pic.alt = '';
  pic.decoding = 'async';
  card.append(pic);
  document.body.append(card);
  let x = 0;
  let y = 0;
  let tx = 0;
  let ty = 0;
  let frame = 0;
  let row = null;
  const loop = () => {
    frame = 0;
    x += (tx - x) * 0.2;
    y += (ty - y) * 0.2;
    const lean = Math.max(-9, Math.min(9, (tx - x) * 0.12));
    card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${lean.toFixed(2)}deg)`;
    if (Math.abs(tx - x) + Math.abs(ty - y) > 0.4) frame = requestAnimationFrame(loop);
  };
  addEventListener(
    'pointermove',
    (e) => {
      const hit = e.target instanceof Element ? e.target.closest('[data-photo]') : null;
      const w = card.offsetWidth;
      const h = card.offsetHeight;
      const after = document.documentElement.dir === 'rtl' ? e.clientX - 32 - w : e.clientX + 32;
      tx = after + w > innerWidth - 12 || after < 12 ? (after < e.clientX ? e.clientX + 32 : e.clientX - 32 - w) : after;
      ty = Math.max(92, Math.min(innerHeight - h - 12, e.clientY - h / 2));
      if (hit !== row) {
        if (hit && !row) {
          x = tx; // appears at the pointer, never flying in from where it last was
          y = ty;
        }
        row = hit;
        card.classList.toggle('on', Boolean(hit));
        if (hit && pic.getAttribute('src') !== hit.dataset.photo) {
          pic.src = hit.dataset.photo;
          card.classList.remove('swap');
          void card.offsetWidth;
          card.classList.add('swap');
        }
      }
      if (!frame) frame = requestAnimationFrame(loop);
    },
    { passive: true },
  );
  // A wheel moves the rows under a resting pointer: the photo steps aside until the pointer moves again.
  addEventListener(
    'scroll',
    () => {
      row = null;
      card.classList.remove('on');
    },
    { passive: true },
  );
}

/**
 * Photos left behind by the pointer on a stage, like a stack of prints dealt one by one, each fading as the next
 * lands. While nobody points (on a phone, or before the mouse comes), an invisible hand draws a slow figure of eight
 * across the stage instead. Needs the signal of the page drawing it, so a new drawing stops the old stage.
 */
export function trail(stage, urls, signal) {
  if (!stage || !urls.length || calm()) return;
  const layer = document.createElement('div');
  layer.className = 'trail';
  layer.setAttribute('aria-hidden', 'true');
  stage.prepend(layer);
  for (const url of urls) new Image().src = url;
  let n = 0;
  let last = null;
  let pointing = false;
  let seen = false;
  let frame = 0;
  const deal = (x, y) => {
    const gap = Math.max(80, stage.clientWidth / 11);
    if (last && Math.hypot(x - last[0], y - last[1]) < gap) return;
    last = [x, y];
    const print = document.createElement('img');
    print.alt = '';
    print.src = urls[n++ % urls.length];
    print.style.left = `${x.toFixed(0)}px`;
    print.style.top = `${y.toFixed(0)}px`;
    print.style.setProperty('--r', `${(Math.random() * 14 - 7).toFixed(1)}deg`);
    print.addEventListener('animationend', () => print.remove());
    layer.append(print);
    while (layer.childElementCount > 9) layer.firstElementChild.remove();
  };
  stage.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      pointing = true;
      const r = stage.getBoundingClientRect();
      deal(e.clientX - r.left, e.clientY - r.top);
    },
    { passive: true, signal },
  );
  stage.addEventListener(
    'pointerleave',
    () => {
      pointing = false;
      last = null;
    },
    { signal },
  );
  const wander = (now) => {
    frame = 0;
    if (!seen || signal.aborted) return;
    if (!pointing) {
      const t = now / 1000;
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      deal(w / 2 + Math.sin(t * 0.7) * w * 0.36, h / 2 + Math.sin(t * 1.4) * h * 0.26);
    }
    frame = requestAnimationFrame(wander);
  };
  const io = new IntersectionObserver(
    ([entry]) => {
      seen = entry.isIntersecting;
      if (seen && !frame) frame = requestAnimationFrame(wander);
    },
    { threshold: 0.25 },
  );
  io.observe(stage);
  signal.addEventListener('abort', () => io.disconnect());
}

export function fx() {
  if (calm()) return;
  if (fine()) {
    gloss();
    tilt();
    follow();
  }
}
