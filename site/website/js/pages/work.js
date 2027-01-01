// Ons werk (8 Dec 2026, the user: use every photo and clip Hawin shared): her Drive folders of 3 and 8 Dec 2026, the
// clients signed a consent form. One order chosen by eye (data/werk.json, made by scripts/werk.mjs), filters per craft,
// a lightbox with the look's name and a way to book it. Photos load lazily in two sizes; clips play muted while in view
// and not by themselves for someone who prefers less motion. The page's own texts are here, per language; the shared
// ones come from js/i18n.js.
import { $, $$, L, S, data, esc, link, onUpdate, params, put, state } from '../core.js';
import { arrow } from '../shell.js';

const COPY = {
  nl: {
    title: 'Uit de *studio*.',
    lede: 'Foto’s en video’s van sets uit de studio in Nijmegen, van echte klanten en met hun toestemming. Zie je iets moois? Boek de look, of laat de foto zien bij je afspraak.',
    count: '{p} foto’s · {v} video’s',
    all: 'Alles',
    cats: { nails: 'Nagels', feet: 'Voeten', lashes: 'Wimpers', brows: 'Brows' },
    what: { biab: 'BIAB nude', art: 'Nail art', french: 'French', lashes: 'Korean lash lift', brows: 'Brow lamination', feet: 'BIAB voeten', studio: 'In de studio' },
    video: 'Video',
    bookLook: 'Boek deze look',
    prev: 'Vorige',
    next: 'Volgende',
    close: 'Sluiten',
    filters: 'Kies wat je wilt zien',
    endTitle: 'Jouw set is de *volgende*.',
    endText: 'Kies een look, of neem je eigen idee mee naar de studio.',
    consent: 'Alle klanten op deze foto’s en video’s gaven toestemming.',
  },
  en: {
    title: 'From the *studio*.',
    lede: 'Photos and videos of sets from the studio in Nijmegen, of real clients and with their permission. See something you like? Book the look, or show the photo at your appointment.',
    count: '{p} photos · {v} videos',
    all: 'All',
    cats: { nails: 'Nails', feet: 'Feet', lashes: 'Lashes', brows: 'Brows' },
    what: { biab: 'BIAB nude', art: 'Nail art', french: 'French', lashes: 'Korean lash lift', brows: 'Brow lamination', feet: 'BIAB on the toes', studio: 'In the studio' },
    video: 'Video',
    bookLook: 'Book this look',
    prev: 'Previous',
    next: 'Next',
    close: 'Close',
    filters: 'Choose what to see',
    endTitle: 'Your set is *next*.',
    endText: 'Pick a look, or bring your own idea to the studio.',
    consent: 'Every client in these photos and videos gave permission.',
  },
  ar: {
    title: 'من *الاستوديو*.',
    lede: 'صور وفيديوهات لأعمال من الاستوديو في Nijmegen، لزبونات حقيقيات وبموافقتهن. أعجبكِ شيء؟ احجزي الإطلالة، أو أريها للخبيرة في موعدكِ.',
    count: '{p} صورة · {v} فيديو',
    all: 'الكل',
    cats: { nails: 'الأظافر', feet: 'القدمان', lashes: 'الرموش', brows: 'الحواجب' },
    what: { biab: 'BIAB nude', art: 'Nail art', french: 'French', lashes: 'Korean lash lift', brows: 'Brow lamination', feet: 'BIAB للقدمين', studio: 'في الاستوديو' },
    video: 'فيديو',
    bookLook: 'احجزي هذه الإطلالة',
    prev: 'السابق',
    next: 'التالي',
    close: 'إغلاق',
    filters: 'اختاري ما تريدين رؤيته',
    endTitle: 'إطلالتكِ هي *التالية*.',
    endText: 'اختاري إطلالة، أو أحضري فكرتكِ الخاصة إلى الاستوديو.',
    consent: 'كل الزبونات في هذه الصور والفيديوهات أعطين موافقتهن.',
  },
  fr: {
    title: 'Depuis le *studio*.',
    lede: 'Photos et vidéos de réalisations du studio à Nimègue, sur de vraies clientes et avec leur accord. Un coup de cœur ? Réservez le look, ou montrez la photo à votre rendez-vous.',
    count: '{p} photos · {v} vidéos',
    all: 'Tout',
    cats: { nails: 'Ongles', feet: 'Pieds', lashes: 'Cils', brows: 'Sourcils' },
    what: { biab: 'BIAB nude', art: 'Nail art', french: 'French', lashes: 'Korean lash lift', brows: 'Brow lamination', feet: 'BIAB sur les pieds', studio: 'Au studio' },
    video: 'Vidéo',
    bookLook: 'Réserver ce look',
    prev: 'Précédent',
    next: 'Suivant',
    close: 'Fermer',
    filters: 'Choisissez ce que vous voulez voir',
    endTitle: 'Votre set est le *prochain*.',
    endText: 'Choisissez un look, ou venez au studio avec votre propre idée.',
    consent: 'Toutes les clientes de ces photos et vidéos ont donné leur accord.',
  },
  de: {
    title: 'Aus dem *Studio*.',
    lede: 'Fotos und Videos von Sets aus dem Studio in Nijmegen, von echten Kundinnen und mit ihrer Zustimmung. Etwas gefunden? Buche den Look oder zeig das Foto bei deinem Termin.',
    count: '{p} Fotos · {v} Videos',
    all: 'Alle',
    cats: { nails: 'Nägel', feet: 'Füße', lashes: 'Wimpern', brows: 'Brauen' },
    what: { biab: 'BIAB nude', art: 'Nail Art', french: 'French', lashes: 'Korean Lash Lift', brows: 'Brow Lamination', feet: 'BIAB an den Füßen', studio: 'Im Studio' },
    video: 'Video',
    bookLook: 'Diesen Look buchen',
    prev: 'Zurück',
    next: 'Weiter',
    close: 'Schließen',
    filters: 'Wähle, was du sehen möchtest',
    endTitle: 'Dein Set ist das *nächste*.',
    endText: 'Wähl einen Look oder bring deine eigene Idee mit ins Studio.',
    consent: 'Alle Kundinnen auf diesen Fotos und Videos haben zugestimmt.',
  },
  it: {
    title: 'Dallo *studio*.',
    lede: 'Foto e video di set dello studio a Nimega, su clienti vere e con il loro consenso. Ti piace qualcosa? Prenota il look, o mostra la foto al tuo appuntamento.',
    count: '{p} foto · {v} video',
    all: 'Tutto',
    cats: { nails: 'Unghie', feet: 'Piedi', lashes: 'Ciglia', brows: 'Sopracciglia' },
    what: { biab: 'BIAB nude', art: 'Nail art', french: 'French', lashes: 'Korean lash lift', brows: 'Brow lamination', feet: 'BIAB sui piedi', studio: 'In studio' },
    video: 'Video',
    bookLook: 'Prenota questo look',
    prev: 'Precedente',
    next: 'Successivo',
    close: 'Chiudi',
    filters: 'Scegli cosa vedere',
    endTitle: 'Il tuo set è il *prossimo*.',
    endText: 'Scegli un look, o porta in studio la tua idea.',
    consent: 'Tutte le clienti di queste foto e video hanno dato il consenso.',
  },
};
const C = () => COPY[state.lang] ?? COPY.nl;
/** A text of this page: escaped, {name} filled in, *word* in the serif accent (as S() does for the shared texts). */
const T = (key, vars = {}) =>
  esc(C()[key])
    .replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
    .replace(/\*([^*]+)\*([.,!?;:…’”»)،؟]*)/g, (m, word, after) => (after ? `<span class="nobr"><em>${word}</em>${after}</span>` : `<em>${word}</em>`));

