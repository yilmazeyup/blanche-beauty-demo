// Cadeaubon: pick an amount (one of the studio's or one of your own), for whom and a message; pick it up in the studio
// (pay there) or have it sent (the studio sends a payment request first). While the studio's Mollie account works (club.js
// offerNow, 26 Dec 2026) she can pay online at once instead: the code is then hers by e-mail right away. The order goes to
// Huidly, where the studio's own admin sees it. The button says what it is, "Bestellen met betaalverplichting" or "Nu
// betalen · € 50" (art. 6:230v lid 3 BW), with the validity and the right of withdrawal under it (the terms page,
// #herroepen).
import { account } from '../account.js';
import { api } from '../api.js';
import { offerNow, payChoice, toCheckout } from '../club.js';
import { $, L, S, data, esc, link, money, onUpdate, params } from '../core.js';
import { brand } from '../shell.js';
import { errorText, signIn } from '../signin.js';

const fallback = [25, 50, 75, 100].map((n) => ({ id: `cadeaubon-${n}`, price: n, value: n }));
let cards = fallback;
/** An amount of the client's own, in whole euros (Huidly's gift-cards says the range; Hawin, 2 Dec 2026). */
let custom = { min: 10, max: 150 };
const order = { card: null, own: '', qty: 1, to: '', message: '', method: 'pickup', pay: 'online' };
/** Whether the studio takes payments online now ({ online, trial }), and whether she chose to. */
let offer = null;
const online = () => Boolean(offer?.online) && order.pay === 'online';
const ownAmount = () => {
  const n = Number(order.own);
  return order.own !== '' && Number.isInteger(n) && n >= custom.min && n <= custom.max ? n : null;
};
/** The chosen card; for an amount of her own, null until it is a whole amount within the range. */
const card = () => {
  if (order.card !== 'own') return cards.find((c) => c.id === order.card) ?? cards[1] ?? cards[0];
  const n = ownAmount();
  return n ? { id: `cadeaubon-${n}`, price: n, value: n } : null;
};
const range = () => S('giftOwnRange', { min: money(custom.min), max: money(custom.max) });
const fee = () => (order.method === 'post' ? (data.catalog.delivery?.fee ?? 0) : 0);
const nameOf = (c) => (c.name ? L(c.name) : S('giftName', { a: money(c.price) }));

function page() {
  return `
    <section class="page-head compact">
      <p class="eyebrow">${S('navGift')}</p>
      <h1 class="display">${S('giftPageTitle')}</h1>
      <p class="lede">${S('giftPageText')}</p>
    </section>
    <div class="booking gift-flow">
      <div class="booking-steps">
        <section class="step"><h2><span>1</span>${S('giftAmount')}</h2><div class="choices row wrap" id="g-cards"></div>
          <label class="field own-amount" id="g-own" hidden><span>${S('giftOwnLabel')} <small>${range()}</small></span>
            <span class="euro-field"><span aria-hidden="true">€</span><input id="g-own-input" inputmode="numeric" autocomplete="off" maxlength="4" value="${esc(order.own)}" /></span></label>
          <label class="field qty"><span>${S('giftQty')}</span><select id="g-qty">${[1, 2, 3, 4, 5].map((n) => `<option${n === order.qty ? ' selected' : ''}>${n}</option>`).join('')}</select></label></section>
        <section class="step"><h2><span>2</span>${S('giftFor')}</h2>
          <label class="field"><span>${S('giftTo')} <small>${S('optional')}</small></span><input id="g-to" maxlength="60" value="${esc(order.to)}" /></label>
          <label class="field"><span>${S('giftMessage')} <small>${S('optional')}</small></span><textarea id="g-message" rows="3" maxlength="300">${esc(order.message)}</textarea></label></section>
        <section class="step"><h2><span>3</span>${S('giftHow')}</h2><div class="choices" id="g-where"></div>
          <form class="address" id="g-address" hidden>
            <label class="field"><span>${S('name')}</span><input name="name" autocomplete="name" /></label>
            <label class="field"><span>${S('street')}</span><input name="street" autocomplete="street-address" /></label>
            <div class="two"><label class="field"><span>${S('postcode')}</span><input name="postcode" autocomplete="postal-code" /></label>
            <label class="field"><span>${S('city')}</span><input name="city" autocomplete="address-level2" /></label></div>
            <label class="field"><span>${S('country')}</span><select name="country"><option value="NL">Nederland</option><option value="BE">België</option></select></label>
          </form>
          <div id="g-pay"></div></section>
        <section class="step"><h2><span>4</span>${S('stepYou')}</h2><div id="g-you"></div></section>
      </div>
      <aside class="booking-summary" id="g-summary" aria-live="polite"></aside>
    </div>`;
}

