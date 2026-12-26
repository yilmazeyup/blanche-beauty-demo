// Afspraak maken, as on Blanche's Salonized page (3 Dec 2026) and with Hawin's own menu (6 Dec 2026): the treatment
// (BIAB on the hands with an optional nail art level, BIAB on the feet nude or French), then only what that treatment
// asks (its catalogue "options": colour, length and shape, a look, photos of her nails; the user, 8 Dec: nothing that
// does not matter for it, and real examples from Hawin's work in the pickers), then with whom (where more than one
// stylist gives it), a day, a part of the day and a free time, booked at once. The free times come from
// Huidly's /availability (for the treatment and, when she picked one, her stylist); the booking goes to Huidly and is
// confirmed right away, with an e-mail. A full day, or no time that fits, leads to the waiting list: for that day, or
// for chosen weekdays and parts of the day; the studio mails when a spot comes free. What the studio needs to know
// beyond the treatment goes with the booking as fields (designs, shape, length, a drink ready when she comes in) and in
// the note, in Dutch, the studio's language. Photos of her nails go up right after the booking (Huidly keeps them for
// the studio only, until 30 days after the appointment).
// The Blanche Club (Huidly, 20 Dec 2026): a signed-in member may put one item on the visit: her subscription (26 Dec
// 2026: it comes first and is on by itself, and once she picks a day Huidly says whether its treatment is still free
// then), a pass of hers that is paid, a deal of the studio (?deal=), a reward she has the points for, or, before her
// first paid visit, a friend's code (?code=). It is checked first (club/check), goes with the booking (`club`, kept by
// Huidly with the appointment), and is confirmed on it right after (club/choose, the same item again: harmless, and it
// names it for the page); the studio settles it at payment.
import { account } from '../account.js';
import { api } from '../api.js';
import { dealPrice, itemLine, myClub, program } from '../club.js';
import { $, $$, L, LOCALE, S, byId, cancelRule, categoryName, colon, data, esc, img, link, locationOf, money, onUpdate, params, photoOf, state, treatments } from '../core.js';
import { errorText, signIn } from '../signin.js';

const DAYS = 28;
const PARTS = { morning: 'partMorning', afternoon: 'partAfternoon', evening: 'partEvening' };
const look = data.content.looks.find((l) => l.id === params.get('look')) ?? null;
/** Treatments of the menu before 8 Dec 2026 that old links and looks may still name, and what took their place. */
const REPLACED = { 'biab-color': 'biab-art-2', 'brow-lash-combo': 'brow-lamination' };
const known = (id) => (id && byId[id] ? id : id && byId[REPLACED[id]] ? REPLACED[id] : null);
/** Nail length and shape: only Hawin's ("Nail shapes", 6 Dec 2026), the same ids as the app and the live try-on (?vorm=). */
const LENGTHS = ['short', 'medium', 'long'];
const SHAPES = ['square', 'round', 'oval', 'almond'];
const OLD_SHAPES = { squoval: 'square', coffin: 'square', ballerina: 'square', stiletto: 'almond' };
const shapeOf = (id) => (SHAPES.includes(id) ? id : (OLD_SHAPES[id] ?? null));
/** In Dutch for the studio's note. */
const LENGTH_NL = { short: 'kort', medium: 'medium', long: 'lang' };
const SHAPE_NL = { square: 'vierkant', round: 'rond', oval: 'ovaal', almond: 'amandel' };
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PHOTOS = 3;
const choice = {
  treatment: known(params.get('behandeling')) ?? known(look?.service) ?? 'biab-nude',
  /** Her stylist, or '' for whoever is free first. */
  specialist: params.get('stylist') ?? '',
  location: params.get('locatie'),
  // From the waiting list's mail (?datum=…&tijd=…): that day and time, when they are still free.
  date: ISO_DAY.test(params.get('datum') ?? '') ? params.get('datum') : null,
  part: null,
  time: /^\d{2}:\d{2}$/.test(params.get('tijd') ?? '') ? params.get('tijd') : null,
  /** The designs she picked within her nail art level. */
  art: new Set([...(look?.art ?? []), ...String(params.get('art') ?? '').split(',').filter(Boolean)]),
  length: LENGTHS.includes(params.get('lengte')) ? params.get('lengte') : (look?.length ?? null),
  shape: shapeOf(params.get('vorm')) ?? shapeOf(look?.shape),
  moment: '',
  /** A drink from Blanche Café, ready when she comes in. */
  coffee: '',
  /** Photos of her nails: { blob, url } each, resized here, sent after the booking. */
  photos: [],
  shade: data.content.polish.find((p) => p.id === (params.get('kleur') ?? look?.shade)) ?? null,
};
/** The nail art levels show when she opens them, or when one is chosen already. */
const ui = { artOpen: false, photoError: '' };
/**
 * Her Club item for this visit (one at most): kind 'pass' | 'deal' | 'reward' | 'code' and its id (a friend's code in
 * `code`), and what Huidly says about the Club and about her (null without a Club, or before she signs in).
 */
const club = {
  kind: params.get('deal') ? 'deal' : params.get('code') ? 'code' : '',
  id: params.get('deal') ?? '',
  code: String(params.get('code') ?? '').slice(0, 20),
  program: null,
  mine: null,
  /** Her subscription goes on by itself until she chooses something else (or came for a deal or with a code). */
  auto: !params.get('deal') && !params.get('code'),
};
/** What Huidly said of a subscription for a treatment on a day, by "id|treatment|day": { off } or { error }. */
const subSaid = new Map();
/** The waiting list: open under the times (or by itself on a full day), for that day or for chosen weekdays. */
const wait = { open: false, kind: 'day', days: new Set(), parts: new Set(['morning', 'afternoon', 'evening']), done: false, busy: false };

