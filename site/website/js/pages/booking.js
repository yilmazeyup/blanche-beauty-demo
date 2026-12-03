// Afspraak aanvragen: treatment, nail art, the colour from the shade studio, place, day and part of the day, your moment
// (quiet or a chat), who you are and a note. The request goes to Huidly; the studio confirms the exact time and the
// client gets an e-mail. Days and parts come from Huidly's /availability. What the studio needs to know beyond the
// treatment (extras, colour, look, moment) goes into the request's note, in Dutch, the studio's language.
import { account } from '../account.js';
import { api } from '../api.js';
import { $, L, LOCALE, S, addOnsOf, byId, categoryName, colon, data, esc, link, locationOf, money, onUpdate, params, photoOf, state, treatments } from '../core.js';
import { errorText, signIn } from '../signin.js';

const DAYS = 28;
const PARTS = { morning: 'partMorning', afternoon: 'partAfternoon', evening: 'partEvening' };
const look = data.content.looks.find((l) => l.id === params.get('look')) ?? null;
/** Nail shapes from "Live op je hand" (?vorm=), named in Dutch for the studio's note. */
const SHAPES_NL = { round: 'kort rond', squoval: 'squoval', almond: 'amandel', coffin: 'coffin' };
const choice = {
  treatment: byId[params.get('behandeling')] ? params.get('behandeling') : (byId[look?.service] ? look.service : 'biab-nude'),
  location: params.get('locatie'),
  date: null,
  part: null,
  extras: new Set([...(look?.addOns ?? []), ...String(params.get('extra') ?? '').split(',').filter(Boolean)]),
  shape: SHAPES_NL[params.get('vorm')] ? params.get('vorm') : null,
  moment: '',
  shade: data.content.polish.find((p) => p.id === (params.get('kleur') ?? look?.shade)) ?? null,
};

const t = () => byId[choice.treatment];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const extrasOf = () => addOnsOf(t()).filter((a) => choice.extras.has(a.id));
const minutes = () => t().minutes + extrasOf().reduce((n, a) => n + a.minutes, 0);
const price = () => t().priceFrom + extrasOf().reduce((n, a) => n + a.price, 0);

/** The place follows the treatment: where it is given, and the only place when there is one. */
function fixPlace() {
  const at = t().locations;
  if (!at.includes(choice.location)) choice.location = at.length === 1 ? at[0] : null;
  for (const id of [...choice.extras]) if (!t().addOns?.includes(id)) choice.extras.delete(id);
  if (t().category !== 'nails') {
    choice.shade = null;
    choice.shape = null;
  }
}
fixPlace();

