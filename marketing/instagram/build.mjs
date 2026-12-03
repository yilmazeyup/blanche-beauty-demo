// Blanche Beauty on Instagram, 4 December 2026 to 3 January 2027: checks the plan, renders every artboard of plan.mjs
// with Chrome, checks each layout, and writes the preview page site/instagram/index.html (served at
// blanche.savastana.com/instagram/), the captions in teksten.txt and a zip of everything.
//
//   node marketing/instagram/build.mjs              everything
//   node marketing/instagram/build.mjs 08 verhaal   only the images whose file starts with 08 or verhaal
//
// Needs Google Chrome. The images are committed, so the GitHub Pages build does not run this. The script ends with
// exit code 1 when a plan or layout check fails; the images are written anyway, so you can look at them.
// Nothing here posts anything: Blanche posts herself.
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BUSINESS, CSS, COLOURS, OWN, SOURCES, USED, esc, fontFaces } from './boards.mjs';
import { BIO, BIO_LINK, BIO_NAME, CONFIRM, HIGHLIGHTS, HOWTO, PERIOD, PILLARS, POSTS, REELS, RHYTHM, STORIES, STORY_DAYS } from './plan.mjs';

// Node 20 has WebSocket only behind a flag; run again with it.
if (typeof WebSocket === 'undefined') {
  const { status } = spawnSync(process.execPath, ['--experimental-websocket', ...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit' });
  process.exit(status ?? 1);
}

const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
const OUT = path.join(ROOT, 'site/instagram');
const IMAGES = path.join(OUT, 'beelden');
const ZIP = 'blanche-instagram-december-2026.zip';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SIZES = { post: [1080, 1440], story: [1080, 1920], cover: [1080, 1080] };
const only = process.argv.slice(2);

const two = (n) => String(n).padStart(2, '0');
const postFiles = (p) => p.slides.map((_, i) => `${two(p.n)}-${p.slug}${p.slides.length > 1 ? `-${i + 1}` : ''}.jpg`);
const coverFile = (h) => `hoogtepunt-${h.slug}.jpg`;
const storyFile = (s) => `verhaal-${s.slug}.jpg`;
const dateOf = (iso) => new Date(`${iso}T12:00:00`);
const day = (iso) => new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' }).format(dateOf(iso));
const Day = (iso) => day(iso).replace(/^./, (c) => c.toUpperCase());
const shortDay = (iso) => new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long' }).format(dateOf(iso));
const story = Object.fromEntries(STORIES.map((s) => [s.slug, s]));
const pinned = POSTS.filter((p) => p.pin).sort((a, b) => a.pin - b.pin);

const boards = [
  ...POSTS.flatMap((p) => p.slides.map((board, i) => ({ file: postFiles(p)[i], board }))),
  ...HIGHLIGHTS.map((h) => ({ file: coverFile(h), board: h.board })),
  ...STORIES.map((s) => ({ file: storyFile(s), board: s.board })),
];

// ── Checks on the plan itself ───────────────────────────────────────────────────────────────────────────────────

function checkPlan() {
  const out = [];
  const inPeriod = (iso) => iso >= PERIOD.from && iso <= PERIOD.to;
  const published = [
    ...POSTS.flatMap((p) => [p.caption, ...p.alt]),
    ...boards.map((b) => b.board.body.replace(/<[^>]+>/g, ' ')),
    ...STORIES.flatMap((s) => [s.title, s.how ?? '']),
    ...HIGHLIGHTS.map((h) => h.title),
    ...REELS.flatMap((r) => [r.title, r.caption, ...r.shots]),
    BIO, BIO_NAME,
  ].join('\n');
  for (const [pattern, what] of [
    [/\bUden\b/i, 'Uden (Blanche works only in Nijmegen)'],
    [/mascara/i, 'a mascara claim'],
    [/is terug/i, '"is terug"'],
    [/niet meer nodig/i, 'a "niet meer nodig" claim'],
    [/\[[^\]]*\]/, 'a [placeholder]'],
    [/Mila|Zoë|Nova/, 'a demo stylist'],
  ]) if (pattern.test(published)) out.push(`the published texts contain ${what}`);

  let lastFree;
  const dates = new Set();
  for (const p of POSTS) {
    const at = `post ${p.n}`;
    const weekday = dateOf(p.date).getDay();
    if (!inPeriod(p.date)) out.push(`${at}: ${p.date} is outside ${PERIOD.from} to ${PERIOD.to}`);
    if (dates.has(p.date)) out.push(`${at}: a second post on ${p.date}`);
    dates.add(p.date);
    if (weekday === 2 && p.pillar !== 'Informatief') out.push(`${at}: Tuesday is for an informative post`);
    if (weekday === 4 && p.pillar === 'Informatief') out.push(`${at}: Thursday is for trends or inspiration`);
    if (weekday === 5 && p.pillar !== 'Inspiratie' && !p.slides[0].cls.startsWith('photo')) out.push(`${at}: Friday is for inspiration or the studio's work`);
    if (![2, 4, 5].includes(weekday)) out.push(`${at}: posts go up on Tuesday, Thursday or Friday`);
    if (p.alt.length !== p.slides.length) out.push(`${at}: ${p.alt.length} alt texts for ${p.slides.length} images`);
    for (const a of p.alt) if (a.length > 100) out.push(`${at}: an alt text of ${a.length} characters (keep it under 100)`);
    const tags = p.caption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
    if (tags.length > 5) out.push(`${at}: ${tags.length} hashtags (Instagram allows 5)`);
    if (p.caption.length > 2200) out.push(`${at}: the caption is longer than 2200 characters`);
    for (const line of p.caption.split('\n')) if ((line.match(/\p{Extended_Pictographic}/gu) ?? []).length > 1) out.push(`${at}: more than one emoji on "${line.slice(0, 30)}"`);
    const tone = ['creme', 'sand'].includes(p.slides[0].tone) ? 'licht' : 'donker';
    if (tone !== p.tone) out.push(`${at}: the first image is ${tone}, the plan says ${p.tone}`);
    if (!p.pin) {
      if (lastFree && lastFree.tone === p.tone) out.push(`${at}: ${p.tone} after ${p.tone} (post ${lastFree.n}) breaks the checkerboard`);
      lastFree = p;
    }
  }
  if (![0, 3].includes(pinned.length)) out.push(`${pinned.length} pinned posts: pin three or none, or the checkerboard breaks`);
  if (new Set(pinned.map((p) => p.tone)).size > 1) out.push('the pinned posts differ in tone');
  for (const pillar of PILLARS) {
    const share = (100 * POSTS.filter((p) => p.pillar === pillar.name).length) / POSTS.length;
    if (Math.abs(share - pillar.share) > 10) out.push(`${pillar.name}: ${Math.round(share)} % of the posts, the plan says ${pillar.share} %`);
  }
  for (const d of STORY_DAYS) {
    if (!inPeriod(d.date)) out.push(`stories on ${d.date}, outside the period`);
    for (const slug of d.stories) if (!story[slug]) out.push(`stories on ${d.date}: no story "${slug}"`);
    const frames = d.stories.length + (POSTS.some((p) => p.date === d.date) ? 1 : 0) + (d.own ? 1 : 0);
    if (frames > 5) out.push(`stories on ${d.date}: ${frames} frames (more than five lose viewers)`);
  }
  for (const s of STORIES) if (s.highlight && !HIGHLIGHTS.some((h) => h.title === s.highlight)) out.push(`story ${s.slug}: no highlight ${s.highlight}`);
  if (BIO.length > 150) out.push(`the bio has ${BIO.length} characters (Instagram allows 150)`);
  return out;
}

// ── Checks on every layout, run inside the page ─────────────────────────────────────────────────────────────────

/** Runs in Chrome. Returns a list of problems: text near an edge, outside the 4:5 crop of a post, under the bars of a
 *  story or outside a cover's circle; a post's headline outside the central square; blocks that touch; text wider
 *  than its box or on more lines than planned; bordeaux on brown or brown on bordeaux; fonts or photos not loaded. */
function layoutCheck() {
  const W = innerWidth, H = innerHeight, kind = document.body.dataset.kind, out = [];
  const box = (el) => el.getBoundingClientRect();
  const label = (el) => {
    const cls = typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
    const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    return `${el.tagName.toLowerCase()}${cls}${text ? ` "${text}"` : ''}`;
  };
  const texts = [...document.querySelectorAll('h1,h2,h3,p,li,.mast,.foot,.row2,.chip,.opts span,.amts span,.brand,.gcard,.w,.cta')]
    .filter((el) => box(el).width && box(el).height);
  const figures = [...document.querySelectorAll('figure')];

  for (const el of [...texts, ...figures]) {
    const r = box(el);
    if (r.left < 44 || r.top < 44 || r.right > W - 44 || r.bottom > H - 44) out.push(`near the edge: ${label(el)}`);
  }
  for (const el of texts) {
    const r = box(el);
    if (kind === 'post' && (r.top < 45 + 44 || r.bottom > H - 45 - 44)) out.push(`outside the 4:5 crop: ${label(el)}`);
    if (kind === 'story' && (r.top < 250 || r.bottom > H - 250)) out.push(`under Instagram's bars: ${label(el)}`);
    if (kind === 'cover' && [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]].some(([x, y]) => Math.hypot(x - W / 2, y - H / 2) > 0.44 * W))
      out.push(`outside the circle: ${label(el)}`);
  }
  for (const el of document.querySelectorAll('.key')) {
    const r = box(el);
    if (r.top < (H - W) / 2 || r.bottom > (H + W) / 2) out.push(`headline outside the central square: ${label(el)}`);
  }
  const blocks = [...document.querySelectorAll('.blk')].map((el) => [el, box(el)]).filter(([, r]) => r.width && r.height);
  for (let i = 0; i < blocks.length; i++)
    for (let j = i + 1; j < blocks.length; j++) {
      const [a, p] = blocks[i];
      const [b, q] = blocks[j];
      if (a.contains(b) || b.contains(a)) continue;
      if (p.left < q.right + 20 && q.left < p.right + 20 && p.top < q.bottom + 20 && q.top < p.bottom + 20) out.push(`too close: ${label(a)} and ${label(b)}`);
    }
  for (const el of texts) if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) out.push(`text wider than its box: ${label(el)}`);
  for (const el of document.querySelectorAll('[data-lines]')) {
    const lines = Math.round(box(el).height / parseFloat(getComputedStyle(el).lineHeight));
    if (lines > Number(el.dataset.lines)) out.push(`${lines} lines instead of ${el.dataset.lines}: ${label(el)}`);
  }

  const rgba = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const solid = (c) => c.length >= 3 && (c.length < 4 || c[3] > 0.5);
  const near = (c, hex) => Math.hypot(c[0] - parseInt(hex.slice(1, 3), 16), c[1] - parseInt(hex.slice(3, 5), 16), c[2] - parseInt(hex.slice(5, 7), 16)) < 28;
  const brown = (c) => solid(c) && ['#40272A', '#5A3D41', '#7A6064', '#3B2420'].some((h) => near(c, h));
  const wine = (c) => solid(c) && ['#4A252B', '#5E3038', '#3A1C21', '#8E0F25'].some((h) => near(c, h));
  const ground = (el) => {
    for (let e = el.parentElement; e; e = e.parentElement) {
      const c = rgba(getComputedStyle(e).backgroundColor);
      if (solid(c)) return c;
    }
    return [255, 255, 255];
  };
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg') || el.tagName === 'STYLE') continue;
    const cs = getComputedStyle(el);
    const inked = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const marks = [rgba(cs.backgroundColor), inked ? rgba(cs.color) : [], ...['Top', 'Right', 'Bottom', 'Left'].map((s) => (parseFloat(cs[`border${s}Width`]) > 0 ? rgba(cs[`border${s}Color`]) : []))].filter(solid);
    const under = ground(el);
    if (marks.some(wine) && brown(under)) out.push(`bordeaux on brown: ${label(el)}`);
    if (marks.some(brown) && wine(under)) out.push(`brown on bordeaux: ${label(el)}`);
  }

  for (const face of document.fonts) if (face.status === 'error') out.push(`font failed: ${face.family}`);
  const families = new Set(
    [...document.querySelectorAll('body *')]
      .filter((el) => !['STYLE', 'SCRIPT'].includes(el.tagName) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
      .map((el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim()),
  );
  for (const family of families) if (![...document.fonts].some((f) => f.family.replace(/["']/g, '') === family && f.status === 'loaded')) out.push(`font not loaded: ${family}`);
  for (const img of document.images) if (!img.complete || !img.naturalWidth) out.push(`photo missing: ${img.src.split('/').pop()}`);
  return [...new Set(out)];
}

// ── Render with Chrome through the DevTools protocol ────────────────────────────────────────────────────────────

async function render(list) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'blanche-ig-'));
  const port = 9300 + Math.floor(Math.random() * 600);
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${tmp}/profile`,
    '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let pages;
  for (let i = 0; i < 60 && !pages; i++) {
    await sleep(200);
    pages = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => undefined);
  }
  const ws = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map();
  const waiters = new Map();
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) pending.get(msg.id)(msg.result ?? msg.error), pending.delete(msg.id);
    if (msg.method && waiters.has(msg.method)) waiters.get(msg.method)(), waiters.delete(msg.method);
  });
  const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const once = (method) => new Promise((r) => waiters.set(method, r));
  await send('Page.enable');
  const problems = [];
  try {
    for (const b of list) {
      const { kind, tone, cls, body } = b.board;
      const [w, h] = SIZES[kind];
      const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><style>${CSS}</style></head>` +
        `<body class="${kind} ${tone} ${cls}" data-kind="${kind}" style="--w:${w}px;--h:${h}px">${body}</body></html>`;
      const file = path.join(tmp, b.file.replace(/\.jpg$/, '.html'));
      fs.writeFileSync(file, html);
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      const loaded = once('Page.loadEventFired');
      await send('Page.navigate', { url: `file://${file}` });
      await loaded;
      await send('Runtime.evaluate', {
        expression: 'document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))',
        awaitPromise: true,
      });
      await sleep(120);
      const checked = await send('Runtime.evaluate', { expression: `(${layoutCheck})()`, returnByValue: true });
      const found = checked.result?.value ?? [`the check did not run: ${JSON.stringify(checked.exceptionDetails ?? checked).slice(0, 200)}`];
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90, captureBeyondViewport: false });
      fs.writeFileSync(path.join(IMAGES, b.file), Buffer.from(shot.data, 'base64'));
      console.log(`  ${b.file}${found.map((w) => `\n    ! ${w}`).join('')}`);
      problems.push(...found.map((w) => `${b.file}: ${w}`));
    }
  } finally {
    ws.close();
    chrome.kill();
    await new Promise((r) => chrome.once('exit', r));
    // Chrome's helpers may still be writing to the profile for a moment; the folder is temporary anyway.
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {}
  }
  return problems;
}

