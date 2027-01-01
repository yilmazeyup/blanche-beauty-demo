// De studio: who Blanche is (Hawin and Kinga) and where to find it, inside Pure Clinics in Nijmegen; the studio's own
// work, the hours and how to reach it.
import { $, S, data, esc, img, link, onUpdate, put, reveal } from '../core.js';
import { arrow, placeCard } from '../shell.js';

const OWN = ['nails-peony', 'brows-map', 'nails-red', 'lashes-lift', 'nails-nude'];

export function start() {
  const main = $('#main');
  onUpdate(() => {
    const s = data.content.studio;
    put(main, `
      <section class="detail about-head">
        <figure class="detail-photo"><img src="${img('nails-sparkle')}" alt="${esc(`${S('ownWork')}, Blanche Nijmegen`)}" fetchpriority="high" /><span class="sticker sticker-lilac">${S('ownWork')}</span></figure>
        <div class="detail-text">
          <p class="eyebrow">${S('navStudio')}</p>
          <h1 class="display">${S('aboutTitle')}</h1>
          <p class="lede">${S('aboutText')}</p>
          <p>${S('aboutText2')}</p>
          <p>${S('aboutTeam')}</p>
          <div class="actions">
            <a class="btn btn-cherry" href="${link('afspraak/')}">${S('bookNow')}</a>
            <a class="btn btn-line" href="https://www.instagram.com/${esc(s.instagram)}/" rel="noopener">@${esc(s.instagram)} ${arrow}</a>
          </div>
        </div>
      </section>
      <section class="band"><div class="mosaic">${OWN.map((p) => `<img src="${img(p)}" alt="" loading="lazy" data-reveal />`).join('')}</div></section>
      <section class="band visit-band">
        <div class="band-head" data-reveal><p class="eyebrow">${S('visit')}</p><h2 class="title">${S('visitTitle')}</h2></div>
        <div class="places">${data.catalog.locations.map(placeCard).join('')}</div>
      </section>
      <section class="band contact-band" data-reveal>
        <div class="band-head"><p class="eyebrow">${S('contact')}</p><h2 class="title">${S('contactTitle')}</h2></div>
        <div class="contact-rows">
          <a href="tel:${esc(s.phoneLink)}"><span>${S('phone')}</span><b>${esc(s.phone)}</b></a>
          <a href="https://wa.me/${esc(s.phoneLink.replace(/\D/g, ''))}" rel="noopener"><span>WhatsApp</span><b>${esc(s.phone)}</b></a>
          <a href="https://www.instagram.com/${esc(s.instagram)}/" rel="noopener"><span>Instagram</span><b>@${esc(s.instagram)}</b></a>
          <a href="mailto:${esc(data.catalog.business.email)}"><span>${S('email')}</span><b>${esc(data.catalog.business.email)}</b></a>
        </div>
      </section>`);
    reveal(main);
  });
}
