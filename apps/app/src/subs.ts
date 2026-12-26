import { serviceOf } from './requests';
import { useI18n } from './i18n';
import type { Service } from './data';
import type { ClubSub, SubPlan } from './api';

// How a subscription is put into words (Huidly since 26 Dec 2026): how often, for how long, what it gives and what it
// pays of a visit. The same sentences as the website's (site/website/js/club.js).

/** Year, month and day in Nijmegen now, also on a phone set to another time zone. */
function todayThere(): [number, number, number] {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const there: [number, number, number] = [part('year'), part('month'), part('day')];
    if (there.every(Number.isFinite)) return there;
  } catch {
    // An engine without time zones: the phone's own day.
  }
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()];
}

/** Today in Nijmegen plus so many months, as Huidly counts it (31 January + 1 month is 28 February). */
export function inMonths(n: number): string {
  const [y, m, d] = todayThere();
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

/** She has this plan: it runs, or she stopped it and it still runs. */
export const hasPlan = (subs: ClubSub[] | null | undefined, plan: string) =>
  (subs ?? []).find((s) => s.plan === plan && (s.status === 'active' || s.status === 'stopped')) ?? null;

/** What can still be used or paid of it: it is asked for, runs, or was stopped and still runs. */
export const isLive = (s: ClubSub) => s.status === 'ordered' || s.status === 'active' || s.status === 'stopped';

/** Whether a subscription of hers can go on a visit for this treatment (Huidly says for which day it is still free). */
export const covers = (s: ClubSub, treatment: string) => s.status !== 'ordered' && (s.status === 'active' || s.status === 'stopped' || s.open.length > 0) && s.covers.includes(treatment);

export function useSubWords() {
  const { t, text, euro, locale } = useI18n();
  const nameOf = (id: string) => {
    const s = serviceOf(id);
    return s ? text(s.name) : id;
  };
  const every = (n: number) => (n === 1 ? t('every.month') : n === 2 ? t('every.two') : t('every.n', { n }));
  const names = (ids: string[]) => ids.map(nameOf).join(' + ');
  return {
    /** "elke maand", "elke twee maanden". */
    every,
    /** Beside a price: "per maand". */
    per: (n: number) => (n === 1 ? t('per.month') : n === 2 ? t('per.two') : t('per.n', { n })),
    /** "een maand", "twee maanden", "6 maanden". */
    months: (n: number) => (n === 1 ? t('months.single') : n === 2 ? t('months.two') : t(n > 10 ? 'months.many' : 'months.n', { n })),
    /** "BIAB nude + Korean lash lift", in the menu's own words. */
    names,
    /** "Elke maand: BIAB nude"; French has a no-break space before its colon. */
    gives: (n: number, ids: string[]) => {
      const s = every(n);
      return `${s.charAt(0).toLocaleUpperCase(locale)}${s.slice(1)}${locale === 'fr' ? '\u00a0:' : ':'} ${names(ids)}`;
    },
    /** What her subscription pays of a visit, and what is left to pay in the studio. */
    pays: (service: Service, off: number) => {
      const left = leftOf(service, off);
      if (left <= 0 && !service.priceTo) return t('sub.paysAll');
      return t(service.priceTo ? 'sub.paysFrom' : 'sub.paysPart', { off: euro(off), p: euro(left) });
    },
  };
}

/** What is left to pay in the studio when her subscription pays `off` of it. */
export const leftOf = (service: Service, off: number) => Math.max(0, Math.round((service.price - off) * 100) / 100);

/** A plan that holds more than one treatment. */
export const isCombi = (p: SubPlan) => p.treatments.length > 1;
