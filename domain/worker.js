// myblanche.nl, Blanche's own domain (Hawin, 19 Dec 2026). It shows the studio's website from the demo site on GitHub
// Pages (blanche.savastana.com) at the root of the domain: myblanche.nl/afspraak/ is
// blanche.savastana.com/website/afspraak/. The member app and the admin panel keep their own folders (/app/, /admin/),
// and so do the help page and the Instagram preview. www and old /website/ links go to the clean address. The demo on
// blanche.savastana.com itself stays as it is.
// Deploy from this folder with Node 22: npx wrangler deploy (routes in wrangler.toml).

const ORIGIN = 'https://blanche.savastana.com';
const HOST = 'myblanche.nl';
/** Folders served as they are on the demo site; everything else is the website. */
const KEEP = ['/app/', '/admin/', '/hulp/', '/instagram/'];
/** Statuses that never carry a body. */
const NO_BODY = new Set([101, 204, 205, 304]);
/** The demo's absolute addresses, the website's own first. */
const DEMO = /https?:\/\/blanche\.savastana\.com\/(website\/)?/g;

const kept = (path) => KEEP.some((folder) => path === folder.slice(0, -1) || path.startsWith(folder));
/** The demo's absolute addresses in a text, as this domain's. */
const ours = (text) => text.replace(DEMO, `https://${HOST}/`);
/** Where a redirect of the demo site leads, on this domain. */
const place = (location) => {
  const here = ours(location);
  return here === '/website' || here.startsWith('/website/') ? here.slice('/website'.length) || '/' : here;
};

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
    const upstream = new URL(`${kept(url.pathname) ? '' : '/website'}${url.pathname}${url.search}`, ORIGIN);
    const response = await fetch(new Request(upstream, request), { redirect: 'manual' });
    const headers = new Headers(response.headers);
    // GitHub Pages adds a missing trailing slash with a redirect to its own address: keep the visitor here.
    const location = headers.get('location');
    if (location) headers.set('location', place(location));
    const init = { status: response.status, statusText: response.statusText, headers };
    if (NO_BODY.has(response.status)) return new Response(null, init);
    if (!(headers.get('content-type') ?? '').includes('text/html')) return new Response(response.body, init);
    // The pages name the demo address for sharing (og:url, og:image): name this one.
    headers.delete('content-length');
    return new Response(ours(await response.text()), init);
  },
};
