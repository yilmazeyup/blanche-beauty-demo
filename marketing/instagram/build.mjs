// Blanche Beauty on Instagram, December 2026: renders every artboard of plan.mjs with Chrome and writes the preview
// page site/instagram/index.html (served at blanche.savastana.com/instagram/), the captions in teksten.txt and a zip.
//
//   node --experimental-websocket marketing/instagram/build.mjs        everything (Node 20; Node 22 needs no flag)
//   node --experimental-websocket marketing/instagram/build.mjs 08 hoog  only files starting with 08 or hoog
//
// Needs Google Chrome. The images are committed, so the GitHub Pages build does not run this.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CSS, esc } from './boards.mjs';
import { POSTS, HIGHLIGHTS, STORIES, BIO, BIO_NAME, BIO_LINK } from './plan.mjs';

const ROOT = path.resolve(new URL('../..', import.meta.url).pathname);
const OUT = path.join(ROOT, 'site/instagram');
const IMAGES = path.join(OUT, 'beelden');
const ZIP = 'blanche-instagram-december-2026.zip';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const only = process.argv.slice(2);

const two = (n) => String(n).padStart(2, '0');
const postFiles = (p) => p.slides.map((_, i) => `${two(p.n)}-${p.slug}${p.slides.length > 1 ? `-${i + 1}` : ''}.jpg`);
const day = (iso) => new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${iso}T12:00:00`));

const boards = [
  ...POSTS.flatMap((p) => p.slides.map((board, i) => ({ file: postFiles(p)[i], w: 1080, h: 1350, board }))),
  ...HIGHLIGHTS.map((h) => ({ file: `hoogtepunt-${h.slug}.jpg`, w: 1080, h: 1080, board: h.board })),
  ...STORIES.map((s) => ({ file: `verhaal-${s.slug}.jpg`, w: 1080, h: 1920, board: s.board })),
];

// ── Render with Chrome through the DevTools protocol ────────────────────────────────────────────────────────────

/** Layout checks in the page: nothing past the edge or within 44 px of it, stories clear of Instagram's bars, and
 *  the content above the footer. Prints a warning per problem; the image is written anyway. */
const CHECK = `(() => {
  const W = innerWidth, H = innerHeight, out = [];
  const name = (el) => (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/)[0] : el.tagName.toLowerCase());
  const boxes = [...document.querySelectorAll('h1,h2,p,li,.sticker,figure,.gift-card,.brand,.grid,.foot')];
  for (const el of boxes) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.left < 44 || r.top < 30 || r.right > W - 44 || r.bottom > H - 44) out.push('near the edge: ' + name(el) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(','));
    if (H === 1920 && !el.closest('.foot') && (r.top < 240 || r.bottom > H - 250)) out.push('under Instagram\\'s bars: ' + name(el));
  }
  const foot = document.querySelector('.foot');
  if (foot) {
    const top = foot.getBoundingClientRect().top;
    const above = boxes.filter((el) => !foot.contains(el) && el !== foot).map((el) => el.getBoundingClientRect().bottom);
    const lowest = Math.max(...above);
    if (lowest > top - 24) out.push('content runs into the footer: ' + Math.round(lowest) + ' > ' + Math.round(top));
  }
  return [...new Set(out)];
})()`;

async function render(list) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'blanche-ig-'));
  const port = 9300 + Math.floor(Math.random() * 600);
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${tmp}/profile`,
    '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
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
  try {
    for (const b of list) {
      const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><style>${CSS}</style></head>` +
        `<body class="${b.board.cls}" style="--w:${b.w}px;--h:${b.h}px;${b.board.style ?? ''}">${b.board.body}</body></html>`;
      const file = path.join(tmp, b.file.replace(/\.jpg$/, '.html'));
      fs.writeFileSync(file, html);
      await send('Emulation.setDeviceMetricsOverride', { width: b.w, height: b.h, deviceScaleFactor: 1, mobile: false });
      const loaded = once('Page.loadEventFired');
      await send('Page.navigate', { url: `file://${file}` });
      await loaded;
      await send('Runtime.evaluate', {
        expression: 'document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))))',
        awaitPromise: true,
      });
      await sleep(120);
      const checked = await send('Runtime.evaluate', { expression: CHECK, returnByValue: true });
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90, captureBeyondViewport: false });
      fs.writeFileSync(path.join(IMAGES, b.file), Buffer.from(shot.data, 'base64'));
      console.log(`  ${b.file}${(checked.result?.value ?? []).map((w) => `\n    ! ${w}`).join('')}`);
    }
  } finally {
    ws.close();
    chrome.kill();
    await new Promise((r) => chrome.once('exit', r));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// ── Captions as plain text ──────────────────────────────────────────────────────────────────────────────────────

function texts() {
  const lines = [
    'Blanche Beauty op Instagram · december 2026',
    'Twaalf posts, drie per week, nummer 1 eerst. Zet alleen het menu (nummer 1) vast: vastgezette posts staan altijd vooraan, en zo blijft het raster een dambord.',
    '',
    `Naam: ${BIO_NAME}`,
    `Bio:\n${BIO}`,
    `Link: ${BIO_LINK}`,
    '',
  ];
  for (const p of POSTS) {
    const files = postFiles(p);
    lines.push('────────────────────────────────────────');
    lines.push(`${two(p.n)} · ${day(p.date)} · ${files.length > 1 ? `carrousel, ${files.length} beelden` : '1 beeld'}${p.pin ? ' · vastzetten' : ''}`);
    lines.push(`Bestanden: ${files.join(', ')}`, '', p.caption, '');
    p.alt.forEach((a, i) => lines.push(`Alt-tekst${p.alt.length > 1 ? ` ${i + 1}` : ''}: ${a}`));
    for (const n of p.notes) lines.push(`Let op: ${n}`);
    lines.push('');
  }
  lines.push('────────────────────────────────────────', 'Hoogtepunten (cover en titel):');
  for (const h of HIGHLIGHTS) lines.push(`- ${h.title}: hoogtepunt-${h.slug}.jpg${h.isNew ? ' (nieuw)' : ''}`);
  lines.push('', 'Verhalen voor de hoogtepunten:');
  for (const s of STORIES) lines.push(`- ${s.highlight}: verhaal-${s.slug}.jpg`);
  return lines.join('\n') + '\n';
}

// ── The preview page ────────────────────────────────────────────────────────────────────────────────────────────

const pageFont = (family, file, extra = '') => `@font-face{font-family:'${family}';src:url('../website/fonts/${file}');font-display:swap;${extra}}`;
const PAGE_CSS = `
${pageFont('Instrument Serif', 'InstrumentSerif_400Regular.ttf')}
${pageFont('Instrument Serif', 'InstrumentSerif_400Regular_Italic.ttf', 'font-style:italic;')}
${pageFont('Pinyon Script', 'PinyonScript_400Regular.ttf')}
${pageFont('Bricolage Grotesque', 'BricolageGrotesque_400Regular.ttf', 'font-weight:400;')}
${pageFont('Bricolage Grotesque', 'BricolageGrotesque_600SemiBold.ttf', 'font-weight:600;')}
${pageFont('Bricolage Grotesque', 'BricolageGrotesque_700Bold.ttf', 'font-weight:700;')}
:root{--paper:#fff;--chalk:#f6f4f8;--ink:#141114;--ink-soft:#3a333e;--muted:#776f7e;--line:#eeeaf2;--line-strong:#dcd5e3;
  --cherry:#d81e47;--cherry-soft:#ffe3ea;--lilac:#6f4fe8;--honey:#b86e0f;--gutter:clamp(16px,4vw,64px)}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%}
body{background:var(--paper);color:var(--ink);font:400 17px/1.55 'Bricolage Grotesque',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
em{font-family:'Instrument Serif',serif;font-style:italic;color:var(--cherry);font-weight:400}
a{color:inherit}
img{display:block;max-width:100%}
.top{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:18px;padding:14px var(--gutter);background:rgba(255,255,255,.94);
  backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.brand{display:inline-flex;flex-direction:column;align-items:center;line-height:1;text-decoration:none}
.brand .script{font:400 38px/.95 'Pinyon Script',cursive;padding:0 6px}
.brand .beauty{font:400 10px/1 'Instrument Serif',serif;letter-spacing:5px;margin-left:5px}
.top .tag{font:600 13px/1 'Bricolage Grotesque';letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.top .dl{margin-left:auto}
.sticker{display:inline-flex;align-items:center;gap:8px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);border-radius:12px;
  box-shadow:2px 3px 0 var(--ink);padding:9px 14px 8px;font:700 13px/1 'Bricolage Grotesque';letter-spacing:.1em;text-transform:uppercase;
  text-decoration:none;cursor:pointer;white-space:nowrap}
.sticker.fill{background:var(--cherry);color:#fff}
.sticker:active{transform:translate(2px,3px);box-shadow:none}
h1,h2{font-family:'Instrument Serif',serif;font-weight:400;letter-spacing:-.02em;line-height:.95}
h1{font-size:clamp(52px,7vw,104px)}
h2{font-size:clamp(40px,5vw,72px);margin-bottom:28px}
section{padding:56px var(--gutter)}
section + section{border-top:1px solid var(--line)}
.intro{display:grid;grid-template-columns:minmax(300px,420px) 1fr;gap:clamp(28px,5vw,80px);align-items:start}
.intro .text p{max-width:62ch;margin-top:18px;color:var(--ink-soft)}
.intro .text h3{font:600 13px/1 'Bricolage Grotesque';letter-spacing:.14em;text-transform:uppercase;margin:40px 0 14px}
.facts{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:28px}
.facts li{background:var(--chalk);border-radius:18px;padding:18px 20px}
.facts b{display:block;font:400 44px/1 'Instrument Serif',serif}
.check{list-style:none;display:grid;gap:8px;max-width:80ch}
.check li{padding:12px 16px;border:1px solid var(--line-strong);border-radius:14px;background:#fff}
.check li b{font-weight:600}
.bio{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}
.bio pre{font:500 16px/1.5 'Bricolage Grotesque';white-space:pre-wrap;background:var(--chalk);border-radius:16px;padding:16px 18px;flex:1;min-width:260px}

/* The phone: Instagram's profile with the new grid */
.phone{background:#fff;border:2px solid var(--ink);border-radius:34px;box-shadow:4px 6px 0 var(--ink);overflow:hidden}
.ig-head{display:flex;align-items:center;gap:16px;padding:18px 16px 10px}
.avatar{width:76px;height:76px;border-radius:50%;border:1px solid var(--line-strong);display:grid;place-items:center;flex:none;background:#fff;overflow:hidden}
.avatar span{font:400 19px/1 'Pinyon Script',cursive}
.ig-name{font:700 15px/1.2 'Bricolage Grotesque'}
.ig-bio{padding:0 16px 12px;font:400 14px/1.45 'Bricolage Grotesque';white-space:pre-wrap}
.ig-bio a{color:#2b4a8e;text-decoration:none;font-weight:600}
.ig-hl{display:flex;gap:12px;overflow-x:auto;padding:6px 16px 14px;scrollbar-width:none}
.ig-hl figure{flex:none;width:64px;text-align:center}
.ig-hl img,.covers img{aspect-ratio:1;border-radius:50%;object-fit:cover;outline:1px solid var(--line-strong);outline-offset:2px}
.ig-hl figcaption{font:400 11px/1.2 'Bricolage Grotesque';margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ig-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;border-top:1px solid var(--line)}
.ig-grid a{position:relative;display:block}
.ig-grid img{width:100%;aspect-ratio:3/4;object-fit:cover}
.ig-grid span{position:absolute;right:6px;top:6px;font:700 11px/1 'Bricolage Grotesque';background:#fff;border:1.5px solid var(--ink);border-radius:7px;padding:4px 6px}

/* The posts in order */
.posts-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,560px),1fr));gap:22px}
.post{border:1px solid var(--line-strong);border-radius:26px;padding:18px;display:flex;flex-direction:column;gap:14px;scroll-margin-top:90px}
.post-head{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
.post-head .no{font:400 48px/1 'Instrument Serif',serif}
.post-head .when{font:600 15px/1 'Bricolage Grotesque'}
.post-head .kind{font:500 13px/1 'Bricolage Grotesque';color:var(--muted)}
.post-head .pin{font:700 11px/1 'Bricolage Grotesque';letter-spacing:.1em;text-transform:uppercase;background:var(--cherry-soft);color:var(--cherry);
  border-radius:999px;padding:5px 9px}
.slides{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px}
.slides a{flex:0 0 min(100%,300px);scroll-snap-align:start}
.slides img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:14px;border:1px solid var(--line)}
.caption{font:400 15px/1.5 'Bricolage Grotesque';white-space:pre-wrap;background:var(--chalk);border-radius:16px;padding:14px 16px}
.meta{font:400 13px/1.45 'Bricolage Grotesque';color:var(--muted)}
.meta b{color:var(--ink-soft);font-weight:600}
.note{font:500 13px/1.4 'Bricolage Grotesque';background:#fff6dc;border-radius:12px;padding:9px 12px}
.post-actions{display:flex;gap:10px;flex-wrap:wrap}

/* Highlights */
.covers{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:22px;margin-bottom:44px}
.covers figure{text-align:center}
.covers figcaption{font:600 12px/1.3 'Bricolage Grotesque';letter-spacing:.08em;margin-top:10px}
.covers figcaption small{display:block;color:var(--cherry);letter-spacing:.1em;font-size:10px}
.stories{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:16px}
.stories figure img{aspect-ratio:9/16;object-fit:cover;border-radius:16px;border:1px solid var(--line)}
.stories figcaption{font:600 12px/1.3 'Bricolage Grotesque';margin-top:8px;letter-spacing:.06em}
footer{padding:40px var(--gutter) 64px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
footer p{max-width:90ch}
footer p + p{margin-top:10px}
@media (max-width:900px){.intro{grid-template-columns:1fr}.phone{position:static;max-width:440px}}
@media (max-width:600px){.top .tag{display:none}section{padding:40px var(--gutter)}}
`;

function page() {
  // Instagram puts pinned posts first, then the rest newest first.
  const gridOrder = [...POSTS.filter((p) => p.pin), ...POSTS.filter((p) => !p.pin).sort((a, b) => b.n - a.n)];
  const notes = POSTS.flatMap((p) => p.notes.filter((n) => !/^Vastzetten/.test(n)).map((n) => ({ n: p.n, text: n })));
  const img = (file, alt = '') => `<img src="beelden/${file}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  const highlightsRow = HIGHLIGHTS.map((h) => `<figure>${img(`hoogtepunt-${h.slug}.jpg`)}<figcaption>${esc(h.title)}</figcaption></figure>`).join('');
  const grid = gridOrder.map((p) => `<a href="#post-${p.n}">${img(postFiles(p)[0], p.alt[0])}<span>${p.n}${p.pin ? ' · vast' : ''}</span></a>`).join('');
  const post = (p) => {
    const files = postFiles(p);
    return `<article class="post" id="post-${p.n}">
  <div class="post-head"><span class="no">${two(p.n)}</span><span class="when">${esc(day(p.date).replace(/^./, (c) => c.toUpperCase()))}</span>
    <span class="kind">${files.length > 1 ? `Carrousel · ${files.length} beelden` : 'Eén beeld'}</span>${p.pin ? '<span class="pin">Vastzetten</span>' : ''}</div>
  <div class="slides">${files.map((f, i) => `<a href="beelden/${f}" download>${img(f, p.alt[i] ?? p.alt[0])}</a>`).join('')}</div>
  <p class="caption" id="caption-${p.n}">${esc(p.caption)}</p>
  <p class="meta"><b>Alt-tekst:</b> ${p.alt.map(esc).join(' / ')}</p>
  ${p.notes.filter((n) => !/^Vastzetten/.test(n)).map((n) => `<p class="note">${esc(n)}</p>`).join('')}
  <div class="post-actions"><button class="sticker fill" data-copy="caption-${p.n}">Kopieer tekst</button>
    ${files.map((f, i) => `<a class="sticker" href="beelden/${f}" download>Beeld${files.length > 1 ? ` ${i + 1}` : ''}</a>`).join('')}</div>
</article>`;
  };
  return `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Instagram · Blanche Beauty</title>
<meta name="description" content="Voorstel voor de Instagram van Blanche Beauty in december 2026: twaalf posts, hoogtepunten en bio.">
<meta name="robots" content="noindex">
<link rel="icon" href="../app/favicon.ico">
<style>${PAGE_CSS}</style>
</head>
<body>
<header class="top">
  <a class="brand" href="../" aria-label="Blanche Beauty"><span class="script">Blanche</span><span class="beauty">BEAUTY</span></a>
  <span class="tag">Instagram · december 2026</span>
  <a class="sticker fill dl" href="${ZIP}" download>Alles downloaden</a>
</header>
<main>
<section class="intro">
  <div class="phone" aria-label="Zo ziet het profiel eruit">
    <div class="ig-head"><div class="avatar"><span>Blanche</span></div><div class="ig-name">blanchebeauty.nl</div></div>
    <p class="ig-bio"><b>${esc(BIO_NAME)}</b>\n${esc(BIO)}\n<a href="https://${BIO_LINK}" rel="noopener">${esc(BIO_LINK)}</a></p>
    <div class="ig-hl">${highlightsRow}</div>
    <div class="ig-grid">${grid}</div>
  </div>
  <div class="text">
    <h1>Instagram voor <em>Blanche.</em></h1>
    <p>Een voorstel voor december, naar de voorbeelden van Blanche UK en MECCA: rustige, grote foto’s van het eigen werk, en speelse keuzes en kleuren. Alles in de stijl van Blanche zelf: de letters en kleuren van de website, stickers in plaats van iconen.</p>
    <ul class="facts">
      <li><b>12 posts</b>drie per week, van 1 tot en met 26 december</li>
      <li><b>Om en om</b>een foto, dan tekst: zo wordt het raster een dambord</li>
      <li><b>${HIGHLIGHTS.length} hoogtepunten</b>één stijl voor alle covers, drie nieuwe met verhalen</li>
    </ul>
    <h3>Zo plaats je ze</h3>
    <p>Plaats nummer 1 eerst en daarna op volgorde. Kies bij elk beeld 4:5 en kopieer de tekst eronder. Zet alleen het menu vast: vastgezette posts staan altijd vooraan, en zo blijft het raster een dambord. De covers zet je bij elk hoogtepunt via Hoogtepunt bewerken › Cover bewerken.</p>
    <h3>Nog even nakijken</h3>
    <ul class="check">${notes.map((x) => `<li><b>Post ${x.n}:</b> ${esc(x.text)}</li>`).join('')}</ul>
    <h3>Bio</h3>
    <div class="bio"><pre id="bio">${esc(BIO_NAME)}\n${esc(BIO)}\n${esc(BIO_LINK)}</pre><button class="sticker" data-copy="bio">Kopieer bio</button></div>
  </div>
</section>
<section>
  <h2>De <em>posts</em></h2>
  <div class="posts-list">${POSTS.map(post).join('\n')}</div>
</section>
<section>
  <h2>De <em>hoogtepunten</em></h2>
  <div class="covers">${HIGHLIGHTS.map((h) => `<figure><a href="beelden/hoogtepunt-${h.slug}.jpg" download>${img(`hoogtepunt-${h.slug}.jpg`, `Cover ${h.title}`)}</a><figcaption>${esc(h.title)}${h.isNew ? '<small>nieuw</small>' : ''}</figcaption></figure>`).join('')}</div>
  <div class="stories">${STORIES.map((s) => `<figure><a href="beelden/verhaal-${s.slug}.jpg" download>${img(`verhaal-${s.slug}.jpg`, `Verhaal ${s.highlight}`)}</a><figcaption>${esc(s.highlight)}</figcaption></figure>`).join('')}</div>
</section>
</main>
<footer>
  <p>De foto’s zijn het eigen werk van Blanche Beauty, van Instagram en van de Blanche-pagina op pureclinics.nl. De prijzen komen uit het menu van de website (Huidly).</p>
  <p>Alles in één keer: <a href="${ZIP}" download>${ZIP}</a>, met de beelden en teksten.txt.</p>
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

fs.mkdirSync(IMAGES, { recursive: true });
const list = only.length ? boards.filter((b) => only.some((o) => b.file.startsWith(o))) : boards;
console.log(`Rendering ${list.length} of ${boards.length} images`);
await render(list);
fs.writeFileSync(path.join(OUT, 'teksten.txt'), texts());
fs.writeFileSync(path.join(OUT, 'index.html'), page());
if (!only.length) {
  fs.rmSync(path.join(OUT, ZIP), { force: true });
  execFileSync('zip', ['-q', '-X', ZIP, 'teksten.txt', ...boards.map((b) => `beelden/${b.file}`)], { cwd: OUT });
}
console.log('Done: site/instagram/');
