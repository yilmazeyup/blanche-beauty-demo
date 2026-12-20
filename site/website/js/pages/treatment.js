// One treatment: what it is, how a visit goes, how long it lasts, the nail art that goes with it, aftercare and the
// questions people ask, with the booking button close by.
import { $, byId, categoryName, data, esc, img, L, link, lookSpec, minutesOf, onUpdate, params, photoOf, priceLine, REFILL_MAILS, reveal, S, treatments } from '../core.js';
import { arrow } from '../shell.js';

const STICKER = { nails: 'cherry', lashes: 'lilac', brows: 'honey' };
/** Treatments of the menu before 8 Dec 2026 that old links may still name, and what took their place. */
const REPLACED = { 'biab-color': 'biab-art-2', 'biab-removal': 'biab-nude', 'brow-lash-combo': 'brow-lamination' };
const FAQ = { nails: 3, lashes: 3, brows: 3 };
/** Nail treatments that never take a colour: no "try a colour" next to them (a manicure is "zonder kleur"). */
const NO_COLOUR = ['manicure', 'biab-removal'];

export function start() {
  const main = $('#main');
  onUpdate(() => {
    const t = byId[params.get('id')] ?? byId[REPLACED[params.get('id')]] ?? treatments()[0];
    document.title = `${L(t.name)} · Blanche`;
    // The page's description names the treatment too (on myblanche.nl the Worker already puts the Dutch one in the HTML).
    const description = document.querySelector('meta[name="description"]');
    if (description && L(t.description)) description.content = L(t.description);
    const steps = data.content.steps[t.category] ?? [];
    const care = data.content.aftercare[t.category] ?? [];
    // BIAB on the hands: Hawin's three nail art levels, with what each holds, its price and its time.
    const levels = t.group === 'biab-hands' ? treatments().filter((x) => x.group === 'biab-hands' && Number(x.level) > 0) : [];
    const designs = (n) => (data.catalog.nailArt ?? []).filter((d) => d.level === n);
    const others = treatments().filter((x) => x.category === t.category && x.id !== t.id);
    // The studio's named sets made with this treatment (data/content.json looks), each booked exactly like that.
    const looks = data.content.looks.filter((l) => l.service === t.id);
    /** Under a look, after its colour, length and shape (lookSpec): its nail art designs, e.g. "Chrome · French". */
    const lookLine = (l) => (l.art ?? []).map((id) => L((data.catalog.nailArt ?? []).find((d) => d.id === id)?.name)).filter(Boolean).join(' · ');
    const facts = [
      [S('duration'), S('minutes', { m: minutesOf(t) })],
      [S('price'), priceLine(t)],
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
            ${t.category === 'nails' && !NO_COLOUR.includes(t.id) ? `<a class="btn btn-line" href="${link('kleurstudio/')}">${S('tryShade')} ${arrow}</a>` : ''}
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
        levels.length
          ? `<section class="band extras-band"><div class="band-head" data-reveal><p class="eyebrow">${S('nailArt')}</p><h2 class="title">${S('extrasTitle')}</h2><p class="lede">${S('artLevelsNote')}</p></div>
             <div class="plans art-levels-band" data-reveal>${levels
               .map((x) => {
                 const n = Number(x.level);
                 const names = n < 3 ? designs(n).map((d) => L(d.name)).join(', ') : '';
                 return `<article class="plan"><h3>${S('artLevel', { n })}</h3><p>${esc(S(`artScope${n}`))}${names ? `: ${esc(names)}` : ''}</p>
                   <ul class="ticks"><li>${S('minutes', { m: minutesOf(x) })}</li></ul>
                   <p class="plan-price"><b>${priceLine(x)}</b></p>
                   <a class="link" href="${link(`afspraak/?behandeling=${x.id}`)}">${S('bookLevel')} ${arrow}</a></article>`;
               })
               .join('')}</div></section>`
          : ''
      }
      ${
        looks.length
          ? `<section class="band looks-band"><div class="band-head" data-reveal><p class="eyebrow">${S('inspo')}</p><h2 class="title">${S('looksWith', { t: esc(L(t.name)) })}</h2></div>
             <div class="looks" tabindex="0" aria-label="${esc(S('inspo'))}">${looks
               .map(
                 (l, i) => `<article class="look" data-reveal style="--i: ${i}">
                   <a class="look-photo" href="${link(`afspraak/?behandeling=${l.service}&kleur=${l.shade}&look=${l.id}`)}"><img src="${img(l.photo)}" alt="" loading="lazy" /></a>
                   <div class="look-text"><h3>${esc(L(l.name))}</h3>${lookSpec(l)}${lookLine(l) ? `<p>${esc(lookLine(l))}</p>` : ''}</div>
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
          ${Array.from({ length: FAQ[t.category] ?? 0 }, (_, i) => `<details><summary>${S(`faq_${t.category}_${i + 1}_q`)}</summary><p>${S(REFILL_MAILS && t.category === 'nails' && i === 1 ? 'faqRefillMail' : `faq_${t.category}_${i + 1}_a`)}</p></details>`).join('')}
          <details><summary>${S('faq_request_q')}</summary><p>${S('faq_request_a')}</p></details>
        </div>
      </section>
      ${
        others.length
          ? `<section class="band more-band"><div class="band-head" data-reveal><p class="eyebrow">${esc(categoryName(t.category))}</p><h2 class="title">${S('alsoNice')}</h2></div>
             <div class="more">${others
               .map((x) => `<a class="more-card" data-reveal href="${link(`behandeling/?id=${x.id}`)}"><img src="${photoOf(x)}" alt="" loading="lazy" /><span><b>${esc(L(x.name))}</b><small>${priceLine(x)}</small></span></a>`)
               .join('')}</div></section>`
          : ''
      }`;
    reveal(main);
  });
}
