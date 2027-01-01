// Live op je hand: the camera shows the visitor's own hand with the chosen colour, shape and nail art on the nails
// (js/live-nails.js; MediaPipe runs on the device and nothing is sent). Without a camera the same works on a photo.
// The choice travels on to the booking (?behandeling, ?kleur, ?vorm, ?art: the nail art level and design it is). It can come in on the URL (?kleur, ?vorm, ?kunst), and
// ?terug=app leads back to the app's shade studio (older versions of the app). Nothing loads before the visitor starts:
// MediaPipe is about 12 MB. Inside the app (?in=app) the page is only the hand, and the app has the buttons (live-app.js).
import { $, $$, L, S, data, esc, img, link, onUpdate, params, put, treatmentForShade } from '../core.js';
import { IN_APP } from '../in-app.js';
import { arrow } from '../shell.js';
import { ARTS, SHAPES, liveNails } from '../live-nails.js';

/**
 * Each design of the try-on as Hawin's menu books it (catalog.nailArt): its nail art level and, where her levels name
 * it, the design. Dots and stripes on two nails per hand are level 1; French, chrome and flowers (blooming gel) on all
 * nails level 2; a different design on every nail level 3. Sparkle has no design of its own on her menu: level 2.
 */
const DESIGN = {
  dots: { level: 1, art: 'dots' },
  stripes: { level: 1, art: 'stripes' },
  french: { level: 2, art: 'french' },
  chrome: { level: 2, art: 'chrome' },
  flowers: { level: 2, art: 'blooming-gel' },
  sparkle: { level: 2, art: null },
  mixed: { level: 3, art: 'mixed' },
};
/** A photo with the whole hand in it, so MediaPipe finds it; for visitors without a camera. */
const SAMPLE = 'nails-hand';
const POSTER = 'nails-red';

