// Headless Chrome over the DevTools protocol for Blanche's explainer film: a soft cursor, a ring around what the voice
// talks about, and the scene titles in Blanche's own type (Noto Serif Display and Instrument Sans from the website).
// Unlike Huidly's help films nothing is renamed: this film is Blanche's own, with its real name, place and stylists.
// Needs Node 22 or later (built-in WebSocket and fetch).
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Runs inside the page: the cursor, the ring and the titles. Only in the top page, never inside the phone. */
function overlay() {
  if (window.self !== window.top) return;
  const css = `
  @font-face{font-family:'VX Serif';src:url('/website/fonts/NotoSerifDisplay-Regular.woff') format('woff');font-weight:400}
  @font-face{font-family:'VX Serif';src:url('/website/fonts/NotoSerifDisplay-Italic.woff') format('woff');font-weight:400;font-style:italic}
  @font-face{font-family:'VX Sans';src:url('/website/fonts/InstrumentSans-400.woff2') format('woff2');font-weight:400}
  @font-face{font-family:'VX Sans';src:url('/website/fonts/InstrumentSans-600.woff2') format('woff2');font-weight:600}
  #vx-cursor{position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;
    background:rgba(64, 39, 42,.14);border:2px solid rgba(64, 39, 42,.55);box-shadow:0 2px 14px rgba(64, 39, 42,.16);
    pointer-events:none;z-index:2147483647;transition:transform .18s ease, background .18s ease, opacity .3s ease;opacity:0}
  #vx-cursor.on{opacity:1}
  #vx-cursor.down{transform:scale(.72);background:rgba(64, 39, 42,.3)}
  #vx-cursor::after{content:"";position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:rgba(64, 39, 42,.85)}
  #vx-ring{position:fixed;pointer-events:none;z-index:2147483646;border-radius:3px;border:2px solid rgba(64, 39, 42,.82);
    box-shadow:0 0 0 7px rgba(237,227,212,.55), 0 0 30px rgba(110,86,70,.28);opacity:0;transition:opacity .45s ease, left .5s ease, top .5s ease, width .5s ease, height .5s ease}
  #vx-ring.on{opacity:1}
  .vx-ripple{position:fixed;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:2px solid rgba(64, 39, 42,.55);
    pointer-events:none;z-index:2147483647;animation:vx-rip .6s ease-out forwards}
  @keyframes vx-rip{to{transform:scale(4.2);opacity:0}}
  #vx-label{position:fixed;left:32px;bottom:32px;z-index:2147483645;pointer-events:none;background:#fffdf8;border:1px solid #e7dcd8;
    padding:15px 22px 17px;min-width:260px;max-width:520px;box-shadow:0 14px 40px rgba(64, 39, 42,.14);opacity:0;transform:translateY(6px);
    transition:opacity .5s ease, transform .5s ease}
  #vx-label.on{opacity:1;transform:none}
  #vx-label .e{font:600 11px/1.2 'VX Sans',sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#7a6064;margin:0 0 8px}
  #vx-label .t{font:400 28px/1.08 'VX Serif',Georgia,serif;letter-spacing:-.01em;color:#40272a;margin:0}
  #vx-label .t em{font-style:italic}
  .vx-fade{transition:opacity .45s ease}
  .vx-hidden{opacity:0 !important}
  `;
  const add = () => {
    if (document.getElementById('vx-cursor')) return;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    const c = document.createElement('div');
    c.id = 'vx-cursor';
    const r = document.createElement('div');
    r.id = 'vx-ring';
    const l = document.createElement('div');
    l.id = 'vx-label';
    l.innerHTML = '<p class="e"></p><p class="t"></p>';
    document.body.append(c, r, l);
  };
  const rich = (s) => String(s ?? '').replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]).replace(/\*([^*]+)\*/g, '<em>$1</em>');
  let pos = { x: 960, y: 540 };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  window.__vx = {
    add,
    pos: () => pos,
    show(x, y) {
      add();
      const c = document.getElementById('vx-cursor');
      pos = { x, y };
      c.style.left = `${x}px`;
      c.style.top = `${y}px`;
      c.classList.add('on');
    },
    hide() {
      document.getElementById('vx-cursor')?.classList.remove('on');
    },
    move(x, y, ms) {
      add();
      const c = document.getElementById('vx-cursor');
      c.classList.add('on');
      const from = { ...pos };
      const t0 = performance.now();
      return new Promise((done) => {
        const step = (now) => {
          const t = Math.min(1, (now - t0) / ms);
          const k = ease(t);
          const arc = Math.sin(Math.PI * t) * Math.min(60, Math.hypot(x - from.x, y - from.y) * 0.08);
          pos = { x: from.x + (x - from.x) * k, y: from.y + (y - from.y) * k - arc };
          c.style.left = `${pos.x}px`;
          c.style.top = `${pos.y}px`;
          if (t < 1) requestAnimationFrame(step);
          else {
            pos = { x, y };
            done(true);
          }
        };
        requestAnimationFrame(step);
      });
    },
    press(down) {
      const c = document.getElementById('vx-cursor');
      c?.classList.toggle('down', down);
      if (down) {
        const r = document.createElement('div');
        r.className = 'vx-ripple';
        r.style.left = `${pos.x}px`;
        r.style.top = `${pos.y}px`;
        document.body.appendChild(r);
        setTimeout(() => r.remove(), 700);
      }
    },
    ring(box, pad = 8) {
      add();
      const r = document.getElementById('vx-ring');
      if (!box) {
        r.classList.remove('on');
        return;
      }
      r.style.left = `${box.x - pad}px`;
      r.style.top = `${box.y - pad}px`;
      r.style.width = `${box.w + pad * 2}px`;
      r.style.height = `${box.h + pad * 2}px`;
      r.classList.add('on');
    },
    /** The small card at the bottom left of a full-screen scene (website, panel), shown for `ms` and then faded out
     *  so it never hides the screen for long; null hides it. */
    label(spec, ms = 0) {
      add();
      const l = document.getElementById('vx-label');
      clearTimeout(window.__vxLabelTimer);
      if (!spec) return l.classList.remove('on');
      const fill = () => {
        l.querySelector('.e').textContent = spec.eyebrow ?? '';
        l.querySelector('.t').innerHTML = rich(spec.title);
        l.classList.add('on');
        if (ms) window.__vxLabelTimer = setTimeout(() => l.classList.remove('on'), ms);
      };
      if (l.classList.contains('on')) {
        l.classList.remove('on');
        window.__vxLabelTimer = setTimeout(fill, 450);
      } else fill();
    },
    /** The words beside the phone (the app on a computer): eyebrow, title with *italic* parts, and a line of text. */
    side(spec) {
      const box = document.querySelector('.bd-text');
      if (!box) return false;
      const [script, eyebrow, h1, text, phoneLine, full] = [box.children[0], box.querySelector('p'), box.querySelector('h1'), box.querySelectorAll('p')[1], box.querySelectorAll('p')[2], box.querySelector('button')];
      if (phoneLine) phoneLine.style.display = 'none';
      if (full) full.style.display = 'none';
      const parts = [eyebrow, h1, text].filter(Boolean);
      parts.forEach((el) => el.classList.add('vx-fade', 'vx-hidden'));
      setTimeout(() => {
        if (eyebrow) eyebrow.textContent = spec.eyebrow ?? '';
        if (h1) {
          // The app's italic face, read from its own title the first time.
          const em = h1.querySelector('em');
          if (em && !window.__vxEm) window.__vxEm = getComputedStyle(em).fontFamily;
          const font = window.__vxEm ?? '';
          h1.innerHTML = rich(spec.title);
          h1.querySelectorAll('em').forEach((e) => {
            if (font) {
              e.style.fontFamily = font;
              e.style.fontStyle = 'normal';
            }
          });
        }
        if (text) text.textContent = spec.text ?? '';
        parts.forEach((el) => el.classList.remove('vx-hidden'));
      }, 460);
      void script;
      return true;
    },
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add);
  else add();
}

