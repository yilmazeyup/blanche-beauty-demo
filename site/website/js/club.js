// The Blanche Club on the website, as Huidly keeps it (stream H2, 20 Dec 2026; docs/customer-api.md "Club"): every
// signed-in client is a member, with a card number and a friend code. Points come from visits paid in the studio;
// passes are ordered online and paid in the studio; Blanche Café has a stamp card the bar stamps on her card number or
// name; deals are the studio's own. The site shows a part only while Huidly has it: without an answer from club/program
// (Huidly not yet updated, or the Club switched off) none of it is drawn, so nothing is promised that does not happen.
import { api } from './api.js';
import { L, S, byId, money } from './core.js';

let asked = null;
/** The rules, the deals that run today and the passes on offer, or null while Huidly has no Club for Blanche. */
export const program = () => (asked ??= api.clubProgram().catch(() => null));

/** Her own card (points, level, friends, passes, café stamps, the items on her visits), or null. */
export const myClub = () => api.club().catch(() => null);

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