/** The days that can be asked for: from Huidly, or (when it cannot be reached) from the opening hours. */
const cache = new Map();
async function availability() {
  const key = `${choice.treatment}|${choice.location}`;
  if (cache.has(key)) return cache.get(key);
  const from = new Date();
  from.setDate(from.getDate() + 1);
  const to = new Date(from);
  to.setDate(from.getDate() + DAYS - 1);
  let days;
  try {
    days = (await api.availability({ treatment: choice.treatment, location: choice.location, from: iso(from), to: iso(to) })).days;
  } catch {
    days = byHours(from);
  }
  const map = new Map(days.map((d) => [d.date, d.parts]));
  cache.set(key, map);
  return map;
}
function byHours(from) {
  const spans = [['morning', 9, 12], ['afternoon', 12, 17], ['evening', 17, 21]];
  const out = [];
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(from);
    d.setDate(from.getDate() + i);
    const h = locationOf(choice.location)?.hours?.[String(d.getDay())];
    if (!h) continue;
    const open = Number(h.open.slice(0, 2));
    const close = Number(h.close.slice(0, 2));
    out.push({ date: iso(d), parts: spans.filter(([, a, b]) => open < b && close > a).map(([id]) => id) });
  }
  return out;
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
          <div id="b-extras"></div>
          <div id="b-shade"></div>
        </section>
        ${onePlace() ? '' : `<section class="step"><h2><span>${step()}</span>${S('stepPlace')}</h2><div class="choices" id="b-places"></div></section>`}
        <section class="step">
          <h2><span>${step()}</span>${S('stepDay')}</h2>
          <div class="days" id="b-days"></div>
          <div class="choices row" id="b-parts"></div>
        </section>
        <section class="step">
          <h2><span>${step()}</span>${S('stepMoment')}</h2>
          <p class="fine">${S('momentExplain')}</p>
          <div class="choices row" id="b-moment"></div>
          <label class="field"><span>${S('noteLabel')} <small>${S('optional')}</small></span><textarea id="b-note" rows="3" maxlength="300"></textarea></label>
        </section>
        <section class="step"><h2><span>${step()}</span>${S('stepYou')}</h2><div id="b-you"></div></section>
      </div>
      <aside class="booking-summary" id="b-summary" aria-live="polite"></aside>
    </div>`;
}

function drawTreatment() {
  $('#b-treat').innerHTML = data.catalog.categories
    .map(
      (c) =>
        `<optgroup label="${esc(L(c.name))}">${treatments()
          .filter((x) => x.category === c.id)
          .map((x) => `<option value="${x.id}"${x.id === choice.treatment ? ' selected' : ''}>${esc(L(x.name))} · ${money(x.priceFrom)}</option>`)
          .join('')}</optgroup>`,
    )
    .join('');
  const extras = addOnsOf(t());
  $('#b-extras').innerHTML = extras.length
    ? `<p class="field-label">${S('extrasLabel')}</p><div class="choices row wrap">${extras
        .map(
          (a) =>
            `<label class="choice small"><input type="checkbox" name="extra" value="${a.id}"${choice.extras.has(a.id) ? ' checked' : ''} /><span><b>${esc(L(a.name))}</b><small>+ ${a.from ? `${S('from')} ` : ''}${money(a.price)}</small></span></label>`,
        )
        .join('')}</div>`
    : '';
  const s = choice.shade;
  $('#b-shade').innerHTML =
    t().category !== 'nails'
      ? ''
      : s
        ? `<div class="shade-chip"><i style="background:${esc(s.hex)}"></i><span>${S('colour')}${colon()} <b>${esc(s.name)}</b></span><a class="link" href="${link(`kleurstudio/?kleur=${s.id}&terug=afspraak&behandeling=${choice.treatment}`)}">${S('otherColour')}</a><button type="button" class="link" data-clear-shade>${S('remove')}</button></div>`
        : `<a class="link" href="${link(`kleurstudio/?terug=afspraak&behandeling=${choice.treatment}`)}">${S('pickColour')}</a>`;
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

let drawing = 0;
async function drawDays() {
  const box = $('#b-days');
  if (!choice.location) {
    box.innerHTML = `<p class="fine">${S('pickPlaceFirst')}</p>`;
    $('#b-parts').innerHTML = '';
    drawSummary();
    return;
  }
  const run = ++drawing;
  if (!cache.has(`${choice.treatment}|${choice.location}`)) box.innerHTML = `<p class="fine">${S('loading')}</p>`;
  const open = await availability();
  if (run !== drawing) return;
  const fmtDay = new Intl.DateTimeFormat(LOCALE[state.lang], { weekday: 'short' });
  const fmtDate = new Intl.DateTimeFormat(LOCALE[state.lang], { day: 'numeric', month: 'short' });
  const out = [];
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  for (let i = 1; i <= DAYS; i++) {
    const day = new Date(d);
    day.setDate(d.getDate() + i);
    const id = iso(day);
    const ok = (open.get(id) ?? []).length > 0;
    out.push(
      `<label class="day${ok ? '' : ' closed'}"><input type="radio" name="date" value="${id}"${ok ? '' : ' disabled'}${id === choice.date ? ' checked' : ''} /><span><small>${fmtDay.format(day)}</small><b>${fmtDate.format(day)}</b></span></label>`,
    );
  }
  box.innerHTML = out.join('');
  if (choice.date && !open.get(choice.date)?.length) choice.date = null;
  if (choice.date) {
    const parts = open.get(choice.date);
    if (!parts.includes(choice.part)) choice.part = null;
    $('#b-parts').innerHTML = parts
      .map((p) => `<label class="choice small"><input type="radio" name="part" value="${p}"${p === choice.part ? ' checked' : ''} /><span><b>${S(PARTS[p])}</b></span></label>`)
      .join('');
  } else $('#b-parts').innerHTML = `<p class="fine">${S('pickDayFirst')}</p>`;
  drawSummary();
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

function drawYou() {
  const me = account.current();
  const you = $('#b-you');
  if (me) {
    you.innerHTML = `<div class="you"><p><b>${esc(me.name ?? '')}</b><br />${esc(me.email ?? '')}${me.phone ? ` · ${esc(me.phone)}` : ''}</p><button type="button" class="link" data-signout>${S('notYou')}</button></div>`;
  } else signIn(you, { intro: S('signInToBook') });
}

function drawSummary() {
  const x = t();
  const l = locationOf(choice.location);
  const date = choice.date ? new Intl.DateTimeFormat(LOCALE[state.lang], { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${choice.date}T12:00`)) : null;
  const ready = x && l && choice.date && choice.part && account.current();
  const extras = extrasOf();
  const from = extras.some((a) => a.from);
  $('#b-summary').innerHTML = `
    <figure><img src="${photoOf(x)}" alt="" /></figure>
    <div class="summary-body">
      <p class="eyebrow">${S('yourRequest')} · ${esc(categoryName(x.category))}</p>
      <h2 class="card-title">${esc(L(x.name))}</h2>
      ${extras.length ? `<p class="fine">+ ${extras.map((a) => esc(L(a.name))).join(', ')}</p>` : ''}
      ${choice.shade ? `<p class="shade-line"><i style="background:${esc(choice.shade.hex)}"></i>${esc(choice.shade.name)}</p>` : ''}
      ${choice.shape ? `<p class="shade-line">${esc(S('liveShape'))}${colon()} ${esc(S(`shape_${choice.shape}`))}</p>` : ''}
      <dl class="facts-list">
        <div><dt>${S('stepPlace')}</dt><dd>${l ? esc(l.city) : '—'}</dd></div>
        <div><dt>${S('stepDay')}</dt><dd>${date ? `${esc(date)}${choice.part ? `, ${S(PARTS[choice.part]).toLowerCase()}` : ''}` : '—'}</dd></div>
        <div><dt>${S('duration')}</dt><dd>${S('minutes', { m: minutes() })}</dd></div>
        <div><dt>${S('price')}</dt><dd>${from ? `${S('from')} ` : ''}${money(price())}</dd></div>
      </dl>
      <p class="form-error" id="b-error" role="alert" hidden></p>
      <button class="btn btn-cherry" type="button" data-submit ${ready ? '' : 'disabled'}>${S('requestBooking')}</button>
      <p class="fine">${ready ? S('confirmLater') : S('fillAll')}</p>
      <p class="fine">${S('policy')}</p>
    </div>`;
}

