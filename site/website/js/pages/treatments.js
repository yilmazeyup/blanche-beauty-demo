// Behandelingen & prijzen: the whole menu by craft, as the studio keeps it in Huidly (Hawin's own menu, 6 Dec 2026):
// what each one is, how long it takes and lasts, and the price. BIAB comes for the hands (nude and three levels of nail
// art) and for the feet, each under its own heading. Then the subscriptions, and the Club's passes and deals (plans.js).
import { $, L, S, data, esc, img, link, minutesOf, onUpdate, photoOf, priceLine, put, reveal, treatmentLink, treatments } from '../core.js';
import { mountPlans, plansSection, plansTab } from '../plans.js';

const row = (t) => `
  <article class="menu-row">
    <a class="menu-row-main" href="${treatmentLink(t.id)}" data-photo="${photoOf(t)}">
      <h3>${esc(L(t.name))}${t.fresh ? ` <span class="tag">${S('new')}</span>` : ''}${t.popular ? ` <span class="tag tag-soft">${S('popular')}</span>` : ''}</h3>
      <p>${esc(L(t.description))}</p>
      <p class="meta">${S('minutes', { m: minutesOf(t) })}${t.lasts && L(t.lasts) !== '—' ? ` · ${S('lasts', { d: esc(L(t.lasts)) })}` : ''}</p>
    </a>
    <div class="menu-row-side"><b class="price">${priceLine(t)}</b><a class="btn btn-ink btn-sm" href="${link(`afspraak/?behandeling=${t.id}`)}">${S('book')}</a></div>
  </article>`;

/** A craft's rows; BIAB under "BIAB · handen" and "BIAB · voeten". */
function rows(c) {
  let last = null;
  return treatments()
    .filter((t) => t.category === c.id)
    .map((t) => {
      const head = t.group && t.group !== last ? `<h3 class="menu-sub">${S(t.group === 'biab-hands' ? 'biabHands' : 'biabFeet')}</h3>` : '';
      last = t.group ?? null;
      return head + row(t);
    })
    .join('');
}

function group(c) {
  return `
    <section class="menu-group" id="${c.id}">
      <div class="menu-side" data-reveal>
        <img src="${img(data.content.categoryPhotos[c.id])}" alt="${esc(`${L(c.name)}, Blanche Nijmegen`)}" loading="lazy" />
        <h2 class="title">${esc(L(c.name))}</h2>
        <p class="lede">${esc(L(data.content.categories.find((x) => x.id === c.id)?.tagline))}</p>
      </div>
      <div class="menu-rows" data-reveal>
        ${rows(c)}
      </div>
    </section>`;
}

export function start() {
  const main = $('#main');
  let first = true;
  onUpdate(() => {
    put(main, `
      <section class="page-head">
        <p class="eyebrow">${S('navPrices')}</p>
        <h1 class="display">${S('menuTitle')}</h1>
        <p class="lede">${S('menuText')}</p>
        <nav class="tabs" aria-label="${esc(S('navTreatments'))}">${data.catalog.categories.map((c) => `<a href="#${c.id}">${esc(L(c.name))}</a>`).join('')}${plansTab()}</nav>
        <p class="vat">${S('vatIncl')}</p>
      </section>
      ${data.catalog.categories.map(group).join('')}
      ${plansSection()}`);
    reveal(main);
    // The Club's passes and deals come in once Huidly answers; a link to #passen waits for them.
    const hash = first ? location.hash.slice(1) : '';
    mountPlans(main).then(() => {
      if (hash === 'passen' || hash === 'aanbiedingen') document.getElementById(hash)?.scrollIntoView();
    });
    if (hash) document.getElementById(hash)?.scrollIntoView();
    first = false;
  });
}
