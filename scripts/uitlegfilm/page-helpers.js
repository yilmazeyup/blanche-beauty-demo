// Runs inside the page during a recording: finds what a scene talks about (by its text on screen, its placeholder,
// its label or a CSS selector), scrolls it calmly into view and reports where it is, so the recorder can move the soft
// cursor there and click it like a person would.
(() => {
  const norm = (s) => (s ?? '').replace(/[\u200b-\u200f\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  const visible = (el) => {
    if (!el || !el.isConnected) return false;
    if (el.closest('[hidden], [aria-hidden="true"], .is-closed')) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) === 0) return false;
    return true;
  };
  const CLICKABLE = 'button, a, [role="tab"], [role="button"], [role="option"], [role="switch"], [role="checkbox"], label, summary, select, input, textarea, tr, li, .pk-appt, [data-appt]';

  function scopes(within) {
    if (!within) return [document];
    if (within.startsWith('css:')) return [...document.querySelectorAll(within.slice(4))].filter(visible);
    // A card or panel by its title.
    const titles = [...document.querySelectorAll('h1, h2, h3, .card-title, .pk-card-title, .drawer-title, .pk-subtitle')].filter((t) => visible(t) && norm(t.textContent).includes(within));
    return titles.map((t) => t.closest('.card, .pk-card, section, [role="dialog"], .drawer, .pk-modal, .pk-dt, .pk-file') ?? t.parentElement);
  }

  function candidates(spec) {
    const roots = scopes(spec.within);
    const out = [];
    for (const root of roots) {
      if (spec.css) {
        let els = [...root.querySelectorAll(spec.css)];
        if (spec.text) {
          const w = norm(spec.text);
          els = els.filter((el) => {
            const t = norm(el.textContent);
            return spec.starts ? t.startsWith(w) : spec.exact === false ? t.includes(w) : t === w;
          });
        }
        out.push(...els);
        continue;
      }
      if (spec.ph) {
        out.push(...[...root.querySelectorAll('input, textarea')].filter((el) => (el.getAttribute('placeholder') ?? '').includes(spec.ph)));
        continue;
      }
      if (spec.aria) {
        out.push(...[...root.querySelectorAll('[aria-label], [title]')].filter((el) => norm(el.getAttribute('aria-label') ?? el.getAttribute('title')).includes(spec.aria)));
        continue;
      }
      if (spec.label) {
        for (const l of root.querySelectorAll('label, .pk-field-label, .field-label, span, small, dt')) {
          if (norm(l.textContent) !== spec.label && !(spec.loose && norm(l.textContent).startsWith(spec.label))) continue;
          let ctl = l.htmlFor ? document.getElementById(l.htmlFor) : l.querySelector('input, select, textarea, button');
          if (!ctl) {
            let box = l.parentElement;
            for (let i = 0; i < 3 && box && !ctl; i++, box = box.parentElement) ctl = box.querySelector('input, select, textarea, [role="combobox"], button');
          }
          if (ctl) out.push(ctl);
        }
        continue;
      }
      const want = norm(spec.text);
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
      while (walk.nextNode()) {
        const el = walk.currentNode;
        if (el.id === 'vx-cursor' || el.id === 'vx-ring') continue;
        const t = norm(el.textContent);
        const tl = t.toLowerCase();
        const wl = want.toLowerCase();
        if (spec.exact === false ? tl.includes(wl) : tl === wl) out.push(el);
      }
    }
    return out.filter(visible);
  }

  function pick(spec) {
    if (typeof spec === 'string') spec = spec.startsWith('css:') ? { css: spec.slice(4) } : { text: spec };
    let list = candidates(spec);
    if (!spec.css && !spec.ph && !spec.label && !spec.aria) {
      // The deepest element with the text, then the thing you click around it.
      list = list.filter((el) => !list.some((o) => o !== el && el.contains(o)));
    }
    if (spec.near) {
      const ref = pick(spec.near);
      if (ref) {
        const rr = ref.getBoundingClientRect();
        list.sort((a, b) => {
          const ra = a.getBoundingClientRect();
          const rb = b.getBoundingClientRect();
          return Math.hypot(ra.x - rr.x, ra.y - rr.y) - Math.hypot(rb.x - rr.x, rb.y - rr.y);
        });
      }
    }
    let el = list[spec.nth ?? 0];
    if (!el) return null;
    if (spec.up !== false && !spec.css) {
      const c = el.closest(CLICKABLE);
      if (c && c !== document.body && (el.contains(c) || c.contains(el))) {
        const rc = c.getBoundingClientRect();
        // Not a whole table row or list when the text is a small part of it.
        if (!(c.tagName === 'TR' || c.tagName === 'LI') || spec.row) el = c;
        else if (rc.height < 90) el = spec.row ? c : el;
      }
    }
    if (spec.parent) for (let i = 0; i < spec.parent; i++) el = el.parentElement ?? el;
    if (spec.closest) el = el.closest(spec.closest) ?? el;
    return el;
  }

  function scroller(el) {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const st = getComputedStyle(p);
      if (/(auto|scroll|overlay)/.test(st.overflowY) && p.scrollHeight > p.clientHeight + 4) return p;
    }
    return document.scrollingElement;
  }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function animateScroll(sc, to, ms) {
    const from = sc.scrollTop;
    const max = sc.scrollHeight - sc.clientHeight;
    to = Math.max(0, Math.min(max, to));
    if (Math.abs(to - from) < 2) return Promise.resolve();
    const t0 = performance.now();
    return new Promise((done) => {
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms);
        sc.scrollTop = from + (to - from) * ease(t);
        if (t < 1) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
  }

  const box = (el) => {
    let r = el.getBoundingClientRect();
    // A heading or a line of text is as wide as its column: use the text itself.
    if (!el.matches('button, a, input, select, textarea, [role="tab"], [role="button"], [role="switch"], label, tr, li, canvas, img, svg') && el.children.length < 6) {
      const range = document.createRange();
      range.selectNodeContents(el);
      const t = range.getBoundingClientRect();
      if (t.width > 4 && t.height > 4 && t.width < r.width - 8) r = t;
    }
    return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
  };

  window.__vxPick = pick;
  /** Where the element is; scrolls it calmly into view first when it is not (or `block` asks for a place). */
  window.__vxLocate = async (spec, opts = {}) => {
    const el = pick(spec);
    if (!el) return null;
    window.__vxLast = el;
    const sc = scroller(el);
    const view = sc === document.scrollingElement ? { top: 0, bottom: innerHeight } : sc.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const top = view.top + 90;
    const bottom = view.bottom - 70;
    const want = opts.block;
    if (want || r.top < top || r.bottom > bottom) {
      let target;
      if (want === 'start') target = sc.scrollTop + (r.top - top) - 10;
      else if (want === 'center' || r.height > bottom - top) target = sc.scrollTop + (r.top - (top + (bottom - top) / 2 - Math.min(r.height, bottom - top) / 2));
      else if (r.top < top) target = sc.scrollTop + (r.top - top) - 20;
      else target = sc.scrollTop + (r.bottom - bottom) + 40;
      await animateScroll(sc, target, opts.ms ?? 1100);
      await new Promise((d) => setTimeout(d, 120));
    }
    return box(el);
  };
  window.__vxBox = (spec) => {
    const el = pick(spec);
    return el ? box(el) : null;
  };
  window.__vxScrollBy = (px, ms = 1200, spec) => {
    const el = spec ? pick(spec) : document.querySelector('main') ?? document.body;
    const sc = el ? scroller(el.firstElementChild ?? el) : document.scrollingElement;
    return animateScroll(sc, sc.scrollTop + px, ms);
  };
  window.__vxScrollTop = (ms = 900, spec) => {
    const el = spec ? pick(spec) : document.querySelector('main') ?? document.body;
    const sc = el ? scroller(el.firstElementChild ?? el) : document.scrollingElement;
    return animateScroll(sc, 0, ms);
  };
  /** A select gets a new value the way React notices it. */
  window.__vxSelect = (spec, option) => {
    const el = pick(spec);
    const sel = el?.tagName === 'SELECT' ? el : el?.querySelector('select');
    if (!sel) return false;
    const opt = [...sel.options].find((o) => norm(o.textContent) === option || norm(o.textContent).startsWith(option) || o.value === option);
    if (!opt) return false;
    const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    set.call(sel, opt.value);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  };
  window.__vxFocus = (spec) => {
    const el = pick(spec);
    const input = el?.matches('input, textarea') ? el : el?.querySelector('input, textarea');
    input?.focus();
    return Boolean(input);
  };

  // The app on a computer runs inside a drawn phone (an iframe of the same address). These run in the page around it and
  // reach into the phone, so the recorder can point at and scroll what is inside, in the page's own coordinates.
  const phone = () => document.querySelector('iframe[name="blanche-device"]') ?? document.querySelector('iframe');
  const outer = (fr, b) => {
    const r = fr.getBoundingClientRect();
    const sx = fr.clientWidth ? r.width / (fr.clientWidth + fr.clientLeft * 2) : 1;
    const sy = fr.clientHeight ? r.height / (fr.clientHeight + fr.clientTop * 2) : 1;
    const x = r.x + (fr.clientLeft + b.x) * sx;
    const y = r.y + (fr.clientTop + b.y) * sy;
    return { x, y, w: b.w * sx, h: b.h * sy, cx: x + (b.w * sx) / 2, cy: y + (b.h * sy) / 2 };
  };
  window.__vxLocateIn = async (spec, opts = {}) => {
    const fr = phone();
    const w = fr?.contentWindow;
    if (!w?.__vxLocate) return null;
    const b = await w.__vxLocate(spec, opts);
    return b ? outer(fr, b) : null;
  };
  window.__vxIn = (expr) => {
    const w = phone()?.contentWindow;
    return w ? w.eval(expr) : null;
  };
  /** Scrolls the biggest scrolling box of the page (the app's screens scroll inside a box, not the page). */
  window.__vxScrollMain = (px, ms = 1200) => {
    let best = document.scrollingElement;
    let area = 0;
    for (const el of document.querySelectorAll('div, main, section')) {
      const st = getComputedStyle(el);
      if (!/(auto|scroll)/.test(st.overflowY) || el.scrollHeight <= el.clientHeight + 4 || !visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width * r.height > area) {
        area = r.width * r.height;
        best = el;
      }
    }
    return animateScroll(best, best.scrollTop + px, ms);
  };
  /** The code from a local Huidly is filled in by itself: read it, empty the field, so the recorder can type it. */
  window.__vxTakeCode = () => {
    const input = [...document.querySelectorAll('input')].find((el) => /^\d{6}$/.test(el.value));
    if (!input) return null;
    const code = input.value;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(input, '');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
    return code;
  };
  // Hints that exist only on a test computer (the local Huidly's code) are not part of the film.
  const hideDev = () => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode;
      if (/^Testcode van de Huidly/.test(n.nodeValue.trim()) && n.parentElement) n.parentElement.style.display = 'none';
    }
  };
  const watchDev = () => {
    if (!document.body) return;
    hideDev();
    new MutationObserver(hideDev).observe(document.body, { subtree: true, childList: true, characterData: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchDev);
  else watchDev();
})();