const t = () => byId[choice.treatment];
const nails = () => t().category === 'nails';
/** Whether booking asks this for the treatment (catalogue "options": shape, length, colour, look, photos). */
const asks = (o) => (t().options ?? []).includes(o);
const level = () => Number(t().level ?? 0);
const inGroup = (g) => treatments().filter((x) => x.group === g);
const designs = (n) => (data.catalog.nailArt ?? []).filter((d) => d.level === n);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** "70 min", or "95–100 min" when the length depends on the design. */
const minutesOf = (x) => (x.minutesFrom ? `${x.minutesFrom}–${x.minutes}` : String(x.minutes));
/** "€ 70", or "vanaf € 85" when the price goes up with the design. */
const priceOf = (x) => `${x.priceTo ? `${S('from')} ` : ''}${money(x.priceFrom)}`;
const longDay = (day) => new Intl.DateTimeFormat(LOCALE[state.lang], { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day}T12:00`));
/** Who gives this treatment (Kinga does nails only). */
const stylists = () => data.catalog.specialists.filter((s) => s.categories.includes(t().category) && (!choice.location || s.locationId === choice.location));
const drinks = () => (data.catalog.cafe?.menu ?? []).filter((d) => !d.extra);

/**
 * A real example from Hawin's work for a shape, a length or a nail art level ('nude', 1, 2, 3): one of her looks, her
 * own first, and one whose photo the same picker does not show yet (`used`).
 */
const example = (field, value, used = new Set()) => {
  const looks = data.content.looks.filter((l) => l[field] === value).sort((a, b) => Number(Boolean(b.own)) - Number(Boolean(a.own)));
  const look = looks.find((l) => !used.has(l.photo)) ?? looks[0] ?? null;
  if (look) used.add(look.photo);
  return look;
};
/** Drawn outlines where none of her looks fits: a nail seen from above, tip up. */
const OUTLINE = {
  square: 'M7 30V7.5Q7 6 8.5 6h7Q17 6 17 7.5V30',
  round: 'M7 30V12a5 5 0 0 1 10 0v18',
  oval: 'M7 30V11C7 6.5 9.5 3.5 12 3.5S17 6.5 17 11v19',
  almond: 'M7 30V15C7 9 10 4.5 12 3c2 1.5 5 6 5 12v15',
  short: 'M7 30V19a5 5 0 0 1 10 0v11',
  medium: 'M7 30V13a5 5 0 0 1 10 0v17',
  long: 'M7 30V7a5 5 0 0 1 10 0v23',
};
const drawn = (key) =>
  `<svg class="pick-outline" viewBox="0 0 24 34" aria-hidden="true"><path d="${OUTLINE[key] ?? OUTLINE.round}" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
/** The picture on a picker: her look's photo, or the drawn outline. */
const picture = (look, key) => (look ? `<img src="${img(look.photo)}" alt="" loading="lazy" />` : drawn(key));

/** The place, the stylist and the designs follow the treatment. */
function fixPlace() {
  const at = t().locations;
  if (!at.includes(choice.location)) choice.location = at.length === 1 ? at[0] : null;
  if (choice.specialist && !stylists().some((s) => s.id === choice.specialist)) choice.specialist = '';
  const allowed = new Set(designs(level()).map((d) => d.id));
  for (const id of [...choice.art]) if (!allowed.has(id)) choice.art.delete(id);
  if (level() > 0) ui.artOpen = true;
  if (!asks('colour')) choice.shade = null;
  if (!asks('length')) choice.length = null;
  if (!asks('shape')) choice.shape = null;
  if (!asks('photos')) choice.photos = [];
}
// A colour that is not nude is nail art level 2 (gel polish): BIAB nude takes nude shades only.
if (choice.shade && choice.shade.family !== 'nude' && choice.treatment === 'biab-nude') {
  choice.treatment = 'biab-art-2';
  choice.art.add('gel-polish');
}
fixPlace();

/**
 * The days from Huidly: per day the parts with their free times, the days that are full, and how long the visit takes.
 * Asked again when the treatment, the place or the stylist change. Null when Huidly cannot be reached: then nothing can
 * be booked online, and the page says so with the studio's phone number.
 */
const cache = new Map();
const keyNow = () => `${choice.treatment}|${choice.location}|${choice.specialist}`;
async function availability() {
  const key = keyNow();
  if (cache.has(key)) return cache.get(key);
  const from = new Date();
  const to = new Date(from);
  to.setDate(from.getDate() + DAYS - 1);
  let open = null;
  try {
    const a = await api.availability({ treatment: choice.treatment, location: choice.location, specialist: choice.specialist || null, from: iso(from), to: iso(to), times: 1 });
    open = { days: new Map(a.days.map((d) => [d.date, d])), full: new Set(a.full ?? []), minutes: a.minutes ?? null };
  } catch {
    open = null;
  }
  cache.set(key, open);
  return open;
}

/** One studio (Nijmegen only since 2 Dec 2026): no place to choose, so the steps skip it and count on. */
const onePlace = () => data.catalog.locations.length === 1;

function page() {
  let n = 0;
  const step = () => ++n;
  return `
    <section class="page-head compact">
      <p class="eyebrow">${S('bookEyebrow')}</p>
      <h1 class="display">${S('bookTitle')}</h1>
      <p class="lede">${S('bookText')}</p>
    </section>
    <div class="booking">
      <div class="booking-steps">
        <section class="step">
          <h2><span>${step()}</span>${S('stepTreatment')}</h2>
          <label class="field"><span class="sr">${S('stepTreatment')}</span><select id="b-treat"></select></label>
          <div id="b-level"></div>
          <div id="b-shade"></div>
          <div id="b-nails"></div>
          <div id="b-photos"></div>
        </section>
        ${onePlace() ? '' : `<section class="step"><h2><span>${step()}</span>${S('stepPlace')}</h2><div class="choices" id="b-places"></div></section>`}
        <section class="step" id="b-stylist-step">
          <h2><span>${step()}</span>${S('stylistLabel')}</h2>
          <div class="choices row wrap" id="b-stylist"></div>
        </section>
        <section class="step" id="b-when">
          <h2><span>${step()}</span>${S('stepDay')}</h2>
          <div class="days" id="b-days"></div>
          <div id="b-slot"></div>
        </section>
        <section class="step">
          <h2><span>${step()}</span>${S('stepMoment')}</h2>
          <p class="fine">${S('momentExplain')}</p>
          <div class="choices row" id="b-moment"></div>
          <div id="b-coffee"></div>
          <label class="field"><span>${S('noteLabel')} <small>${S('optional')}</small></span><textarea id="b-note" rows="3" maxlength="300"></textarea></label>
        </section>
        <section class="step"><h2><span>${step()}</span>${S('stepYou')}</h2><div id="b-you"></div></section>
      </div>
      <aside class="booking-summary" id="b-summary" aria-live="polite"></aside>
    </div>`;
}

/**
 * The treatment list: BIAB on the hands and on the feet each once (their level or nude/French is chosen below it), the
 * other treatments as they are.
 */
function drawTreatment() {
  const x = t();
  const option = (value, label, on) => `<option value="${value}"${on ? ' selected' : ''}>${esc(label)}</option>`;
  $('#b-treat').innerHTML = data.catalog.categories
    .map((c) => {
      const seen = new Set();
      const rows = treatments()
        .filter((y) => y.category === c.id)
        .map((y) => {
          if (!y.group) return option(y.id, `${L(y.name)} · ${priceOf(y)}`, y.id === x.id);
          if (seen.has(y.group)) return '';
          seen.add(y.group);
          const group = inGroup(y.group);
          const low = Math.min(...group.map((g) => g.priceFrom));
          return option(`group:${y.group}`, `${S(y.group === 'biab-hands' ? 'biabHands' : 'biabFeet')} · ${S('from')} ${money(low)}`, x.group === y.group);
        })
        .join('');
      return `<optgroup label="${esc(L(c.name))}">${rows}</optgroup>`;
    })
    .join('');
  drawLevel();
  const s = choice.shade;
  // BIAB nude takes a nude shade: the shade studio opens on the nude family for it.
  const family = choice.treatment === 'biab-nude' ? '&familie=nude' : '';
  $('#b-shade').innerHTML = !asks('colour')
    ? ''
    : s
      ? `<div class="shade-chip"><i style="background:${esc(s.hex)}"></i><span>${S('colour')}${colon()} <b>${esc(s.name)}</b></span><a class="link" href="${link(`kleurstudio/?kleur=${s.id}&terug=afspraak&behandeling=${choice.treatment}${family}`)}">${S('otherColour')}</a><button type="button" class="link" data-clear-shade>${S('remove')}</button></div>`
      : `<a class="link" href="${link(`kleurstudio/?terug=afspraak&behandeling=${choice.treatment}${family}`)}">${S(choice.treatment === 'biab-nude' ? 'pickNudeColour' : 'pickColour')}</a>`;
  drawNails();
  drawPhotos();
}

/**
 * BIAB on the hands: nude, and behind "Nail art toevoegen" Hawin's three levels with what each holds, its price and
 * its time; within level 1 and 2 the designs. BIAB on the feet: nude or French.
 */
function drawLevel() {
  const box = $('#b-level');
  const x = t();
  if (x.group === 'biab-feet') {
    box.innerHTML = `<fieldset class="nail-row"><legend class="field-label">${S('feetPick')}</legend><div class="choices">${inGroup('biab-feet')
      .map(
        (y) =>
          `<label class="choice"><input type="radio" name="feet" value="${y.id}"${y.id === x.id ? ' checked' : ''} /><span><b>${esc(L(y.name))}</b><small>${priceOf(y)} · ${S('minutes', { m: minutesOf(y) })}</small></span></label>`,
      )
      .join('')}</div></fieldset>`;
    return;
  }
  if (x.group !== 'biab-hands') {
    box.innerHTML = '';
    return;
  }
  const levels = inGroup('biab-hands').filter((y) => Number(y.level) > 0);
  const nude = inGroup('biab-hands').find((y) => !Number(y.level));
  const used = new Set();
  const card = (y, title, scope) => {
    const n = Number(y.level ?? 0);
    const look = example('level', n || 'nude', used);
    return `<label class="choice art-level pic"><input type="radio" name="level" value="${y.id}"${y.id === x.id ? ' checked' : ''} /><span>${picture(look, 'round')}<b>${esc(title)}</b>${scope ? `<small>${esc(scope)}</small>` : ''}<small>${priceOf(y)} · ${S('minutes', { m: minutesOf(y) })}</small></span></label>`;
  };
  const scope = (n) => `${S(`artScope${n}`)}${designs(n).length && n < 3 ? `: ${designs(n).map((d) => L(d.name)).join(', ')}` : ''}`;
  const n = level();
  const chips = n > 0 && n < 3 && designs(n).length
    ? `<fieldset class="nail-row"><legend>${S('artWhich')} <small>${S('optional')}</small></legend><div class="choices row wrap">${designs(n)
        .map((d) => `<label class="choice small"><input type="checkbox" name="art" value="${d.id}"${choice.art.has(d.id) ? ' checked' : ''} /><span><b>${esc(L(d.name))}</b></span></label>`)
        .join('')}</div></fieldset>`
    : n === 3
      ? `<p class="fine">${S('artMixedHint')}</p>`
      : '';
  box.innerHTML = `
    <div class="art-pick">
      ${nude ? card(nude, L(nude.name), '') : ''}
      <button type="button" class="link art-toggle" data-art-toggle aria-expanded="${ui.artOpen}">${ui.artOpen ? '−' : '+'} ${S('artAdd')}</button>
      ${ui.artOpen ? `<div class="choices art-levels">${levels.map((y) => card(y, S('artLevel', { n: y.level }), scope(Number(y.level)))).join('')}</div>${chips}` : ''}
    </div>`;
}

/** Length and shape, for nails only. Tapping the chosen one again leaves it open: the stylist helps decide. */
function drawNails() {
  const box = $('#b-nails');
  if (!asks('length') && !asks('shape')) {
    box.innerHTML = '';
    return;
  }
  // Each length and shape with a real example from her looks (or a drawn outline), no photo twice.
  const used = new Set();
  const chips = (name, field, ids, chosen, label) =>
    ids
      .map(
        (id) =>
          `<label class="choice small pic"><input type="radio" name="${name}" value="${id}"${id === chosen ? ' checked' : ''} /><span>${picture(example(field, id, used), id)}<b>${esc(S(`${label}${id}`))}</b></span></label>`,
      )
      .join('');
  box.innerHTML = `
    <div class="nail-pick">
      <p class="field-label">${S('nailsAsk')} <small>${S('optional')}</small></p>
      ${asks('length') ? `<fieldset class="nail-row"><legend>${S('lengthLabel')}</legend><div class="choices row wrap pics">${chips('length', 'length', LENGTHS, choice.length, 'length_')}</div></fieldset>` : ''}
      ${asks('shape') ? `<fieldset class="nail-row"><legend>${S('liveShape')}</legend><div class="choices row wrap pics">${chips('shape', 'shape', SHAPES, choice.shape, 'shape_')}</div></fieldset>` : ''}
      <p class="fine">${S('nailsAskHint')}</p>
    </div>`;
}

/** Photos of her nails (nails only): picked here, shown small, sent right after the booking. */
function drawPhotos() {
  const box = $('#b-photos');
  if (!asks('photos')) {
    box.innerHTML = '';
    return;
  }
  const thumbs = choice.photos
    .map(
      (p, i) =>
        `<figure class="photo-thumb"><img src="${p.url}" alt="${esc(S('photoAlt', { n: i + 1 }))}" /><button type="button" class="photo-remove" data-photo-remove="${i}" aria-label="${esc(S('remove'))}">×</button></figure>`,
    )
    .join('');
  // What they are for and who sees them, right where she picks them (the privacy page says the same).
  box.innerHTML = `
    <div class="photo-pick">
      <p class="field-label">${S('photosTitle')} <small>${S('optional')}</small></p>
      <p class="fine">${S('photosSub')}</p>
      ${thumbs ? `<div class="photo-thumbs">${thumbs}</div>` : ''}
      ${choice.photos.length < MAX_PHOTOS ? `<label class="btn btn-line photo-add"><input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple data-photo-input class="sr" />${S('photosAdd')}</label>` : ''}
      ${ui.photoError ? `<p class="form-error" role="alert">${esc(ui.photoError)}</p>` : ''}
      <p class="fine photo-privacy">${S('photosPrivacy')} <a class="link" href="${link('privacy/')}">${S('privacy')}</a></p>
    </div>`;
}

/** A picture from a file: as a bitmap (turned the way the camera held it), or else through an image element. */
async function pictureOf(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Not readable as a bitmap (HEIC on most browsers): try the image element.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((done, fail) => {
      const el = new Image();
      el.onload = () => done(el);
      el.onerror = () => fail(new Error('unreadable'));
      el.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** A photo made smaller in the browser: at most 1600 px on its long side, as a JPEG. Null when it cannot be read. */
async function shrink(file) {
  try {
    const pic = await pictureOf(file);
    const w = pic.naturalWidth ?? pic.width;
    const h = pic.naturalHeight ?? pic.height;
    const scale = Math.min(1, 1600 / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    canvas.getContext('2d').drawImage(pic, 0, 0, canvas.width, canvas.height);
    pic.close?.();
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    return blob ? { blob, url: URL.createObjectURL(blob) } : null;
  } catch {
    return null;
  }
}

async function addPhotos(files) {
  ui.photoError = '';
  const room = MAX_PHOTOS - choice.photos.length;
  const picked = [...files].slice(0, Math.max(0, room));
  if (files.length > room) ui.photoError = S('photosTooMany');
  for (const file of picked) {
    const small = await shrink(file);
    if (small) choice.photos.push(small);
    else ui.photoError = S('photoUnreadable');
  }
  drawPhotos();
  drawSummary();
}

function drawPlaces() {
  const box = $('#b-places');
  if (!box) return;
  const at = t().locations;
  box.innerHTML = data.catalog.locations
    .filter((l) => at.includes(l.id))
    .map(
      (l) =>
        `<label class="choice"><input type="radio" name="location" value="${l.id}"${l.id === choice.location ? ' checked' : ''} /><span><b>${esc(l.city)}</b><small>${esc(l.address)} · ${S('insidePure')}</small></span></label>`,
    )
    .join('');
}

/** With whom: no preference (whoever is free first), or one of the stylists who give this treatment. */
function drawStylist() {
  const box = $('#b-stylist');
  if (!box) return;
  // Only where more than one stylist gives the treatment (lashes and brows: Hawin only).
  const several = stylists().length > 1;
  $('#b-stylist-step').hidden = !several;
  renumber();
  if (!several) {
    choice.specialist = '';
    box.innerHTML = '';
    return;
  }
  const crafts = (s) => (s.categories.length > 1 ? S('stylistAll') : S('stylistNails'));
  box.innerHTML = [
    `<label class="choice small"><input type="radio" name="stylist" value=""${choice.specialist ? '' : ' checked'} /><span><b>${S('stylistAny')}</b><small>${S('stylistAnyHint')}</small></span></label>`,
    ...stylists().map(
      (s) =>
        `<label class="choice small"><input type="radio" name="stylist" value="${esc(s.id)}"${s.id === choice.specialist ? ' checked' : ''} /><span><b>${esc(s.name)}</b><small>${esc(crafts(s))}</small></span></label>`,
    ),
  ].join('');
}

/** The steps' numbers, counting only the ones that show. */
function renumber() {
  $$('.booking-steps > .step').filter((x) => !x.hidden).forEach((x, i) => {
    const n = x.querySelector('h2 > span');
    if (n) n.textContent = String(i + 1);
  });
}

const clock = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`;

let drawing = 0;
async function drawDays() {
  const box = $('#b-days');
  if (!choice.location) {
    box.innerHTML = `<p class="fine">${S('pickPlaceFirst')}</p>`;
    $('#b-slot').innerHTML = '';
    drawSummary();
    return;
  }
  const run = ++drawing;
  if (!cache.has(keyNow())) box.innerHTML = `<p class="fine">${S('loading')}</p>`;
  const open = await availability();
  if (run !== drawing) return;
  if (!open) {
    const phone = data.content.studio;
    box.innerHTML = `<p class="fine">${S('errOffline')} <a class="link" href="tel:${esc(phone.phoneLink)}">${esc(phone.phone)}</a></p>`;
    $('#b-slot').innerHTML = '';
    choice.date = null;
    drawSummary();
    return;
  }
  const fmtDay = new Intl.DateTimeFormat(LOCALE[state.lang], { weekday: 'short' });
  const fmtDate = new Intl.DateTimeFormat(LOCALE[state.lang], { day: 'numeric', month: 'short' });
  const out = [];
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  for (let i = 0; i < DAYS; i++) {
    const day = new Date(d);
    day.setDate(d.getDate() + i);
    const id = iso(day);
    const ok = open.days.has(id);
    const full = !ok && open.full.has(id);
    out.push(
      `<label class="day${ok ? '' : full ? ' full' : ' closed'}"><input type="radio" name="date" value="${id}"${ok || full ? '' : ' disabled'}${id === choice.date ? ' checked' : ''} /><span><small>${fmtDay.format(day)}</small><b>${fmtDate.format(day)}</b>${full ? `<i class="day-full" title="${esc(S('full'))}">${clock}<span class="sr">${S('full')}</span></i>` : ''}</span></label>`,
    );
  }
  box.innerHTML = out.join('');
  if (choice.date && !open.days.has(choice.date) && !open.full.has(choice.date)) choice.date = null;
  drawSlot(open);
  drawSummary();
}

/** Under the days: the parts of the chosen day, then the free times of the chosen part; or, on a full day, the waiting list. */
function drawSlot(open) {
  const box = $('#b-slot');
  if (!choice.date) {
    choice.part = null;
    choice.time = null;
    box.innerHTML = `<p class="fine">${S('pickDayFirst')}</p>`;
    return;
  }
  const day = open.days.get(choice.date);
  if (!day) {
    // A full day: straight to the waiting list for it.
    choice.part = null;
    choice.time = null;
    wait.open = true;
    box.innerHTML = `<p class="slot-full">${clock}${S('dayFull')}</p><div id="b-wait"></div>`;
    drawWait();
    return;
  }
  // A time from the waiting list's mail picks its part; one part only is picked for her.
  if (choice.time && !choice.part) choice.part = day.parts.find((p) => day.times[p]?.includes(choice.time)) ?? null;
  if (!day.parts.includes(choice.part)) choice.part = day.parts.length === 1 ? day.parts[0] : null;
  if (choice.time && !day.times[choice.part]?.includes(choice.time)) choice.time = null;
  const parts = day.parts
    .map(
      (p) =>
        `<label class="choice small"><input type="radio" name="part" value="${p}"${p === choice.part ? ' checked' : ''} /><span><b>${S(PARTS[p])}</b></span></label>`,
    )
    .join('');
  const times = choice.part
    ? `<p class="field-label">${S('timesOn', { d: esc(longDay(choice.date)) })}</p>
       <div class="times">${day.times[choice.part]
         .map((x) => `<label class="time"><input type="radio" name="time" value="${x}"${x === choice.time ? ' checked' : ''} /><span>${x}</span></label>`)
         .join('')}</div>`
    : `<p class="fine">${S('pickPartFirst')}</p>`;
  box.innerHTML = `
    <fieldset class="nail-row"><legend class="field-label">${S('partLabel')}</legend><div class="choices row">${parts}</div></fieldset>
    ${times}
    ${choice.part ? `<p class="wait-ask">${S('noTimeFits')} <button type="button" class="link" data-wait-toggle aria-expanded="${wait.open}">${S('waitJoinLink')}</button></p>` : ''}
    <div id="b-wait"></div>`;
  drawWait();
}

/**
 * The waiting list, like Salonized's: "let me know when a spot opens up on <day>" or "on days I choose" (weekdays the
 * studio is open, and parts of the day). Signing in is needed (the studio mails her), as for booking.
 */
function drawWait() {
  const box = $('#b-wait');
  if (!box) return;
  if (!wait.open) {
    box.innerHTML = '';
    return;
  }
  if (wait.done) {
    box.innerHTML = `<div class="wait-box"><p class="wait-done">${S('waitDone')}</p><a class="link" href="${link('account/')}">${S('myBlanche')}</a></div>`;
    return;
  }
  const place = locationOf(choice.location);
  const fmt = new Intl.DateTimeFormat(LOCALE[state.lang], { weekday: 'short' });
  const weekdays = [1, 2, 3, 4, 5, 6, 0]
    .map((w) => {
      const shut = !place?.hours?.[String(w)];
      // 4 January 2026 is a Sunday.
      const name = fmt.format(new Date(2026, 0, 4 + w, 12));
      return `<label class="choice small${shut ? ' shut' : ''}"><input type="checkbox" name="wait-day" value="${w}"${wait.days.has(w) ? ' checked' : ''}${shut ? ' disabled' : ''} /><span><b>${esc(name)}</b></span></label>`;
    })
    .join('');
  const parts = Object.entries(PARTS)
    .map(([p, k]) => `<label class="choice small"><input type="checkbox" name="wait-part" value="${p}"${wait.parts.has(p) ? ' checked' : ''} /><span><b>${S(k)}</b></span></label>`)
    .join('');
  const me = account.current();
  box.innerHTML = `
    <div class="wait-box">
      <p class="eyebrow">${S('waitTitle')}</p>
      <div class="choices">
        <label class="choice"><input type="radio" name="wait-kind" value="day"${wait.kind === 'day' ? ' checked' : ''} /><span><b>${S('waitThisDay', { d: esc(longDay(choice.date)) })}</b></span></label>
        <label class="choice"><input type="radio" name="wait-kind" value="weekly"${wait.kind === 'weekly' ? ' checked' : ''} /><span><b>${S('waitChosenDays')}</b></span></label>
      </div>
      ${wait.kind === 'weekly' ? `<p class="field-label">${S('waitWhichDays')}</p><div class="choices row wrap wait-days">${weekdays}</div>` : ''}
      <p class="field-label">${S('waitWhichParts')}</p>
      <div class="choices row wrap">${parts}</div>
      <p class="fine">${S('waitHow')}</p>
      <p class="form-error" id="b-wait-error" role="alert" hidden></p>
      <button class="btn btn-ink" type="button" data-wait-join${me && !wait.busy ? '' : ' disabled'}>${S('waitJoin')}</button>
      ${me ? '' : `<p class="fine">${S('waitSignIn')} <a class="link" href="#b-you">${S('stepYou')}</a></p>`}
    </div>`;
}

async function joinWait(btn) {
  const err = $('#b-wait-error');
  err.hidden = true;
  const days = [...wait.days];
  const parts = [...wait.parts];
  if ((wait.kind === 'weekly' && !days.length) || !parts.length) {
    err.textContent = S('waitPickDays');
    err.hidden = false;
    return;
  }
  wait.busy = true;
  btn.disabled = true;
  try {
    await api.joinWaitlist({
      treatment: choice.treatment,
      location: choice.location,
      ...(choice.specialist ? { specialist: choice.specialist } : {}),
      kind: wait.kind,
      ...(wait.kind === 'day' ? { date: choice.date } : { days }),
      parts,
    });
    wait.done = true;
    drawWait();
  } catch (e) {
    err.textContent = errorText(e);
    err.hidden = false;
    btn.disabled = false;
  } finally {
    wait.busy = false;
  }
}

function drawMoment() {
  $('#b-moment').innerHTML = [
    ['quiet', 'momentQuietPick'],
    ['chat', 'momentChatPick'],
    ['', 'momentAnyPick'],
  ]
    .map(([v, k]) => `<label class="choice small"><input type="radio" name="moment" value="${v}"${v === choice.moment ? ' checked' : ''} /><span><b>${S(k)}</b></span></label>`)
    .join('');
}

/** A drink from Blanche Café, ready when she comes in (paid in the café). */
function drawCoffee() {
  const box = $('#b-coffee');
  const list = drinks();
  if (!box || !list.length) {
    if (box) box.innerHTML = '';
    return;
  }
  box.innerHTML = `
    <fieldset class="nail-row coffee-pick">
      <legend class="field-label">${S('coffeeTitle')} <small>${S('optional')}</small></legend>
      <p class="fine">${S('coffeeSub')}</p>
      <div class="choices row wrap">
        <label class="choice small"><input type="radio" name="coffee" value=""${choice.coffee ? '' : ' checked'} /><span><b>${S('coffeeNone')}</b></span></label>
        ${list
          .map(
            (d) =>
              `<label class="choice small"><input type="radio" name="coffee" value="${esc(d.id)}"${d.id === choice.coffee ? ' checked' : ''} /><span><b>${esc(L(d.name))}</b><small>${money(d.price)}</small></span></label>`,
          )
          .join('')}
      </div>
    </fieldset>`;
}

function drawYou() {
  const me = account.current();
  const you = $('#b-you');
  if (me) {
    // Her phone number, so the studio can reach her about the appointment, asked once when her account has none. Not
    // for a reminder by text message: Huidly's job "sms" sends nothing while no SMS service is linked (20 Dec 2026).
    const ask = me.phone ? '' : `<label class="field you-phone"><span>${S('phoneContact')} <small>${S('optional')}</small></span><input id="b-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="06 12345678" /></label>`;
    you.innerHTML = `<div class="you"><p><b>${esc(me.name ?? '')}</b><br />${esc(me.email ?? '')}${me.phone ? ` · ${esc(me.phone)}` : ''}</p><button type="button" class="link" data-signout>${S('notYou')}</button></div>${ask}<div id="b-club"></div>`;
    drawClub();
  } else signIn(you, { intro: S('signInToBook') });
}

/** Her Club and the program, once she is signed in (asked again after a sign-in); then the choice is drawn. */
async function loadClub() {
  if (!account.current()) {
    club.mine = null;
    return;
  }
  const [p, mine] = await Promise.all([program(), myClub()]);
  club.program = p;
  club.mine = p ? mine : null;
  drawClub();
  drawSummary();
  askSubs();
}

const subKey = (id) => `${id}|${choice.treatment}|${choice.date}`;
/** Her subscriptions that hold this treatment and still run (or were stopped and have a treatment left). */
const subsFor = () => (club.mine?.subs ?? []).filter((s) => (s.status === 'active' || s.status === 'stopped' || s.open?.length) && s.status !== 'ordered' && s.covers?.includes(choice.treatment));

/** Asks Huidly whether her subscription's treatment is free on the chosen day, and what it pays; then draws again. */
async function askSubs() {
  const { treatment, date } = choice;
  if (!date) return;
  const asking = subsFor().filter((s) => !subSaid.has(subKey(s.id)));
  if (!asking.length) return;
  await Promise.all(
    asking.map(async (s) => {
      const key = subKey(s.id);
      try {
        const { item } = await api.clubCheck({ treatment, date, sub: s.id });
        subSaid.set(key, { off: item?.off ?? 0 });
      } catch (e) {
        // Only a clear no takes it off the list; without an answer the booking itself asks again.
        if (String(e.code ?? '').startsWith('sub-') || e.code === 'not-for-treatment') subSaid.set(key, { error: e });
      }
    }),
  );
  if (choice.treatment !== treatment || choice.date !== date) return;
  drawClub();
  drawSummary();
}

/** What she may put on this visit, for this treatment (and day, once chosen). */
function clubOptions() {
  const p = club.program;
  const m = club.mine;
  if (!p || !m || !account.current()) return [];
  const id = choice.treatment;
  const day = choice.date;
  const opts = [];
  for (const s of subsFor()) {
    const said = day ? subSaid.get(subKey(s.id)) : null;
    if (said?.error) continue;
    opts.push({ kind: 'sub', id: s.id, off: said?.off ?? null, label: `${S('subUse', { n: L(s.name) })}${said?.off ? ` · − ${money(said.off)}` : ''}` });
  }
  for (const pass of m.passes ?? []) {
    const left = (pass.left ?? 0) - (pass.reserved ?? 0);
    if (pass.status === 'active' && pass.treatments?.includes(id) && left > 0 && !(day && pass.validUntil && day > pass.validUntil))
      opts.push({ kind: 'pass', id: pass.id, label: S('clubUsePass', { n: `${L(pass.name)} · ${S('passLeft', { n: left, m: pass.visits })}` }) });
  }
  for (const d of p.deals ?? []) {
    if (d.treatments?.includes(id) && !(day && ((d.from && day < d.from) || (d.until && day > d.until)))) opts.push({ kind: 'deal', id: d.id, label: S('clubDeal', { n: `${L(d.title)} · ${dealPrice(d)}` }) });
  }
  for (const r of p.program?.rewards ?? []) {
    if ((!r.treatments || r.treatments.includes(id)) && r.points <= (m.points?.available ?? 0)) opts.push({ kind: 'reward', id: r.id, label: S('clubReward', { n: `${L(r.name)} · ${S('clubPoints', { n: r.points })}` }) });
  }
  if (m.friends?.canUse) opts.push({ kind: 'code', id: '', label: S('clubCode') });
  return opts;
}

/** The item as Huidly takes it ({ pass: id } and so on), or null for none. */
function clubItem() {
  if (club.kind === 'code') return club.code.trim() ? { code: club.code.trim() } : null;
  return club.kind && club.id ? { [club.kind]: club.id } : null;
}

/** The choice under "Wie ben je": nothing, or one of her Club items for this visit; none when she has none to choose. */
function drawClub() {
  const box = $('#b-club');
  if (!box) return;
  const opts = clubOptions();
  // A choice that no longer fits (another treatment or day) falls away; a deal or code from a link waits for the Club.
  if (club.mine && club.kind && !opts.some((o) => o.kind === club.kind && (o.kind === 'code' || o.id === club.id))) {
    club.kind = '';
    club.id = '';
    club.auto = true;
  }
  const sub = opts.find((o) => o.kind === 'sub');
  if (club.auto && sub && !club.kind) {
    club.kind = 'sub';
    club.id = sub.id;
  }
  // Why her subscription is not on the list for this day (its treatment is booked already, a payment did not go through).
  const no = choice.date ? subsFor().map((s) => subSaid.get(subKey(s.id))?.error).find(Boolean) : null;
  const why = no ? `<p class="fine sub-why">${esc(errorText(no))}</p>` : '';
  if (!opts.length) {
    box.innerHTML = why;
    return;
  }
  const radio = (kind, id, label) =>
    `<label class="choice small"><input type="radio" name="club" value="${esc(`${kind}:${id}`)}"${club.kind === kind && (kind === 'code' || club.id === id) ? ' checked' : ''} /><span><b>${esc(label)}</b></span></label>`;
  const off = club.program?.program?.referral?.off;
  box.innerHTML = `
    <fieldset class="nail-row club-pick">
      <legend class="field-label">Blanche Club <small>${S('optional')}</small></legend>
      <div class="choices">${radio('', '', S('clubNone'))}${opts.map((o) => radio(o.kind, o.id, o.label)).join('')}</div>
      ${club.kind === 'code' ? `<label class="field"><span>${S('clubCodeLabel')}</span><input id="b-code" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="LISA-7KQ2" value="${esc(club.code)}" /></label>${off ? `<p class="fine">${S('clubCodeHint', { off: money(off) })}</p>` : ''}` : ''}
      ${why}
      ${club.kind === 'sub' && subPays() ? '' : `<p class="fine">${S('clubNote')}</p>`}
    </fieldset>`;
}

/** What her subscription pays of this visit and what is left to pay in the studio, once Huidly said so for the day. */
function subPays() {
  const off = club.kind === 'sub' ? clubOptions().find((o) => o.kind === 'sub' && o.id === club.id)?.off : null;
  if (!off) return '';
  const left = Math.round((t().priceFrom - off) * 100) / 100;
  if (left <= 0 && !t().priceTo) return S('subPaysAll');
  return S(t().priceTo ? 'subPaysFrom' : 'subPaysPart', { off: money(off), p: money(Math.max(0, left)) });
}

/** The item's line in the summary, from what she picked. */
function clubLine() {
  if (!club.kind) return '';
  if (club.kind === 'code') return club.code.trim() ? `${S('clubCodeLabel')} ${club.code.trim().toUpperCase()}` : '';
  return clubOptions().find((o) => o.kind === club.kind && o.id === club.id)?.label ?? '';
}

const designNames = () => designs(level()).filter((d) => choice.art.has(d.id));
/** Cancelling as the studio set it in Huidly (free until so many hours before, in Mijn Blanche), and paying in the studio. */
const policy = () => {
  const rule = cancelRule();
  // With her subscription the line above says what is left to pay in the studio, if anything.
  if (subPays()) return rule.allowed ? S('policyFree', { h: rule.hours }) : S('policyCall');
  return rule.allowed ? S('policy', { h: rule.hours }) : S('policyNoCancel');
};
const drinkOf = (id) => drinks().find((d) => d.id === id) ?? null;

function drawSummary() {
  const x = t();
  const l = locationOf(choice.location);
  const when = choice.date && choice.time ? S('atTime', { d: longDay(choice.date), t: choice.time }) : choice.date ? longDay(choice.date) : null;
  const ready = x && l && choice.date && choice.part && choice.time && account.current();
  const nailBits = [choice.length && S(`length_${choice.length}`), choice.shape && S(`shape_${choice.shape}`)].filter(Boolean);
  const several = stylists().length > 1;
  const who = choice.specialist ? data.catalog.specialists.find((s) => s.id === choice.specialist)?.name : several ? S('stylistAny') : stylists()[0]?.name;
  const drink = drinkOf(choice.coffee);
  $('#b-summary').innerHTML = `
    <figure><img src="${photoOf(x)}" alt="" /></figure>
    <div class="summary-body">
      <p class="eyebrow">${S('yourRequest')} · ${esc(categoryName(x.category))}</p>
      <h2 class="card-title">${esc(L(x.name))}</h2>
      ${designNames().length ? `<p class="fine">${esc(designNames().map((d) => L(d.name)).join(', '))}</p>` : ''}
      ${choice.shade ? `<p class="shade-line"><i style="background:${esc(choice.shade.hex)}"></i>${esc(choice.shade.name)}</p>` : ''}
      ${nailBits.length ? `<p class="fine nail-line">${esc(nailBits.join(' · '))}</p>` : ''}
      ${choice.photos.length ? `<p class="fine">${esc(choice.photos.length === 1 ? S('photosOne') : S('photosCount', { n: choice.photos.length }))}</p>` : ''}
      <dl class="facts-list">
        ${onePlace() ? '' : `<div><dt>${S('stepPlace')}</dt><dd>${l ? esc(l.city) : '—'}</dd></div>`}
        <div><dt>${S('stylist')}</dt><dd>${esc(who ?? '—')}</dd></div>
        <div class="wide"><dt>${S('stepDay')}</dt><dd>${when ? esc(when) : '—'}</dd></div>
        <div><dt>${S('duration')}</dt><dd>${S('minutes', { m: minutesOf(x) })}</dd></div>
        <div><dt>${S('price')}</dt><dd>${priceOf(x)}</dd></div>
        ${drink ? `<div class="wide"><dt>${S('coffee')}</dt><dd>${esc(L(drink.name))} · ${money(drink.price)}</dd></div>` : ''}
        ${clubLine() ? `<div class="wide"><dt>Club</dt><dd>${esc(clubLine())}</dd></div>` : ''}
      </dl>
      ${subPays() ? `<p class="fine">${subPays()}</p>` : ''}
      <p class="form-error" id="b-error" role="alert" hidden></p>
      <button class="btn btn-cherry" type="button" data-submit ${ready ? '' : 'disabled'}>${S('requestBooking')}</button>
      <p class="fine">${ready ? S('confirmLater') : S('fillAll')}</p>
      <p class="fine">${policy()} <a class="link" href="${link('voorwaarden/#afspraken')}">${S('terms')}</a></p>
    </div>`;
}

/** What the studio reads with the booking, in Dutch. */
function noteFor() {
  const lines = [];
  if (designNames().length) lines.push(`Nail art: ${designNames().map((d) => d.name.nl).join(', ')}`);
  if (choice.shade) lines.push(`Kleur: ${choice.shade.name}`);
  if (choice.length) lines.push(`Lengte: ${LENGTH_NL[choice.length]}`);
  if (choice.shape) lines.push(`Vorm: ${SHAPE_NL[choice.shape]}`);
  if (look && asks('look')) lines.push(`Look: ${typeof look.name === 'string' ? look.name : look.name.nl}`);
  if (choice.moment) lines.push(choice.moment === 'quiet' ? 'Moment: liever rustig' : 'Moment: zin in een praatje');
  const drink = drinkOf(choice.coffee);
  if (drink) lines.push(`Koffie: ${drink.name.nl}, klaar bij binnenkomst`);
  const own = $('#b-note').value.trim();
  if (own) lines.push(own);
  return lines.join(' · ').slice(0, 500);
}

async function submit(btn) {
  btn.disabled = true;
  const err = $('#b-error');
  err.hidden = true;
  try {
    const phone = $('#b-phone')?.value.trim();
    if (phone && !account.current()?.phone) {
      const saved = await api.updateMe({ phone });
      account.update(saved?.me ?? { phone });
    }
    // Her Club item first: a code that is not right stops here, before anything is booked.
    const item = clubItem();
    if (item) await api.clubCheck({ treatment: choice.treatment, date: choice.date, ...item });
    const note = noteFor();
    const { appointment } = await api.requestAppointment({
      treatment: choice.treatment,
      location: choice.location,
      ...(choice.specialist ? { specialist: choice.specialist } : {}),
      date: choice.date,
      part: choice.part,
      start: choice.time,
      ...(level() > 0 ? { art: [...choice.art] } : {}),
      ...(asks('shape') && choice.shape ? { shape: choice.shape } : {}),
      ...(asks('length') && choice.length ? { length: choice.length } : {}),
      ...(choice.coffee ? { coffee: choice.coffee } : {}),
      ...(note ? { note } : {}),
      ...(item ? { club: item } : {}),
    });
    // Then the item on it (the booking stands if this fails; the page says so, unless Huidly kept it with the booking).
    let kept = null;
    const paid = subPays();
    if (item) {
      try {
        const res = await api.clubChoose({ appointment: appointment.id, ...item });
        kept = itemLine(res?.choice) || clubLine();
      } catch {
        const held = (await myClub())?.choices?.find((c) => c.appointment === appointment.id && c.state !== 'void');
        kept = held ? itemLine(held) : false;
      }
    }
    // Then her photos, one by one: the booking stands even when one does not get through.
    let sent = 0;
    for (const p of asks('photos') ? choice.photos : []) {
      try {
        await api.appointmentPhoto(appointment.id, p.blob);
        sent += 1;
      } catch {
        // Counted below: the page says the photos could not all go.
      }
    }
    done(appointment, choice.photos.length ? (sent === choice.photos.length ? 'sent' : 'failed') : null, kept && paid ? `${L(club.mine?.subs?.find((s) => s.id === club.id)?.name) || kept}. ${paid}` : kept, Boolean(kept && paid));
  } catch (e) {
    err.textContent = errorText(e);
    err.hidden = false;
    btn.disabled = false;
    if (e.code === 'slot-taken' || e.code === 'date-invalid') {
      // Somebody else took it: the times again, without that one.
      cache.clear();
      choice.time = null;
      drawDays();
    }
  }
}

/** `kept`: the Club item on it in words, false when it could not be put on it; `sub`: it is her subscription. */
function done(appointment, photos, kept = null, sub = false) {
  const x = t();
  const start = appointment?.start ? new Date(appointment.start) : null;
  const when = start
    ? S('atTime', {
        d: new Intl.DateTimeFormat(LOCALE[state.lang], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' }).format(start),
        t: new Intl.DateTimeFormat(LOCALE[state.lang], { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }).format(start),
      })
    : S('atTime', { d: longDay(choice.date), t: choice.time });
  $('#main').innerHTML = `
    <section class="flow-done">
      <figure><img src="${photoOf(x)}" alt="" /></figure>
      <div>
        <p class="eyebrow">${S('requestSent')}</p>
        <h1 class="display">${S('thanksBooking', { n: esc(account.current()?.name?.split(' ')[0] ?? '') })}</h1>
        <p class="lede">${S('bookingDoneText', { t: esc(L(x.name)), w: esc(when) })}</p>
        ${photos ? `<p class="fine">${S(photos === 'sent' ? 'photosSent' : 'photosFailed')}</p>` : ''}
        ${sub ? `<p class="fine">${S('subUse', { n: esc(kept) })}</p>` : kept ? `<p class="fine">${S('clubKept', { item: esc(kept) })}</p>` : kept === false ? `<p class="fine">${S('clubNotKept')}</p>` : ''}
        <div class="actions"><a class="btn btn-ink" href="${link('account/')}">${S('myBlanche')}</a><a class="btn btn-line" href="${link('')}">${S('backHome')}</a></div>
      </div>
    </section>`;
  scrollTo({ top: 0 });
}

/** A new day, treatment or stylist: the times are asked again, the waiting list starts over. */
function resetWait() {
  wait.done = false;
  wait.open = false;
  wait.kind = 'day';
  wait.days.clear();
}

/** Another treatment (or BIAB level): its place, stylist and designs follow, and the free times are asked again. */
function setTreatment(id) {
  choice.treatment = id;
  fixPlace();
  choice.time = null;
  resetWait();
  drawTreatment();
  drawPlaces();
  drawStylist();
  drawClub();
  drawDays();
  askSubs();
}

export function start() {
  const main = $('#main');
  main.addEventListener('change', (e) => {
    const { name, value, checked, id } = e.target;
    if (id === 'b-treat') {
      const group = value.startsWith('group:') ? value.slice(6) : null;
      // A group starts at its plain one (nude), unless she is in it already.
      setTreatment(group ? (t().group === group ? choice.treatment : inGroup(group).sort((a, b) => Number(a.level ?? 0) - Number(b.level ?? 0))[0].id) : value);
    }
    if (name === 'level' || name === 'feet') setTreatment(value);
    if (name === 'art') {
      if (checked) choice.art.add(value);
      else choice.art.delete(value);
    }
    if (name === 'length') choice.length = value;
    if (name === 'shape') choice.shape = value;
    if (name === 'location') {
      choice.location = value;
      choice.time = null;
      resetWait();
      drawStylist();
      drawDays();
    }
    if (name === 'stylist') {
      choice.specialist = value;
      choice.time = null;
      resetWait();
      drawDays();
    }
    if (name === 'date') {
      choice.date = value;
      choice.part = null;
      choice.time = null;
      resetWait();
      drawClub();
      drawDays();
      askSubs();
    }
    if (name === 'club') {
      const [kind, ...rest] = value.split(':');
      club.auto = false;
      club.kind = kind;
      club.id = rest.join(':');
      drawClub();
      if (kind === 'code') $('#b-code')?.focus();
    }
    if (name === 'part') {
      choice.part = value;
      choice.time = null;
      const open = cache.get(keyNow());
      if (open) drawSlot(open);
    }
    if (name === 'time') choice.time = value;
    if (name === 'moment') choice.moment = value;
    if (name === 'coffee') choice.coffee = value;
    if (e.target.matches?.('[data-photo-input]')) {
      addPhotos(e.target.files ?? []);
      return;
    }
    if (name === 'wait-kind') {
      wait.kind = value;
      drawWait();
    }
    if (name === 'wait-day') {
      if (checked) wait.days.add(Number(value));
      else wait.days.delete(Number(value));
    }
    if (name === 'wait-part') {
      if (checked) wait.parts.add(value);
      else wait.parts.delete(value);
    }
    drawSummary();
  });
  main.addEventListener('click', (e) => {
    const submitBtn = e.target.closest('[data-submit]');
    if (submitBtn && !submitBtn.disabled) submit(submitBtn);
    // Tapping the chosen length or shape again leaves it open.
    const pick = e.target.closest('.nail-pick label');
    if (pick) {
      const input = pick.querySelector('input');
      if (input.checked && choice[input.name] === input.value && e.target === input) {
        input.checked = false;
        choice[input.name] = null;
        drawSummary();
      }
    }
    if (e.target.closest('[data-art-toggle]')) {
      ui.artOpen = !ui.artOpen;
      // Closing the levels goes back to nude.
      if (!ui.artOpen && level() > 0) setTreatment(inGroup('biab-hands').find((y) => !Number(y.level))?.id ?? choice.treatment);
      else drawLevel();
    }
    const remove = e.target.closest('[data-photo-remove]');
    if (remove) {
      const [gone] = choice.photos.splice(Number(remove.dataset.photoRemove), 1);
      if (gone) URL.revokeObjectURL(gone.url);
      ui.photoError = '';
      drawPhotos();
      drawSummary();
    }
    if (e.target.closest('[data-wait-toggle]')) {
      wait.open = !wait.open;
      wait.done = false;
      e.target.closest('[data-wait-toggle]').setAttribute('aria-expanded', String(wait.open));
      drawWait();
      if (wait.open) $('#b-wait')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    const join = e.target.closest('[data-wait-join]');
    if (join && !join.disabled) joinWait(join);
    if (e.target.closest('[data-clear-shade]')) {
      choice.shade = null;
      drawTreatment();
      drawSummary();
    }
    if (e.target.closest('[data-signout]')) account.signOut();
  });
  onUpdate(() => {
    main.innerHTML = page();
    drawTreatment();
    drawPlaces();
    drawStylist();
    drawMoment();
    drawCoffee();
    drawYou();
    drawDays();
  });
  // A friend's code as she types it (capitals, no spaces), kept for the summary.
  main.addEventListener('input', (e) => {
    if (e.target.id !== 'b-code') return;
    club.code = e.target.value.toUpperCase().replace(/\s+/g, '').slice(0, 20);
    if (e.target.value !== club.code) e.target.value = club.code;
    drawSummary();
  });
  account.onChange(() => {
    if (!$('#b-you')) return;
    drawYou();
    drawWait();
    drawSummary();
    loadClub();
  });
  account.refresh().then(loadClub);
}