/** What the studio reads with the request, in Dutch. */
function noteFor() {
  const lines = [];
  const extras = extrasOf();
  if (extras.length) lines.push(`Extra’s: ${extras.map((a) => a.name.nl).join(', ')}`);
  if (choice.shade) lines.push(`Kleur: ${choice.shade.name}`);
  if (choice.shape) lines.push(`Vorm: ${SHAPES_NL[choice.shape]}`);
  if (look) lines.push(`Look: ${typeof look.name === 'string' ? look.name : look.name.nl}`);
  if (choice.moment) lines.push(choice.moment === 'quiet' ? 'Moment: liever rustig' : 'Moment: zin in een praatje');
  const own = $('#b-note').value.trim();
  if (own) lines.push(own);
  return lines.join(' · ').slice(0, 500);
}

async function submit(btn) {
  btn.disabled = true;
  const err = $('#b-error');
  err.hidden = true;
  try {
    const note = noteFor();
    await api.requestAppointment({ treatment: choice.treatment, location: choice.location, date: choice.date, part: choice.part, ...(note ? { note } : {}) });
    done();
  } catch (e) {
    err.textContent = errorText(e);
    err.hidden = false;
    btn.disabled = false;
    if (e.code === 'date-invalid') {
      cache.clear();
      drawDays();
    }
  }
}

function done() {
  const x = t();
  $('#main').innerHTML = `
    <section class="flow-done">
      <figure><img src="${photoOf(x)}" alt="" /></figure>
      <div>
        <p class="eyebrow">${S('requestSent')}</p>
        <h1 class="display">${S('thanksBooking', { n: esc(account.current()?.name?.split(' ')[0] ?? '') })}</h1>
        <p class="lede">${S('bookingDoneText', { t: esc(L(x.name)), c: esc(locationOf(choice.location)?.city ?? '') })}</p>
        <div class="actions"><a class="btn btn-ink" href="${link('account/')}">${S('myBlanche')}</a><a class="btn btn-line" href="${link('')}">${S('backHome')}</a></div>
      </div>
    </section>`;
  scrollTo({ top: 0 });
}

export function start() {
  const main = $('#main');
  main.addEventListener('change', (e) => {
    const { name, value, checked, id } = e.target;
    if (id === 'b-treat') {
      choice.treatment = value;
      fixPlace();
      drawTreatment();
      drawPlaces();
      drawDays();
    }
    if (name === 'extra') {
      if (checked) choice.extras.add(value);
      else choice.extras.delete(value);
    }
    if (name === 'location') {
      choice.location = value;
      drawDays();
    }
    if (name === 'date') {
      choice.date = value;
      drawDays();
    }
    if (name === 'part') choice.part = value;
    if (name === 'moment') choice.moment = value;
    drawSummary();
  });
  main.addEventListener('click', (e) => {
    const submitBtn = e.target.closest('[data-submit]');
    if (submitBtn && !submitBtn.disabled) submit(submitBtn);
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
    drawMoment();
    drawYou();
    drawDays();
  });
  account.onChange(() => {
    if (!$('#b-you')) return;
    drawYou();
    drawSummary();
  });
  account.refresh();
}
