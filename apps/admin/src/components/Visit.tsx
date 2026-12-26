import type { L10n } from '@blanche/shared';
import { useEffect, useMemo, useState, type FormEvent } from 'react';

import { HuidlyError, seesMoney, useHuidlyTeam } from '../huidly/client';
import { checkoutPath, levelName, memberPath, setVisitItem, DEALS, CLUB_SETTINGS, type Checkout, type ClubSettingsAnswer, type Deal, type MemberFile } from '../huidly/club';
import { markVisit, minutesFor, readNote, useHuidly, type LiveRequest, type PayMethod, type Payment, type VisitAction } from '../huidly/data';
import { euros, giftCardOf, type GiftCard } from '../huidly/money';
import { useResource } from '../huidly/resource';
import { dayDate, studioFace } from '../huidly/time';
import { useI18n, type MessageKey } from '../i18n';
import { Icon } from './Icon';
import { SubDue } from './Subs';
import { useToast } from './ui';

// What happened with a confirmed appointment on the day, as Huidly keeps it since go-live (H1 contract, 20 Dec 2026):
// she arrived, she did not come, or she paid (how much and how: cash, pin, a gift card, something else, or split). The
// team marks arrived and not come; paying is for an admin or the front desk, who see amounts. A visit of a Club member
// shows what is on it (a reward, a deal, a friend's code, a pass or her subscription) and what she pays after it; a
// period of her subscription that is still open is paid here too.

export type VisitState = 'paid' | 'arrived' | 'noShow' | 'none';

export const visitState = (r: LiveRequest): VisitState => (r.visit?.paid ? 'paid' : r.visit?.noShow ? 'noShow' : r.visit?.arrived ? 'arrived' : 'none');

const METHOD: Record<string, MessageKey> = { cash: 'visit.m.cash', pin: 'visit.m.pin', giftcard: 'visit.m.giftcard', other: 'visit.m.other', mixed: 'visit.m.mixed', online: 'visit.m.online' };
export const methodKey = (m: string): MessageKey => METHOD[m] ?? 'visit.m.other';

const ERRORS: Record<string, MessageKey> = {
  'too-early': 'visit.err.early',
  'not-confirmed': 'visit.err.notConfirmed',
  arrived: 'visit.err.arrived',
  'no-show': 'visit.err.noShow',
  paid: 'visit.err.paid',
  'already-paid': 'visit.err.paid',
  'not-paid': 'visit.err.notPaid',
  'amount-invalid': 'visit.err.amount',
  'method-unknown': 'visit.err.amount',
  'giftcard-invalid': 'visit.err.code',
  'giftcard-expired': 'visit.err.codeExpired',
  'giftcard-balance': 'visit.err.codeBalance',
  'giftcard-used': 'visit.err.codeBalance',
  'admin-only': 'visit.err.money',
  'not-found': 'req.err.gone',
  offline: 'hy.err.offline',
};
const errorOf = (e: unknown): MessageKey => ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic';

/** A small chip with the visit's state, for the agenda, the lists and the client file. */
export function VisitChip({ r }: { r: LiveRequest }) {
  const { t, eurExact } = useI18n();
  const money = seesMoney(useHuidlyTeam());
  const state = visitState(r);
  if (state === 'none') return null;
  if (state === 'paid') {
    const paid = r.visit?.paid;
    return (
      <span className="chip chip-mint visit-chip">
        <Icon name="coin" size={13} /> {t('visit.paid')}
        {money && paid?.amount !== undefined ? ` · ${eurExact(paid.amount)}` : ''}
        {paid ? ` · ${t(methodKey(paid.method))}` : ''}
      </span>
    );
  }
  if (state === 'noShow')
    return (
      <span className="chip chip-off visit-chip">
        <Icon name="close" size={13} /> {t('visit.noShow')}
      </span>
    );
  return (
    <span className="chip chip-live visit-chip">
      <Icon name="door" size={13} /> {t('visit.arrived')}
    </span>
  );
}

