// Afspraak maken, as on Blanche's Salonized page (3 Dec 2026): treatment, nail art, colour, length and shape, then a day,
// a part of the day and a free time, booked at once. The free times come from Huidly's /availability (the treatment and
// the extras together); the booking goes to Huidly and is confirmed right away, with an e-mail. A full day, or no time
// that fits, leads to the waiting list: for that day, or for chosen weekdays and parts of the day; the studio mails
// when a spot comes free. What the studio needs to know beyond the treatment (extras, colour, length, shape, look,
// moment) goes into the booking's note, in Dutch, the studio's language.
import { account } from '../account.js';
import { api } from '../api.js';
import { $, L, LOCALE, S, addOnsOf, byId, categoryName, colon, data, esc, link, locationOf, money, onUpdate, params, photoOf, state, treatments } from '../core.js';
import { errorText, signIn } from '../signin.js';

const DAYS = 28;
const PARTS = { morning: 'partMorning', afternoon: 'partAfternoon', evening: 'partEvening' };
const look = data.content.looks.find((l) => l.id === params.get('look')) ?? null;
/** Nail length and shape, the same ids as the app (packages/shared/src/nails.ts) and the live try-on (?vorm=). */
const LENGTHS = ['short', 'medium', 'long'];
const SHAPES = ['square', 'squoval', 'round', 'oval', 'almond', 'coffin', 'stiletto'];
/** In Dutch for the studio's note. */
const LENGTH_NL = { short: 'kort', medium: 'middel', long: 'lang' };
const SHAPE_NL = { square: 'square', squoval: 'squoval', round: 'rond', oval: 'ovaal', almond: 'amandel', coffin: 'ballerina', stiletto: 'stiletto' };
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const choice = {
  treatment: byId[params.get('behandeling')] ? params.get('behandeling') : (byId[look?.service] ? look.service : 'biab-nude'),
  location: params.get('locatie'),
  // From the waiting list's mail (?datum=…&tijd=…): that day and time, when they are still free.
  date: ISO_DAY.test(params.get('datum') ?? '') ? params.get('datum') : null,
  part: null,
  time: /^\d{2}:\d{2}$/.test(params.get('tijd') ?? '') ? params.get('tijd') : null,
  extras: new Set([...(look?.addOns ?? []), ...String(params.get('extra') ?? '').split(',').filter(Boolean)]),
  length: LENGTHS.includes(params.get('lengte')) ? params.get('lengte') : (look?.length ?? null),
  shape: SHAPES.includes(params.get('vorm')) ? params.get('vorm') : (look?.shape ?? null),
  moment: '',
  shade: data.content.polish.find((p) => p.id === (params.get('kleur') ?? look?.shade)) ?? null,
};
/** The waiting list: open under the times (or by itself on a full day), for that day or for chosen weekdays. */
const wait = { open: false, kind: 'day', days: new Set(), parts: new Set(['morning', 'afternoon', 'evening']), done: false, busy: false };

