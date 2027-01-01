// Builds the demo site into _site/, the way GitHub Pages publishes it:
//   /          the start page (site/index.html): the demo explained, with the app and the admin panel side by side
//   /app/      the member app, exported for the web
//   /admin/    the studio's admin panel
//   /hulp/     the help page with the explainer video, once it is in site/hulp/
//   /website/  the studio's own website (site/website/), with a page for every service (scripts/service-pages.mjs)
//   /404.html  the app again: GitHub Pages answers unknown addresses with it, so a link to a screen opens that screen
// Everything in site/ is copied over as is.
// Usage: node scripts/build-site.mjs [base path] [folder], by default the root (blanche.savastana.com) into _site/.
// scripts/build-cf.mjs builds into a folder of its own and lays that out for myblanche.nl.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { servicePages } from './service-pages.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const base = (process.argv[2] ?? '/').replace(/\/$/, '');
const out = path.resolve(process.argv[3] ?? '_site');
const run = (command, cwd, env = {}) => execSync(command, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });

fs.rmSync(out, { recursive: true, force: true });
run(`npx expo export --platform web --output-dir "${out}/app"`, 'apps/app', { EXPO_BASE_URL: `${base}/app` });
run(`npx vite build --base=${base}/admin/ --outDir "${out}/admin" --emptyOutDir`, 'apps/admin');
fs.cpSync('site', out, { recursive: true });
await servicePages(`${out}/website`);
// The start page shows three photos of Blanche's own work.
fs.mkdirSync(`${out}/photos`, { recursive: true });
for (const photo of ['nails-red', 'lashes-lift', 'brows-map']) {
  fs.copyFileSync(`apps/app/assets/photos/${photo}.jpg`, `${out}/photos/${photo}.jpg`);
}

// The demo uses fictional data, so the app stays out of search results; crème from the very first moment (the
// classic look of 2 Dec 2026).
const page = `${out}/app/index.html`;
const html = fs
  .readFileSync(page, 'utf8')
  .replace('<head>', '<head><meta name="robots" content="noindex, nofollow" />')
  .replace('</head>', '<style>html,body{background:#FFFDF8}</style></head>');
fs.writeFileSync(page, html);
fs.copyFileSync(page, `${out}/404.html`);
fs.writeFileSync(`${out}/.nojekyll`, '');
console.log(`Built ${path.relative(process.cwd(), out)}/ for ${base}/`);
