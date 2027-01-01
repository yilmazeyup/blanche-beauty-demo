// Writes what a page shows into its HTML (myblanche.nl, since 1 Jan 2027). The website draws itself in the browser
// (site/website/js/): until then its pages arrived with an empty <main>, so a search engine or link preview that runs no
// JavaScript read nothing at all, and Google had to run the page before it knew what it was about. This runs the site's
// own code once per page while building, in Dutch and on the menu in data/catalog.json, and puts into the HTML what that
// code puts into #main, the header, the menu and the footer, each marked data-pre, with the facts for search engines
// (js/facts.js). In the browser the same code finds its text in place and only changes what differs (js/core.js, put):
// the prices and hours the studio has in Huidly by then, today's hours, the visitor's language.
// The code runs without a browser: the few things it asks of one are answered below, and everything it does after
// drawing (buttons, films, the calendar) is left out. Used by scripts/build-cf.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const SELF = fileURLToPath(import.meta.url);

if (!isMainThread && workerData?.prerender) await draw(workerData.prerender);

/** The fonts of the first lines of every page (css/site.css): a title, its accent, and the text under it. */
const FONTS = ['NotoSerifDisplay-Regular.woff', 'NotoSerifDisplay-Italic.woff', 'InstrumentSans-400.woff2'];

/** What a page needs in <head> now that it arrives with its text; `first` is what it asks for right after that. */
const HEAD = (facts, first) => `
${first.map((link) => `    <link ${link} />`).join('\n')}
    <!-- The text below came with the page (scripts/prerender.mjs), in Dutch: a visitor with another language, and the
         member app, see the page once the script has drawn theirs. -->
    <script>(function(d){try{var q=new URLSearchParams(location.search);if(q.get('in')==='app'||(q.get('lang')||localStorage.getItem('blanche-lang')||'nl')!=='nl'){d.classList.add('wait');setTimeout(function(){d.classList.remove('wait')},4000)}}catch(e){}})(document.documentElement)</script>
    <noscript><style>[data-reveal]{opacity:1;transform:none}main[data-pre] *{visibility:visible}</style></noscript>
    <script type="application/ld+json" id="facts">${facts}</script>
  </head>`;

