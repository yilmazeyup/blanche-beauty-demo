// RETIRED on 22 Dec 2026: myblanche.nl now runs on Cloudflare Pages (scripts/build-cf.mjs, domain/pages/, README
// "myblanche.nl"), which does all of the below with files and a small Function. This Worker is still deployed without
// routes and kept for a rollback: `npx wrangler deploy` in this folder puts its routes back in front of Pages.
//
// myblanche.nl, Blanche's own domain (Hawin, 19 Dec 2026). It shows the studio's website from the demo site on GitHub
// Pages (blanche.savastana.com) at the root of the domain: myblanche.nl/afspraak/ is
// blanche.savastana.com/website/afspraak/. Only the member app and the studio's panel keep their own folders (/app/,
// /admin/); the demo's other pages (/hulp/, /instagram/) are not part of Blanche's site. www and old /website/ links go
// to the clean address. The demo on blanche.savastana.com itself stays as it is.
//
// Since 20 Dec 2026 the site is live for Blanche's clients, so on this domain it is for search engines too: the demo's
// "noindex, nofollow" line comes out of every page (a page that keeps its own plain "noindex", like Mijn Blanche, stays
// out), each page names its own address here (canonical and og:url; a treatment page also its treatment's name and
// text), and robots.txt and sitemap.xml are answered here. An address that is not on the site gets the website's own
// "not found" page with status 404 (GitHub Pages would answer with the app), and a link straight to a screen of the app
// (/app/afspraak/…) opens the app with status 200.
//
// Deploy from this folder with Node 22: npx wrangler deploy (routes in wrangler.toml). Try it without deploying:
// import this file in Node 22 and call fetch() with a Request for https://myblanche.nl/… (it reads the live demo).

const ORIGIN = 'https://blanche.savastana.com';
const HOST = 'myblanche.nl';
const SITE = `https://${HOST}`;
/** Folders served as they are on the demo site; everything else is the website. */
const KEEP = ['/app/', '/admin/'];
/** Statuses that never carry a body. */
const NO_BODY = new Set([101, 204, 205, 304]);
// What browsers check again on every visit: pages (an address ending in / or without a file extension), code, styles,
// data, and NailNet (vendor/nails). See fetch below.
const FRESH = /(?:\/|\/[^./]+|\.(?:html?|m?js|css|json|webmanifest|txt|xml))$|^\/vendor\/nails\//;
/** The demo's absolute addresses, the website's own first. */
const DEMO = /https?:\/\/blanche\.savastana\.com\/(website\/)?/g;
/** The demo's line that keeps a page out of search results (every page of the website has it; the demo keeps it). */
const PREVIEW = /[ \t]*<meta name="robots" content="noindex, nofollow"\s*\/?>[ \t]*\r?\n?/;
/** The website's pages for sitemap.xml, from the root; every treatment's own page is added from the menu. */
const PAGES = ['', 'behandelingen/', 'afspraak/', 'kleurstudio/', 'kleurstudio/live/', 'werk/', 'cadeaubon/', 'studio/', 'cafe/', 'samenwerken/', 'voorwaarden/', 'privacy/'];
/** A treatment's id as the menu has it (catalogue ids are lower case with dashes). */
const TREATMENT_ID = /^[a-z0-9-]{1,60}$/;

const ROBOTS = `User-agent: *
Disallow: /app/
Disallow: /admin/

Sitemap: ${SITE}/sitemap.xml
`;

/** When even the website's own page cannot be had: the same message, plainly. */
const FALLBACK_404 = `<!doctype html>
<html lang="nl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Pagina niet gevonden · Blanche</title>
    <style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#FFFDF8;color:#40272A;font:17px/1.6 system-ui,sans-serif;text-align:center}h1{font-weight:500}a{color:#4A252B}</style>
  </head>
  <body>
    <main>
      <h1>Deze pagina bestaat niet (meer).</h1>
      <p><a href="/">Naar de homepage</a> · <a href="/behandelingen/">Prijzen</a> · <a href="/afspraak/">Boek een afspraak</a></p>
    </main>
  </body>
</html>
`;

const kept = (path) => KEEP.some((folder) => path === folder.slice(0, -1) || path.startsWith(folder));
/** A file rather than a page: its last part has an extension (favicon.ico, app.js), and .html is a page. */
const isFile = (path) => /\.[a-z0-9]+$/i.test(path.split('/').pop() ?? '') && !/\.html?$/i.test(path);
/** The demo's absolute addresses in a text, as this domain's. */
const ours = (text) => text.replace(DEMO, `${SITE}/`);
/** Where a redirect of the demo site leads, on this domain. */
const place = (location) => {
  const here = ours(location);
  return here === '/website' || here.startsWith('/website/') ? here.slice('/website'.length) || '/' : here;
};
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const text = (body, type, status = 200) =>
  new Response(body, { status, headers: { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'max-age=600' } });

/** The page's own address on this domain: without the query, except the treatment a treatment page shows. */
function canonical(url) {
  const path = url.pathname.replace(/\/index\.html$/i, '/');
  const id = path === '/behandeling/' ? url.searchParams.get('id') : null;
  return `${SITE}${path}${id && TREATMENT_ID.test(id) ? `?id=${id}` : ''}`;
}