function drawCards() {
  const chosen = order.card === 'own' ? 'own' : card()?.id;
  $('#g-cards').innerHTML = [
    ...cards.map((c) => `<label class="choice amount-choice"><input type="radio" name="card" value="${c.id}"${c.id === chosen ? ' checked' : ''} /><span><b>${money(c.price)}</b></span></label>`),
    custom ? `<label class="choice amount-choice"><input type="radio" name="card" value="own"${chosen === 'own' ? ' checked' : ''} /><span><b>${S('giftOwn')}</b></span></label>` : '',
  ].join('');
  $('#g-own').hidden = chosen !== 'own';
}

function drawWhere() {
  const nijmegen = data.catalog.locations.find((l) => l.id === 'nijmegen');
  // How she pays is with the place, unless she can choose it (below).
  const how = (key) => (offer?.online ? '' : ` · ${S(key)}`);
  $('#g-where').innerHTML = `
    <label class="choice"><input type="radio" name="where" value="pickup"${order.method === 'pickup' ? ' checked' : ''} /><span><b>${S('pickupStudio')}</b><small>${esc(nijmegen?.address ?? '')}${how('payInStudio')}</small></span></label>
    ${data.catalog.delivery ? `<label class="choice"><input type="radio" name="where" value="post"${order.method === 'post' ? ' checked' : ''} /><span><b>${S('sendHome')}</b><small>${money(data.catalog.delivery.fee)}${how('payRequest')}</small></span></label>` : ''}`;
  $('#g-address').hidden = order.method !== 'post';
  drawPay();
}

/** Paying online or in the studio (by a payment request when it is posted), while the studio takes payments online. */
function drawPay() {
  const box = $('#g-pay');
  if (!box) return;
  box.innerHTML = offer?.online ? `${payChoice('pay', order.pay, S(order.method === 'post' ? 'payByRequest' : 'payAtPickupShort'))}${offer.trial ? `<p class="fine pay-trial">${S('payTrial')}</p>` : ''}` : '';
}

/** What Huidly says of paying online, asked again after she signs in or out. */
async function loadOffer() {
  offer = await offerNow();
  if (!$('#g-where')) return;
  drawWhere();
  drawSummary();
}

function drawYou() {
  const me = account.current();
  if (me) {
    $('#g-you').innerHTML = `<div class="you"><p><b>${esc(me.name ?? '')}</b><br />${esc(me.email ?? '')}</p><button type="button" class="link" data-signout>${S('notYou')}</button></div>`;
    const f = $('#g-address');
    if (!f.elements.name.value) f.elements.name.value = me.name ?? '';
  } else signIn($('#g-you'), { intro: S('signInToOrder') });
}

const addressOk = () => order.method !== 'post' || ['name', 'street', 'postcode', 'city'].every((k) => $('#g-address').elements[k].value.trim().length > 1);

function drawSummary() {
  const c = card();
  const total = c ? c.price * order.qty + fee() : null;
  const ready = c && account.current() && addressOk();
  $('#g-summary').innerHTML = `
    <div class="gift-card small" aria-hidden="true">${brand('on-dark')}<span class="gift-amount">${c ? money(c.value ?? c.price) : '€ …'}</span>${order.to ? `<span class="gift-to">${S('giftForName', { n: esc(order.to) })}</span>` : ''}</div>
    <div class="summary-body">
      <p class="eyebrow">${S('yourOrder')}</p>
      <h2 class="card-title">${c ? `${order.qty} × ${esc(nameOf(c))}` : S('giftOwn')}</h2>
      ${c ? '' : `<p class="fine">${range()}</p>`}
      ${order.message ? `<p class="fine">“${esc(order.message)}”</p>` : ''}
      <dl class="facts-list">
        <div><dt>${S('giftHow')}</dt><dd>${order.method === 'post' ? S('sendHome') : S('pickupStudio')}</dd></div>
        ${fee() ? `<div><dt>${S('shipping')}</dt><dd>${money(fee())}</dd></div>` : ''}
        <div><dt>${S('total')}</dt><dd><b>${total == null ? '—' : money(total)}</b></dd></div>
      </dl>
      <p class="form-error" id="g-error" role="alert" hidden></p>
      <button class="btn btn-cherry" type="button" data-submit ${ready ? '' : 'disabled'}>${online() ? (total == null ? S('payNow') : S('payNowFor', { p: money(total) })) : S('orderWithDuty')}</button>
      <p class="fine">${online() ? S(order.method === 'post' ? 'giftNotePost' : 'giftNotePickup') : order.method === 'post' ? S('payRequestLong') : S('payAtPickup')}</p>
      <p class="fine">${S('giftTermsLine', { t: `<a class="link" href="${link('voorwaarden/#herroepen')}">${S('termsWord')}</a>` })}</p>
    </div>`;
}

