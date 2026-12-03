// Records Blanche's explainer film from the local demo site and the local Huidly, scene by scene (film.mjs):
//   node record.mjs [--probe] [--from <n>] [--to <n>] [--port 9362] [--keep-frames]
// Needs: the built site served on :8099 (npm run site, then npm run site:serve) and a local Huidly on :7071 with
// HUIDLY_DEV=1 (it hands out sign-in codes itself and sends no mail), with Blanche's test data and the sample client
// (huidly/api: node scripts/blanche-test-data.mjs refresh; … member lotte@example.com "Lotte de Vries").
// The app's request and the panel's confirmation in the film really happen, on that local Huidly only.
//
// Writes <work>/raw/blanche-uitleg.mp4 (1920 × 1080, 30 fps, no sound) and <work>/raw/blanche-uitleg.timeline.json
// (per scene: its take, where it starts and ends, when its actions are done, and its quiet moments, so assemble.mjs
// can fit each scene to the voice). Each scene is held as long as its words will take (about 15 characters a second,
// the pace of the Dutch voice), or as long as its actions, whichever is longer.
// --probe: no capture, no waiting for the words; a screenshot after every scene in <work>/probe/ to check the steps.
// <work> is $FILM_WORK, by default work/ next to this file (git-ignored).
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openChrome, sleep } from './cdp.mjs';
import { film } from './film.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..');
const WORK = process.env.FILM_WORK ?? join(HERE, 'work');
const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const probe = args.includes('--probe');
const keepFrames = args.includes('--keep-frames');
const port = Number(opt('port', 9362));
const from = Number(opt('from', 1));
const to = Number(opt('to', film.scenes.length));
const SITE = process.env.FILM_SITE ?? 'http://localhost:8099';
const API = 'http://localhost:7071/api/klant/blanche';
const CPS = 15;

const scenes = film.scenes.map((s, i) => ({ ...s, n: i + 1, say: s.say ?? s.text })).filter((s) => s.n >= from && s.n <= to);
const log = (...a) => console.log('[film]', ...a);

// The opening and closing page lives only in the local build while recording.
mkdirSync(join(REPO, '_site', '_film'), { recursive: true });
copyFileSync(join(HERE, 'stage.html'), join(REPO, '_site', '_film', 'stage.html'));

async function post(path, body) {
  const res = await fetch(`${API}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(`${path}: ${res.status} ${JSON.stringify(json).slice(0, 200)}`);
  return json;
}
/** The panel's team connection, as the panel itself keeps it after an e-mail code (key blanche-team). */
async function teamToken(email) {
  const { devCode } = await post('auth/code', { email, locale: 'nl' });
  if (!devCode) throw new Error('no devCode: is the local Huidly running with HUIDLY_DEV=1?');
  const got = await post('auth/token', { email, code: devCode, team: true });
  return JSON.stringify({ token: got.token, expiresAt: got.expiresAt, team: got.team, api: API });
}

const b = await openChrome({ port });
await b.send('Emulation.setTimezoneOverride', { timezoneId: 'Europe/Amsterdam' });
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(join(HERE, 'page-helpers.js'), 'utf8') });
// Leftovers of earlier local tests (the dev client "Test Blanche" and its requests and orders) stay out of the picture.
await b.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => { if (window.self !== window.top) return;
    const junk = /(^|[\\s·])Test( Blanche| B\\.)?(?=$|[\\s·,])/;
    const hide = () => document.querySelectorAll('#requests li, #shop li, #shop tr, #studio li, #refills li').forEach((el) => {
      const name = el.querySelector('.req-name');
      const text = (name ?? el).textContent.trim();
      if (junk.test(text) && el.style.display !== 'none') el.style.display = 'none';
    });
    const go = () => { hide(); new MutationObserver(hide).observe(document.body, { subtree: true, childList: true, characterData: true }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go(); })();`,
});