/** The menu as the website itself has it (its data/catalog.json), or null. Cloudflare keeps it five minutes. */
async function menu() {
  try {
    const res = await fetch(`${ORIGIN}/website/data/catalog.json`, { cf: { cacheTtl: 300, cacheEverything: true } });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function sitemap() {
  const ids = ((await menu())?.treatments ?? []).map((t) => t?.id).filter((id) => typeof id === 'string' && TREATMENT_ID.test(id));
  const urls = [...PAGES.map((p) => `${SITE}/${p}`), ...ids.map((id) => `${SITE}/behandeling/?id=${id}`)];
  return text(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`,
    'application/xml',
  );
}

/** A page of the website as this domain serves it: findable, under its own address, and a treatment under its name. */
async function forSearch(html, url) {
  let page = html.replace(PREVIEW, '');
  // A page that stays out of search results anyway (its own plain noindex) names no address of its own.
  if (/<meta name="robots" content="[^"]*noindex/.test(page)) return page;
  const self = canonical(url);
  page = page
    .replace(/[ \t]*<meta property="og:url" content="[^"]*"\s*\/?>[ \t]*\r?\n?/g, '')
    .replace('</head>', `<link rel="canonical" href="${self}" />\n    <meta property="og:url" content="${self}" />\n  </head>`);
  const id = url.pathname.replace(/\/index\.html$/i, '/') === '/behandeling/' ? url.searchParams.get('id') : null;
  const t = id && TREATMENT_ID.test(id) ? ((await menu())?.treatments ?? []).find((x) => x?.id === id) : null;
  if (t?.name?.nl) {
    const title = escapeHtml(`${t.name.nl} · Blanche`);
    const about = escapeHtml(String(t.description?.nl ?? '').trim());
    page = page.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`).replace(/(<meta property="og:title" content=")[^"]*"/, `$1${title}"`);
    if (about) page = page.replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g, `$1${about}"`);
  }
  return page;
}

/** The website's own "not found" page at the address that was asked, its links made to start from the root. */
async function notFound() {
  try {
    const res = await fetch(`${ORIGIN}/website/404.html`);
    if (res.ok && (res.headers.get('content-type') ?? '').includes('text/html')) {
      const html = ours(await res.text()).replace(/(\s(?:href|src)=")(?![a-z][a-z0-9+.-]*:|\/|#)/gi, '$1/');
      return text(html, 'text/html', 404);
    }
  } catch {
    // The plain page below.
  }
  return text(FALLBACK_404, 'text/html', 404);
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.protocol !== 'https:' || url.hostname !== HOST) {
      url.protocol = 'https:';
      url.hostname = HOST;
      return Response.redirect(url.href, 301);
    }
    if (url.pathname === '/website' || url.pathname.startsWith('/website/')) {
      url.pathname = url.pathname.slice('/website'.length) || '/';
      return Response.redirect(url.href, 301);
    }
    if (url.pathname === '/robots.txt') return text(ROBOTS, 'text/plain');
    if (url.pathname === '/sitemap.xml') return sitemap();
    const own = kept(url.pathname);
    const upstream = new URL(`${own ? '' : '/website'}${url.pathname}${url.search}`, ORIGIN);
    let response = await fetch(new Request(upstream, request), { redirect: 'manual' });
    if (response.status === 404) {
      // GitHub Pages answers every unknown address with the app (its 404.html). A screen of the app opens the app; a page
      // that is not there gets the website's own page; a missing file just its status.
      if (url.pathname.startsWith('/app/') && !isFile(url.pathname)) {
        const app = await fetch(new Request(new URL('/app/', ORIGIN), request), { redirect: 'manual' });
        if (app.ok) response = new Response(app.body, { status: 200, headers: app.headers });
      } else if (!isFile(url.pathname)) return notFound();
      else return text('Not found\n', 'text/plain', 404);
    }
    const headers = new Headers(response.headers);
    // Pages and code are checked again on every visit (a 304 while unchanged), so a fix reaches a phone at once. Cloudflare
    // otherwise tells browsers to keep them four hours (its Browser Cache TTL): on 22 December 2026 a phone that had
    // opened the try-on before a fix went on testing the old code. Pictures, films, fonts and MediaPipe keep the long
    // cache; NailNet's weights are checked too, as they change with its layer list (nailnet.json).
    if ((response.ok || response.status === 304) && FRESH.test(url.pathname)) headers.set('cache-control', 'no-cache');
    // GitHub Pages adds a missing trailing slash with a redirect to its own address: keep the visitor here.
    const location = headers.get('location');
    if (location) headers.set('location', place(location));
    const init = { status: response.status, statusText: response.statusText, headers };
    if (NO_BODY.has(response.status)) return new Response(null, init);
    if (!(headers.get('content-type') ?? '').includes('text/html')) return new Response(response.body, init);
    // The pages name the demo address for sharing (og:url, og:image): name this one.
    headers.delete('content-length');
    const html = ours(await response.text());
    return new Response(!own && response.status === 200 ? await forSearch(html, url) : html, init);
  },
};
