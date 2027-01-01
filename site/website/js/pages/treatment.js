// A service's page (/behandelingen/<slug>/: BIAB nagels, nail art, Korean lash lift …; ../services.js). Since 1 Jan 2027
// each thing people search for has a page of its own: what it is, every treatment of the menu that belongs to it with its
// price, how a visit goes, the studio's own sets, the aftercare, and the questions people ask, with the booking button
// close by. Links from before (/behandeling/?id=…, also from the member app) show the same page for their treatment; one
// the studio added in Huidly that belongs to no service yet gets a short page of its own there.
import { $, L, REFILL_MAILS, S, accent, byId, categoryName, data, esc, hoursLine, img, inSentence, link, lookSpec, minutesOf, money, onUpdate, params, photoOf, priceLine, put, reveal, serviceLink, state, treatments } from '../core.js';
import { REPLACED, SERVICES, serviceOf } from '../services.js';
import { arrow } from '../shell.js';
import { COPY, TEXTS } from './service-texts.js';

const STICKER = { nails: 'cherry', lashes: 'lilac', brows: 'honey' };
/** Nail services that never take a colour: no "try a colour" there (a manicure is "zonder kleur"). */
const NO_COLOUR = ['manicure', 'biab-verwijderen'];

const C = () => COPY[state.lang] ?? COPY.nl;
const place = () => data.catalog.locations[0];
/** "BIAB nagels in Nijmegen", and with the accent and the full stop of a title. */
const heading = (name) => C().inCity.replace('{s}', name).replace('{c}', place().city);
const plain = (text) => text.replace(/\*/g, '').replace(/\.$/, '');

/** What this page shows: a service with its treatments on the menu, or one treatment that belongs to none. */
export function shown() {
  const asked = REPLACED[params.get('id')] ?? params.get('id');
  const s = SERVICES.find((x) => x.slug === document.body.dataset.service) ?? serviceOf(asked);
  return { s, list: (s?.covers ?? [asked]).map((id) => byId[id]).filter(Boolean) };
}

/** A text with the menu's prices, minutes and weeks filled in (service-texts.js); null when it names a treatment that is gone. */
function fill(value) {
  let gone = false;
  const text = L(value).replace(/\{(p2?|m|d):([a-z0-9-]+)\}/g, (_, what, id) => {
    const t = byId[id];
    if (!t) gone = true;
    else if (what === 'p') return money(t.priceFrom);
    else if (what === 'p2') return money(t.priceTo ?? t.priceFrom);
    else if (what === 'm') return minutesOf(t);
    else return L(t.lasts);
    return '';
  });
  return gone ? null : text;
}

/** The questions of a page and their answers: the service's own, then where the studio is and how booking works. */
export function questionsOf(s) {
  const own = (s ? TEXTS[s.slug].faq : []).map((item) => {
    if (typeof item !== 'string') return item.map(fill);
    return [S(`${item}_q`), S(REFILL_MAILS && item === 'faq_nails_2' ? 'faqRefillMail' : `${item}_a`)];
  });
  const at = { a: place().address.split(',')[0], c: place().city, h: hoursLine(place()) };
  const visit = [C().visitQ, C().visitA.replace(/\{(\w)\}/g, (_, k) => at[k])];
  return [...own, visit, [S('faq_request_q'), S('faq_request_a')]].filter(([q, a]) => q && a);
}

/** "50–60", or "70" when it is the same everywhere. */
const span = (numbers) => [...new Set([Math.min(...numbers), Math.max(...numbers)])].join('–');
/** The price of several treatments together: "vanaf € 75", or one amount when they all cost the same. */
function priceOf(list) {
  const prices = list.flatMap((t) => [t.priceFrom, t.priceTo ?? t.priceFrom]);
  return `${new Set(prices).size > 1 ? `${S('from')} ` : ''}${money(Math.min(...prices))}`;
}
const lastsOf = (t) => (t.lasts && L(t.lasts) !== '—' ? L(t.lasts) : '');

/** Hawin's three nail art levels: what each holds, its time and its price. On the nail art page a link to a level lands on it. */
function levelCards(levels, own) {
  const designs = (n) => (data.catalog.nailArt ?? []).filter((d) => d.level === n);
  return `<div class="plans art-levels-band" data-reveal>${levels
    .map((t) => {
      const n = Number(t.level);
      const names = n < 3 ? designs(n).map((d) => L(d.name)).join(', ') : '';
      return `<article class="plan"${own ? ` id="${t.id}"` : ''}><h3>${S('artLevel', { n })}</h3><p>${esc(S(`artScope${n}`))}${names ? `: ${esc(names)}` : ''}</p>
        <ul class="ticks"><li>${S('minutes', { m: minutesOf(t) })}</li></ul>
        <p class="plan-price"><b>${priceLine(t)}</b></p>
        <a class="link" href="${link(`afspraak/?behandeling=${t.id}`)}">${S('bookLevel')} ${arrow}</a></article>`;
    })
    .join('')}</div>`;
}