const CATS = ['nails', 'feet', 'lashes', 'brows'];
/** What booking a picture leads to: its look, or the treatment it shows. */
const BOOK = { biab: 'biab-nude', french: 'biab-art-2', lashes: 'lash-lift', brows: 'brow-lamination', feet: 'toes-nude', studio: 'biab-nude' };

let list = null;
const lookOf = (it) => (it.look ? data.content.looks.find((l) => l.id === it.look) : null);
const name = (it) => {
  const look = lookOf(it);
  return look ? L(look.name) : (C().what[it.what] ?? C().cats[it.cat]);
};
const bookHref = (it) => {
  const look = lookOf(it);
  if (look) return link(`afspraak/?behandeling=${look.service}&kleur=${look.shade}&look=${look.id}`);
  return link(BOOK[it.what] ? `afspraak/?behandeling=${BOOK[it.what]}` : 'afspraak/');
};

function tile(it, i) {
  const label = esc(`${C().cats[it.cat]} · ${name(it)}`);
  const media =
    it.kind === 'video'
      ? `<video muted loop playsinline preload="none" poster="${link(`${it.src}.jpg`)}" data-src="${link(`${it.src}.mp4`)}" width="${it.w}" height="${it.h}"></video><span class="werk-tag">${esc(C().video)}</span>`
      : `<img src="${link(`${it.src}-640.webp`)}" srcset="${link(`${it.src}-640.webp`)} 640w, ${link(`${it.src}-1280.webp`)} 1280w" sizes="(min-width: 1500px) 23vw, (min-width: 1100px) 31vw, (min-width: 640px) 46vw, 50vw" width="${it.w}" height="${it.h}" alt="${esc(`${C().cats[it.cat]}: ${name(it)}, Blanche Nijmegen`)}" loading="lazy" decoding="async" />`;
  return `<button type="button" class="werk-item" data-i="${i}" data-cat="${it.cat}" aria-label="${label}">${media}</button>`;
}