/** The files of code a page starts with: js/app.js, the page's own, and everything those import. */
function modulesOf(dir, page) {
  const seen = new Set();
  const follow = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const code = fs.readFileSync(path.join(dir, file), 'utf8');
    for (const [, from] of code.matchAll(/^import\b(?:[^;'"]*?\bfrom)?\s*'(\.[^']+)'/gm)) follow(path.posix.join(path.posix.dirname(file), from));
  };
  follow('js/app.js');
  follow(`js/pages/${page}.js`);
  return [...seen];
}

/**
 * Fills the pages of a copy of the website. dir: its folder; pages: their addresses from its root ('', 'werk/');
 * site: where it will stand (https://myblanche.nl).
 */
export async function prerender(dir, pages, site) {
  const todo = [...pages];
  const lane = async () => {
    for (let page = todo.shift(); page !== undefined; page = todo.shift()) {
      const file = path.join(dir, page, 'index.html');
      const html = fs.readFileSync(file, 'utf8');
      const body = Object.fromEntries([...(/<body([^>]*)>/.exec(html)?.[1] ?? '').matchAll(/data-(\w+)="([^"]*)"/g)].map(([, k, v]) => [k, v]));
      const got = await new Promise((resolve, reject) => {
        const worker = new Worker(SELF, { workerData: { prerender: { dir: path.resolve(dir), page, body, site } } });
        worker.once('message', resolve);
        worker.once('error', reject);
        worker.once('exit', (code) => reject(new Error(`drawing /${page} ended without a page (${code})`)));
      }).catch((error) => {
        throw new Error(`/${page}: ${error.stack ?? error}`);
      });
      const main = '<main id="main" tabindex="-1"></main>';
      if (!html.includes(main) || !got.main.includes('<h1')) throw new Error(`/${page}: no empty <main>, or a page without a heading`);
      // Asked for at once, side by side, instead of one after the other as each file names the next.
      const first = [
        ...FONTS.map((f) => `rel="preload" as="font" type="font/${f.split('.').pop()}" href="${site}/fonts/${f}" crossorigin`),
        ...['catalog', 'content'].map((f) => `rel="preload" as="fetch" href="${site}/data/${f}.json" crossorigin`),
        ...modulesOf(dir, body.page).map((f) => `rel="modulepreload" href="${site}/${f}"`),
      ];
      fs.writeFileSync(
        file,
        html
          .replace(/\s*<\/head>/, () => HEAD(got.facts, first))
          .replace(
            main,
            () => `<a class="skip" href="#main">${got.skip}</a><header class="top" id="top" data-pre>${got.top}</header><div class="menu" id="menu" data-pre hidden>${got.menu}</div>
    <main id="main" tabindex="-1" data-pre>${got.main}</main>
    <footer class="foot" id="foot" data-pre>${got.foot}</footer>`,
          ),
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, lane));
}

/** In a worker thread of its own (the site's code keeps its state per page): draws one page and sends its parts back. */
async function draw({ dir, page, body, site }) {
  const root = pathToFileURL(`${dir}/`).href;
  const own = new URL('../app/', root).href;
  const address = new URL(page, `${site}/`);

  // ── What the code asks of a browser ──
  /** Any element or object that is only used after drawing: takes everything, does nothing. */
  const nothing = new Proxy(() => {}, {
    get: (_, key) => (key === Symbol.toPrimitive ? () => '' : key === Symbol.iterator ? [][Symbol.iterator].bind([]) : key === 'then' ? undefined : nothing),
    set: () => true,
    apply: () => nothing,
    construct: () => nothing,
  });
  const drawn = {};
  const DONE = new Error('drawn');
  /** The four parts of a page; the page's own part is the last thing wanted of it. */
  const part = (id) => ({
    dataset: {},
    hidden: false,
    addEventListener() {},
    querySelector: () => nothing,
    querySelectorAll: () => [],
    set innerHTML(html) {
      drawn[id] = html;
      if (id === 'main') throw DONE;
    },
  });
  const parts = Object.fromEntries(['main', 'top', 'menu', 'foot'].map((id) => [id, part(id)]));
  const skip = { textContent: '' };
  let framed = false;
  const find = (sel) => {
    if (sel === '#top' && !framed) return null;
    if (sel === '.skip') return skip;
    return parts[sel.slice(1)] ?? nothing;
  };
  const storage = { getItem: () => null, setItem() {}, removeItem() {} };
  const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  define('window', globalThis);
  define('location', address);
  define('localStorage', storage);
  define('sessionStorage', storage);
  define('navigator', { userAgent: '', maxTouchPoints: 0, languages: ['nl'] });
  define('matchMedia', () => ({ matches: false, addEventListener() {} }));
  define('addEventListener', () => {});
  define('scrollY', 0);
  define('innerHeight', 900);
  define('innerWidth', 1440);
  define('requestAnimationFrame', () => 0);
  for (const name of ['IntersectionObserver', 'MutationObserver', 'ResizeObserver', 'Image', 'Audio']) define(name, class { observe() {} disconnect() {} });
  define('document', {
    title: '',
    documentElement: { lang: 'nl', dir: 'ltr', classList: nothing, style: nothing },
    body: { dataset: body, classList: nothing, append() {}, insertAdjacentHTML: () => (framed = true) },
    fonts: { ready: new Promise(() => {}) },
    querySelector: find,
    querySelectorAll: () => [],
    getElementById: (id) => find(`#${id}`),
    createElement: () => nothing,
    createElementNS: () => nothing,
    addEventListener() {},
  });
  // The site's own files are there; Huidly is not asked, so the page shows the menu as data/catalog.json has it.
  define('fetch', async (from) => {
    const url = new URL(String(from), address);
    if (!url.href.startsWith(root)) throw new Error(`not while building: ${url.origin}`);
    const text = fs.readFileSync(fileURLToPath(url), 'utf8');
    return { ok: true, status: 200, text: async () => text, json: async () => JSON.parse(text) };
  });
  // A page that stops halfway in what it does after drawing is no error here; anything else ends the build.
  process.on('unhandledRejection', (error) => {
    if (error !== DONE) throw error;
  });

  // ── The page ──
  const from = (file) => import(new URL(file, root).href);
  (await from('js/shell.js')).shell();
  const { start } = await from(`js/pages/${body.page}.js`);
  try {
    await start();
  } catch (error) {
    if (error !== DONE) throw error;
  }
  // start() of a page that first reads another file (the portfolio) returns before it has drawn.
  for (let i = 0; i < 200 && drawn.main === undefined; i++) await new Promise((next) => setTimeout(next, 10));
  const { factsOf } = await from('js/facts.js');

  /** Addresses as on the site itself, and nothing that is only true on the day of building; else as drawn, to the space. */
  const clean = (html) =>
    html
      .replaceAll(own, `${site}/app/`)
      .replaceAll(root, `${site}/`)
      .replace(/(<(\w+)\b[^>]*\sdata-today[^>]*>)[^<]*(<\/\2>)/g, '$1$3')
      .replaceAll('<li class="today">', '<li>');
  const html = Object.fromEntries(Object.entries(drawn).map(([id, text]) => [id, clean(text)]));
  parentPort.postMessage({ ...html, skip: skip.textContent, facts: clean(JSON.stringify(factsOf())).replaceAll('<', '\\u003c') });
  process.exit(0);
}
