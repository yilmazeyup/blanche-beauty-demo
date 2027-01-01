// Makes the page of every service, <website>/behandelingen/<slug>/index.html (since 1 Jan 2027: BIAB nagels, nail art,
// Korean lash lift … each found under its own name; site/website/js/services.js says which there are). They are the page
// behandeling/index.html with the service's own title and description for search results and link previews, from
// js/pages/service-texts.js with the prices and minutes of data/catalog.json filled in. What a page shows is drawn by
// js/pages/treatment.js, as on every page. Used by scripts/build-site.mjs (the demo) and scripts/build-cf.mjs (myblanche.nl).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** "€70" and "€17,50", without the space a page puts after the sign: a search result has little room. */
const money = (n) => `€${new Intl.NumberFormat('nl-NL', { minimumFractionDigits: n % 1 ? 2 : 0 }).format(n)}`;

/** The services of a copy of the website (the folder with index.html and js/), with the texts of their pages. */
export async function servicesOf(site) {
  const from = (file) => import(new URL(file, pathToFileURL(`${path.resolve(site)}/`)).href);
  const [{ SERVICES }, { TEXTS }] = await Promise.all([from('js/services.js'), from('js/pages/service-texts.js')]);
  return SERVICES.map((s) => ({ ...s, ...TEXTS[s.slug] }));
}

/** Writes the pages into a copy of the website; returns their addresses from its root ("behandelingen/nail-art/"). */
export async function servicePages(site) {
  const services = await servicesOf(site);
  const { treatments } = JSON.parse(fs.readFileSync(`${site}/data/catalog.json`, 'utf8'));
  const fill = (text) =>
    text.replace(/\{(p2?|m|d):([a-z0-9-]+)\}/g, (_, what, id) => {
      const t = treatments.find((x) => x.id === id);
      if (!t) throw new Error(`js/pages/service-texts.js names ${id}, which data/catalog.json has not`);
      if (what === 'p') return money(t.priceFrom);
      if (what === 'p2') return money(t.priceTo ?? t.priceFrom);
      return what === 'm' ? String(t.minutes) : t.lasts.nl;
    });
  for (const t of treatments) if (services.filter((s) => s.covers.includes(t.id)).length !== 1) console.warn(`No page of its own for ${t.id} (js/services.js)`);

  const frame = fs.readFileSync(`${site}/behandeling/index.html`, 'utf8');
  return services.map((s) => {
    const title = escapeHtml(fill(s.title));
    const description = escapeHtml(fill(s.description));
    const html = frame
      .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*"/, (_, start) => `${start}${title}"`)
      .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g, (_, start) => `${start}${description}"`)
      .replace(/(<meta property="og:url" content="[^"]*\/)behandeling\/"/, (_, start) => `${start}behandelingen/${s.slug}/"`)
      .replace(/(\s(?:href|src)=")\.\.\//g, '$1../../')
      .replace('<body data-page="treatment">', `<body data-page="treatment" data-service="${s.slug}">`);
    if (!html.includes(`data-service="${s.slug}"`) || !html.includes(title)) throw new Error('site/website/behandeling/index.html changed: scripts/service-pages.mjs no longer fits it');
    const folder = `behandelingen/${s.slug}/`;
    fs.mkdirSync(`${site}/${folder}`, { recursive: true });
    fs.writeFileSync(`${site}/${folder}index.html`, html);
    return folder;
  });
}
