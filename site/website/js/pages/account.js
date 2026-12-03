// Mijn Blanche: your appointments (booked at once since 3 Dec 2026; older requests as the studio confirmed them), what
// you wait for on the waiting list, your gift card orders and your details, with a nudge for a fresh set once your BIAB
// has grown out. Signed in through Huidly with an e-mail code.
import { account } from '../account.js';
import { api } from '../api.js';
import { $, L, LOCALE, S, appLink, byId, colon, esc, img, link, locationOf, money, onUpdate, state } from '../core.js';
import { arrow } from '../shell.js';
import { errorText, signIn } from '../signin.js';

const PARTS = { morning: 'partMorning', afternoon: 'partAfternoon', evening: 'partEvening' };
const STATUS = { requested: 'stRequested', confirmed: 'stConfirmed', cancelled: 'stCancelled' };
const ORDER = { new: 'orNew', ready: 'orReady', shipped: 'orShipped', done: 'orDone', cancelled: 'stCancelled' };
let mine = { appointments: null, orders: null, waitlist: null, error: null };

const today = () => new Date().toISOString().slice(0, 10);
/** Appointment times are the studio's clock in Nijmegen, as in the app, wherever the visitor is. */
const ZONE = 'Europe/Amsterdam';
const when = (a) => {
  const f = (o) => new Intl.DateTimeFormat(LOCALE[state.lang], o);
  if (a.status === 'confirmed' && a.start) return `${f({ weekday: 'long', day: 'numeric', month: 'long', timeZone: ZONE }).format(new Date(a.start))}, ${f({ hour: '2-digit', minute: '2-digit', timeZone: ZONE }).format(new Date(a.start))}`;
  return `${f({ weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${a.date}T12:00`))}, ${S(PARTS[a.part] ?? 'partAfternoon').toLowerCase()}`;
};

/** A fresh set when the last confirmed BIAB is a week from its refill day, or past it. */
function refill() {
  const done = (mine.appointments ?? [])
    .filter((a) => a.status === 'confirmed' && a.date < today() && byId[a.treatment]?.refillDays)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!done) return '';
  const t = byId[done.treatment];
  const days = Math.floor((Date.now() - new Date(`${done.date}T12:00`).getTime()) / 86400000);
  if (days < t.refillDays - 7) return '';
  const booked = (mine.appointments ?? []).some((a) => a.status !== 'cancelled' && a.date >= today() && byId[a.treatment]?.category === 'nails');
  if (booked) return '';
  return `<section class="refill" data-reveal><span class="sticker sticker-cherry">Refill</span><h2 class="title">${S('refillTitle')}</h2><p class="lede">${S('refillText', { t: esc(L(t.name)), d: days })}</p><a class="btn btn-cherry" href="${link(`afspraak/?behandeling=${t.id}`)}">${S('bookFresh')}</a></section>`;
}

function appointments() {
  if (mine.error) return `<p class="note">${esc(mine.error)}</p>`;
  if (!mine.appointments) return `<p class="fine">${S('loading')}</p>`;
  if (!mine.appointments.length) return `<p class="note">${S('noAppointments')}</p><a class="btn btn-ink btn-sm" href="${link('afspraak/')}">${S('bookNow')}</a>`;
  return `<ul class="list">${mine.appointments
    .map((a) => {
      const upcoming = a.status !== 'cancelled' && a.date >= today();
      return `<li class="item">
        <div><span class="status st-${a.status}">${S(STATUS[a.status])}</span>
          <h3>${esc(L(a.treatmentName) || L(byId[a.treatment]?.name))}</h3>
          <p>${esc(when(a))} · ${esc(locationOf(a.location)?.city ?? a.location)}</p>
          ${a.note ? `<p class="fine">${esc(a.note)}</p>` : ''}
          ${a.message ? `<p class="studio-says">${S('studioSays')}${colon()} ${esc(a.message)}</p>` : ''}</div>
        ${upcoming ? `<button type="button" class="link" data-cancel="${esc(a.id)}">${S('cancel')}</button>` : ''}
      </li>`;
    })
    .join('')}</ul>`;
}

/** What she waits for: a day or weekdays, the parts of the day, and a time the studio offered her by mail. */
function waiting() {
  if (!mine.waitlist?.length) return '';
  const lang = LOCALE[state.lang];
  const weekday = new Intl.DateTimeFormat(lang, { weekday: 'long' });
  const and = new Intl.ListFormat(lang, { type: 'conjunction' });
  const or = new Intl.ListFormat(lang, { type: 'disjunction' });
  const longDay = (day) => new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day}T12:00`));
  return `<h2 class="title small">${S('waitMine')}</h2><ul class="list">${mine.waitlist
    .map((w) => {
      const parts = or.format(w.parts.map((p) => S(PARTS[p]).toLowerCase()));
      // 4 January 2026 is a Sunday: weekday 0.
      const days = and.format(w.days.map((d) => weekday.format(new Date(2026, 0, 4 + d, 12))));
      const wish = w.kind === 'day' && w.date ? `${longDay(w.date)} · ${parts}` : `${S('waitEvery', { d: days })} · ${parts}`;
      const offered = w.offer?.start
        ? `<p class="studio-says">${S('waitOffered', { w: esc(S('atTime', { d: longDay(w.offer.start.slice(0, 10)), t: w.offer.start.slice(11, 16) })) })} <a class="link" href="${link(`afspraak/?${new URLSearchParams({ behandeling: w.treatment, locatie: w.location, datum: w.offer.start.slice(0, 10), tijd: w.offer.start.slice(11, 16) })}`)}">${S('bookShort')}</a></p>`
        : '';
      return `<li class="item">
        <div><span class="status st-requested">${S('waitTitle')}</span>
          <h3>${esc(L(w.treatmentName) || L(byId[w.treatment]?.name))}</h3>
          <p>${esc(wish)}</p>${offered}</div>
        <button type="button" class="link" data-leave="${esc(w.id)}">${S('waitLeave')}</button>
      </li>`;
    })
    .join('')}</ul>`;
}

