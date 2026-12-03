// Behandelingen & prijzen: the whole menu by craft, as the studio keeps it in Huidly: what each one is, how long it takes
// and lasts, the price, and the nail art that goes on top.
import { $, L, S, data, esc, img, link, money, onUpdate, photoOf, reveal, treatments } from '../core.js';
import { plansSection, plansTab } from '../plans.js';

const row = (t) => `
  <article class="menu-row">
    <a class="menu-row-main" href="${link(`behandeling/?id=${t.id}`)}" data-photo="${photoOf(t)}">
      <h3>${esc(L(t.name))}${t.fresh ? ` <span class="tag">${S('new')}</span>` : ''}${t.popular ? ` <span class="tag tag-soft">${S('popular')}</span>` : ''}</h3>
      <p>${esc(L(t.description))}</p>
      <p class="meta">${S('minutes', { m: t.minutes })}${t.lasts && L(t.lasts) !== '—' ? ` · ${S('lasts', { d: esc(L(t.lasts)) })}` : ''}</p>
    </a>
    <div class="menu-row-side"><b class="price">${money(t.priceFrom)}</b><a class="btn btn-ink btn-sm" href="${link(`afspraak/?behandeling=${t.id}`)}">${S('book')}</a></div>
  </article>`;

function group(c) {
  const addOns = c.id === 'nails' ? data.catalog.addOns ?? [] : [];
  return `
    <section class="menu-group" id="${c.id}">
      <div class="menu-side" data-reveal>
        <img src="${img(data.content.categoryPhotos[c.id])}" alt="" loading="lazy" />
        <h2 class="title">${esc(L(c.name))}</h2>
        <p class="lede">${esc(L(data.content.categories.find((x) => x.id === c.id)?.tagline))}</p>
      </div>
      <div class="menu-rows" data-reveal>
        ${treatments().filter((t) => t.category === c.id).map(row).join('')}
        ${
          addOns.length
            ? `<h3 class="menu-sub">${S('nailArt')}</h3>
               <ul class="addons">${addOns.map((a) => `<li><span>${esc(L(a.name))}</span><span class="dots"></span><b>${a.from ? `${S('from')} ` : ''}${money(a.price)}</b></li>`).join('')}</ul>
               <p class="fine">${S('nailArtNote')}</p>`
            : ''
        }
      </div>
    </section>`;
}

export function start() {
  const main = $('#main');
  let first = true;
  onUpdate(() => {
    main.innerHTML = `
      <section class="page-head">
        <p class="eyebrow">${S('navPrices')}</p>
        <h1 class="display">${S('menuTitle')}</h1>
        <p class="lede">${S('menuText')}</p>
        <nav class="tabs" aria-label="${esc(S('navTreatments'))}">${data.catalog.categories.map((c) => `<a href="#${c.id}">${esc(L(c.name))}</a>`).join('')}${plansTab()}</nav>
        <p class="vat">${S('vatIncl')}</p>
      </section>
      ${data.catalog.categories.map(group).join('')}
      ${plansSection()}`;
    reveal(main);
    if (first && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    first = false;
  });
}