// A clean start: signed out on the website and in the app, the panel connected to the local Huidly.
await b.send('Page.navigate', { url: `${SITE}/website/?api=local` });
await sleep(1500);
await b.evaluate(`localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('blanche-api', 'local'); true`);
await b.evaluate(`localStorage.setItem('blanche-team', ${JSON.stringify(await teamToken(film.team.email))}); true`);
if (from > 1 && scenes[0]?.phone && !scenes[0].steps.some((s) => s.typeCode || s.type === film.client.email)) {
  // Starting later in the film: the client is already signed in.
  const { devCode } = await post('auth/code', { email: film.client.email, locale: 'nl' });
  const got = await post('auth/token', { email: film.client.email, code: devCode });
  await b.evaluate(`localStorage.setItem('blanche-token', ${JSON.stringify(got.token)}); localStorage.setItem('blanche-me', ${JSON.stringify(JSON.stringify(got.me))}); true`);
}

// ---------- actions ----------
let cursor = { x: 1500, y: 620 };
let scene = null;
let code = null;
const inPhone = (s) => s.phone ?? scene?.phone ?? false;

async function locate(target, opts = {}, phone = false) {
  const fn = phone ? '__vxLocateIn' : '__vxLocate';
  const box = await b.evaluate(`window.${fn}(${JSON.stringify(target)}, ${JSON.stringify(opts)})`);
  if (!box) throw new Error(`not found${phone ? ' in the phone' : ''}: ${JSON.stringify(target)}`);
  return box;
}
async function moveTo(x, y, ms = 900) {
  await b.evaluate(`window.__vx.move(${x}, ${y}, ${ms})`);
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  cursor = { x, y };
}
const aim = (box, at) => {
  if (at === 'left') return { x: box.x + Math.min(40, box.w / 4), y: box.cy };
  if (Array.isArray(at)) return { x: box.x + box.w * at[0], y: box.y + box.h * at[1] };
  return { x: box.cx, y: box.cy };
};
async function ring(target, pad, phone = false) {
  if (!target) return b.evaluate(`window.__vx.ring(null)`);
  const box = typeof target === 'object' && 'w' in target ? target : await locate(target, {}, phone);
  await b.evaluate(`window.__vx.ring(${JSON.stringify(box)}, ${pad ?? 8})`);
}
async function click(box, at) {
  const p = aim(box, at);
  await moveTo(p.x, p.y, Math.max(600, Math.min(1100, Math.hypot(p.x - cursor.x, p.y - cursor.y) * 1.1)));
  await sleep(160);
  await b.evaluate(`window.__vx.press(true)`);
  await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(90);
  await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', buttons: 0, clickCount: 1 });
  await b.evaluate(`window.__vx.press(false)`);
}
let idles = null;
async function idle(ms) {
  const a = Date.now() / 1000;
  await sleep(ms);
  if (idles) idles.push([a, Date.now() / 1000]);
}
async function typeText(text, speed = 85) {
  for (const ch of text) {
    await b.send('Input.insertText', { text: ch });
    await sleep(speed);
  }
}