function page(items) {
  const photos = items.filter((it) => it.kind === 'photo').length;
  const count = (cat) => items.filter((it) => !cat || it.cat === cat).length;
  const chip = (cat) => `<button type="button" data-cat="${cat ?? ''}" aria-pressed="false">${esc(cat ? C().cats[cat] : C().all)} <span class="werk-n">${count(cat)}</span></button>`;
  return `
      <section class="page-head compact werk-head">
        <p class="eyebrow">${S('navWork')}</p>
        <h1 class="display">${T('title')}</h1>
        <p class="lede">${T('lede')}</p>
        <p class="fine">${T('count', { p: photos, v: items.length - photos })}</p>
      </section>
      <section class="werk">
        <div class="werk-filters" role="group" aria-label="${esc(C().filters)}">${[null, ...CATS].filter((c) => count(c)).map(chip).join('')}</div>
        <div class="werk-grid">${items.map(tile).join('')}</div>
        <p class="fine werk-consent">${T('consent')}</p>
      </section>
      <section class="band werk-end">
        <div class="werk-end-line">
          <h2 class="title">${T('endTitle')}</h2>
          <p class="lede">${T('endText')}</p>
          <div class="actions">
            <a class="btn btn-cherry" href="${link('afspraak/')}">${S('bookNow')}</a>
            <a class="btn btn-line" href="${link('#inspiratie')}">${S('looksTitle').replace(/<[^>]+>/g, '')} ${arrow}</a>
          </div>
        </div>
      </section>
      <dialog class="werk-box" aria-label="${esc(S('navWork'))}">
        <div class="werk-box-stage" data-stage></div>
        <div class="werk-box-bar">
          <div><p class="werk-box-name" data-name></p><p class="werk-box-n" data-n></p></div>
          <a class="btn btn-cherry btn-sm" data-book href="${link('afspraak/')}"></a>
        </div>
        <button type="button" class="werk-box-btn close" data-close aria-label="${esc(C().close)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
        <button type="button" class="werk-box-btn prev" data-step="-1" aria-label="${esc(C().prev)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
        <button type="button" class="werk-box-btn next" data-step="1" aria-label="${esc(C().next)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
      </dialog>`;
}

let off = new AbortController();