const t = () => byId[choice.treatment];
const nails = () => t().category === 'nails';
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const extrasOf = () => addOnsOf(t()).filter((a) => choice.extras.has(a.id));
const minutes = () => t().minutes + extrasOf().reduce((n, a) => n + a.minutes, 0);
const price = () => t().priceFrom + extrasOf().reduce((n, a) => n + a.price, 0);
const longDay = (day) => new Intl.DateTimeFormat(LOCALE[state.lang], { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day}T12:00`));

/** The place follows the treatment: where it is given, and the only place when there is one. */
function fixPlace() {
  const at = t().locations;
  if (!at.includes(choice.location)) choice.location = at.length === 1 ? at[0] : null;
  for (const id of [...choice.extras]) if (!t().addOns?.includes(id)) choice.extras.delete(id);
  if (!nails()) {
    choice.shade = null;
    choice.length = null;
    choice.shape = null;
  }
}
fixPlace();

/**
 * The days from Huidly: per day the parts with their free times, the days that are full, and how long the visit takes.
 * Asked again when the treatment, the place or the extras change. Null when Huidly cannot be reached: then nothing can
 * be booked online, and the page says so with the studio's phone number.
 */
const cache = new Map();
async function availability() {
  const extras = [...choice.extras].sort().join(',');
  const key = `${choice.treatment}|${choice.location}|${extras}`;
  if (cache.has(key)) return cache.get(key);
  const from = new Date();
  const to = new Date(from);
  to.setDate(from.getDate() + DAYS - 1);
  let open = null;
  try {
    const a = await api.availability({ treatment: choice.treatment, location: choice.location, from: iso(from), to: iso(to), extras, times: 1 });
    open = { days: new Map(a.days.map((d) => [d.date, d])), full: new Set(a.full ?? []), minutes: a.minutes ?? null };
  } catch {
    open = null;
  }
  cache.set(key, open);
  return open;
}
const keyNow = () => `${choice.treatment}|${choice.location}|${[...choice.extras].sort().join(',')}`;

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
          <div id="b-nails"></div>
        </section>
        ${onePlace() ? '' : `<section class="step"><h2><span>${step()}</span>${S('stepPlace')}</h2><div class="choices" id="b-places"></div></section>`}
        <section class="step" id="b-when">
          <h2><span>${step()}</span>${S('stepDay')}</h2>
          <div class="days" id="b-days"></div>
          <div id="b-slot"></div>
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
  $('#b-shade').innerHTML = !nails()
    ? ''
    : s
      ? `<div class="shade-chip"><i style="background:${esc(s.hex)}"></i><span>${S('colour')}${colon()} <b>${esc(s.name)}</b></span><a class="link" href="${link(`kleurstudio/?kleur=${s.id}&terug=afspraak&behandeling=${choice.treatment}`)}">${S('otherColour')}</a><button type="button" class="link" data-clear-shade>${S('remove')}</button></div>`
      : `<a class="link" href="${link(`kleurstudio/?terug=afspraak&behandeling=${choice.treatment}`)}">${S('pickColour')}</a>`;
  drawNails();
}

/** Length and shape, for nails only. Tapping the chosen one again leaves it open: the stylist helps decide. */
function drawNails() {
  const box = $('#b-nails');
  if (!nails()) {
    box.innerHTML = '';
    return;
  }
  const chips = (name, ids, chosen, label) =>
    ids
      .map(
        (id) =>
          `<label class="choice small"><input type="radio" name="${name}" value="${id}"${id === chosen ? ' checked' : ''} /><span><b>${esc(S(`${label}${id}`))}</b></span></label>`,
      )
      .join('');
  box.innerHTML = `
    <div class="nail-pick">
      <p class="field-label">${S('nailsAsk')} <small>${S('optional')}</small></p>
      <fieldset class="nail-row"><legend>${S('lengthLabel')}</legend><div class="choices row wrap">${chips('length', LENGTHS, choice.length, 'length_')}</div></fieldset>
      <fieldset class="nail-row"><legend>${S('liveShape')}</legend><div class="choices row wrap">${chips('shape', SHAPES, choice.shape, 'shape_')}</div></fieldset>
      <p class="fine">${S('nailsAskHint')}</p>
    </div>`;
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

function drawYou() {
  const me = account.current();
  const you = $('#b-you');
  if (me) {
    // Her mobile number for the reminder by text message (Huidly's job "sms"), asked once when her account has none.
    const ask = me.phone ? '' : `<label class="field you-phone"><span>${S('phoneForSms')} <small>${S('optional')}</small></span><input id="b-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="06 12345678" /></label>`;
    you.innerHTML = `<div class="you"><p><b>${esc(me.name ?? '')}</b><br />${esc(me.email ?? '')}${me.phone ? ` · ${esc(me.phone)}` : ''}</p><button type="button" class="link" data-signout>${S('notYou')}</button></div>${ask}`;
  } else signIn(you, { intro: S('signInToBook') });
}