/**
 * The visit's state and what the team can do with it: arrived (from the day itself), not come (from its start time),
 * paid (an admin or the front desk), and taking each back.
 */
export function VisitPanel({ r }: { r: LiveRequest }) {
  const i18n = useI18n();
  const { t, clock, eurExact } = i18n;
  const toast = useToast();
  const money = seesMoney(useHuidlyTeam());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [paying, setPaying] = useState(false);
  // An older Huidly sends no visit state at all: then there is nothing to mark yet.
  if (r.status !== 'confirmed' || !r.start || !r.visit) return null;
  const v = r.visit;
  const start = studioFace(r.start);
  const now = studioFace(new Date());
  const sameDayOrLater = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() >= new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
  const started = now.getTime() >= start.getTime();
  const first = (r.client.name || '').split(/\s+/)[0] || t('cal.client');

  const act = async (body: VisitAction, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await markVisit(r.id, body);
      toast(done);
      setPaying(false);
    } catch (e) {
      setError(errorOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="visit-panel">
      <span className="eyebrow">{t('visit.title')}</span>
      <ul className="visit-lines">
        {v.arrived ? (
          <li>
            <Icon name="door" size={14} /> {t('visit.arrivedAt', { time: clock(studioFace(v.arrived.at)) })}
            {v.arrived.by ? <small> · {v.arrived.by}</small> : null}
          </li>
        ) : null}
        {v.noShow ? (
          <li>
            <Icon name="close" size={14} /> {t('visit.noShowAt', { time: clock(studioFace(v.noShow.at)) })}
            {v.noShow.by ? <small> · {v.noShow.by}</small> : null}
          </li>
        ) : null}
        {v.paid ? (
          <li>
            <Icon name="coin" size={14} /> {t('visit.paidAt', { time: clock(studioFace(v.paid.at)) })} · {t(methodKey(v.paid.method))}
            {money && v.paid.amount !== undefined ? ` · ${eurExact(v.paid.amount)}` : ''}
            {v.paid.by ? <small> · {v.paid.by}</small> : null}
            {money && v.paid.payments && v.paid.payments.length > 1 ? (
              <small className="visit-split">{v.paid.payments.map((p) => `${t(methodKey(p.method))} ${eurExact(p.amount)}${p.code ? ` (${p.code})` : ''}`).join(' + ')}</small>
            ) : null}
            {v.paid.note ? <q dir="auto">{v.paid.note}</q> : null}
          </li>
        ) : null}
        {!v.arrived && !v.noShow && !v.paid ? <li className="muted">{t(sameDayOrLater ? 'visit.none' : 'visit.later')}</li> : null}
      </ul>
      {paying && money ? (
        <PayForm r={r} busy={busy} onPay={(body, done) => void act(body, done)} onBack={() => setPaying(false)} />
      ) : (
        <div className="req-actions">
          {!v.paid && !v.noShow && money ? (
            <button className="btn btn-primary btn-sm" disabled={busy || !sameDayOrLater} title={sameDayOrLater ? undefined : t('visit.err.early')} onClick={() => setPaying(true)}>
              <Icon name="coin" size={15} /> {t('visit.pay')}
            </button>
          ) : null}
          {!v.arrived && !v.noShow && !v.paid ? (
            <button className={`btn btn-sm ${money ? 'btn-soft' : 'btn-primary'}`} disabled={busy || !sameDayOrLater} title={sameDayOrLater ? undefined : t('visit.err.early')} onClick={() => void act({ action: 'arrived' }, t('visit.arrivedToast', { name: first }))}>
              <Icon name="door" size={15} /> {t('visit.markArrived')}
            </button>
          ) : null}
          {!v.arrived && !v.noShow && !v.paid ? (
            <button className="btn btn-soft btn-sm" disabled={busy || !started} title={started ? undefined : t('visit.err.early')} onClick={() => void act({ action: 'no-show' }, t('visit.noShowToast', { name: first }))}>
              <Icon name="close" size={15} /> {t('visit.markNoShow')}
            </button>
          ) : null}
          {v.arrived && !v.paid ? (
            <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => void act({ action: 'clear', what: 'arrived' }, t('visit.clearedToast'))}>
              <Icon name="undo" size={15} /> {t('visit.clearArrived')}
            </button>
          ) : null}
          {v.noShow ? (
            <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => void act({ action: 'clear', what: 'no-show' }, t('visit.clearedToast'))}>
              <Icon name="undo" size={15} /> {t('visit.clearNoShow')}
            </button>
          ) : null}
          {v.paid && money ? (
            <button
              className="btn btn-soft btn-sm"
              disabled={busy}
              onClick={() => {
                if (window.confirm(t('visit.clearPaidAsk', { name: first }))) void act({ action: 'clear', what: 'paid' }, t('visit.clearedToast'));
              }}
            >
              <Icon name="undo" size={15} /> {t('visit.clearPaid')}
            </button>
          ) : null}
          {!v.paid && !v.noShow && !money ? <span className="req-mail">{t('visit.payByDesk')}</span> : null}
        </div>
      )}
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}