function orders() {
  if (!mine.orders?.length) return `<p class="note">${S('noOrders')}</p><a class="link" href="${link('cadeaubon/')}">${S('giftCta')} ${arrow}</a>`;
  return `<ul class="list">${mine.orders
    .map(
      (o) => `<li class="item">
        <div><span class="status st-${o.status === 'cancelled' ? 'cancelled' : 'confirmed'}">${S(ORDER[o.status] ?? 'orNew')}</span>
          <h3>${esc(o.number ?? '')}</h3>
          <p>${(o.giftCards ?? []).map((g) => `${g.qty} × ${esc(L(g.name) || g.id)}`).join(', ')} · ${money(o.total ?? 0)}</p></div>
        ${o.status === 'new' ? `<button type="button" class="link" data-cancel-order="${esc(o.id)}">${S('cancel')}</button>` : ''}
      </li>`,
    )
    .join('')}</ul>`;
}

function draw() {
  const main = $('#main');
  const me = account.current();
  if (!me) {
    main.innerHTML = `
      <section class="page-head compact"><p class="eyebrow">${S('myBlanche')}</p><h1 class="display">${S('accountTitle')}</h1><p class="lede">${S('accountText')}</p></section>
      <section class="band signin-band">
        <div class="signin-box" id="a-signin"></div>
        <div class="signin-why">
          <img src="${img('nails-peony')}" alt="" loading="lazy" />
          <ul class="ticks">
            <li>${S('whyRequests')}</li>
            <li>${S('whyRefill')}</li>
            <li>${S('whyGift')}</li>
            <li>${S('whyApp')}</li>
          </ul>
        </div>
      </section>`;
    signIn($('#a-signin'), { onDone: () => load() });
    return;
  }
  main.innerHTML = `
    <section class="page-head compact">
      <p class="eyebrow">${S('myBlanche')}</p>
      <h1 class="display">${S('hello', { n: esc(me.name?.split(' ')[0] ?? '') })}</h1>
      <p class="lede">${esc(me.email ?? '')}</p>
    </section>
    ${refill()}
    <section class="band account-band">
      <div class="account-col">
        <h2 class="title small">${S('yourAppointments')}</h2>
        ${appointments()}
        ${waiting()}
        <h2 class="title small" id="bestellingen">${S('yourOrders')}</h2>
        ${orders()}
      </div>
      <aside class="account-side">
        <form class="form" id="a-details">
          <h2 class="title small">${S('yourDetails')}</h2>
          <label class="field"><span>${S('name')}</span><input name="name" value="${esc(me.name ?? '')}" autocomplete="name" /></label>
          <label class="field"><span>${S('phone')}</span><input name="phone" type="tel" value="${esc(me.phone ?? '')}" autocomplete="tel" /></label>
          <p class="form-error" role="alert" hidden></p>
          <button class="btn btn-ink btn-sm" type="submit">${S('save')}</button>
        </form>
        <div class="account-actions">
          <button type="button" class="link" data-signout>${S('signOut')}</button>
          <button type="button" class="link danger" data-delete>${S('deleteAccount')}</button>
        </div>
        <a class="app-nudge" href="${appLink('')}">${S('accountApp')} ${arrow}</a>
      </aside>
    </section>`;
}

async function load() {
  draw();
  if (!account.current()) return;
  try {
    const [a, o, w] = await Promise.all([api.appointments(), api.orders(), api.waitlist().catch(() => ({ waitlist: [] }))]);
    mine = { appointments: a.appointments ?? [], orders: o.orders ?? [], waitlist: w.waitlist ?? [], error: null };
  } catch (e) {
    mine = { appointments: [], orders: [], waitlist: [], error: errorText(e) };
  }
  draw();
}

export function start() {
  const main = $('#main');
  main.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-cancel]');
    if (c && confirm(S('cancelSure'))) {
      c.disabled = true;
      await api.cancelAppointment(c.dataset.cancel).catch((err) => alert(errorText(err)));
      load();
    }
    const lv = e.target.closest('[data-leave]');
    if (lv) {
      lv.disabled = true;
      await api.leaveWaitlist(lv.dataset.leave).catch((err) => alert(errorText(err)));
      load();
    }
    const co = e.target.closest('[data-cancel-order]');
    if (co && confirm(S('cancelOrderSure'))) {
      co.disabled = true;
      await api.cancelOrder(co.dataset.cancelOrder).catch((err) => alert(errorText(err)));
      load();
    }
    if (e.target.closest('[data-signout]')) await account.signOut();
    if (e.target.closest('[data-delete]') && confirm(S('deleteSure'))) await account.remove().catch((err) => alert(errorText(err)));
  });
  main.addEventListener('submit', async (e) => {
    if (e.target.id !== 'a-details') return;
    e.preventDefault();
    const f = e.target;
    const err = f.querySelector('.form-error');
    err.hidden = true;
    try {
      const res = await api.updateMe({ name: f.name.value.trim(), phone: f.phone.value.trim(), locale: state.lang });
      account.update(res?.me ?? { name: f.name.value.trim(), phone: f.phone.value.trim() });
    } catch (ex) {
      err.textContent = errorText(ex);
      err.hidden = false;
    }
  });
  account.onChange(() => {
    if (!account.current()) mine = { appointments: null, orders: null, waitlist: null, error: null };
    draw();
  });
  onUpdate(draw);
  account.refresh().then(load);
}
