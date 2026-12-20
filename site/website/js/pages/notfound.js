// "Niet gevonden": the website's own page for an address that is not on the site (404.html). On myblanche.nl the Worker
// answers every such address with it, status 404; it says so plainly and offers the ways on: home, the prices, booking
// and a gift card.
import { $, S, link, onUpdate } from '../core.js';
import { arrow } from '../shell.js';

export function start() {
  const main = $('#main');
  onUpdate(() => {
    main.innerHTML = `
      <section class="page-head compact notfound">
        <p class="eyebrow">${S('nfEyebrow')}</p>
        <h1 class="display">${S('nfTitle')}</h1>
        <p class="lede">${S('nfText')}</p>
        <div class="actions">
          <a class="btn btn-cherry" href="${link('afspraak/')}">${S('bookNow')}</a>
          <a class="btn btn-line" href="${link('behandelingen/')}">${S('seePrices')}</a>
        </div>
        <p class="fine"><a class="link" href="${link('')}">${S('backHome')} ${arrow}</a> · <a class="link" href="${link('cadeaubon/')}">${S('navGift')} ${arrow}</a></p>
      </section>`;
  });
}
