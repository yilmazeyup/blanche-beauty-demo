// The Blanche Club on the website, as Huidly keeps it (stream H2, 20 Dec 2026; docs/customer-api.md "Club"): every
// signed-in client is a member, with a card number and a friend code. Points come from visits paid in the studio;
// passes are ordered online and paid online or in the studio; Blanche Café has a stamp card the bar stamps on her card
// number or name; deals are the studio's own; a subscription (26 Dec 2026) gives a treatment every month or two for a
// fixed price. The site shows a part only while Huidly has it: without an answer from club/program (Huidly not yet
// updated, or the Club switched off) none of it is drawn, so nothing is promised that does not happen; paying online and
// subscriptions only while the studio's Mollie account works and it switched them on (`offer`).
import { account } from './account.js';
import { api } from './api.js';
import { L, LOCALE, S, byId, money, state } from './core.js';

let asked = null;
/** The rules, the deals that run today and the passes on offer, or null while Huidly has no Club for Blanche. */
export const program = () => (asked ??= api.clubProgram().catch(() => null));

/** Her own card (points, level, friends, passes, café stamps, the items on her visits), or null. */
export const myClub = () => api.club().catch(() => null);

/**
 * What she can buy online and how: { online, trial, subs: { pay, carry, min, plans } | null }. Her own answer once she is
 * signed in (`mine`): the team sees it before clients do, to try it.
 */
export async function offerNow(mine = null) {
  const none = { online: false, trial: false, subs: null };
  if (mine?.offer) return mine.offer;
  const p = await program();
  if (!p) return none;
  return (account.current() ? (await myClub())?.offer : null) ?? p.offer ?? none;
}

/** "elke maand", "elke twee maanden": how often a subscription gives its treatment and is paid. */
export const everyOf = (n) => S(n === 1 ? 'everyMonth' : n === 2 ? 'everyTwo' : 'everyN', { n });
/** Beside a price: "per maand", "per twee maanden". */
export const perOf = (n) => S(n === 1 ? 'perMonth' : n === 2 ? 'perTwo' : 'perN', { n });
/** "een maand", "twee maanden", "3 maanden". */
export const monthsOf = (n) => (n === 1 ? S('monthOne') : n === 2 ? S('monthTwo') : new Intl.NumberFormat(LOCALE[state.lang], { style: 'unit', unit: 'month', unitDisplay: 'long' }).format(n));
/** With a capital, to start a line. */
export const capital = (s) => s.charAt(0).toLocaleUpperCase(LOCALE[state.lang]) + s.slice(1);

/** A day as "26 januari 2027". */
export const longDate = (iso) => new Intl.DateTimeFormat(LOCALE[state.lang], { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${String(iso).slice(0, 10)}T12:00`));
/** Today in Nijmegen plus so many months, as Huidly counts it (31 January + 1 month is 28 February). */
export function inMonths(n) {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date()).split('-').map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

/** To Mollie's payment page, in the same tab; she comes back to /betaald/. */
export const toCheckout = (url) => location.assign(url);

/** Paying online or in the studio, as two choices; `studio`: the words for the second one. */
export const payChoice = (name, chosen, studio) => `
  <fieldset class="nail-row pay-choice">
    <legend class="field-label">${S('payHow')}</legend>
    <div class="choices">
      <label class="choice small"><input type="radio" name="${name}" value="online"${chosen === 'online' ? ' checked' : ''} /><span><b>${S('payOnline')}</b><small>${S('payOnlineHint')}</small></span></label>
      <label class="choice small"><input type="radio" name="${name}" value="studio"${chosen === 'online' ? '' : ' checked'} /><span><b>${studio}</b></span></label>
    </div>
  </fieldset>`;

/** A card number or gift card code the way people read it out: 1234 5678. */
export const spaced = (s) => String(s ?? '').replace(/(\d{4})(?=\d)/g, '$1 ');

/** What the same visits cost on the menu now (Huidly's catalogue), or null; only shown when it is more than the price. */
export const menuPriceOf = (treatments, visits = 1) => {
  const prices = (treatments ?? []).map((id) => byId[id]?.priceFrom);
  if (!prices.length || !prices.every(Number.isFinite)) return null;
  return visits > 1 && prices.length === 1 ? prices[0] * visits : prices.reduce((a, b) => a + b, 0);
};

/** "€ 59", "− € 10" or "− 20%": what a deal does to the price. */
export const dealPrice = (d) => (Number.isFinite(d?.price) ? money(d.price) : Number.isFinite(d?.off) ? `− ${money(d.off)}` : Number.isFinite(d?.pct) ? `− ${d.pct}%` : '');

/** "Elke vijfde koffie de helft eraf" from the café's card (5) and its discount (50%), in the visitor's language. */
export const cafeDeal = (cafe) => {
  if (!cafe?.card) return '';
  return cafe.pct === 50 ? S('cafeHalf', { n: S(cafe.card === 5 ? 'nthFifth' : 'nthOther', { n: cafe.card }) }) : S('cafePct', { n: S(cafe.card === 5 ? 'nthFifth' : 'nthOther', { n: cafe.card }), p: cafe.pct });
};

/** A Club item on a visit in a few words: "Vriendencode LISA-7KQ2 · − € 10", "BIAB pass", "Gratis chrome · 100 punten". */
export const itemLine = (item) => {
  if (!item) return '';
  const name = L(item.name) || item.id || '';
  const bits = [name];
  if (item.kind === 'reward' && item.points) bits.push(S('clubPoints', { n: item.points }));
  else if (item.kind === 'deal' && Number.isFinite(item.price)) bits.push(money(item.price));
  else if (item.kind !== 'pass' && item.off) bits.push(`− ${money(item.off)}`);
  return bits.join(' · ');
};