type Row = { method: PayMethod; amount: string; code: string };

/**
 * Paying a visit: what to charge (the Club's price after a reward, deal or friend's code when she is a member; else the
 * menu's price with her extras) in one payment or split in up to four (a gift card with its code and balance).
 */
function PayForm({ r, busy, onPay, onBack }: { r: LiveRequest; busy: boolean; onPay: (body: VisitAction, done: string) => void; onBack: () => void }) {
  const i18n = useI18n();
  const { t, say, eurExact, dateYear } = i18n;
  const hy = useHuidly();
  const checkout = useResource<Checkout>(checkoutPath(r.id));
  const club = checkout.status === 'ready' ? checkout.data : null;
  const treatment = hy.catalog?.treatments.find((x) => x.id === r.treatment);
  const extras = readNote(r.note, hy.catalog).extras.reduce((sum, x) => sum + (x.known?.price ?? 0), 0);
  const menuPrice = (treatment?.priceFrom ?? 0) + extras;
  // The Club's price (after a reward, deal or friend's code) is for the treatment itself; extras come on top.
  const discounted = Boolean(club?.price && club.price.off > 0);
  const suggested = club?.price ? Math.round((club.price.toPay + extras) * 100) / 100 : menuPrice;
  const [rows, setRows] = useState<Row[]>([{ method: 'pin', amount: '', code: '' }]);
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);
  const [cards, setCards] = useState<Record<string, GiftCard | 'unknown' | 'checking'>>({});
  // The amount follows the Club's price once it is known, until someone types an amount.
  useEffect(() => {
    if (!touched && rows.length === 1) setRows([{ ...rows[0], amount: String(suggested).replace('.', ',') }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggested, touched]);
  const amounts = rows.map((x) => euros(x.amount));
  const total = Math.round(amounts.reduce((sum, a) => sum + (Number.isFinite(a) ? a : 0), 0) * 100) / 100;
  const valid = rows.every((x, i) => Number.isFinite(amounts[i]) && amounts[i] >= 0 && (x.method !== 'giftcard' || (/^\d{6,12}$/.test(x.code.replace(/\s/g, '')) && amounts[i] > 0)));
  const first = (r.client.name || '').split(/\s+/)[0] || t('cal.client');
  const set = (i: number, change: Partial<Row>) => {
    setTouched(true);
    setRows((list) => list.map((x, j) => (j === i ? { ...x, ...change } : x)));
  };

  const check = async (code: string) => {
    const clean = code.replace(/\s/g, '');
    if (!/^\d{6,12}$/.test(clean)) return;
    setCards((c) => ({ ...c, [clean]: 'checking' }));
    try {
      const card = await giftCardOf(clean);
      setCards((c) => ({ ...c, [clean]: card }));
    } catch {
      setCards((c) => ({ ...c, [clean]: 'unknown' }));
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const payments: Payment[] = rows.map((x, i) => (x.method === 'giftcard' ? { method: 'giftcard', amount: amounts[i], code: x.code.replace(/\s/g, '') } : { method: x.method, amount: amounts[i] }));
    const extra = note.trim() ? { note: note.trim() } : {};
    const body: VisitAction = payments.length === 1 ? (payments[0].method === 'giftcard' ? { action: 'paid', amount: payments[0].amount, method: 'giftcard', code: payments[0].code ?? '', ...extra } : { action: 'paid', amount: payments[0].amount, method: payments[0].method as Exclude<PayMethod, 'giftcard'>, ...extra }) : { action: 'paid', payments, ...extra };
    onPay(body, t('visit.paidToast', { name: first, amount: eurExact(total) }));
  };

  return (
    <form className="req-form pay-form" onSubmit={submit}>
      {club?.member ? <ClubCheckout r={r} club={club} onChanged={() => checkout.reload()} /> : null}
      <p className="req-who req-wide">
        <Icon name="coin" size={15} />{' '}
        {discounted && club?.price
          ? t('visit.toPayClub', { price: eurExact(suggested), regular: eurExact(club.price.regular + extras) })
          : t('visit.toPayMenu', { price: eurExact(club?.price ? club.price.regular + extras : menuPrice), minutes: r.minutes ?? minutesFor(r, hy.catalog) })}
        {treatment ? ` · ${say(treatment.name, r.treatment)}` : ''}
      </p>
      {rows.map((x, i) => {
        const code = x.code.replace(/\s/g, '');
        const card = cards[code];
        return (
          <div className="pay-row req-wide" key={i}>
            <label>
              <span>{t('visit.method')}</span>
              <select value={x.method} onChange={(e) => set(i, { method: e.target.value as PayMethod })}>
                {(['pin', 'cash', 'giftcard', 'other'] as const).map((m) => (
                  <option key={m} value={m}>
                    {t(methodKey(m))}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{t('visit.amount')}</span>
              <input inputMode="decimal" value={x.amount} onChange={(e) => set(i, { amount: e.target.value })} dir="ltr" required />
            </label>
            {x.method === 'giftcard' ? (
              <label>
                <span>{t('visit.code')}</span>
                <span className="pay-code">
                  <input inputMode="numeric" value={x.code} onChange={(e) => set(i, { code: e.target.value })} onBlur={() => void check(x.code)} dir="ltr" required pattern="[0-9 ]{6,14}" />
                  <button type="button" className="btn btn-soft btn-xs" onClick={() => void check(x.code)}>
                    {t('visit.checkCode')}
                  </button>
                </span>
                {card === 'checking' ? <small>{t('req.loading')}</small> : null}
                {card === 'unknown' ? <small className="is-bad">{t('visit.err.code')}</small> : null}
                {card && typeof card === 'object' ? (
                  <small className={card.status === 'active' ? '' : 'is-bad'}>{t('visit.codeBalance', { balance: eurExact(card.balance), value: eurExact(card.value), status: t(codeStatusKey(card.status)), expires: card.expires ? dateYear(dayDate(card.expires)) : '–' })}</small>
                ) : null}
              </label>
            ) : null}
            {rows.length > 1 ? (
              <button type="button" className="cal-icon" aria-label={t('visit.removeRow')} onClick={() => setRows((list) => list.filter((_, j) => j !== i))}>
                <Icon name="close" size={16} />
              </button>
            ) : null}
          </div>
        );
      })}
      {rows.length < 4 ? (
        <button type="button" className="req-link req-wide" onClick={() => setRows((list) => [...list, { method: 'cash', amount: '', code: '' }])}>
          <Icon name="plus" size={13} /> {t('visit.split')}
        </button>
      ) : null}
      <label className="req-wide">
        <span>{t('visit.note')}</span>
        <input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} dir="auto" />
      </label>
      <div className="req-actions req-wide">
        <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !valid}>
          <Icon name="check" size={15} /> {t('visit.payNow', { amount: eurExact(total) })}
        </button>
        <button className="btn btn-soft btn-sm" type="button" onClick={onBack} disabled={busy}>
          {t('req.back')}
        </button>
      </div>
    </form>
  );
}

const CODE_STATUS: Record<string, MessageKey> = { active: 'codes.st.active', used: 'codes.st.used', expired: 'codes.st.expired', void: 'codes.st.void', pending: 'codes.st.pending' };
export const codeStatusKey = (s: string): MessageKey => CODE_STATUS[s] ?? 'codes.st.pending';

/**
 * A member's visit at the desk: who she is in the Club, what is on the visit (a reward for her points, a deal, a
 * friend's code for her first visit, a pass or her subscription, with what is still to pay for it) and her perks; an
 * admin or the front desk can change what is on it.
 */
function ClubCheckout({ r, club, onChanged }: { r: LiveRequest; club: Checkout; onChanged: () => void }) {
  const { t, say, eurExact, num } = useI18n();
  const [editing, setEditing] = useState(false);
  const member = club.member;
  if (!member) return null;
  const item = club.item;
  return (
    <div className="club-checkout req-wide">
      <p>
        <Icon name="crown" size={15} /> <b>{t('club.memberLine', { name: member.name || member.email, level: levelName(member.level) })}</b>
        {club.earn ? <span> · {t('club.earn', { n: num(club.earn) })}</span> : null}
      </p>
      {item ? (
        <p>
          <Icon name="sparkle" size={14} /> {t(kindKey(item.kind))}:{' '}
          {typeof item.name === 'string' ? item.name : say(item.name, item.id)}
          {item.points ? ` · ${t('club.points', { n: num(item.points) })}` : ''}
          {item.off ? ` · −${eurExact(item.off)}` : ''}
        </p>
      ) : (
        <p className="muted">{t('club.noItem')}</p>
      )}
      {club.sub && club.sub.due > 0 ? <SubDue id={club.sub.id} period={club.sub.period} due={club.sub.due} from={club.sub.from} until={club.sub.until} onPaid={onChanged} /> : null}
      {club.perks.birthday || club.perks.art5 ? (
        <p className="club-perks">
          {club.perks.birthday ? <span className="chip chip-new">{t('club.perk.birthday')}</span> : null}
          {club.perks.art5 ? <span className="chip chip-new">{t('club.perk.art5')}</span> : null}
        </p>
      ) : null}
      {editing ? (
        <ItemPicker r={r} memberId={member.id} current={item} onDone={() => { setEditing(false); onChanged(); }} onBack={() => setEditing(false)} />
      ) : (
        <button type="button" className="req-link" onClick={() => setEditing(true)}>
          {t('club.changeItem')}
        </button>
      )}
    </div>
  );
}

/** Choosing what is on a member's visit: none, a reward (points), a deal, a friend's code, one of her passes or subscriptions. */
function ItemPicker({ r, memberId, current, onDone, onBack }: { r: LiveRequest; memberId: string; current: Checkout['item']; onDone: () => void; onBack: () => void }) {
  const { t, say, num } = useI18n();
  const settings = useResource<ClubSettingsAnswer>(CLUB_SETTINGS);
  const deals = useResource<{ deals: Deal[] }>(DEALS);
  const member = useResource<MemberFile>(memberPath(memberId));
  const [choice, setChoice] = useState(current ? `${current.kind}:${current.id}` : 'none');
  const [code, setCode] = useState(current?.kind === 'code' ? current.id : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const day = r.date;
  const options = useMemo(() => {
    const out: { value: string; label: string }[] = [{ value: 'none', label: t('club.none') }];
    // A subscription with a treatment left that this visit can take.
    for (const s of member.data?.subs ?? []) {
      if (!s.open.some((o) => o.treatments.includes(r.treatment) && o.until >= day && (!o.appointment || o.appointment === r.id))) continue;
      out.push({ value: `sub:${s.id}`, label: `${t('club.kind.sub')}: ${typeof s.name === 'string' ? s.name : say(s.name, s.plan)}` });
    }
    for (const w of settings.data?.settings.rewards ?? []) {
      if (w.treatments && !w.treatments.includes(r.treatment)) continue;
      out.push({ value: `reward:${w.id}`, label: `${typeof w.name === 'string' ? w.name : say(w.name, w.id)} · ${t('club.points', { n: num(w.points) })}` });
    }
    for (const d of deals.data?.deals ?? []) {
      if (d.active === false || (d.treatments.length && !d.treatments.includes(r.treatment)) || d.from > day || (d.until && d.until < day)) continue;
      out.push({ value: `deal:${d.id}`, label: `${t('club.kind.deal')}: ${say(d.title as L10n, d.id)}` });
    }
    for (const p of member.data?.passes ?? []) {
      if (p.status !== 'active' || (p.treatments.length && !p.treatments.includes(r.treatment))) continue;
      out.push({ value: `pass:${p.id}`, label: `${t('club.kind.pass')}: ${typeof p.name === 'string' ? p.name : say(p.name, p.type)} · ${t('club.passLeft', { n: p.left })}` });
    }
    out.push({ value: 'code', label: t('club.kind.code') });
    return out;
  }, [settings.data, deals.data, member.data, r.treatment, r.id, day, t, say, num]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (choice === 'none') await setVisitItem(r.id, { none: true });
      else if (choice === 'code') await setVisitItem(r.id, { code: code.trim() });
      else {
        const [kind, id] = choice.split(':');
        await setVisitItem(r.id, kind === 'reward' ? { reward: id } : kind === 'deal' ? { deal: id } : kind === 'sub' ? { sub: id } : { pass: id });
      }
      onDone();
    } catch (e) {
      setError(e instanceof HuidlyError ? e.code : 'generic');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="club-picker">
      <select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label={t('club.changeItem')}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {choice === 'code' ? <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={t('club.codePlaceholder')} aria-label={t('club.kind.code')} dir="ltr" /> : null}
      <button type="button" className="btn btn-primary btn-xs" disabled={busy || (choice === 'code' && code.trim().length < 3)} onClick={() => void save()}>
        {t('cal.save')}
      </button>
      <button type="button" className="btn btn-soft btn-xs" onClick={onBack} disabled={busy}>
        {t('req.back')}
      </button>
      {error ? (
        <small className="is-bad" role="alert">
          {t(clubErrorKey(error))}
        </small>
      ) : null}
    </div>
  );
}

const CLUB_ERRORS: Record<string, MessageKey> = {
  'points-short': 'club.err.points',
  'deal-ended': 'club.err.deal',
  'code-own': 'club.err.codeOwn',
  'code-not-new': 'club.err.codeNotNew',
  'code-unknown': 'club.err.code',
  'not-for-treatment': 'club.err.treatment',
  'pass-not-active': 'club.err.pass',
  'pass-empty': 'club.err.pass',
  'pass-expired': 'club.err.pass',
  'sub-unknown': 'club.err.sub',
  'sub-not-active': 'club.err.sub',
  'sub-ended': 'club.err.sub',
  'sub-unpaid': 'club.err.subUnpaid',
  'sub-used': 'club.err.subUsed',
  'too-late': 'club.err.late',
  'club-off': 'club.err.off',
  'nothing-ready': 'club.err.nothingReady',
  'not-found': 'req.err.gone',
  offline: 'hy.err.offline',
};
export const clubErrorKey = (code: string): MessageKey => CLUB_ERRORS[code] ?? 'hy.err.generic';

const KINDS: Record<string, MessageKey> = { reward: 'club.kind.reward', deal: 'club.kind.deal', code: 'club.kind.code', pass: 'club.kind.pass', sub: 'club.kind.sub' };
/** What kind of Club item a visit carries, in words. */
export const kindKey = (kind: string): MessageKey => KINDS[kind] ?? 'club.kind.reward';