async function run(step) {
  const s = typeof step === 'number' ? { wait: step } : step;
  const phone = inPhone(s);
  if (s.wait) return idle(s.wait);
  if (s.eval) return b.evaluate(s.eval);
  if (s.rest) return moveTo(s.rest[0], s.rest[1], s.ms ?? 900);
  if (s.hideCursor) return b.evaluate(`window.__vx.hide()`);
  if (s.unring) return ring(null);
  if (s.scrollBy) {
    if (phone) return b.evaluate(`window.__vxIn(${JSON.stringify(`window.__vxScrollMain(${s.scrollBy}, ${s.ms ?? 1400})`)})`);
    return b.evaluate(`window.__vxScrollBy(${s.scrollBy}, ${s.ms ?? 1400})`);
  }
  if (s.scroll) {
    const box = await locate(s.scroll, { block: s.block ?? 'start', ms: s.ms }, phone);
    if (s.withRing) await ring(box, s.pad);
    return;
  }
  if (s.shot) {
    if (!probe) return;
    const r = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 });
    writeFileSync(join(WORK, 'probe', `x-${s.shot}.jpg`), Buffer.from(r.result.data, 'base64'));
    return;
  }
  if (s.takeCode) {
    // The local Huidly fills the code in at once; it is taken out and typed in the next scene, as a client would.
    for (let i = 0; i < 20 && !code; i++) {
      code = await b.evaluate(`window.__vxIn('window.__vxTakeCode()')`);
      if (!code) await sleep(100);
    }
    if (!code) throw new Error('no code in the phone');
    return idle(s.after ?? 600);
  }
  if (s.typeCode) {
    if (!code) throw new Error('no code taken yet');
    await sleep(200);
    await typeText(code, 140);
    return idle(s.after ?? 600);
  }
  if (s.point) {
    const box = await locate(s.point, { block: s.block, ms: s.scrollMs }, phone);
    const p = aim(box, s.at);
    if (s.ring !== false) await ring(box, s.pad);
    await moveTo(p.x, p.y, s.ms ?? 950);
    return idle(s.after ?? 250);
  }
  if (s.click) {
    const box = await locate(s.click, { block: s.block, ms: s.scrollMs }, phone);
    if (s.ring) await ring(box, s.pad);
    await click(box, s.at);
    if (s.ring && !s.keepRing) setTimeout(() => void ring(null), 500);
    return idle(s.after ?? 900);
  }
  if (s.select) {
    const box = await locate(s.select, { block: s.block }, phone);
    await ring(box, s.pad);
    await click(box, s.at);
    await sleep(350);
    await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    const ok = await b.evaluate(`window.__vxSelect(${JSON.stringify(s.select)}, ${JSON.stringify(s.value)})`);
    if (!ok) log('select failed', JSON.stringify(s.select), s.value);
    setTimeout(() => void ring(null), 900);
    return idle(s.after ?? 800);
  }
  if (s.type !== undefined) {
    if (s.into) {
      const box = await locate(s.into, { block: s.block }, phone);
      await ring(box, s.pad);
      await click(box, s.at ?? 'left');
      if (!phone) await b.evaluate(`window.__vxFocus(${JSON.stringify(s.into)})`);
      await sleep(250);
    }
    await typeText(s.type, s.speed ?? 85);
    setTimeout(() => void ring(null), 400);
    return idle(s.after ?? 600);
  }
  throw new Error(`unknown step ${JSON.stringify(s)}`);
}

/** Loads a scene's page, waits until it has settled, and sets the words that go with it. */
async function open(sc) {
  await b.evaluate(`window.__vx.ring(null); window.__vx.label(null); true`).catch(() => {});
  await b.send('Page.navigate', { url: `${SITE}${sc.open}` });
  await sleep(sc.settle ?? 4000);
  await b.evaluate(`document.fonts.ready.then(() => true)`);
  if (sc.open.startsWith('/_film/')) await b.evaluate(`window.stage.ready().then(() => true)`);
  if (sc.phone) {
    // The app inside the phone is ready once its tab bar is there.
    for (let i = 0; i < 40; i++) {
      const ready = await b.evaluate(`!!window.__vxIn && !!window.__vxIn('document.body && document.body.innerText.includes("Profiel")')`).catch(() => false);
      if (ready) break;
      await sleep(250);
    }
    await sleep(600);
  }
}
async function words(sc) {
  if (sc.side) await b.evaluate(`window.__vx.side(${JSON.stringify(sc.side)})`);
  if (sc.label) await b.evaluate(`window.__vx.label(${JSON.stringify(sc.label)}, ${sc.labelMs ?? 3800})`);
}

// ---------- probe ----------
if (probe) {
  const dir = join(WORK, 'probe');
  mkdirSync(dir, { recursive: true });
  let bad = 0;
  for (const sc of scenes) {
    scene = sc;
    if (sc.open) await open(sc);
    await words(sc);
    if (!sc.open?.startsWith('/_film/')) await b.evaluate(`window.__vx.show(${cursor.x}, ${cursor.y})`);
    for (const step of sc.steps) {
      try {
        await run(step);
      } catch (e) {
        bad++;
        log(`scene ${sc.n} step failed:`, e.message);
      }
    }
    await sleep(700);
    const r = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 72 });
    writeFileSync(join(dir, `scene-${String(sc.n).padStart(2, '0')}.jpg`), Buffer.from(r.result.data, 'base64'));
    log(`scene ${sc.n} done`);
  }
  b.close();
  log(`probe done, ${bad} failed steps; screenshots in ${dir}`);
  process.exit(bad ? 2 : 0);
}