// ── Captions as plain text ──────────────────────────────────────────────────────────────────────────────────────

const counts = () => PILLARS.map((p) => ({ ...p, n: POSTS.filter((x) => x.pillar === p.name).length }));
const storyLine = (d) => {
  const parts = d.stories.map((slug) => storyFile(story[slug]));
  const post = POSTS.find((p) => p.date === d.date);
  if (post) parts.push(`deel post ${post.n}`);
  if (d.own) parts.push(`zelf: ${d.own}`);
  return parts.join(', ');
};

function texts() {
  const lines = [
    `Blanche Beauty op Instagram · ${day(PERIOD.from)} 2026 tot en met ${day(PERIOD.to)} 2027`,
    'Voorstel van 2 december 2026. Dit zijn alleen bestanden: er is niets op Instagram geplaatst.',
    '',
    `${POSTS.length} posts, drie per week. Pijlers: ${counts().map((p) => `${p.name} ${p.share} % (${p.n} posts)`).join(', ')}.`,
    '',
    'Weekritme:',
    ...RHYTHM.map((r) => `- ${r.day}${r.time ? ` ${r.time}` : ''}: ${r.feed}. Verhalen: ${r.stories}.`),
    '',
    'Zo plaats je ze:',
    ...HOWTO.map((h, i) => `${i + 1}. ${h}`),
    '',
    `Naam: ${BIO_NAME}`,
    `Bio:\n${BIO}`,
    `Link: ${BIO_LINK}`,
    '',
    'Nog nakijken:',
    ...CONFIRM.map((c) => `- ${c}`),
    '',
  ];
  for (const p of POSTS) {
    const files = postFiles(p);
    lines.push('────────────────────────────────────────');
    lines.push(`${two(p.n)} · ${day(p.date)} · ${p.time} · ${p.pillar} · ${p.tone} · ${files.length > 1 ? `carrousel, ${files.length} beelden` : '1 beeld'}${p.pin ? ` · vastzetten (plek ${p.pin} van 3)` : ''}`);
    lines.push(`Bestanden: ${files.join(', ')}`, '', p.caption, '');
    p.alt.forEach((a, i) => lines.push(`Alt-tekst${p.alt.length > 1 ? ` ${i + 1}` : ''}: ${a}`));
    for (const n of p.notes) lines.push(`Let op: ${n}`);
    lines.push('');
  }
  lines.push('────────────────────────────────────────', 'Hoogtepunten (cover · verhalen):');
  for (const h of HIGHLIGHTS) lines.push(`- ${h.title}: ${coverFile(h)} · ${STORIES.filter((s) => s.highlight === h.title).map(storyFile).join(', ')}`);
  lines.push('', 'Verhalen per dag (deel ook elke post in je story):');
  for (const d of STORY_DAYS) lines.push(`- ${day(d.date)}: ${storyLine(d)}`);
  lines.push('', 'Sjablonen voor elke week:');
  for (const s of STORIES.filter((x) => x.how)) lines.push(`- ${storyFile(s)} (${s.when}): ${s.how}`);
  lines.push('', 'Reels om zelf te filmen (een Reel kan de plaats van een donderdagpost innemen, met een cover in dezelfde toon):');
  for (const r of REELS) {
    lines.push(`- ${r.title} · ${r.pillar} · ${r.length}`);
    r.shots.forEach((s, i) => lines.push(`  ${i + 1}. ${s}`));
    lines.push(`  Tekst: ${r.caption}`);
  }
  return lines.join('\n') + '\n';
}

