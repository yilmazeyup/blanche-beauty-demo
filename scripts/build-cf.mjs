// Builds myblanche.nl, Blanche's own domain, for Cloudflare Pages into _cf/site/ (since 22 Dec 2026; until then the
// Worker in domain/worker.js showed the demo's GitHub Pages copy there and did all of this on every request):
//   /                     the website (site/website/) at the root of the domain: myblanche.nl/afspraak/ and so on
//   /app/  /admin/        the member app and the studio's panel, built as for the demo (scripts/build-site.mjs)
//   /hulp/  /instagram/   the help film and Blanche's Instagram files, under their own noindex
//   /404.html             the website's "not found" page, its links from the root, for every address that is not here
//   robots.txt, sitemap.xml (every page and every treatment of data/catalog.json)
//   _headers, _redirects, _worker.js (domain/pages/; _redirects gets a 301 for each folder without its slash),
//   _routes.json (which addresses reach _worker.js)
// The pages get at build time what the Worker did to them on every request: the demo's address becomes myblanche.nl,
// the demo's "noindex, nofollow" comes out, and each page names its own address (canonical, og:url). A treatment page's
// name and ?id= are filled in by _worker.js. Pages takes files up to 25 MiB and 20,000 files: the build stops above that.
// Usage: node scripts/build-cf.mjs [--reuse]   --reuse lays out an earlier _cf/build/ again without building the app.
// Deploy: every push to main (.github/workflows/myblanche.yml), by hand npm run deploy:cf (README, "myblanche.nl").
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const BUILD = '_cf/build';
const OUT = '_cf/site';
const SITE = 'https://myblanche.nl';
/** Folders that keep their own address; everything else of the site comes from site/website/. */
const KEEP = ['app', 'admin', 'hulp', 'instagram'];
/** The website's pages for sitemap.xml, from the root; every treatment's own page is added from the menu. */
const PAGES = ['', 'behandelingen/', 'afspraak/', 'kleurstudio/', 'kleurstudio/live/', 'werk/', 'cadeaubon/', 'studio/', 'cafe/', 'samenwerken/', 'voorwaarden/', 'privacy/'];
const TREATMENT_ID = /^[a-z0-9-]{1,60}$/;
/** The demo's absolute addresses, the website's own first. */
const DEMO = /https?:\/\/blanche\.savastana\.com\/(website\/)?/g;
/** The demo's line that keeps a page out of search results (every page of the website has it; the demo keeps it). */
const PREVIEW = /[ \t]*<meta name="robots" content="noindex, nofollow"\s*\/?>[ \t]*\r?\n?/;
const MAX_FILE = 25 * 1024 * 1024;
const MAX_FILES = 20000;

if (!process.argv.includes('--reuse') || !fs.existsSync(`${BUILD}/website`)) {
  execFileSync(process.execPath, ['scripts/build-site.mjs', '/', BUILD], { stdio: 'inherit' });
}

fs.rmSync(OUT, { recursive: true, force: true });
for (const folder of KEEP) {
  if (fs.existsSync(`${BUILD}/website/${folder}`)) throw new Error(`site/website/${folder}/ would hide /${folder}/ on myblanche.nl`);
}
fs.cpSync(`${BUILD}/website`, OUT, { recursive: true });
for (const folder of KEEP) fs.cpSync(`${BUILD}/${folder}`, `${OUT}/${folder}`, { recursive: true });

const files = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
const ours = (text) => text.replace(DEMO, `${SITE}/`);

/** A page of the website as myblanche.nl serves it: findable, under its own address (path from the root, '/afspraak/'). */
function forSearch(html, address) {
  const page = html.replace(PREVIEW, '');
  // A page that stays out of search results anyway (its own plain noindex, like Mijn Blanche) names no address of its own.
  if (/<meta name="robots" content="[^"]*noindex/.test(page)) return page;
  const self = `${SITE}${address}`;
  return page
    .replace(/[ \t]*<meta property="og:url" content="[^"]*"\s*\/?>[ \t]*\r?\n?/g, '')
    .replace('</head>', `<link rel="canonical" href="${self}" />\n    <meta property="og:url" content="${self}" />\n  </head>`);
}

for (const file of files(OUT).filter((f) => f.endsWith('.html'))) {
  const rel = path.relative(OUT, file).split(path.sep).join('/');
  const top = rel.split('/')[0];
  let html = ours(fs.readFileSync(file, 'utf8'));
  if (rel === '404.html') {
    // Pages answers every address that is not here with it (status 404): its links start from the root.
    html = html.replace(/(\s(?:href|src)=")(?![a-z][a-z0-9+.-]*:|\/|#)/gi, '$1/');
  } else if (top === 'hulp' || top === 'instagram') {
    html = html.replaceAll('../website/', '../'); // the website's fonts are at the root here
  } else if (!KEEP.includes(top)) {
    html = forSearch(html, `/${rel.replace(/(^|\/)index\.html$/, '$1')}`);
  }
  fs.writeFileSync(file, html);
}

for (const name of ['_headers', '_redirects', '_worker.js', 'robots.txt']) fs.copyFileSync(`domain/pages/${name}`, `${OUT}/${name}`);
// A folder asked without its trailing slash (/afspraak) goes on to the folder with a 301, query and all, as it did on
// GitHub Pages (Pages itself would answer with a 308).
const folders = files(OUT)
  .map((f) => path.relative(OUT, f).split(path.sep).join('/'))
  .filter((rel) => rel.endsWith('/index.html'))
  .map((rel) => `/${rel.slice(0, -'/index.html'.length)}`)
  .sort();
fs.appendFileSync(`${OUT}/_redirects`, `${folders.map((folder) => `${folder}  ${folder}/  301`).join('\n')}\n`);

const menu = JSON.parse(fs.readFileSync(`${OUT}/data/catalog.json`, 'utf8'));
const ids = (menu.treatments ?? []).map((t) => t?.id).filter((id) => typeof id === 'string' && TREATMENT_ID.test(id));
const urls = [...PAGES.map((p) => `${SITE}/${p}`), ...ids.map((id) => `${SITE}/behandeling/?id=${id}`)];
fs.writeFileSync(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);

// _worker.js answers /behandeling/ and the app's screens; the app's own files stay plain files (no Worker request).
const appFiles = fs.readdirSync(`${OUT}/app`, { withFileTypes: true }).map((e) => (e.isDirectory() ? `/app/${e.name}/*` : `/app/${e.name}`));
const routes = { version: 1, include: ['/behandeling/', '/app/*'], exclude: ['/app/', ...appFiles] };
if (routes.include.length + routes.exclude.length > 100) throw new Error('_routes.json takes at most 100 rules');
fs.writeFileSync(`${OUT}/_routes.json`, `${JSON.stringify(routes, null, 2)}\n`);

const all = files(OUT);
const big = all.filter((f) => fs.statSync(f).size > MAX_FILE);
if (big.length) throw new Error(`Cloudflare Pages takes files up to 25 MiB: ${big.join(', ')}`);
if (all.length > MAX_FILES) throw new Error(`Cloudflare Pages takes up to ${MAX_FILES} files, this is ${all.length}`);
const size = all.reduce((sum, f) => sum + fs.statSync(f).size, 0);
console.log(`Built ${OUT}/ for myblanche.nl: ${all.length} files, ${(size / 1048576).toFixed(1)} MiB, largest file under 25 MiB`);
