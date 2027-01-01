// myblanche.nl on Cloudflare Pages (since 22 Dec 2026): the little that plain files cannot do. scripts/build-cf.mjs makes
// everything else into files (the website at the root with its text and each page's own address for search engines,
// robots.txt, sitemap.xml, the 404 page, _headers, _redirects), and _routes.json sends only these addresses here, so the
// free plan's 100,000 Worker requests a day are not spent on pictures and code:
//   /behandeling/?id=…  a treatment as links named it until 1 Jan 2027, and as the member app still shares it: on to the
//                       page of its service (/behandelingen/biab-nagels/), 301, so search engines and link previews
//                       (WhatsApp) take that one. A treatment that has no page yet, because the studio added it in
//                       Huidly after the site was made, is shown there itself (site/website/js/pages/treatment.js);
//   /app/…              a link straight to a screen of the member app (/app/afspraak/…) opens the app, status 200.
// It takes over from domain/worker.js, which did all of this in front of GitHub Pages until 22 Dec 2026 (kept for a
// rollback: README, "myblanche.nl").

/** Where each treatment stands, by its id in the menu; filled in by scripts/build-cf.mjs from site/website/js/services.js. */
const PLACES = {};
/** A file rather than a page: its last part has an extension (favicon.ico, app.js), and .html is a page. */
const isFile = (path) => /\.[a-z0-9]+$/i.test(path.split('/').pop() ?? '') && !/\.html?$/i.test(path);

/** What _headers gives a page, which does not reach this worker's answers: checked again on every visit. */
function pageHeaders(from, url) {
  const headers = new Headers(from);
  headers.set('cache-control', 'no-cache');
  if (url.hostname.endsWith('.pages.dev')) headers.set('x-robots-tag', 'noindex');
  return headers;
}

/** An old link to a treatment: on to where it stands now, with the rest of its query (a language, where it came from). */
function treatment(request, url, env) {
  const id = url.searchParams.get('id');
  const to = id ? Object.hasOwn(PLACES, id) && PLACES[id] : '/behandelingen/';
  if (!to) return env.ASSETS.fetch(request);
  url.searchParams.delete('id');
  const [path, hash] = to.split('#');
  return new Response(null, { status: 301, headers: { location: `${path}${url.search}${hash ? `#${hash}` : ''}`, 'cache-control': 'no-cache' } });
}

/** A screen of the member app that is not a file: the app itself, which opens that screen. */
async function app(request, url, env) {
  const res = await env.ASSETS.fetch(request);
  if (res.status !== 404 || isFile(url.pathname)) return res;
  const shell = await env.ASSETS.fetch(new Request(new URL('/app/', url), request));
  if (shell.status !== 200 && shell.status !== 304) return res;
  return new Response(shell.body, { status: shell.status, headers: pageHeaders(shell.headers, url) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
    if (url.pathname === '/behandeling/') return treatment(request, url, env);
    if (url.pathname.startsWith('/app/')) return app(request, url, env);
    return env.ASSETS.fetch(request);
  },
};