function drawSummary() {
  const x = t();
  const l = locationOf(choice.location);
  const when = choice.date && choice.time ? S('atTime', { d: longDay(choice.date), t: choice.time }) : choice.date ? longDay(choice.date) : null;
  const ready = x && l && choice.date && choice.part && choice.time && account.current();
  const extras = extrasOf();
  const from = extras.some((a) => a.from);
  const nailBits = [choice.length && S(`length_${choice.length}`), choice.shape && S(`shape_${choice.shape}`)].filter(Boolean);
  $('#b-summary').innerHTML = `
    <figure><img src="${photoOf(x)}" alt="" /></figure>
    <div class="summary-body">
      <p class="eyebrow">${S('yourRequest')} · ${esc(categoryName(x.category))}</p>
      <h2 class="card-title">${esc(L(x.name))}</h2>
      ${extras.length ? `<p class="fine">+ ${extras.map((a) => esc(L(a.name))).join(', ')}</p>` : ''}
      ${choice.shade ? `<p class="shade-line"><i style="background:${esc(choice.shade.hex)}"></i>${esc(choice.shade.name)}</p>` : ''}
      ${nailBits.length ? `<p class="fine nail-line">${esc(nailBits.join(' · '))}</p>` : ''}
      <dl class="facts-list">
        ${onePlace() ? '' : `<div><dt>${S('stepPlace')}</dt><dd>${l ? esc(l.city) : '—'}</dd></div>`}
        <div class="wide"><dt>${S('stepDay')}</dt><dd>${when ? esc(when) : '—'}</dd></div>
        <div><dt>${S('duration')}</dt><dd>${S('minutes', { m: minutes() })}</dd></div>
        <div><dt>${S('price')}</dt><dd>${from ? `${S('from')} ` : ''}${money(price())}</dd></div>
      </dl>
      <p class="form-error" id="b-error" role="alert" hidden></p>
      <button class="btn btn-cherry" type="button" data-submit ${ready ? '' : 'disabled'}>${S('requestBooking')}</button>
      <p class="fine">${ready ? S('confirmLater') : S('fillAll')}</p>
      <p class="fine">${S('policy')}</p>
    </div>`;
}

/** What the studio reads with the booking, in Dutch. */
function noteFor() {
  const lines = [];
  const extras = extrasOf();
  if (extras.length) lines.push(`Extra’s: ${extras.map((a) => a.name.nl).join(', ')}`);
  if (choice.shade) lines.push(`Kleur: ${choice.shade.name}`);
  if (choice.length) lines.push(`Lengte: ${LENGTH_NL[choice.length]}`);
  if (choice.shape) lines.push(`Vorm: ${SHAPE_NL[choice.shape]}`);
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
    const phone = $('#b-phone')?.value.trim();
    if (phone && !account.current()?.phone) {
      const saved = await api.updateMe({ phone });
      account.update(saved?.me ?? { phone });
    }
    const note = noteFor();
    const { appointment } = await api.requestAppointment({
      treatment: choice.treatment,
      location: choice.location,
      date: choice.date,
      part: choice.part,
      start: choice.time,
      extras: [...choice.extras],
      ...(note ? { note } : {}),
    });
    done(appointment);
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

function done(appointment) {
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
        <div class="actions"><a class="btn btn-ink" href="${link('account/')}">${S('myBlanche')}</a><a class="btn btn-line" href="${link('')}">${S('backHome')}</a></div>
      </div>
    </section>`;
  scrollTo({ top: 0 });
}

/** A new day, treatment or set of extras: the times are asked again, the waiting list starts over. */
function resetWait() {
  wait.done = false;
  wait.open = false;
  wait.kind = 'day';
  wait.days.clear();
}

export function start() {
  const main = $('#main');
  main.addEventListener('change', (e) => {
    const { name, value, checked, id } = e.target;
    if (id === 'b-treat') {
      choice.treatment = value;
      fixPlace();
      choice.time = null;
      resetWait();
      drawTreatment();
      drawPlaces();
      drawDays();
    }
    if (name === 'extra') {
      if (checked) choice.extras.add(value);
      else choice.extras.delete(value);
      // The extras make the visit longer: other times may fit.
      choice.time = null;
      drawDays();
    }
    if (name === 'length') choice.length = value;
    if (name === 'shape') choice.shape = value;
    if (name === 'location') {
      choice.location = value;
      choice.time = null;
      resetWait();
      drawDays();
    }
    if (name === 'date') {
      choice.date = value;
      choice.part = null;
      choice.time = null;
      resetWait();
      drawDays();
    }
    if (name === 'part') {
      choice.part = value;
      choice.time = null;
      const open = cache.get(keyNow());
      if (open) drawSlot(open);
    }
    if (name === 'time') choice.time = value;
    if (name === 'moment') choice.moment = value;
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
    drawMoment();
    drawYou();
    drawDays();
  });
  account.onChange(() => {
    if (!$('#b-you')) return;
    drawYou();
    drawWait();
    drawSummary();
  });
  account.refresh();
}