/** Small outlines of the four shapes, for the shape buttons (a nail seen from above, tip up). */
const SHAPE_ICON = {
  square: 'M7 30V7.5Q7 6 8.5 6h7Q17 6 17 7.5V30',
  round: 'M7 30V12a5 5 0 0 1 10 0v18',
  oval: 'M7 30V11C7 6.5 9.5 3.5 12 3.5S17 6.5 17 11v19',
  almond: 'M7 30V15C7 9 10 4.5 12 3c2 1.5 5 6 5 12v15',
};
const OLD_SHAPES = { squoval: 'square', coffin: 'square', ballerina: 'square', stiletto: 'almond' };
const shapeIcon = (shape) =>
  `<svg viewBox="0 0 24 34" width="20" height="28" aria-hidden="true"><path d="${SHAPE_ICON[shape]}" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

const coarse = () => matchMedia('(pointer: coarse)').matches;

export async function start() {
  if (IN_APP) return (await import('../live-app.js')).startInApp();
  const main = $('#main');
  const shades = data.content.polish;
  const pick = {
    shade: shades.find((s) => s.id === params.get('kleur')) ?? shades.find((s) => s.id === 'truered') ?? shades[0],
    shape: SHAPES.includes(params.get('vorm')) ? params.get('vorm') : (OLD_SHAPES[params.get('vorm')] ?? 'round'),
    art: ARTS.includes(params.get('kunst')) ? params.get('kunst') : 'none',
  };
  const fromApp = params.get('terug') === 'app';
  let captured = null; // the object URL of the last photo

  put(main, `
    <section class="live">
      <div class="live-stage" id="live-stage" data-status="idle">
        <img class="live-poster" src="${img(POSTER)}" alt="" decoding="async" />
        <div class="live-intro">
          <h1 class="display" data-t="liveTitle">${S('liveTitle')}</h1>
          <p class="lede" data-t="liveText">${S('liveText')}</p>
          <div class="actions">
            <button class="btn btn-cherry" type="button" data-start>${S('liveStart')}</button>
            <button class="btn btn-line" type="button" data-sample>${S('livePhoto')}</button>
          </div>
          <p class="fine"><span data-t="livePrivacy">${S('livePrivacy')}</span> <span data-t="liveSize">${S('liveSize')}</span></p>
        </div>
        <p class="live-status" role="status" aria-live="polite"></p>
        <div class="live-tools">
          <button class="live-tool" type="button" data-switch hidden></button>
          <button class="live-tool fill" type="button" data-capture hidden></button>
        </div>
      </div>
      <div class="live-panel">
        <a class="live-back" data-back></a>
        <div class="live-chosen" aria-live="polite"></div>
        <fieldset class="live-field">
          <legend data-t="liveShape">${S('liveShape')}</legend>
          <div class="live-chips shapes" role="radiogroup" data-group="shape"></div>
        </fieldset>
        <fieldset class="live-field">
          <legend data-t="liveColour">${S('liveColour')}</legend>
          <div class="live-swatches" role="radiogroup" data-group="shade"></div>
        </fieldset>
        <fieldset class="live-field">
          <legend data-t="liveArt">${S('liveArt')}</legend>
          <div class="live-chips" role="radiogroup" data-group="art"></div>
        </fieldset>
        <div class="actions">
          <a class="btn btn-cherry" data-book></a>
        </div>
      </div>
    </section>
    <div class="live-sheet" hidden>
      <div class="live-sheet-card" role="dialog" aria-modal="true" aria-labelledby="live-sheet-title">
        <h2 class="title" id="live-sheet-title" data-t="liveSheetTitle">${S('liveSheetTitle')}</h2>
        <img class="live-shot" alt="" />
        <div class="actions">
          <a class="btn btn-cherry" data-save download></a>
          <a class="btn btn-line" data-book></a>
          <button class="btn btn-line" type="button" data-again></button>
        </div>
      </div>
    </div>`);

  const stage = $('#live-stage', main);
  const sheet = $('.live-sheet', main);
  let status = 'idle';
  const live = liveNails(stage, {
    points: params.has('punten'),
    // ?model=0: every nail drawn from the finger's points alone, to compare with NailNet's outlines.
    model: params.get('model') !== '0',
    onStatus: (next) => {
      status = next;
      showStatus();
      const on = next === 'searching' || next === 'palm' || next === 'tracking';
      $('[data-capture]', stage).hidden = !on;
    },
  });

  /** A design's name: as Hawin's menu names it (catalog.nailArt), in the visitor's language; Sparkle as it is. */
  const artName = (a) => {
    if (a === 'none') return S('art_none');
    if (a === 'sparkle') return 'Sparkle';
    const design = (data.catalog.nailArt ?? []).find((x) => x.id === DESIGN[a]?.art);
    return design ? L(design.name) : a;
  };
  const lookLine = () => [S(`shape_${pick.shape}`), pick.art === 'none' ? '' : artName(pick.art)].filter(Boolean).join(' · ');
  const bookUrl = () => {
    // No design: a nude shade is BIAB nude, a colour level 2 (gel polish). A design: its level, and the design.
    const d = DESIGN[pick.art];
    const treatment = d ? `biab-art-${d.level}` : treatmentForShade(pick.shade);
    const art = d?.art ?? (treatment === 'biab-art-2' ? 'gel-polish' : null);
    return link(`afspraak/?behandeling=${treatment}&kleur=${pick.shade.id}&vorm=${pick.shape}${art ? `&art=${art}` : ''}`);
  };

  function showStatus() {
    const el = $('.live-status', stage);
    const key = { loading: 'st_loading', starting: 'st_starting', searching: 'st_searching', palm: 'st_palm', denied: 'st_denied', 'no-camera': 'st_noCamera', unsupported: 'st_unsupported' }[status];
    el.textContent = key ? S(key) : '';
    el.hidden = !key;
    stage.dataset.status = status;
  }

  function showChoice() {
    $('.live-chosen', main).innerHTML = `<p class="eyebrow">${esc(S('liveEyebrow'))}</p><h2 class="title" translate="no">${esc(pick.shade.name)}</h2><p class="small">${esc(lookLine())}</p>`;
    for (const a of $$('[data-book]', main)) a.href = bookUrl();
    for (const group of ['shape', 'shade', 'art']) {
      const value = group === 'shade' ? pick.shade.id : pick[group];
      for (const b of $$(`[data-group="${group}"] [role="radio"]`, main)) {
        const on = b.dataset.value === value;
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on ? 0 : -1;
      }
    }
    live.set({ shade: pick.shade, shape: pick.shape, art: pick.art });
  }

  function texts() {
    for (const el of $$('[data-t]', main)) el.innerHTML = S(el.dataset.t);
    $('[data-start]', main).textContent = S('liveStart');
    $('[data-sample]', main).textContent = S('livePhoto');
    $('[data-switch]', main).textContent = S('liveSwitch');
    $('[data-capture]', main).textContent = S('liveCapture');
    $('[data-save]', main).textContent = S('liveSave');
    $('[data-again]', main).textContent = S('liveAgain');
    for (const a of $$('[data-book]', main)) a.textContent = S('liveBook');
    const back = $('[data-back]', main);
    back.href = fromApp ? '../../../app/kleurstudio' : link(`kleurstudio/?kleur=${pick.shade.id}`);
    back.innerHTML = `${arrow} ${esc(fromApp ? S('liveBackApp') : S('navShades'))}`;

    $('[data-group="shape"]', main).innerHTML = SHAPES.map((s) => `<button type="button" role="radio" class="live-chip" data-value="${s}">${shapeIcon(s)}<span>${esc(S(`shape_${s}`))}</span></button>`).join('');
    $('[data-group="shade"]', main).innerHTML = shades
      .map((s) => `<button type="button" role="radio" class="live-swatch" data-value="${esc(s.id)}" data-finish="${esc(s.finish)}" style="--c:${esc(s.hex)}" aria-label="${esc(`${s.name}, ${S(`fin_${s.finish}`)}`)}" title="${esc(s.name)}"><i></i></button>`)
      .join('');
    $('[data-group="art"]', main).innerHTML = ARTS.map((a) => `<button type="button" role="radio" class="live-chip" data-value="${a}"><span>${esc(artName(a))}</span></button>`).join('');
    for (const [group, label] of [['shape', 'liveShape'], ['shade', 'liveColour'], ['art', 'liveArt']]) $(`[data-group="${group}"]`, main).setAttribute('aria-label', S(label));
    showChoice();
    showStatus();
  }

  // Choosing: click, or the arrow keys within a group (mirrored on a right-to-left page).
  const choose = (group, value) => {
    if (group === 'shade') pick.shade = shades.find((s) => s.id === value) ?? pick.shade;
    else pick[group] = value;
    showChoice();
  };
  main.addEventListener('click', (event) => {
    const radio = event.target.closest('[role="radio"]');
    if (radio) choose(radio.closest('[data-group]').dataset.group, radio.dataset.value);
  });
  main.addEventListener('keydown', (event) => {
    const radio = event.target.closest?.('[role="radio"]');
    if (!radio || event.altKey || event.ctrlKey || event.metaKey) return;
    const all = $$('[role="radio"]', radio.parentElement);
    const rtl = getComputedStyle(radio).direction === 'rtl';
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = all[(all.indexOf(radio) + step + all.length) % all.length];
    choose(next.closest('[data-group]').dataset.group, next.dataset.value);
    $(`[data-value="${CSS.escape(next.dataset.value)}"]`, next.parentElement)?.focus();
  });

  // Starting: the back camera on a phone, the only camera on a laptop; a photo when there is no camera.
  async function startCamera(facing) {
    try {
      await live.camera(facing);
      const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      $('[data-switch]', stage).hidden = cams.length < 2;
    } catch {
      // the status says what went wrong and offers the photo
      stage.classList.add('offer-photo');
    }
  }
  $('[data-start]', main).addEventListener('click', () => startCamera(coarse() ? 'environment' : 'user'));
  $('[data-sample]', main).addEventListener('click', async () => {
    try {
      await live.photo(img(SAMPLE));
    } catch {
      // 'unsupported' is on screen
    }
  });
  $('[data-switch]', main).addEventListener('click', () => startCamera(live.facing === 'user' ? 'environment' : 'user'));

  // A photo of the look: save it, book it, or go on.
  const closeSheet = () => {
    sheet.hidden = true;
    if (captured) URL.revokeObjectURL(captured);
    captured = null;
  };
  $('[data-capture]', main).addEventListener('click', async () => {
    const blob = await live.capture();
    if (!blob) return;
    closeSheet();
    captured = URL.createObjectURL(blob);
    $('.live-shot', sheet).src = captured;
    $('.live-shot', sheet).alt = `${pick.shade.name} · ${lookLine()}`;
    const save = $('[data-save]', sheet);
    save.href = captured;
    save.download = `blanche-${pick.shade.id}-${pick.shape}.jpg`;
    sheet.hidden = false;
    $('[data-again]', sheet).focus();
  });
  $('[data-again]', main).addEventListener('click', closeSheet);
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) closeSheet();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !sheet.hidden) closeSheet();
  });
  addEventListener('pagehide', () => live.stop());

  onUpdate(texts);
}