// ---------- capture ----------
const frameDir = join(WORK, 'frames');
rmSync(frameDir, { recursive: true, force: true });
mkdirSync(frameDir, { recursive: true });
const frames = [];
b.on('Page.screencastFrame', (p) => {
  const file = `${String(frames.length + 1).padStart(6, '0')}.jpg`;
  writeFileSync(join(frameDir, file), Buffer.from(p.data, 'base64'));
  frames.push({ file, t: p.metadata.timestamp ?? Date.now() / 1000 });
  void b.send('Page.screencastFrameAck', { sessionId: p.sessionId });
});
await b.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: b.width, maxHeight: b.height, everyNthFrame: 1 });
await sleep(500);
const t0 = Date.now() / 1000;
const timeline = [];
let take = 0;
let failed = 0;
for (const sc of scenes) {
  scene = sc;
  if (sc.open || !timeline.length) {
    take++;
    if (sc.open) await open(sc);
  }
  const start = Date.now() / 1000;
  idles = [];
  await words(sc);
  if (!sc.open?.startsWith('/_film/')) await b.evaluate(`window.__vx.show(${cursor.x}, ${cursor.y})`);
  const speech = sc.say.length / CPS;
  log(`scene ${sc.n} (take ${take}): ${speech.toFixed(1)} s of words`);
  for (const step of sc.steps) {
    try {
      await run(step);
    } catch (e) {
      failed++;
      log(`scene ${sc.n} step failed:`, e.message);
    }
  }
  const actionEnd = Date.now() / 1000;
  const until = start + Math.max(speech + 0.6, actionEnd - start + 0.8);
  while (Date.now() / 1000 < until) await sleep(50);
  timeline.push({ n: sc.n, take, start: start - t0, actionEnd: actionEnd - t0, end: Date.now() / 1000 - t0, idle: idles.map(([a, z]) => [Number((a - t0).toFixed(3)), Number((z - t0).toFixed(3))]) });
}
await sleep(600);
const tEnd = Date.now() / 1000;
await b.send('Page.stopScreencast');
await sleep(300);
b.close();

// ---------- encode ----------
// Every frame lasts until the next one arrived.
const usable = frames.filter((f) => f.t <= tEnd);
let firstIdx = usable.findLastIndex((f) => f.t <= t0);
if (firstIdx < 0) firstIdx = 0;
const list = ['ffconcat version 1.0'];
for (let i = firstIdx; i < usable.length; i++) {
  const a = Math.max(usable[i].t, t0);
  const z = i + 1 < usable.length ? usable[i + 1].t : tEnd;
  if (z - a <= 0) continue;
  list.push(`file ${usable[i].file}`, `duration ${(z - a).toFixed(4)}`);
}
list.push(`file ${usable[usable.length - 1].file}`);
writeFileSync(join(frameDir, 'list.ffconcat'), list.join('\n'));
mkdirSync(join(WORK, 'raw'), { recursive: true });
const out = join(WORK, 'raw', `${film.id}.mp4`);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(frameDir, 'list.ffconcat'), '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-g', '60', '-movflags', '+faststart', '-an', out]);
const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString());
writeFileSync(join(WORK, 'raw', `${film.id}.timeline.json`), JSON.stringify({ id: film.id, fps: 30, duration, frames: usable.length - firstIdx, scenes: timeline }, null, 2));
if (!keepFrames) rmSync(frameDir, { recursive: true, force: true });
log(`done: ${out}, ${duration.toFixed(1)} s, ${((usable.length - firstIdx) / (tEnd - t0)).toFixed(1)} captured frames a second, ${failed} failed steps`);
process.exit(failed ? 2 : 0);
