// One treatment: what it is, how a visit goes, how long it lasts, the nail art that goes with it, aftercare and the
// questions people ask, with the booking button close by.
import { $, L, S, addOnsOf, byId, categoryName, data, esc, img, link, money, onUpdate, params, photoOf, reveal, treatments } from '../core.js';
import { arrow } from '../shell.js';

const STICKER = { nails: 'cherry', lashes: 'lilac', brows: 'honey' };
const FAQ = { nails: 3, lashes: 3, brows: 3 };

export function start() {
  const main = $('#main');
  onUpdate(() => {
    const t = byId[params.get('id')] ?? treatments()[0];
    document.title = `${L(t.name)} · Blanche Beauty`;
    const steps = data.content.steps[t.category] ?? [];
    const care = data.content.aftercare[t.category] ?? [];
    const extras = addOnsOf(t);
    const others = treatments().filter((x) => x.category === t.category && x.id !== t.id);
    // The studio's named sets made with this treatment (data/content.json looks), each booked exactly like that.
    const looks = data.content.looks.filter((l) => l.service === t.id);
    const shadeName = (id) => L(data.content.polish.find((p) => p.id === id)?.name);
    /** Under a look: its colour (unless the look is named after it) and its nail art, e.g. "Liquid Silver · Chrome". */
    const lookLine = (l) => [shadeName(l.shade) !== L(l.name) ? shadeName(l.shade) : '', ...l.addOns.map((id) => L(extras.find((x) => x.id === id)?.name))].filter(Boolean).join(' · ');
    const facts = [
      [S('duration'), S('minutes', { m: t.minutes })],
      [S('price'), money(t.priceFrom)],
      ...(t.lasts && L(t.lasts) !== '—' ? [[S('lastsLabel'), esc(L(t.lasts))]] : []),
      ...(t.refillDays ? [[S('refillLabel'), S('refillAfter', { d: t.refillDays })]] : []),
      [S('where'), t.locations.map((id) => esc(data.catalog.locations.find((l) => l.id === id)?.city ?? id)).join(' · ')],
    ];
    main.innerHTML = `
      <section class="detail">
        <figure class="detail-photo"><img src="${photoOf(t)}" alt="" fetchpriority="high" /><span class="sticker sticker-${STICKER[t.category]}">${esc(categoryName(t.category))}</span></figure>
        <div class="detail-text">
          <a class="link back" href="${link(`behandelingen/#${t.category}`)}">${S('allTreatments')}</a>
          <h1 class="display">${esc(L(t.name))}</h1>
          <p class="lede">${esc(L(t.description))}</p>
          <dl class="facts-list">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
          <div class="actions">
            <a class="btn btn-cherry" href="${link(`afspraak/?behandeling=${t.id}`)}">${S('pickDayTime')}</a>
            ${t.category === 'nails' ? `<a class="btn btn-line" href="${link('kleurstudio/')}">${S('tryShade')} ${arrow}</a>` : ''}
          </div>
        </div>
      </section>
      ${
        steps.length
          ? `<section class="band steps-band"><div class="band-head" data-reveal><p class="eyebrow">${S('howItGoes')}</p><h2 class="title">${S('stepsTitle')}</h2></div>
             <ol class="steps">${steps.map((s, i) => `<li data-reveal><span class="step-n">0${i + 1}</span><p>${esc(L(s))}</p></li>`).join('')}</ol></section>`
          : ''
      }
      ${
        extras.length
          ? `<section class="band extras-band"><div class="band-head" data-reveal><p class="eyebrow">${S('nailArt')}</p><h2 class="title">${S('extrasTitle')}</h2></div>
             <ul class="addons wide" data-reveal>${extras.map((a) => `<li><span>${esc(L(a.name))}</span><span class="dots"></span><b>${a.from ? `${S('from')} ` : ''}${money(a.price)}</b></li>`).join('')}</ul>
             <p class="fine">${S('nailArtNote')}</p></section>`
          : ''
      }
      ${
        looks.length
          ? `<section class="band looks-band"><div class="band-head" data-reveal><p class="eyebrow">${S('inspo')}</p><h2 class="title">${S('looksWith', { t: esc(L(t.name)) })}</h2></div>
             <div class="looks" tabindex="0" aria-label="${esc(S('inspo'))}">${looks
               .map(
                 (l, i) => `<article class="look" data-reveal style="--i: ${i}">
                   <a class="look-photo" href="${link(`afspraak/?behandeling=${l.service}&kleur=${l.shade}&look=${l.id}`)}"><img src="${img(l.photo)}" alt="" loading="lazy" /></a>
                   <div class="look-text"><h3>${esc(L(l.name))}</h3><p>${esc(lookLine(l))}</p></div>
                 </article>`,
               )
               .join('')}</div></section>`
          : ''
      }
      <section class="band care-band">
        <div data-reveal>
          <p class="eyebrow">${S('aftercare')}</p>
          <h2 class="title">${S('careTitle')}</h2>
          <ul class="ticks">${care.map((c) => `<li>${esc(L(c))}</li>`).join('')}</ul>
        </div>
        <div class="faq" data-reveal>
          <p class="eyebrow">${S('questions')}</p>
          ${Array.from({ length: FAQ[t.category] ?? 0 }, (_, i) => `<details><summary>${S(`faq_${t.category}_${i + 1}_q`)}</summary><p>${S(`faq_${t.category}_${i + 1}_a`)}</p></details>`).join('')}
          <details><summary>${S('faq_request_q')}</summary><p>${S('faq_request_a')}</p></details>
        </div>
      </section>
      ${
        others.length
          ? `<section class="band more-band"><div class="band-head" data-reveal><p class="eyebrow">${esc(categoryName(t.category))}</p><h2 class="title">${S('alsoNice')}</h2></div>
             <div class="more">${others
               .map((x) => `<a class="more-card" data-reveal href="${link(`behandeling/?id=${x.id}`)}"><img src="${photoOf(x)}" alt="" loading="lazy" /><span><b>${esc(L(x.name))}</b><small>${money(x.priceFrom)}</small></span></a>`)
               .join('')}</div></section>`
          : ''
      }`;
    reveal(main);
  });
}