// ── The preview page ────────────────────────────────────────────────────────────────────────────────────────────

const PAGE_CSS = `
${fontFaces('../website/fonts/')}
:root{--cream:${COLOURS.creme};--sand:${COLOURS.sand};--sand-deep:${COLOURS.sandDeep};--espresso:${COLOURS.espresso};--chocolate:${COLOURS.chocolate};
  --cacao:${COLOURS.cacao};--hair:${COLOURS.hair};--line-strong:#D5C3BE;--bordeaux:${COLOURS.bordeaux};
  --serif:'Noto Serif Display',Georgia,'Times New Roman',serif;--script:'Pinyon Script',cursive;--body:'Instrument Sans','Helvetica Neue',Arial,sans-serif;
  --gutter:clamp(16px,4vw,64px);color-scheme:light}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-padding-top:92px}
html,body{margin:0}
body{background:var(--cream);color:var(--espresso);font:400 16px/1.6 var(--body);-webkit-font-smoothing:antialiased;overflow-x:clip}
h1,h2,h3,p,ul,ol,dl,dd,figure,pre{margin:0}
ul,ol{padding:0}
img{display:block;max-width:100%}
a{color:inherit}
em{font-style:italic}
.eyebrow{margin:0 0 14px;font:600 12px/1.3 var(--body);letter-spacing:.18em;text-transform:uppercase;color:var(--cacao)}
.display{font:400 clamp(2.6rem,1.55rem + 3.4vw,4.9rem)/1.05 var(--serif);letter-spacing:-.012em;text-wrap:balance}
.title{font:400 clamp(2rem,1.45rem + 1.9vw,3.3rem)/1.1 var(--serif);letter-spacing:-.006em;text-wrap:balance}
.lede{margin-top:18px;max-width:62ch;font-size:clamp(16px,1.1vw,18px);line-height:1.6;color:var(--chocolate)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:44px;padding:0 22px;border:0;border-radius:2px;
  font:600 12px/1 var(--body);letter-spacing:.14em;text-transform:uppercase;text-decoration:none;white-space:nowrap;cursor:pointer;
  transition:background-color .15s ease-out,color .15s ease-out}
.btn-ink{background:var(--espresso);color:var(--cream)}
.btn-ink:hover{background:var(--chocolate)}
.btn-line{background:transparent;color:var(--espresso);box-shadow:inset 0 0 0 1px var(--espresso)}
.btn-line:hover{background:var(--espresso);color:var(--cream)}
.btn-sm{min-height:36px;padding:0 14px;font-size:11px}
.tag{display:inline-block;padding:3px 8px;border-radius:2px;box-shadow:inset 0 0 0 1px currentColor;font:600 10px/1.4 var(--body);letter-spacing:.12em;
  text-transform:uppercase;color:var(--cacao);white-space:nowrap}
.tag.pin{color:var(--bordeaux)}
.tone{display:inline-flex;align-items:center;gap:6px}
.tone::before{content:'';width:10px;height:10px;box-shadow:inset 0 0 0 1px var(--espresso)}
.tone.licht::before{background:var(--cream)}
.tone.donker::before{background:var(--espresso)}
.brand{display:inline-flex;flex-direction:column;align-items:center;line-height:1;color:var(--espresso);text-decoration:none}
.brand .script{font:400 38px/.95 var(--script);padding:0 6px}
.brand .beauty{font:500 9.5px/1 var(--body);letter-spacing:6px;margin-left:6px;margin-top:2px}
:focus-visible{outline:2px solid var(--bordeaux);outline-offset:3px}

.top{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:24px;height:76px;padding:0 var(--gutter);background:var(--cream);border-bottom:1px solid var(--hair)}
.top .label{font:500 12px/1.3 var(--body);letter-spacing:.16em;text-transform:uppercase}
.top nav{display:flex;gap:22px;margin-left:auto}
.top nav a{font:500 12px/1 var(--body);letter-spacing:.16em;text-transform:uppercase;text-decoration:none;padding:8px 0;border-bottom:1px solid transparent}
.top nav a:hover{border-color:var(--espresso)}
section{padding:clamp(48px,6vw,96px) var(--gutter)}
section + section{border-top:1px solid var(--hair)}
.head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px 40px;margin-bottom:clamp(28px,3vw,44px)}
.head .lede{margin-top:12px}

/* Intro: the profile as it will look, next to the plan in short. */
.intro{display:grid;grid-template-columns:minmax(0,400px) minmax(0,1fr);gap:clamp(32px,5vw,96px);align-items:start}
.phone{position:sticky;top:100px;background:#fff;border:1px solid var(--espresso);border-radius:30px;overflow:hidden;padding-bottom:10px}
.ig-user{padding:16px 16px 6px;font:600 15px/1.2 var(--body)}
.ig-head{display:flex;align-items:center;gap:14px;padding:6px 16px 10px}
.avatar{width:74px;height:74px;border-radius:50%;flex:none;display:grid;place-items:center;background:var(--cream);box-shadow:0 0 0 1px var(--hair)}
.avatar span{font:400 21px/1 var(--script);color:var(--espresso)}
.ig-name{font:600 14px/1.3 var(--body)}
.ig-bio{padding:0 16px 12px;font:400 13.5px/1.45 var(--body);white-space:pre-line}
.ig-bio a{color:#1d3b7a;text-decoration:none;font-weight:600}
.ig-hl{display:flex;gap:12px;overflow-x:auto;padding:4px 16px 14px;scrollbar-width:none}
.ig-hl figure{flex:none;width:62px;text-align:center}
.ig-hl img{width:62px;height:62px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 1px #fff,0 0 0 2px #dbdbdb}
.ig-hl figcaption{margin-top:6px;font:400 10.5px/1.2 var(--body);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ig-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px;border-top:1px solid #efefef;padding-top:2px}
.ig-grid a{position:relative;display:block}
.ig-grid img{width:100%;aspect-ratio:3/4;object-fit:cover}
.ig-grid span{position:absolute;right:5px;top:5px;padding:3px 5px;background:rgba(255, 253, 248,.94);color:var(--espresso);font:600 10px/1 var(--body);letter-spacing:.04em}
.ig-grid .pin span{background:var(--espresso);color:var(--cream)}
.facts{list-style:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:32px;border-top:1px solid var(--hair);border-bottom:1px solid var(--hair)}
.facts li{padding:20px 20px 18px;border-left:1px solid var(--hair)}
.facts li:first-child{border-left:0;padding-left:0}
.facts b{display:block;font:400 clamp(30px,2.6vw,42px)/1 var(--serif);margin-bottom:8px}
.facts span{display:block;font-size:13px;line-height:1.45;color:var(--cacao)}
.block{margin-top:44px}
.block > h2{font:400 clamp(24px,1.8vw,30px)/1.15 var(--serif);margin-bottom:16px}
.howto{list-style:none;counter-reset:n;border-top:1px solid var(--espresso)}
.howto li{counter-increment:n;display:grid;grid-template-columns:34px minmax(0,1fr);gap:12px;padding:14px 0;border-bottom:1px solid var(--hair);color:var(--chocolate)}
.howto li::before{content:counter(n,decimal-leading-zero);font:italic 400 18px/1.4 var(--serif);color:var(--cacao)}
.checks{list-style:none;border-top:1px solid var(--espresso)}
.checks li{position:relative;padding:13px 0 13px 28px;border-bottom:1px solid var(--hair);color:var(--chocolate)}
.checks li::before{content:'';position:absolute;left:0;top:25px;width:14px;height:1px;background:var(--bordeaux)}
.bio{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}
.bio pre{flex:1 1 280px;min-width:0;padding:16px 18px;background:var(--sand);font:500 15px/1.55 var(--body);white-space:pre-wrap}

/* Rhythm, pillars and the calendar. */
.two{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:clamp(32px,5vw,80px)}
.rows{list-style:none;border-top:1px solid var(--espresso)}
.rows li{display:grid;grid-template-columns:minmax(120px,.8fr) minmax(0,1.4fr) minmax(0,1.2fr);gap:16px;padding:14px 0;border-bottom:1px solid var(--hair)}
.rows b{font-weight:600}
.rows small{display:block;color:var(--cacao);font-size:13px}
.rows .th span{font:600 11px/1.3 var(--body);letter-spacing:.16em;text-transform:uppercase;color:var(--cacao)}
.rows span{color:var(--chocolate)}
.pillars{list-style:none;border-top:1px solid var(--espresso)}
.pillars li{padding:16px 0;border-bottom:1px solid var(--hair)}
.pillars .bar{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:8px}
.pillars .bar b{font:400 26px/1.1 var(--serif)}
.pillars .bar span{font:600 13px/1 var(--body);letter-spacing:.06em;color:var(--cacao);white-space:nowrap}
.pillars .meter{height:6px;background:var(--sand)}
.pillars .meter i{display:block;height:100%;background:var(--espresso)}
.pillars p{margin-top:8px;color:var(--chocolate);font-size:14.5px}
.calendar{margin-top:clamp(40px,4vw,64px)}
.week{display:grid;grid-template-columns:minmax(150px,220px) minmax(0,1fr);gap:16px 32px;padding:22px 0;border-top:1px solid var(--hair)}
.week:last-child{border-bottom:1px solid var(--hair)}
.week > h3{font:400 22px/1.2 var(--serif)}
.days{list-style:none;display:grid;gap:10px}
.days li{display:grid;grid-template-columns:minmax(150px,190px) minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:baseline}
.days .d{font-weight:600}
.days .feed a{font-weight:600;text-decoration:none;border-bottom:1px solid var(--line-strong)}
.days .feed a:hover{border-color:var(--espresso)}
.days .feed small,.days .st{color:var(--chocolate);font-size:14.5px}
.days .feed small{display:block;color:var(--cacao)}

/* The posts. */
.posts{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr));gap:clamp(20px,2vw,32px)}
.post{display:flex;flex-direction:column;gap:16px;min-width:0;padding:22px 0 0;border-top:1px solid var(--espresso)}
.post-head{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 18px;align-items:start}
.post-head .no{grid-row:span 2;font:400 52px/.9 var(--serif)}
.post-head .what{font:400 24px/1.2 var(--serif)}
.post-head .when{font-size:14px;color:var(--chocolate)}
.post-head .tags{grid-column:2;display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.slides{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;scrollbar-width:thin}
.slides a{flex:0 0 min(72%,250px);scroll-snap-align:start}
.slides.one a{flex-basis:min(100%,340px)}
.slides img{width:100%;aspect-ratio:3/4;object-fit:cover;box-shadow:0 0 0 1px var(--hair)}
.cap{display:grid;gap:10px;justify-items:start}
.cap pre{width:100%;padding:16px 18px;background:var(--sand);font:400 14.5px/1.55 var(--body);white-space:pre-wrap;overflow-wrap:anywhere}
.meta{font-size:13.5px;line-height:1.5;color:var(--chocolate)}
.meta b{font-weight:600;color:var(--espresso)}
.notes{list-style:none;display:grid;gap:6px}
.notes li{padding:10px 14px;box-shadow:inset 2px 0 0 var(--bordeaux);background:rgba(237,227,212,.55);font-size:14px;color:var(--chocolate)}
.dls{display:flex;flex-wrap:wrap;gap:8px}

/* Highlights and stories. */
.covers{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:28px 32px}
.covers > li{display:grid;grid-template-columns:96px minmax(0,1fr);gap:8px 18px;align-items:start;padding-top:18px;border-top:1px solid var(--hair)}
.covers .c img{width:96px;height:96px;border-radius:50%;box-shadow:0 0 0 1px var(--hair)}
.covers h3{font:600 12px/1.3 var(--body);letter-spacing:.16em;text-transform:uppercase}
.covers p{margin-top:6px;font-size:14px;line-height:1.5;color:var(--chocolate)}
.covers .frames{grid-column:1 / -1;display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}
.frames a{flex:0 0 84px}
.frames img{width:84px;aspect-ratio:9/16;object-fit:cover;box-shadow:0 0 0 1px var(--hair)}
.weekly{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:28px}
.weekly li{display:grid;grid-template-columns:110px minmax(0,1fr);gap:16px;align-items:start}
.weekly img{width:110px;aspect-ratio:9/16;object-fit:cover;box-shadow:0 0 0 1px var(--hair)}
.weekly h3{font:400 21px/1.2 var(--serif)}
.weekly .when{margin-top:4px;font:600 11px/1.3 var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--cacao)}
.weekly p{margin-top:8px;font-size:14px;line-height:1.5;color:var(--chocolate)}
.weekly .dl{margin-top:10px}
.reels{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:28px}
.reels > li{padding-top:18px;border-top:1px solid var(--espresso)}
.reels h3{font:400 24px/1.2 var(--serif)}
.reels .when{margin:6px 0 12px;font:600 11px/1.3 var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--cacao)}
.reels ol{list-style:none;counter-reset:n;border-top:1px solid var(--hair)}
.reels ol li{counter-increment:n;display:grid;grid-template-columns:28px minmax(0,1fr);padding:8px 0;border-bottom:1px solid var(--hair);font-size:14.5px;color:var(--chocolate)}
.reels ol li::before{content:counter(n);font:italic 400 16px/1.5 var(--serif);color:var(--cacao)}
.reels p{margin-top:12px;font-size:14px;color:var(--chocolate)}
footer{padding:40px var(--gutter) 64px;border-top:1px solid var(--hair);color:var(--cacao);font-size:14px}
footer p{max-width:100ch}
footer p + p{margin-top:10px}

@media (max-width:1100px){.intro{grid-template-columns:minmax(0,360px) minmax(0,1fr)}.two{grid-template-columns:1fr}}
@media (max-width:900px){
  .intro{grid-template-columns:1fr}
  .phone{position:static;max-width:420px}
  .top nav{display:none}
  .top .dl{margin-left:auto}
  .week{grid-template-columns:1fr}
  .days li{grid-template-columns:1fr;gap:2px;padding-bottom:10px;border-bottom:1px dotted var(--hair)}
  .days li:last-child{border-bottom:0}
}
@media (max-width:600px){
  .top{gap:14px;height:64px}
  .top .label{display:none}
  .top .dl{padding:0 14px}
  .facts{grid-template-columns:repeat(2,minmax(0,1fr))}
  .facts li:nth-child(3){border-left:0;padding-left:0}
  .facts li:nth-child(n+3){border-top:1px solid var(--hair)}
  .rows li{grid-template-columns:1fr;gap:2px}
  .rows .th{display:none}
}
`;