async function submit(btn) {
  btn.disabled = true;
  $('#g-error').hidden = true;
  const f = $('#g-address').elements;
  try {
    const placed = {
      items: [],
      giftCards: [{ id: card().id, qty: order.qty, ...(order.to ? { to: order.to } : {}), ...(order.message ? { message: order.message } : {}) }],
      delivery:
        order.method === 'post'
          ? { method: 'post', address: { name: f.name.value.trim(), street: f.street.value.trim(), postcode: f.postcode.value.trim(), city: f.city.value.trim(), country: f.country.value } }
          : { method: 'pickup', location: 'nijmegen' },
    };
    const res = await api.placeOrder(placed, online() ? 'online' : 'studio');
    if (res?.checkoutUrl) {
      toCheckout(res.checkoutUrl);
      return;
    }
    $('#main').innerHTML = `
      <section class="flow-done text-only"><div>
        <p class="eyebrow">${S('orderPlaced')}</p>
        <h1 class="display">${S('orderThanks')}</h1>
        <p class="lede">${res?.order?.payment?.status === 'paid' ? S('paidOrderText') : order.method === 'post' ? S('orderDonePost', { n: esc(res?.order?.number ?? '') }) : S('orderDoneText', { n: esc(res?.order?.number ?? '') })}</p>
        <div class="actions"><a class="btn btn-ink" href="${link('account/')}#bestellingen">${S('myBlanche')}</a><a class="btn btn-line" href="${link('')}">${S('backHome')}</a></div>
      </div></section>`;
    scrollTo({ top: 0 });
  } catch (e) {
    $('#g-error').textContent = errorText(e);
    $('#g-error').hidden = false;
    btn.disabled = false;
  }
}

export function start() {
  const main = $('#main');
  const asked = Number(params.get('bedrag'));
  const pick = () => {
    order.card = cards.find((c) => c.price === asked)?.id ?? null;
    if (!order.card && Number.isInteger(asked) && asked >= custom.min && asked <= custom.max) {
      order.card = 'own';
      order.own = String(asked);
    }
  };
  pick();
  main.addEventListener('change', (e) => {
    const { name, value, id } = e.target;
    if (name === 'card') {
      order.card = value;
      $('#g-own').hidden = value !== 'own';
      if (value === 'own') $('#g-own-input').focus();
    }
    if (id === 'g-qty') order.qty = Number(value);
    if (name === 'where') {
      order.method = value;
      $('#g-address').hidden = value !== 'post';
      drawPay();
    }
    if (name === 'pay') order.pay = value;
    drawSummary();
  });
  main.addEventListener('input', (e) => {
    if (e.target.id === 'g-own-input') {
      // Whole euros only: whatever else is typed falls away.
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
      order.own = e.target.value;
      drawSummary();
    }
    if (e.target.id === 'g-to') order.to = e.target.value.trim();
    if (e.target.id === 'g-message') order.message = e.target.value.trim();
    if (e.target.closest('#g-address') || e.target.id === 'g-to' || e.target.id === 'g-message') drawSummary();
  });
  main.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-submit]');
    if (btn && !btn.disabled) submit(btn);
    if (e.target.closest('[data-signout]')) account.signOut();
  });
  onUpdate(() => {
    main.innerHTML = page();
    drawCards();
    drawWhere();
    drawYou();
    drawSummary();
  });
  account.onChange(() => {
    if (!$('#g-you')) return;
    drawYou();
    drawSummary();
    loadOffer();
  });
  loadOffer();
  // Back from Mollie's page with the browser's own button: the button works again.
  addEventListener('pageshow', (e) => e.persisted && $('#g-summary') && drawSummary());
  api
    .giftCards()
    .then(({ giftCards, custom: own }) => {
      if (!giftCards?.length) return;
      cards = giftCards;
      custom = own === undefined ? custom : own;
      if (order.card !== 'own' && !cards.some((c) => c.id === order.card)) pick();
      if (order.card === 'own' && !custom) order.card = null;
      if ($('#g-cards')) {
        drawCards();
        drawSummary();
      }
    })
    .catch(() => {});
  account.refresh();
}