/** The treatments of a service, as on the price list. */
const rows = (list) => `<div class="menu-rows" data-reveal>${list
  .map(
    (t) => `<article class="menu-row" id="${t.id}">
      <div class="menu-row-main">
        <h3>${esc(L(t.name))}</h3>
        <p>${esc(L(t.description))}</p>
        <p class="meta">${S('minutes', { m: minutesOf(t) })}${lastsOf(t) ? ` · ${S('lasts', { d: esc(lastsOf(t)) })}` : ''}</p>
      </div>
      <div class="menu-row-side"><b class="price">${priceLine(t)}</b><a class="btn btn-ink btn-sm" href="${link(`afspraak/?behandeling=${t.id}`)}">${S('book')}</a></div>
    </article>`,
  )
  .join('')}</div>`;

/**
 * The studio's named sets made with these treatments (data/content.json looks), each booked exactly like that. On the BIAB
 * page the nude ones come first and a few with nail art follow: those are on a layer of BIAB too.
 */
function sets(list, name, art) {
  const made = (ts) => data.content.looks.filter((l) => ts.some((t) => t.id === l.service));
  const looks = art.length ? [...made(list), ...made(art)].slice(0, 8) : made(list);
  if (!looks.length) return '';
  /** Under a look, after its colour, length and shape (lookSpec): its nail art designs, e.g. "Chrome · French". */
  const designs = (l) => (l.art ?? []).map((id) => L((data.catalog.nailArt ?? []).find((d) => d.id === id)?.name)).filter(Boolean).join(' · ');
  return `
      <section class="band looks-band">
        <div class="band-head row" data-reveal>
          <div><p class="eyebrow">${S('inspo')}</p><h2 class="title">${S('looksWith', { t: esc(inSentence(name)) })}</h2></div>
          <a class="btn btn-line" href="${link('werk/')}">${S('navWork')} ${arrow}</a>
        </div>
        <div class="looks" tabindex="0" aria-label="${esc(S('inspo'))}">${looks
          .map(
            (l, i) => `<article class="look" data-reveal style="--i: ${i}">
              <a class="look-photo" href="${link(`afspraak/?behandeling=${l.service}&kleur=${l.shade}&look=${l.id}`)}"><img src="${img(l.photo)}" alt="${esc(`${L(l.name)}, ${L(byId[l.service].name)}`)}" loading="lazy" /></a>
              <div class="look-text"><h3>${esc(L(l.name))}</h3>${lookSpec(l)}${designs(l) ? `<p>${esc(designs(l))}</p>` : ''}</div>
            </article>`,
          )
          .join('')}</div>
      </section>`;
}

/** The pages it leads on to: the services next to this one, or the other ones of the same craft. */
function more(s, category) {
  const next = s ? s.also.map((slug) => SERVICES.find((x) => x.slug === slug)) : SERVICES.filter((x) => byId[x.covers[0]]?.category === category);
  const cards = next.map((x) => [x, x.covers.map((id) => byId[id]).filter(Boolean)]).filter(([, list]) => list.length);
  if (!cards.length) return '';
  return `
      <section class="band more-band">
        <div class="band-head" data-reveal><p class="eyebrow">${S('navTreatments')}</p><h2 class="title">${S('alsoNice')}</h2></div>
        <div class="more">${cards
          .map(([x, list]) => `<a class="more-card" data-reveal href="${serviceLink(x)}"><img src="${x.photo ? img(x.photo) : photoOf(list[0])}" alt="" loading="lazy" /><span><b>${esc(L(x.name))}</b><small>${priceOf(list)}</small></span></a>`)
          .join('')}</div>
      </section>`;
}