/** Story titles for the calendar, grouped by highlight: "PRIJZEN: Nagels, Nail art". */
const storyText = (slugs) => {
  const groups = [];
  for (const slug of slugs) {
    const s = story[slug];
    const key = s.highlight && !s.until ? s.highlight : null;
    if (key && groups.at(-1)?.key === key) groups.at(-1).items.push(s.title);
    else groups.push({ key, items: [s.title] });
  }
  return groups.map((g) => (g.key ? `${g.key}: ${g.items.join(', ')}` : g.items[0]));
};
/** Where the photos in use come from, read from the photo credits. */
const photoSources = () => {
  const places = new Set([...USED].map((name) => (/instagram\.com/.test(SOURCES.get(name) ?? '') ? 'van haar Instagram' : /pureclinics/.test(SOURCES.get(name) ?? '') ? 'van de Blanche-pagina op pureclinics.nl' : 'van blanchebeauty.nl')));
  return [...places].join(' en ');
};

function page() {
  // Instagram puts pinned posts first, then the rest newest first.
  const gridOrder = [...pinned, ...POSTS.filter((p) => !p.pin).sort((a, b) => b.n - a.n)];
  const img = (file, alt = '', extra = '') => `<img src="beelden/${file}" alt="${esc(alt)}" loading="lazy" decoding="async"${extra}>`;
  const highlightsRow = HIGHLIGHTS.map((h) => `<figure>${img(coverFile(h), `Cover ${h.title}`)}<figcaption>${esc(h.title)}</figcaption></figure>`).join('');
  const grid = gridOrder.map((p) => `<a href="#post-${p.n}"${p.pin ? ' class="pin"' : ''}>${img(postFiles(p)[0], p.alt[0])}<span>${p.pin ? 'Vast' : p.n}</span></a>`).join('');
  const all = counts();
  const frames = STORIES.length;

  const post = (p) => {
    const files = postFiles(p);
    return `<article class="post" id="post-${p.n}">
  <header class="post-head"><span class="no">${two(p.n)}</span><p class="what">${esc(p.title)}</p>
    <p class="when">${esc(Day(p.date))} · ${p.time} · ${files.length > 1 ? `carrousel, ${files.length} beelden` : 'één beeld'}</p>
    <div class="tags"><span class="tag">${p.pillar}</span><span class="tag tone ${p.tone}">${p.tone}</span>${p.pin ? `<span class="tag pin">Vastzetten · plek ${p.pin}</span>` : ''}</div></header>
  <div class="slides${files.length === 1 ? ' one' : ''}">${files.map((f, i) => `<a href="beelden/${f}">${img(f, p.alt[i])}</a>`).join('')}</div>
  <div class="cap"><pre id="caption-${p.n}">${esc(p.caption)}</pre><button class="btn btn-line btn-sm" type="button" data-copy="caption-${p.n}">Kopieer tekst</button></div>
  <p class="meta"><b>Alt-tekst${p.alt.length > 1 ? 'en' : ''}:</b> ${p.alt.map((a, i) => `${p.alt.length > 1 ? `${i + 1}. ` : ''}${esc(a)}`).join(' ')}</p>
  ${p.notes.length ? `<ul class="notes">${p.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
  <div class="dls">${files.map((f, i) => `<a class="btn btn-line btn-sm" href="beelden/${f}" download>Beeld${files.length > 1 ? ` ${i + 1}` : ''}</a>`).join('')}</div>
</article>`;
  };

  // The calendar: every day with a post or stories, grouped by week (Monday to Sunday).
  const daysWithSomething = [...new Set([...POSTS.map((p) => p.date), ...STORY_DAYS.map((d) => d.date)])].sort();
  const monday = (iso) => {
    const d = dateOf(iso);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  };
  const weeks = new Map();
  for (const iso of daysWithSomething) weeks.set(monday(iso), [...(weeks.get(monday(iso)) ?? []), iso]);
  const calendar = [...weeks.values()].map((dates) => {
    const first = dates[0] < PERIOD.from ? PERIOD.from : dates[0];
    const [a, b] = [shortDay(first), shortDay(dates.at(-1))];
    const range = a.split(' ')[1] === b.split(' ')[1] ? `${a.split(' ')[0]} – ${b}` : `${a} – ${b}`;
    const rows = dates.map((iso) => {
      const p = POSTS.find((x) => x.date === iso);
      const d = STORY_DAYS.find((x) => x.date === iso);
      const stories = [...storyText(d?.stories ?? []), ...(p ? [`post ${p.n} delen`] : []), ...(d?.own ? [d.own] : [])];
      return `<li><span class="d">${esc(Day(iso))}</span>
        <span class="feed">${p ? `<a href="#post-${p.n}">${two(p.n)} · ${esc(p.title)}</a><small>${p.time} · ${p.pillar} · ${p.tone}${p.pin ? ' · vastzetten' : ''}</small>` : '<small>Geen post</small>'}</span>
        <span class="st">${stories.length ? esc(stories.join(' · ')) : ''}</span></li>`;
    }).join('');
    return `<div class="week"><h3>${esc(range)}</h3><ul class="days">${rows}</ul></div>`;
  }).join('');

  return `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Instagram · Blanche Beauty</title>
<meta name="description" content="Voorstel voor de Instagram van Blanche Beauty van 4 december 2026 tot en met 3 januari 2027: posts, verhalen, hoogtepunten en bio.">
<meta name="robots" content="noindex">
<meta name="theme-color" content="${COLOURS.creme}">
<link rel="icon" href="../app/favicon.ico">
<style>${PAGE_CSS}</style>
</head>
<body>
<header class="top">
  <a class="brand" href="../" aria-label="Blanche Beauty"><span class="script">Blanche</span><span class="beauty">BEAUTY</span></a>
  <span class="label">Instagram · ${esc(shortDay(PERIOD.from))} – ${esc(shortDay(PERIOD.to))}</span>
  <nav aria-label="Op deze pagina"><a href="#ritme">Ritme</a><a href="#posts">Posts</a><a href="#hoogtepunten">Hoogtepunten</a><a href="#verhalen">Verhalen</a></nav>
  <a class="btn btn-ink dl" href="${ZIP}" download>Alles downloaden</a>
</header>
<main>
<section class="intro">
  <div class="phone" aria-label="Zo ziet het profiel eruit na 1 januari">
    <p class="ig-user">${esc(BUSINESS.instagram)}</p>
    <div class="ig-head"><div class="avatar"><span>Blanche</span></div><p class="ig-name">${esc(BIO_NAME)}</p></div>
    <p class="ig-bio">${esc(BIO)}\n<a href="https://${esc(BIO_LINK)}" rel="noopener">${esc(BIO_LINK)}</a></p>
    <div class="ig-hl">${highlightsRow}</div>
    <div class="ig-grid">${grid}</div>
  </div>
  <div class="text">
    <p class="eyebrow">Voorstel · 2 december 2026</p>
    <h1 class="display">Instagram voor <em>Blanche.</em></h1>
    <p class="lede">Een maand posts, verhalen en hoogtepunten in de nieuwe stijl van de website: crème, zand, espresso en een donkere bordeaux, rustig en klassiek, naar de voorbeelden van Blanche UK en MECCA. Inspiratie, trends en uitleg wisselen elkaar af. Alles gaat over de studio in Nijmegen, met Hawin en Kinga, en de foto’s zijn eigen werk van Blanche.</p>
    <ul class="facts">
      <li><b>${POSTS.length}</b><span>posts, drie per week, van ${esc(shortDay(PERIOD.from))} tot en met ${esc(shortDay(PERIOD.to))}</span></li>
      <li><b>${all.map((p) => p.share).join('/')}</b><span>${all.map((p) => `${p.name.toLowerCase()} ${p.n}`).join(', ')} posts</span></li>
      <li><b>${HIGHLIGHTS.length}</b><span>hoogtepunten, met covers in één klassieke stijl</span></li>
      <li><b>${frames}</b><span>verhalen, voor de hoogtepunten en elke week</span></li>
    </ul>
    <div class="block"><h2>Zo plaats je ze</h2><ol class="howto">${HOWTO.map((h) => `<li>${esc(h)}</li>`).join('')}</ol></div>
    <div class="block"><h2>Nog even nakijken</h2><ul class="checks">${CONFIRM.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>
    <div class="block"><h2>Bio</h2><div class="bio"><pre id="bio">${esc(BIO_NAME)}\n${esc(BIO)}\n${esc(BIO_LINK)}</pre><button class="btn btn-line btn-sm" type="button" data-copy="bio">Kopieer bio</button></div></div>
  </div>
</section>
<section id="ritme">
  <div class="head"><div><p class="eyebrow">Ritme en pijlers</p><h2 class="title">Drie posts per week, <em>verhalen ertussendoor.</em></h2>
    <p class="lede">Dinsdag uitleg om te bewaren, donderdag een trend, vrijdag het werk van de studio. Licht en donker wisselen elkaar af, zodat het raster onder de drie vaste posts altijd een dambord blijft.</p></div></div>
  <div class="two">
    <ul class="rows"><li class="th"><span>Dag</span><span>Feed</span><span>Verhalen</span></li>${RHYTHM.map((r) => `<li><b>${r.day}${r.time ? `<small>${r.time}</small>` : ''}</b><span>${esc(r.feed)}</span><span>${esc(r.stories)}</span></li>`).join('')}</ul>
    <ul class="pillars">${all.map((p) => `<li><div class="bar"><b>${p.name}</b><span>${p.share} % · ${p.n} posts</span></div><div class="meter"><i style="width:${p.share}%"></i></div><p>${esc(p.text)}</p></li>`).join('')}</ul>
  </div>
  <div class="calendar">${calendar}</div>
</section>
<section id="posts">
  <div class="head"><div><p class="eyebrow">De posts · 3:4</p><h2 class="title">${POSTS.length} posts, <em>op volgorde.</em></h2>
    <p class="lede">Alle beelden zijn 1080 × 1440, de vorm van het raster. De kop staat in het midden, dus ook een vierkante of 4:5-uitsnede houdt hem heel.</p></div></div>
  <div class="posts">${POSTS.map(post).join('\n')}</div>
</section>
<section id="hoogtepunten">
  <div class="head"><div><p class="eyebrow">Hoogtepunten</p><h2 class="title">Acht covers, <em>één stijl.</em></h2>
    <p class="lede">Zand met een dunne espresso ring en de naam in de letter van de website. Onder elk hoogtepunt de verhalen die erin komen.</p></div></div>
  <ul class="covers">${HIGHLIGHTS.map((h) => {
    const list = STORIES.filter((s) => s.highlight === h.title);
    return `<li><a class="c" href="beelden/${coverFile(h)}">${img(coverFile(h), `Cover ${h.title}`)}</a><div><h3>${esc(h.title)}</h3><p>${esc(h.why)}</p></div>
      <div class="frames">${list.map((s) => `<a href="beelden/${storyFile(s)}" title="${esc(s.title)}">${img(storyFile(s), `Verhaal ${h.title}: ${s.title}`)}</a>`).join('')}</div></li>`;
  }).join('')}</ul>
</section>
<section id="verhalen">
  <div class="head"><div><p class="eyebrow">Verhalen per week</p><h2 class="title">Voor de <em>feestdagen</em> en elke week.</h2>
    <p class="lede">De sjablonen hebben ruimte voor de stickers van Instagram: een poll, een vraag of een link. De data staan in de kalender hierboven.</p></div></div>
  <ul class="weekly">${STORIES.filter((s) => !s.highlight || s.until).map((s) => `<li><a href="beelden/${storyFile(s)}">${img(storyFile(s), `Verhaal: ${s.title}`)}</a>
    <div><h3>${esc(s.title)}</h3><p class="when">${esc(s.when ?? `tot en met ${shortDay(s.until)}`)}</p>${s.how ? `<p>${esc(s.how)}</p>` : s.until ? `<p>Zet hem in het hoogtepunt ${esc(s.highlight)} en haal hem er na ${esc(shortDay(s.until))} weer uit.</p>` : ''}
    <a class="btn btn-line btn-sm dl" href="beelden/${storyFile(s)}" download>Beeld</a></div></li>`).join('')}</ul>
</section>
<section id="reels">
  <div class="head"><div><p class="eyebrow">Zelf filmen · niet verplicht</p><h2 class="title">Drie Reels <em>voor erbij.</em></h2>
    <p class="lede">Reels bereiken de meeste nieuwe mensen. Heb je zo’n filmpje, plaats het dan op een donderdag in plaats van de post, met een cover in dezelfde toon. Gebruik je eigen geluid of muziek uit Instagram zelf.</p></div></div>
  <ul class="reels">${REELS.map((r) => `<li><h3>${esc(r.title)}</h3><p class="when">${r.pillar} · ${esc(r.length)}</p><ol>${r.shots.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p>${esc(r.caption)}</p></li>`).join('')}</ul>
</section>
</main>
<footer>
  <p>De ${USED.size} foto’s zijn eigen werk van Blanche Beauty, ${photoSources()}. Er zitten geen stockfoto’s of AI-beelden in. Prijzen, tijden en nazorg komen uit het menu van de website, dezelfde gegevens als in Huidly.</p>
  <p>Dit is een voorstel: er is niets op Instagram geplaatst. Alles in één keer: <a href="${ZIP}" download>${ZIP}</a>, met de beelden en teksten.txt.</p>
</footer>
<script>
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const text = document.getElementById(b.dataset.copy).textContent;
  try { await navigator.clipboard.writeText(text); } catch { return; }
  const was = b.textContent;
  b.textContent = 'Gekopieerd';
  setTimeout(() => { b.textContent = was; }, 1600);
});
</script>
</body>
</html>
`;
}

// ── Run ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const planProblems = checkPlan();
for (const p of planProblems) console.log(`! plan: ${p}`);
fs.mkdirSync(IMAGES, { recursive: true });
const list = only.length ? boards.filter((b) => only.some((o) => b.file.startsWith(o))) : boards;
if (!only.length) {
  // Old images that are no longer in the plan (such as the Uden story) go.
  const keep = new Set(boards.map((b) => b.file));
  for (const f of fs.readdirSync(IMAGES)) if (f.endsWith('.jpg') && !keep.has(f)) fs.rmSync(path.join(IMAGES, f));
}
console.log(`Rendering ${list.length} of ${boards.length} images`);
const layoutProblems = await render(list);
const stock = [...USED].filter((name) => !OWN.has(name));
if (stock.length) planProblems.push(`not Blanche's own photos: ${stock.join(', ')}`);
fs.writeFileSync(path.join(OUT, 'teksten.txt'), texts());
fs.writeFileSync(path.join(OUT, 'index.html'), page());
if (!only.length) {
  fs.rmSync(path.join(OUT, ZIP), { force: true });
  execFileSync('zip', ['-q', '-X', ZIP, 'teksten.txt', ...boards.map((b) => `beelden/${b.file}`)], { cwd: OUT });
}
const total = planProblems.length + layoutProblems.length;
console.log(total ? `Done with ${total} problem${total > 1 ? 's' : ''}: ${planProblems.length} in the plan, ${layoutProblems.length} in the layouts.` : 'Done: plan and layout checks pass. site/instagram/');
if (total) process.exitCode = 1;
