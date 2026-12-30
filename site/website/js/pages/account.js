// Mijn Blanche: your appointments (booked at once since 3 Dec 2026; older requests as the studio confirmed them), what
// you wait for on the waiting list, your gift card orders and your details, with a nudge for a fresh set once your BIAB
// has grown out. Signed in through Huidly with an e-mail code. Since the go-live (20 Dec 2026), as far as Huidly has
// them: the codes of your gift cards with what is left on them, your Blanche Club (level, points, friend code, the
// café's stamp card and card number), your passes, and the Club item on each appointment. Since 26 Dec 2026 your
// subscription, at the top of the list: what is there to use, the next payment, what still has to be paid, every payment
// so far, stopping (one tap and a yes, as easy as taking it) and going on after all; and, for what was bought online,
// paying it here and the button to withdraw within 14 days ("Overeenkomst herroepen" and a second one to confirm, as
// art. 6:230o BW asks since June 2026).
import { account } from '../account.js';
import { api } from '../api.js';
import { everyOf, itemLine, longDate as fullDate, myClub, perOf, spaced, toCheckout } from '../club.js';
import { $, APP_OPEN, L, LOCALE, REFILL_MAILS, S, appLink, byId, cancelRule, colon, esc, img, link, locationOf, money, onUpdate, state } from '../core.js';
import { arrow } from '../shell.js';
import { errorText, signIn } from '../signin.js';

const PARTS = { morning: 'partMorning', afternoon: 'partAfternoon', evening: 'partEvening' };
const STATUS = { requested: 'stRequested', confirmed: 'stConfirmed', cancelled: 'stCancelled' };
const ORDER = { new: 'orNew', ready: 'orReady', shipped: 'orShipped', done: 'orDone', cancelled: 'stCancelled' };
let mine = { appointments: null, orders: null, waitlist: null, club: null, giftCards: null, error: null };
const EMPTY = { appointments: null, orders: null, waitlist: null, club: null, giftCards: null, error: null };
const longDate = (iso) => fullDate(iso);
/** What she is about to do and still has to confirm ('stop:<id>', 'withdraw-sub:<id>' …), and what to tell her after. */
const ui = { ask: '', said: '' };
/** What she can pay online here, as Huidly says (club.js offerNow comes with her card). */
const canPay = () => Boolean(mine.club?.offer?.online);
/** A collection that failed can also be paid here while nothing new can be. */
const canRepay = () => Boolean(mine.club?.offer?.repay);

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

/**
 * What she can do about an upcoming appointment: cancel it online while the studio's rule allows (Huidly's setting, free
 * until so many hours before), or else a line that says to call or message the studio, so no button ends in an error.
 */