function page(s, list) {
  const [t] = list;
  const name = s ? L(s.name) : L(t.name);
  const text = s ? TEXTS[s.slug] : {};
  const at = esc(`${name}, Blanche ${place().city}`);
  const levels = list.every((x) => Number(x.level) > 0);
  const choose = list.length > 1;
  const facts = [
    [S('duration'), S('minutes', { m: span(list.flatMap((x) => [x.minutesFrom ?? x.minutes, x.minutes])) })],
    [S('price'), priceOf(list)],
    ...(lastsOf(t) ? [[S('lastsLabel'), esc(lastsOf(t))]] : []),
    ...(t.refillDays ? [[S('refillLabel'), S('refillAfter', { d: t.refillDays })]] : []),
    [S('where'), esc(`${place().address.split(',')[0]}, ${place().city}`)],
  ];
  // Next to booking: a colour on the hand for nails, the studio's own work for lashes and brows.
  const second =
    t.category !== 'nails'
      ? `<a class="btn btn-line" href="${link(`werk/?soort=${t.category}`)}">${S('navWork')} ${arrow}</a>`
      : NO_COLOUR.includes(s?.slug)
        ? ''
        : `<a class="btn btn-line" href="${link('kleurstudio/')}">${S('tryShade')} ${arrow}</a>`;
  const steps = s?.visit ? (data.content.steps[t.category] ?? []) : [];
  const care = s?.visit ? (data.content.aftercare[t.category] ?? []) : [];
  // On the BIAB page: the three levels of nail art that can go on top.
  const art = s?.covers.includes('biab-nude') ? treatments().filter((x) => x.group === 'biab-hands' && Number(x.level) > 0) : [];
  const about = (text.about?.text ?? []).map(fill).filter(Boolean);
  return `
      <section class="detail">
        <figure class="detail-photo"><img src="${s?.photo ? img(s.photo) : photoOf(t)}" alt="${at}" fetchpriority="high" /><span class="sticker sticker-${STICKER[t.category] ?? 'cherry'}">${esc(categoryName(t.category))}</span></figure>
        <div class="detail-text">
          <a class="link back" href="${link(`behandelingen/#${t.category}`)}">${S('allTreatments')}</a>
          <h1 class="display">${accent(heading(esc(name)))}</h1>
          <p class="lede">${esc(text.lede ? fill(text.lede) : L(t.description))}</p>
          <dl class="facts-list">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
          <div class="actions">
            ${choose && levels ? `<a class="btn btn-cherry" href="#kies">${esc(plain(C().level))}</a>` : `<a class="btn btn-cherry" href="${link(`afspraak/?behandeling=${t.id}`)}">${S('pickDayTime')}</a>`}
            ${second}
          </div>
        </div>
      </section>
      ${
        choose
          ? `<section class="band" id="kies">
        <div class="band-head" data-reveal><p class="eyebrow">${S('navPrices')}</p><h2 class="title">${accent(esc(levels ? C().level : C().choose))}</h2>${levels ? `<p class="lede">${S('artLevelsNote')}</p>` : ''}</div>
        ${levels ? levelCards(list, true) : rows(list)}
      </section>`
          : ''
      }
      ${
        about.length
          ? `<section class="band two-col what-band${s.second ? ' has-photo' : ''}">
        ${s.second ? `<figure data-reveal><img src="${img(s.second)}" alt="${at}" loading="lazy" /></figure>` : `<h2 class="title" data-reveal>${accent(esc(L(text.about.title)))}</h2>`}
        <div class="what-text" data-reveal>${s.second ? `<h2 class="title">${accent(esc(L(text.about.title)))}</h2>` : ''}${about.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
      </section>`
          : ''
      }
      ${
        steps.length
          ? `<section class="band steps-band"><div class="band-head" data-reveal><p class="eyebrow">${S('howItGoes')}</p><h2 class="title">${S('stepsTitle')}</h2></div>
        <ol class="steps">${steps.map((x, i) => `<li data-reveal><span class="step-n">0${i + 1}</span><p>${esc(L(x))}</p></li>`).join('')}</ol></section>`
          : ''
      }
      ${
        art.length
          ? `<section class="band extras-band">
        <div class="band-head row" data-reveal>
          <div><p class="eyebrow">${S('nailArt')}</p><h2 class="title">${S('extrasTitle')}</h2><p class="lede">${S('artLevelsNote')}</p></div>
          <a class="btn btn-line" href="${serviceLink(serviceOf(art[0].id))}">${esc(plain(heading(L(serviceOf(art[0].id).name))))} ${arrow}</a>
        </div>
        ${levelCards(art)}
      </section>`
          : ''
      }
      ${sets(list, name, art)}
      <section class="band care-band">
        ${
          care.length
            ? `<div data-reveal>
          <p class="eyebrow">${S('aftercare')}</p>
          <h2 class="title">${S('careTitle')}</h2>
          <ul class="ticks">${care.map((c) => `<li>${esc(L(c))}</li>`).join('')}</ul>
        </div>
        <div class="faq" data-reveal>
          <p class="eyebrow">${S('questions')}</p>`
            : `<div data-reveal><p class="eyebrow">${S('questions')}</p><h2 class="title">${accent(esc(C().ask))}</h2></div>
        <div class="faq" data-reveal>`
        }
          ${questionsOf(s).map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
        </div>
      </section>
      ${more(s, t.category)}`;
}

export function start() {
  const main = $('#main');
  const about = document.querySelector('meta[name="description"]');
  const own = about?.content;
  let first = true;
  onUpdate(() => {
    const { s, list } = shown();
    // The studio took it off the menu, or the link names nothing we know: on to the prices.
    if (!list.length) return location.replace(link('behandelingen/'));
    // The page's own folder came with its Dutch title and description (scripts/service-pages.mjs).
    const asCame = state.lang === 'nl' && s && document.body.dataset.service === s.slug;
    if (!asCame) document.title = C().title.replace('{s}', s ? L(s.name) : L(list[0].name)).replace('{c}', place().city);
    if (about) about.content = asCame ? own : L(list[0].description);
    put(main, page(s, list));
    reveal(main);
    // A link to one treatment of the service (#lash-lift-tint): it only exists once drawn.
    if (first && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    first = false;
  });
}