function mount(main, items) {
  off.abort();
  off = new AbortController();
  const { signal } = off;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const grid = $('.werk-grid', main);
  const tiles = $$('.werk-item', grid);

  // The wall in columns, filled in the list's order: each picture goes to the shortest column, so the order chosen by
  // eye reads from left to right, top to bottom, at every width.
  let cols = 0;
  const lay = (force = false) => {
    const n = innerWidth >= 1100 ? 4 : innerWidth >= 700 ? 3 : 2;
    if (n === cols && !force) return;
    cols = n;
    const columns = Array.from({ length: n }, () => Object.assign(document.createElement('div'), { className: 'werk-col' }));
    const heights = new Array(n).fill(0);
    for (const t of tiles) {
      if (t.hidden) continue;
      const it = items[Number(t.dataset.i)];
      const k = heights.indexOf(Math.min(...heights));
      columns[k].append(t);
      heights[k] += it.h / it.w + 0.04;
    }
    grid.replaceChildren(...columns);
  };
  addEventListener('resize', () => lay(), { signal });

  // Filters: one craft or all; the choice stays in the address (?soort=…).
  let cat = CATS.includes(params.get('soort')) ? params.get('soort') : '';
  const filter = (next) => {
    cat = next;
    for (const b of $$('.werk-filters button', main)) b.setAttribute('aria-pressed', String(b.dataset.cat === cat));
    for (const t of tiles) t.hidden = Boolean(cat) && t.dataset.cat !== cat;
    lay(true);
    const url = new URL(location.href);
    if (cat) url.searchParams.set('soort', cat);
    else url.searchParams.delete('soort');
    history.replaceState(null, '', url);
  };
  $('.werk-filters', main).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) filter(b.dataset.cat);
  }, { signal });
  filter(cat);

  // Clips play muted while in view.
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const v = e.target;
        if (e.isIntersecting && !calm) {
          if (!v.getAttribute('src')) v.src = v.dataset.src;
          v.play().catch(() => {});
        } else v.pause();
      }
    },
    { threshold: 0.4 },
  );
  for (const v of $$('video', grid)) io.observe(v);
  signal.addEventListener('abort', () => io.disconnect());

  // The lightbox: the large photo or the clip, its name, where it is in the (filtered) list, and a way to book it.
  const box = $('.werk-box', main);
  let at = 0;
  const shown = () => tiles.filter((t) => !t.hidden).map((t) => Number(t.dataset.i));
  const show = (i) => {
    at = i;
    const it = items[i];
    const stage = $('[data-stage]', box);
    stage.innerHTML =
      it.kind === 'video'
        ? `<video src="${link(`${it.src}.mp4`)}" poster="${link(`${it.src}.jpg`)}" muted loop playsinline ${calm ? 'controls' : 'autoplay'}></video>`
        : `<img src="${link(`${it.src}-1280.webp`)}" alt="${esc(`${C().cats[it.cat]} · ${name(it)}`)}" />`;
    $('[data-name]', box).textContent = name(it);
    const list = shown();
    $('[data-n]', box).textContent = `${list.indexOf(i) + 1} / ${list.length}`;
    const book = $('[data-book]', box);
    book.href = bookHref(it);
    book.textContent = lookOf(it) ? C().bookLook : S('bookNow').replace(/<[^>]+>/g, '');
  };
  const step = (d) => {
    const list = shown();
    const next = list[(list.indexOf(at) + d + list.length) % list.length];
    if (next !== undefined) show(next);
  };
  grid.addEventListener('click', (e) => {
    const t = e.target.closest('.werk-item');
    if (!t) return;
    show(Number(t.dataset.i));
    box.showModal();
  }, { signal });
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || e.target === box) box.close();
    const s = e.target.closest('[data-step]');
    if (s) step(Number(s.dataset.step));
  }, { signal });
  box.addEventListener('keydown', (e) => {
    const rtl = document.documentElement.dir === 'rtl';
    if (e.key === 'ArrowRight') step(rtl ? -1 : 1);
    if (e.key === 'ArrowLeft') step(rtl ? 1 : -1);
  }, { signal });
  box.addEventListener('close', () => ($('[data-stage]', box).innerHTML = ''), { signal });
  // A swipe on a phone goes to the next or the previous one.
  let x0 = null;
  box.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true, signal });
  box.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 48) step(dx < 0 ? 1 : -1);
  }, { signal });
}

export function start() {
  const main = $('#main');
  onUpdate(async () => {
    list ??= fetch(link('data/werk.json')).then((r) => r.json());
    const { items } = await list;
    put(main, page(items));
    mount(main, items);
  });
}