export async function openChrome({ port = 9360, width = 1920, height = 1080, scale = 1 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'blanche-film-'));
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--hide-scrollbars',
    '--no-first-run',
    '--force-color-profile=srgb',
    '--font-render-hinting=none',
    '--autoplay-policy=no-user-gesture-required',
    `--window-size=${width},${height}`,
    'about:blank',
  ], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(200);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      target = list.find((t) => t.type === 'page');
    } catch {
      // Chrome is still starting.
    }
  }
  if (!target) throw new Error('Chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0;
  const pending = new Map();
  const handlers = new Map();
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else if (msg.method && handlers.has(msg.method)) {
      for (const h of handlers.get(msg.method)) h(msg.params);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++seq;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const on = (method, fn) => {
    if (!handlers.has(method)) handlers.set(method, []);
    handlers.get(method).push(fn);
  };
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(`${expression.slice(0, 120)}: ${r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text}`);
    return r.result?.result?.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${overlay})();` });

  const close = () => {
    try {
      ws.close();
    } catch {
      // Already closed.
    }
    try {
      execFileSync('pkill', ['-P', String(chrome.pid), '-f', 'crashpad']);
    } catch {
      // None left.
    }
    chrome.kill();
  };
  return { send, on, evaluate, close, width, height };
}