function cancelOf(a) {
  const rule = cancelRule();
  const start = a.start ? Date.parse(a.start) : NaN;
  const late = a.status === 'confirmed' && Number.isFinite(start) && (!rule.allowed || start - Date.now() < rule.hours * 3600000);
  if (!late) return `<button type="button" class="link" data-cancel="${esc(a.id)}">${S('cancel')}</button>`;
  return `<p class="fine cancel-late">${rule.allowed ? S('cancelTooLate', { h: rule.hours }) : S('cancelByStudio')}</p>`;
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
          ${clubOn(a)}
          ${a.message ? `<p class="studio-says">${S('studioSays')}${colon()} ${esc(a.message)}</p>` : ''}</div>
        ${upcoming ? cancelOf(a) : ''}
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

/** The Club item on an appointment (a pass, a deal, a reward or a friend's code), as Huidly keeps it. */
function clubOn(a) {
  const c = (mine.club?.choices ?? []).find((x) => x.appointment === a.id && x.state !== 'void');
  if (!c) return '';
  return `<p class="fine club-on">${c.kind === 'sub' ? esc(S('subUse', { n: itemLine(c) })) : `Blanche Club${colon()} ${esc(itemLine(c))}`}</p>`;
}

/** Her gift cards (the cards of her own orders, once paid): the code to give in the studio, what is left, until when. */
function giftCards() {
  const list = mine.giftCards ?? [];
  if (!list.length) return '';
  return `<h2 class="title small" id="cadeaubonnen">${S('yourGiftCards')}</h2><ul class="list">${list
    .map(
      (g) => `<li class="item">
        <div><span class="status st-${g.status === 'active' ? 'confirmed' : 'cancelled'}">${S(`gcSt_${g.status}`)}</span>
          <h3 class="code">${esc(spaced(g.code))}</h3>
          <p>${S('gcBalance', { b: money(g.balance ?? 0), v: money(g.value ?? 0) })}${g.expires ? ` · ${S('gcUntil', { d: esc(longDate(g.expires)) })}` : ''}</p>
          ${g.to ? `<p class="fine">${S('giftForName', { n: esc(g.to) })}${g.orderNumber ? ` · ${esc(g.orderNumber)}` : ''}</p>` : g.orderNumber ? `<p class="fine">${esc(g.orderNumber)}</p>` : ''}</div>
      </li>`,
    )
    .join('')}</ul><p class="fine">${S('gcHow')}</p>`;
}

const button = (what, id, key, cls = 'link') => `<button type="button" class="${cls}" data-do="${what}" data-id="${esc(id)}">${S(key)}</button>`;
/**
 * Withdrawing: the button, and after it what happens and the button that confirms. `how`: the money goes back online;
 * `booked`: something is booked with it, which stays booked.
 */
function withdrawing(what, id, w, line, { how = true, booked = false } = {}) {
  if (!w) return '';
  const key = `withdraw-${what}:${id}`;
  if (ui.ask !== key) return `<button type="button" class="link quiet" data-ask="${esc(key)}">${S('withdraw')}</button>`;
  return `<div class="confirm-box" role="group" aria-label="${esc(S('withdraw'))}">
    <p>${line} ${booked ? `${S('withdrawBooked')} ` : ''}${S(how ? 'withdrawHow' : 'withdrawHowStudio', { d: esc(longDate(w.until)) })}</p>
    <div class="actions">${button(`withdraw-${what}`, id, 'withdrawYes', 'btn btn-ink btn-sm')}<button type="button" class="link" data-ask="">${S('notNow')}</button></div></div>`;
}

const SUB_STATUS = { ordered: 'requested', active: 'confirmed', stopped: 'requested', ended: 'cancelled', cancelled: 'cancelled' };
const namesOf = (ids) => ids.map((id) => L(byId[id]?.name) || id).join(' + ');

/** Her subscriptions: the ones that run (or wait for the first payment) with all there is to do; past ones in a line. */
function subs() {
  const list = (mine.club?.subs ?? []).filter((s) => s.status !== 'cancelled' || s.withdrawn);
  if (!list.length) return '';
  const live = list.filter((s) => ['ordered', 'active', 'stopped'].includes(s.status));
  return `<h2 class="title small" id="abonnement">${S(live.length > 1 ? 'yourSubsN' : 'yourSubs')}</h2><ul class="list">${list.map(subItem).join('')}</ul>`;
}

function subItem(s) {
  const online = s.pay === 'online';
  const payable = online && (s.status === 'ordered' ? canPay() : Boolean(s.toPay) && canRepay());
  const runs = s.status === 'active' || s.status === 'stopped';
  const lines = [];
  if (s.status === 'ordered') lines.push(S(online ? 'subFirstOnline' : 'subFirstStudio', { p: money(s.price) }));
  if (s.toPay) lines.push(`<b>${S(payable ? 'subFailed' : 'subDueStudio', { p: money(s.toPay.amount) })}</b>`);
  // What she can still take, by the day it is good until; and what is booked.
  const free = new Map();
  for (const o of s.open) if (!o.unpaid && !o.appointment) free.set(o.until, [...(free.get(o.until) ?? []), o.treatment]);
  for (const [until, ids] of free) lines.push(S('subReady', { d: esc(longDate(until)), t: `<b>${esc(namesOf(ids))}</b>` }));
  const booked = s.open.filter((o) => o.appointment).map((o) => o.treatment);
  if (booked.length) lines.push(S('subBooked', { t: esc(namesOf(booked)) }));
  // Also after she stopped, while the shortest term she took it for still runs. Without the studio's payment account
  // nothing is collected any more: she pays it there.
  if (s.next) lines.push(S(online && mine.club?.offer?.repay !== false ? 'subNextOnline' : 'subNextStudio', { p: money(s.next.amount), d: esc(longDate(s.next.on)) }));
  if (s.status === 'stopped') lines.push(S('subRunsOut', { d: esc(longDate(s.endsOn)) }));

  const first = [...free.values()][0]?.[0];
  const asking = ui.ask === `stop:${s.id}`;
  const acts = [
    payable ? button('pay-sub', s.id, 'payNow', 'btn btn-cherry btn-sm') : '',
    first ? `<a class="btn ${s.toPay ? 'btn-line' : 'btn-ink'} btn-sm" href="${link(`afspraak/?behandeling=${encodeURIComponent(first)}`)}">${S('subBookWith')}</a>` : '',
    s.status === 'ordered' ? button('cancel-sub', s.id, 'cancel') : '',
    s.status === 'active' && !asking ? `<button type="button" class="link" data-ask="stop:${esc(s.id)}">${S('subStop')}</button>` : '',
    s.status === 'stopped' ? button('resume-sub', s.id, 'subResume') : '',
  ].join('');
  const paid = s.periods.filter((p) => s.status !== 'ordered' || p.status !== 'due');
  return `<li class="item sub-item">
    <div>
      <span class="status st-${SUB_STATUS[s.status]}">${S(`subSt_${s.withdrawn ? 'withdrawn' : s.status}`)}</span>
      <h3>${esc(L(s.name))}</h3>
      <p>${money(s.price)} ${esc(perOf(s.every))} · ${esc(s.number)}</p>
      ${lines.map((x) => `<p class="fine">${x}</p>`).join('')}
      ${acts ? `<div class="actions">${acts}</div>` : ''}
      ${asking ? `<div class="confirm-box" role="group" aria-label="${esc(S('subStop'))}"><p>${s.toPay && s.stopsOn < today() ? S('subStopNow', { p: money(s.toPay.amount) }) : S(s.next && s.next.on <= s.stopsOn ? 'subStopAskMin' : 'subStopAsk', { d: esc(longDate(s.stopsOn)), e: esc(everyOf(s.every)), p: money(s.price) })}</p><div class="actions">${button('stop-sub', s.id, 'subStopYes', 'btn btn-ink btn-sm')}<button type="button" class="link" data-ask="">${S('notNow')}</button></div></div>` : ''}
      ${paid.length ? `<details class="sub-paid"><summary>${S('subPayments')} (${paid.length})</summary><ul>${paid.map((p) => `<li><span>${esc(longDate(p.from))} – ${esc(longDate(p.until))}</span><span>${money(p.amount)} · ${S(`perSt_${p.status}`)}</span></li>`).join('')}</ul></details>` : ''}
      ${runs ? withdrawing('sub', s.id, s.withdraw, S('withdrawSub', { p: money(s.withdraw?.back ?? 0) }), { how: online, booked: booked.length > 0 }) : ''}
    </div>
  </li>`;
}

/** Her passes: ordered (paid online or in the studio, may still be cancelled here), active with what is left, used, expired. */
function passes() {
  const list = mine.club?.passes ?? [];
  if (!list.length) return '';
  return `<h2 class="title small" id="passen">${S('yourPasses')}</h2><ul class="list">${list
    .map((p) => {
      const facts =
        p.status === 'ordered'
          ? S(canPay() ? 'passToPay' : 'passOrderedOn', { d: esc(longDate(p.orderedAt)) })
          : p.status === 'active'
            ? `${S('passLeft', { n: Math.max(0, p.left - p.reserved), m: p.visits })}${p.validUntil ? ` · ${S('gcUntil', { d: esc(longDate(p.validUntil)) })}` : ''}`
            : '';
      return `<li class="item">
        <div><span class="status st-${p.status === 'active' || p.status === 'ordered' ? 'confirmed' : 'cancelled'}">${S(`passSt_${p.status}`)}</span>
          <h3>${esc(L(p.name))}</h3>
          <p>${esc(p.number ?? '')}${p.price ? ` · ${money(p.price)}` : ''}</p>
          ${facts ? `<p class="fine">${facts}</p>` : ''}
          ${p.status === 'ordered' && canPay() ? `<div class="actions">${button('pay-pass', p.id, 'payNow', 'btn btn-cherry btn-sm')}</div>` : ''}
          ${withdrawing('pass', p.id, p.withdraw, S('withdrawPass', { p: money(p.withdraw?.back ?? 0) }), { booked: p.reserved > 0 })}</div>
        ${p.status === 'ordered' ? `<button type="button" class="link" data-cancel-pass="${esc(p.id)}">${S('cancel')}</button>` : ''}
      </li>`;
    })
    .join('')}</ul>`;
}

/** Her Blanche Club, beside her details: level and points, her friend code to share, the café's card. */
function clubCard() {
  const c = mine.club;
  if (!c?.member) return '';
  const next = c.level?.next;
  const cafe = c.cafe;
  const need = cafe ? Math.max(1, cafe.card - 1) : 0;
  return `
    <section class="my-club" id="club">
      <p class="eyebrow">Blanche Club</p>
      <h2 class="title small">${esc(c.level?.name ?? '')}</h2>
      <p class="my-club-points"><b>${S('clubPoints', { n: c.points?.balance ?? 0 })}</b>${next ? ` · ${S('clubNext', { n: next.toGo, l: esc(next.name) })}` : ''}</p>
      <p class="fine">${S('clubHow')}</p>
      ${
        c.friends?.code
          ? `<div class="my-club-code"><span>${S('clubFriend')}</span><b>${esc(c.friends.code)}</b><button type="button" class="link" data-share-code="${esc(c.friends.code)}">${S('clubShare')}</button></div>
      <p class="fine">${S('clubFriendText', { off: money(c.friends.off ?? 10), p: c.friends.points ?? 100 })}</p>`
          : ''
      }
      ${cafe ? `<p class="fine">${S('clubCafe')}${colon()} ${S('stampOf', { n: cafe.ready ? need : cafe.stamps, m: need })}${cafe.ready ? ` · ${S('stampReady', { p: cafe.pct })}` : ''}${c.member.card ? ` · ${S('stampCardNo', { c: esc(spaced(c.member.card)) })}` : ''}</p>` : ''}
    </section>`;
}

/** How it stands with the money of a gift card order, once paying online is possible or was used. */
function paidLine(o) {
  const online = o.payment?.method === 'online';
  const off = o.status === 'cancelled';
  const said = {
    paid: online ? S(off ? 'payBackSoon' : 'payDoneOnline', { p: money(o.total ?? 0) }) : '',
    refunded: online ? S('payBackDone') : '',
    open: !off && o.status !== 'done' && (online || canPay()) ? S('payNotYet') : '',
  }[o.payment?.status];
  return said ? `<p class="fine">${said}</p>` : '';
}

function orders() {
  if (!mine.orders?.length) return `<p class="note">${S('noOrders')}</p><a class="link" href="${link('cadeaubon/')}">${S('giftCta')} ${arrow}</a>`;
  return `<ul class="list">${mine.orders
    .map((o) => {
      const open = o.payment?.status === 'open' && o.status !== 'cancelled' && o.status !== 'done';
      const paid = o.payment?.status === 'paid';
      return `<li class="item">
        <div><span class="status st-${o.status === 'cancelled' ? 'cancelled' : 'confirmed'}">${S(ORDER[o.status] ?? 'orNew')}</span>
          <h3>${esc(o.number ?? '')}</h3>
          <p>${(o.giftCards ?? []).map((g) => `${g.qty} × ${esc(L(g.name) || g.id)}`).join(', ')} · ${money(o.total ?? 0)}</p>
          ${paidLine(o)}
          ${open && canPay() ? `<div class="actions">${button('pay-order', o.id, 'payNow', 'btn btn-cherry btn-sm')}</div>` : ''}
          ${withdrawing('order', o.id, o.payment?.back ? { until: o.payment.back } : null, S('withdrawOrder', { p: money(o.total ?? 0) }))}</div>
        ${o.status === 'new' && !paid ? `<button type="button" class="link" data-cancel-order="${esc(o.id)}">${S('cancel')}</button>` : ''}
      </li>`;
    })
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
            <li>${S(REFILL_MAILS ? 'whyRefillMail' : 'whyRefill')}</li>
            <li>${S('whyGift')}</li>
            ${APP_OPEN ? `<li>${S('whyApp')}</li>` : ''}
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
        ${ui.said ? `<p class="note" id="a-said" role="status">${ui.said}</p>` : ''}
        ${subs()}
        <h2 class="title small">${S('yourAppointments')}</h2>
        ${appointments()}
        ${waiting()}
        <h2 class="title small" id="bestellingen">${S('yourOrders')}</h2>
        ${orders()}
        ${giftCards()}
        ${passes()}
      </div>
      <aside class="account-side">
        ${clubCard()}
        <form class="form" id="a-details">
          <h2 class="title small">${S('yourDetails')}</h2>
          <label class="field"><span>${S('name')}</span><input name="name" value="${esc(me.name ?? '')}" autocomplete="name" /></label>
          <label class="field"><span>${S('phone')}</span><input name="phone" type="tel" value="${esc(me.phone ?? '')}" autocomplete="tel" /></label>
          ${REFILL_MAILS && typeof me.refillReminders === 'boolean' ? `<label class="check-line"><input type="checkbox" name="refill"${me.refillReminders ? ' checked' : ''} /><span>${S('refillToggle')}</span></label>` : ''}
          <p class="form-error" role="alert" hidden></p>
          <button class="btn btn-ink btn-sm" type="submit">${S('save')}</button>
        </form>
        <div class="account-actions">
          <button type="button" class="link" data-signout>${S('signOut')}</button>
          <button type="button" class="link danger" data-delete>${S('deleteAccount')}</button>
        </div>
        ${APP_OPEN ? `<a class="app-nudge" href="${appLink('')}">${S('accountApp')} ${arrow}</a>` : ''}
      </aside>
    </section>`;
}

async function load({ to = location.hash.slice(1) } = {}) {
  draw();
  if (!account.current()) return;
  try {
    // The Club and the gift cards' codes only as far as Huidly has them: without an answer they are left out.
    const [a, o, w, c, g] = await Promise.all([
      api.appointments(),
      api.orders(),
      api.waitlist().catch(() => ({ waitlist: [] })),
      myClub(),
      api.myGiftCards().catch(() => null),
    ]);
    mine = { appointments: a.appointments ?? [], orders: o.orders ?? [], waitlist: w.waitlist ?? [], club: c, giftCards: g?.giftCards ?? null, error: null };
  } catch (e) {
    mine = { ...EMPTY, appointments: [], orders: [], waitlist: [], error: errorText(e) };
  }
  draw();
  if (to) document.getElementById(to)?.scrollIntoView();
}

/** What the buttons of a subscription, a pass or an order do. The ones that pay go to Stripe's page. */
const DO = {
  'pay-sub': (id) => api.paySub(id),
  'pay-pass': (id) => api.payPass(id),
  'pay-order': (id) => api.payOrder(id),
  'cancel-sub': (id) => (confirm(S('passCancelSure')) ? api.cancelSub(id) : null),
  'stop-sub': (id) => api.stopSub(id),
  'resume-sub': (id) => api.resumeSub(id),
  'withdraw-sub': (id) => api.withdrawSub(id),
  'withdraw-pass': (id) => api.withdrawPass(id),
  'withdraw-order': (id) => api.withdrawOrder(id),
};

async function act(btn) {
  const { do: what, id } = btn.dataset;
  // What goes back of an order is all of it (Huidly's answer names the amount for the others).
  const total = mine.orders?.find((o) => o.id === id)?.total ?? 0;
  btn.disabled = true;
  try {
    const res = await DO[what](id);
    if (res === null) {
      btn.disabled = false;
      return;
    }
    if (res?.checkoutUrl) {
      toCheckout(res.checkoutUrl);
      return;
    }
    ui.ask = '';
    ui.said = what.startsWith('withdraw-') ? S('withdrawDone', { p: money(res?.back ?? total) }) : '';
    await load({ to: ui.said ? 'a-said' : '' });
  } catch (err) {
    alert(errorText(err));
    btn.disabled = false;
  }
}

export function start() {
  const main = $('#main');
  main.addEventListener('click', async (e) => {
    const doing = e.target.closest('[data-do]');
    if (doing && !doing.disabled) act(doing);
    const asked = e.target.closest('[data-ask]');
    if (asked) {
      ui.ask = asked.dataset.ask;
      ui.said = '';
      draw();
      $('.confirm-box')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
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
    const cp = e.target.closest('[data-cancel-pass]');
    if (cp && confirm(S('passCancelSure'))) {
      cp.disabled = true;
      await api.cancelPass(cp.dataset.cancelPass).catch((err) => alert(errorText(err)));
      load();
    }
    // Her friend code: shared where the device can, else copied; with a link that opens the booking with it.
    const share = e.target.closest('[data-share-code]');
    if (share) {
      const code = share.dataset.shareCode;
      const url = `${link('afspraak/')}?code=${encodeURIComponent(code)}`;
      const text = S('clubShareText', { c: code, off: money(mine.club?.friends?.off ?? 10) });
      try {
        if (navigator.share) await navigator.share({ text, url });
        else {
          await navigator.clipboard.writeText(`${text} ${url}`);
          share.textContent = S('copied');
        }
      } catch {
        // Closed the share sheet, or no clipboard: nothing to do.
      }
    }
    if (e.target.closest('[data-signout]')) await account.signOut();
    if (e.target.closest('[data-delete]') && confirm([S('deleteSure'), (mine.club?.subs ?? []).some((s) => s.status === 'active' || s.status === 'stopped') ? S('deleteSubs') : ''].filter(Boolean).join(' '))) await account.remove().catch((err) => alert(errorText(err)));
  });
  main.addEventListener('submit', async (e) => {
    if (e.target.id !== 'a-details') return;
    e.preventDefault();
    const f = e.target;
    const err = f.querySelector('.form-error');
    err.hidden = true;
    try {
      const res = await api.updateMe({ name: f.name.value.trim(), phone: f.phone.value.trim(), locale: state.lang, ...(f.refill ? { refillReminders: f.refill.checked } : {}) });
      account.update(res?.me ?? { name: f.name.value.trim(), phone: f.phone.value.trim() });
    } catch (ex) {
      err.textContent = errorText(ex);
      err.hidden = false;
    }
  });
  account.onChange(() => {
    if (!account.current()) mine = { ...EMPTY };
    draw();
  });
  onUpdate(draw);
  account.refresh().then(() => load());
  // Back from Stripe's page with the browser's own button: as it stands now.
  addEventListener('pageshow', (e) => e.persisted && load({ to: '' }));
}
