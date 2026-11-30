// Kleurstudio: every gel colour of the studio on a real hand, by family. Pick one and book it (BIAB with that colour),
// or take it back to the booking you came from (?terug=afspraak).
import { $, S, data, esc, img, link, onUpdate, params } from '../core.js';
import { coat } from '../fx.js';
import { palette, tryOn } from '../kleurstudio.js';
import { arrow } from '../shell.js';

export function start() {
  const main = $('#main');
  const shades = data.content.polish;
  let current = shades.find((p) => p.id === params.get('kleur')) ?? shades.find((p) => p.id === 'truered') ?? shades[0];
  const back = params.get('terug') === 'afspraak';
  const treatmentFor = (s) => params.get('behandeling') ?? (s.family === 'nude' ? 'biab-nude' : 'biab-color');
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
      </section>`;
    const hand = tryOn($('.studio-hand', main), { photo: img('nails-hand'), alt: S('handAlt') });
    const pick = (s) => {
      current = s;
      hand.set(s);
      $('.studio-chosen', main).innerHTML = `<p class="eyebrow">${S(`fam_${s.family}`)} · ${S(`fin_${s.finish}`)}</p><h2 class="title">${esc(s.name)}</h2>`;
      const book = $('[data-book-shade]', main);
      book.href = link(`afspraak/?behandeling=${treatmentFor(s)}&kleur=${s.id}`);
      book.textContent = back ? S('useShade', { s: s.name }) : S('bookShadeNamed', { s: s.name });
      $('[data-live]', main).href = link(`kleurstudio/live/?kleur=${s.id}`);
    };
    palette($('.studio-palette', main), {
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
  });
}
