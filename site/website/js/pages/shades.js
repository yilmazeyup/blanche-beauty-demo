// Kleurstudio: every gel colour of the studio on a real hand, by family. Pick one and book it (a nude shade is BIAB
// nude, any other colour nail art level 2, gel polish), or take it back to the booking you came from (?terug=afspraak;
// ?familie=nude shows the nude shades only, for BIAB nude).
import { $, S, data, esc, img, link, onUpdate, params, shadeArt, treatmentForShade } from '../core.js';
import { coat } from '../fx.js';
import { palette, tryOn } from '../kleurstudio.js';
import { arrow } from '../shell.js';
import { markSwatches, mountSwatches, swatchBand, swatchLink } from '../swatches.js';

export function start() {
  const main = $('#main');
  const family = params.get('familie');
  const all = data.content.polish;
  const shades = family && all.some((p) => p.family === family) ? all.filter((p) => p.family === family) : all;
  let current = shades.find((p) => p.id === params.get('kleur')) ?? shades.find((p) => p.id === 'truered') ?? shades[0];
  const back = params.get('terug') === 'afspraak';
  const bookingLink = (s) =>
    params.get('behandeling') ? `afspraak/?behandeling=${params.get('behandeling')}&kleur=${s.id}` : `afspraak/?behandeling=${treatmentForShade(s)}${shadeArt(s)}&kleur=${s.id}`;
  onUpdate(() => {
    main.innerHTML = `
      <section class="page-head compact">
        <p class="eyebrow">${S('shadeStudio')}</p>
        <h1 class="display">${S('studioPageTitle')}</h1>
        <p class="lede">${S('shadesText', { n: shades.length })}</p>
      </section>
      <section class="band studio-page">
        <div class="studio-hand big"></div>
        <div class="studio-text">
          <div class="studio-chosen" aria-live="polite"></div>
          <div class="actions">
            <a class="btn btn-cherry" data-book-shade href="#"></a>
            ${back ? '' : `<a class="btn btn-line" href="${link('behandelingen/#nails')}">${S('seeNails')} ${arrow}</a>`}
          </div>
          <a class="live-cta" data-live href="${link('kleurstudio/live/')}">
            <img src="${img('nails-hand')}" alt="" loading="lazy" decoding="async" />
            <span class="live-cta-text">
              <span class="sticker sticker-cherry">${S('liveCtaEyebrow')}</span>
              <span class="live-cta-title">${S('liveCtaTitle')}</span>
              <span class="fine">${S('liveCtaText')}</span>
              <span class="btn btn-ink btn-sm">${S('liveCtaButton')} ${arrow}</span>
            </span>
          </a>
          <div class="studio-palette"></div>
        </div>
      </section>${swatchBand()}`;
    const hand = tryOn($('.studio-hand', main), { photo: img('nails-hand'), alt: S('handAlt') });
    const pick = (s) => {
      current = s;
      hand.set(s);
      $('.studio-chosen', main).innerHTML = `<p class="eyebrow">${S(`fam_${s.family}`)} · ${S(`fin_${s.finish}`)}</p><h2 class="title" translate="no">${esc(s.name)}</h2>${swatchLink(s.id)}`;
      markSwatches(main, s.id);
      const book = $('[data-book-shade]', main);
      book.href = link(bookingLink(s));
      book.textContent = back ? S('useShade', { s: s.name }) : S('bookShadeNamed', { s: s.name });
      $('[data-live]', main).href = link(`kleurstudio/live/?kleur=${s.id}`);
    };
    const wall = palette($('.studio-palette', main), {
      shades,
      selected: current.id,
      onPick: (s) => {
        pick(s);
        coat(s.hex);
      },
      familyLabel: (f) => S(`fam_${f}`),
      finishLabel: (f) => S(`fin_${f}`),
      groupLabel: S('shadeStudio'),
    });
    pick(current);
    // A colour's name under one of HEYLOVE's swatch photos picks it on the hand above.
    mountSwatches(main, (id) => {
      const s = shades.find((p) => p.id === id);
      if (!s) return;
      wall.select(id);
      pick(s);
      coat(s.hex);
      $('.studio-page', main).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
  });
}
