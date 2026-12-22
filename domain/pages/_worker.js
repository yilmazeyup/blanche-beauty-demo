// myblanche.nl on Cloudflare Pages (since 22 Dec 2026): the little that plain files cannot do. scripts/build-cf.mjs makes
// everything else into files (the website at the root, each page's own address for search engines, robots.txt,
// sitemap.xml, the 404 page, _headers, _redirects), and _routes.json sends only these addresses here, so the free plan's
// 100,000 Worker requests a day are not spent on pictures and code:
//   /behandeling/?id=…  a treatment page names its treatment in the HTML (title, description) and its own address
//                       (canonical, og:url), for search engines and link previews (WhatsApp) that run no JavaScript;
//   /app/…              a link straight to a screen of the member app (/app/afspraak/…) opens the app, status 200.
// It takes over from domain/worker.js, which did all of this in front of GitHub Pages until 22 Dec 2026 (kept for a
// rollback: README, "myblanche.nl").

const SITE = 'https://myblanche.nl';
/** A treatment's id as the menu has it (catalogue ids are lower case with dashes). */
const TREATMENT_ID = /^[a-z0-9-]{1,60}$/;
/** A file rather than a page: its last part has an extension (favicon.ico, app.js), and .html is a page. */
const isFile = (path) => /\.[a-z0-9]+$/i.test(path.split('/').pop() ?? '') && !/\.html?$/i.test(path);
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** What _headers gives a page, which does not reach this worker's answers: checked again on every visit. */
function pageHeaders(from, url) {
  const headers = new Headers(from);
  headers.set('cache-control', 'no-cache');
  if (url.hostname.endsWith('.pages.dev')) headers.set('x-robots-tag', 'noindex');
  return headers;
}

/** The menu as this deployment of the site has it (data/catalog.json), kept once read. */
let catalog = null;
async function menu(env, url) {
  if (catalog) return catalog;
  try {
    const res = await env.ASSETS.fetch(new URL('/data/catalog.json', url));
    if (res.ok) catalog = await res.json();
  } catch {
    // The page keeps its general title.
  }
  return catalog;
}

/** A treatment page under its own address, and with its treatment's name and text when the menu has it. */
async function treatment(request, url, env) {
  // Always the whole page: what it says depends on ?id=, which the file's ETag knows nothing of.
  const res = await env.ASSETS.fetch(new Request(url, { method: 'GET' }));
  if (res.status !== 200 || !(res.headers.get('content-type') ?? '').includes('text/html')) return res;
  let page = await res.text();
  const id = url.searchParams.get('id');
  if (id && TREATMENT_ID.test(id)) {
    const self = `${SITE}/behandeling/?id=${id}`;
    page = page
      .replace(`<link rel="canonical" href="${SITE}/behandeling/" />`, `<link rel="canonical" href="${self}" />`)
      .replace(`<meta property="og:url" content="${SITE}/behandeling/" />`, `<meta property="og:url" content="${self}" />`);
    const t = ((await menu(env, url))?.treatments ?? []).find((x) => x?.id === id);
    if (t?.name?.nl) {
      const title = escapeHtml(`${t.name.nl} · Blanche`);
      const about = escapeHtml(String(t.description?.nl ?? '').trim());
      page = page
        .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
        .replace(/(<meta property="og:title" content=")[^"]*"/, (_, start) => `${start}${title}"`);
      if (about) page = page.replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g, (_, start) => `${start}${about}"`);
    }
  }
  const headers = pageHeaders(res.headers, url);
  for (const name of ['etag', 'last-modified', 'content-length']) headers.delete(name);
  return new Response(request.method === 'HEAD' ? null : page, { status: 200, headers });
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
