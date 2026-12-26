import { LOOKS, type L10n } from '@blanche/shared';
import { useEffect, useMemo, useState, type FormEvent } from 'react';

import { HuidlyError, isAdmin, seesMoney, useHuidlyTeam } from '../huidly/client';
import {
  addDeal,
  adjustPoints,
  cancelPass,
  changeDeal,
  CLUB_SETTINGS,
  DEALS,
  levelName,
  memberPath,
  memberSearchPath,
  passesPath,
  passPaid,
  redeemCoffee,
  removeDeal,
  sellPass,
  stamp,
  usePass,
  voidEvent,
  type ClubEvent,
  type CafeEvent,
  type ClubSettingsAnswer,
  type Deal,
  type DealInput,
  type MemberFile,
  type MemberHit,
  type Pass,
  type PassMethod,
} from '../huidly/club';
import { useHuidly } from '../huidly/data';
import { euros } from '../huidly/money';
import { useResource } from '../huidly/resource';
import { dayDate, studioFace } from '../huidly/time';
import { Accent, useI18n, type MessageKey } from '../i18n';
import { openMember, useOpenMember } from '../openMember';
import { photoUrl } from '../photos';
import { Icon } from './Icon';
import { SellSub, SubLine, SubsOverview } from './Subs';
import { Head, useToast } from './ui';
import { clubErrorKey, kindKey, methodKey } from './Visit';

// Blanche Club in the studio (H2 contract v1, 20 Dec 2026): find a member by name, e-mail address, friend code or card
// number; her level and (for an admin or the front desk) points; stamp her café card and give the half-price fifth
// coffee; her subscriptions (./Subs.tsx) and passes (paid online or in the studio, then used per visit); the studio's
// deals. Points and euros only for an admin or the front desk; deals are changed by an admin.

const LANGS = ['nl', 'en', 'ar', 'fr', 'de', 'it'] as const;
type Lang = (typeof LANGS)[number];
const textOf = (value: L10n | Partial<L10n> | string | null | undefined, locale: Lang, fallback = '') =>
  typeof value === 'string' ? value : (value && (value[locale] || value.nl)) || fallback;

const errorOf = (e: unknown): MessageKey => clubErrorKey(e instanceof HuidlyError ? e.code : '');
const DEAL_ERRORS: Record<string, MessageKey> = {
  'deal-used': 'club.err.dealUsed',
  'title-missing': 'club.err.dealTitle',
  'treatment-unknown': 'club.err.dealTreatments',
  'price-invalid': 'club.err.dealPrice',
  'date-invalid': 'club.err.dealDate',
};
/** Today in the studio's own clock, "YYYY-MM-DD". */
const todayKey = () => {
  const d = studioFace(new Date());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function ClubScreen() {
  const { t } = useI18n();
  const team = useHuidlyTeam();
  const money = seesMoney(team);
  const settings = useResource<ClubSettingsAnswer>(CLUB_SETTINGS);
  const off = settings.status === 'error' && (settings.error?.status === 404 || settings.error?.code === 'club-off');
  return (
    <section id="club" className="panel club-panel">
      <Head title={<Accent text={t('club.title')} />} sub={t(money ? 'club.sub' : 'club.subNoMoney')} />
      {off ? (
        <p className="req-offline" role="alert">
          {t('club.notYet')}
          <button className="btn btn-soft btn-xs" onClick={settings.reload}>
            {t('req.retry')}
          </button>
        </p>
      ) : (
        <>
          <div className="club-layout">
            <MemberSearch />
            <MemberCardHost />
          </div>
          {money ? <SubsOverview admin={isAdmin(team)} /> : null}
          {money ? <PassesOverview /> : null}
          <Deals admin={isAdmin(team)} />
        </>
      )}
    </section>
  );
}

function MemberSearch() {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [asked, setAsked] = useState('');
  const current = useOpenMember();
  // Searches when typing stops for a moment (at least two letters or digits).
  useEffect(() => {
    const id = window.setTimeout(() => setAsked(q.trim()), 350);
    return () => window.clearTimeout(id);
  }, [q]);
  const found = useResource<{ members: MemberHit[] }>(asked.length >= 2 ? memberSearchPath(asked) : null);
  const hits = found.data?.members ?? [];
  return (
    <div className="club-search">
      <label className="clients-search">
        <Icon name="user" size={16} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('club.search')} aria-label={t('club.search')} />
      </label>
      {asked.length >= 2 && found.status === 'loading' ? <p className="muted">{t('req.loading')}</p> : null}
      {asked.length >= 2 && found.status === 'ready' && !hits.length ? <p className="muted">{t('club.noneFound')}</p> : null}
      {asked.length < 2 ? <p className="muted">{t('club.searchHelp')}</p> : null}
      {hits.length ? (
        <ul className="club-hits">
          {hits.map((m) => (
            <li key={m.id}>
              <button className={current === m.id ? 'is-on' : ''} onClick={() => openMember(m.id)}>
                <b dir="auto">{m.name || m.email}</b>
                <small dir="ltr">{m.email}</small>
                <span>
                  {levelName(m.level)} · {t('club.stampsShort', { n: m.stamps })}
                  {m.ready ? ` · ${t('club.coffeeReady')}` : ''}
                  {m.points !== undefined ? ` · ${t('club.points', { n: m.points })}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function MemberCardHost() {
  const { t } = useI18n();
  const id = useOpenMember();
  if (!id) return <div className="club-card is-empty muted">{t('club.pick')}</div>;
  return <MemberCard key={id} id={id} />;
}

const EVENT: Record<string, MessageKey> = {
  visit: 'club.ev.visit',
  reward: 'club.ev.reward',
  friend: 'club.ev.friend',
  adjust: 'club.ev.adjust',
  pass: 'club.ev.pass',
};

function MemberCard({ id }: { id: string }) {
  const { t, locale, num, eurExact, dateShort, monthYear } = useI18n();
  const team = useHuidlyTeam();
  const money = seesMoney(team);
  const toast = useToast();
  const m = useResource<MemberFile>(memberPath(id));
  const settings = useResource<ClubSettingsAnswer>(CLUB_SETTINGS);
  const { catalog } = useHuidly();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [passType, setPassType] = useState('');
  /** Sold now and paid at once (how), or ordered to pay later (null). */
  const [passPaidNow, setPassPaidNow] = useState<PassMethod | null>('pin');
  const f = m.data;
  const run = async (job: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await job();
      toast(done);
      return true;
    } catch (e) {
      setError(errorOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  if (m.status === 'loading' && !f) return <div className="club-card muted">{t('req.loading')}</div>;
  if (!f) return <div className="club-card req-offline">{t('hy.err.offline')}</div>;
  const first = (f.name || '').split(/\s+/)[0] || f.email;
  const passTypes = settings.data?.settings.passes ?? [];
  const treatmentName = (tid: string) => textOf(catalog?.treatments.find((x) => x.id === tid)?.name, locale, tid);
  /** Stamps still to go before the coffee with the discount. */
  const toGo = f.cafe.toGo ?? Math.max(0, f.cafe.card - 1 - f.cafe.stamps);
  return (
    <div className="club-card">
      <header className="club-card-head">
        <div>
          <h3 dir="auto">{f.name || f.email}</h3>
          <p>
            {f.email ? <span dir="ltr">{f.email}</span> : null}
            {f.phone ? <span dir="ltr"> · {f.phone}</span> : null}
          </p>
        </div>
        <span className="chip chip-tier">
          <Icon name="crown" size={14} /> {f.level.name}
        </span>
      </header>
      <dl className="club-facts">
        <div>
          <dt>{t('club.card')}</dt>
          <dd dir="ltr">{f.member.card}</dd>
        </div>
        <div>
          <dt>{t('club.friendCode')}</dt>
          <dd dir="ltr">{f.member.code}</dd>
        </div>
        <div>
          <dt>{t('club.since')}</dt>
          <dd>{f.member.since ? monthYear(studioFace(f.member.since)) : '–'}</dd>
        </div>
        {f.level.next ? (
          <div>
            <dt>{t('club.next')}</dt>
            <dd>{money ? t('club.nextPoints', { n: num(f.level.next.toGo), level: f.level.next.name }) : f.level.next.name}</dd>
          </div>
        ) : null}
        {money && f.points ? (
          <div>
            <dt>{t('club.pointsTitle')}</dt>
            <dd>
              {t('club.pointsLine', { available: num(f.points.available), reserved: num(f.points.reserved), earned: num(f.points.earned) })}
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="club-cafe">
        <span className="eyebrow">{t('club.cafe')}</span>
        <div className="club-stamps" aria-label={t('club.stampsShort', { n: f.cafe.stamps })}>
          {Array.from({ length: Math.max(1, f.cafe.card - 1) }, (_, i) => (
            <i key={i} className={i < f.cafe.stamps ? 'is-on' : ''} />
          ))}
          <i className={`is-gift ${f.cafe.ready ? 'is-on' : ''}`} />
        </div>
        <p className="muted">
          {f.cafe.ready ? t('club.coffeeReadyLong', { pct: f.cafe.pct, n: f.cafe.ready }) : t(toGo === 1 ? 'club.stampsToGoOne' : 'club.stampsToGo', { n: toGo, pct: f.cafe.pct })}
        </p>
        <div className="req-actions">
          <button className={`btn btn-sm ${f.cafe.ready ? 'btn-soft' : 'btn-primary'}`} disabled={busy} onClick={() => void run(() => stamp({ member: id }), t('club.stamped', { name: first }))}>
            <Icon name="cup" size={15} /> {t('club.stamp')}
          </button>
          {f.cafe.ready ? (
            <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => void run(() => redeemCoffee({ member: id }), t('club.redeemed', { name: first }))}>
              <Icon name="gift" size={15} /> {t('club.redeem', { pct: f.cafe.pct })}
            </button>
          ) : null}
        </div>
        {f.cafe.history?.length ? (
          <ol className="club-list club-history">
            {f.cafe.history.slice(0, 6).map((e) => (
              <CafeLine key={e.id} e={e} member={id} busy={busy} run={run} />
            ))}
          </ol>
        ) : null}
      </div>

      {money ? (
        <form
          className="club-adjust"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            const n = Math.trunc(Number(points));
            if (!n || !reason.trim()) return;
            void run(() => adjustPoints(id, n, reason.trim()), t('club.adjusted', { n: num(n), name: first })).then((ok) => {
              if (ok) {
                setPoints('');
                setReason('');
              }
            });
          }}
        >
          <span className="eyebrow">{t('club.adjust')}</span>
          <div>
            <input inputMode="numeric" value={points} onChange={(e) => setPoints(e.target.value.replace(/[^\d-]/g, ''))} placeholder="+50 / −50" aria-label={t('club.adjustPoints')} dir="ltr" />
            <input value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} placeholder={t('club.adjustReason')} aria-label={t('club.adjustReason')} dir="auto" />
            <button className="btn btn-soft btn-sm" type="submit" disabled={busy || !Math.trunc(Number(points)) || !reason.trim()}>
              {t('cal.save')}
            </button>
          </div>
        </form>
      ) : null}

      {f.subs ? (
        <>
          <span className="eyebrow">{t('subs.title')}</span>
          {f.subs.length ? (
            <ul className="club-list">
              {f.subs.map((s) => (
                <SubLine key={s.id} s={s} money={money} />
              ))}
            </ul>
          ) : (
            <p className="muted">{t('subs.none')}</p>
          )}
          {money ? <SellSub member={id} first={first} /> : null}
        </>
      ) : null}

      <span className="eyebrow">{t('club.passes')}</span>
      {f.passes.length ? (
        <ul className="club-list">
          {f.passes.map((p) => (
            <PassLine key={p.id} p={p} money={money} busy={busy} run={run} />
          ))}
        </ul>
      ) : (
        <p className="muted">{t('club.noPasses')}</p>
      )}
      {money && passTypes.length ? (
        <div className="club-sell">
          <select value={passType} onChange={(e) => setPassType(e.target.value)} aria-label={t('club.sellPass')}>
            <option value="">{t('club.sellPass')}</option>
            {passTypes.map((p) => (
              <option key={p.id} value={p.id}>
                {textOf(p.name, locale, p.id)} · {eurExact(p.price)}
              </option>
            ))}
          </select>
          <select value={passPaidNow ?? ''} onChange={(e) => setPassPaidNow((e.target.value || null) as PassMethod | null)} aria-label={t('club.sellPass')}>
            <option value="pin">{t('club.paidWith', { method: t('visit.m.pin') })}</option>
            <option value="cash">{t('club.paidWith', { method: t('visit.m.cash') })}</option>
            <option value="other">{t('club.paidWith', { method: t('visit.m.other') })}</option>
            <option value="">{t('club.payLater')}</option>
          </select>
          <button className="btn btn-soft btn-sm" disabled={busy || !passType} onClick={() => void run(() => sellPass(id, passType, passPaidNow), t('club.sold', { name: first })).then((ok) => ok && setPassType(''))}>
            {t('club.sell')}
          </button>
        </div>
      ) : null}

      {f.choices.filter((c) => c.state === 'open').length ? (
        <>
          <span className="eyebrow">{t('club.choices')}</span>
          <ul className="club-list">
            {f.choices
              .filter((c) => c.state === 'open')
              .map((c) => (
                <li key={`${c.appointment}-${c.id}`}>
                  {dateShort(c.start ? studioFace(c.start) : dayDate(c.date))} · {treatmentName(c.treatment)} · {t(kindKey(c.kind))}: {textOf(c.name, locale, c.id)}
                  {money && c.points ? ` · ${t('club.points', { n: num(c.points) })}` : ''}
                  {money && c.off ? ` · −${eurExact(c.off)}` : ''}
                </li>
              ))}
          </ul>
        </>
      ) : null}

      <p className="muted club-friends">{t(f.friends.canUse ? 'club.friendsNew' : 'club.friends', { code: f.friends.code, rewarded: f.friends.rewarded, pending: f.friends.pending })}</p>

      {f.moodboard.length ? (
        <>
          <span className="eyebrow">{t('club.moodboard')}</span>
          <div className="saved-looks">
            {LOOKS.filter((l) => f.moodboard.includes(l.id))
              .slice(0, 8)
              .map((look) => (
                <figure key={look.id}>
                  <img src={photoUrl(look.photo)} alt="" />
                  <figcaption>{look.name}</figcaption>
                </figure>
              ))}
          </div>
        </>
      ) : null}

      {money && f.history.length ? (
        <>
          <span className="eyebrow">{t('club.history')}</span>
          <ol className="club-list club-history">
            {f.history.slice(0, 30).map((e) => (
              <HistoryLine key={e.id} e={e} member={id} busy={busy} run={run} />
            ))}
          </ol>
        </>
      ) : null}
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}

const PASS_STATUS: Record<Pass['status'], MessageKey> = { ordered: 'club.pass.ordered', active: 'club.pass.active', used: 'club.pass.used', expired: 'club.pass.expired', cancelled: 'club.pass.cancelled' };

function PassLine({ p, money, busy, run, withMember = false }: { p: Pass; money: boolean; busy: boolean; run: (job: () => Promise<unknown>, done: string) => Promise<boolean>; withMember?: boolean }) {
  const { t, locale, eurExact, dateYear } = useI18n();
  const [method, setMethod] = useState<PassMethod>('pin');
  const name = textOf(p.name, locale, p.type);
  return (
    <li className={`club-pass is-${p.status}`}>
      <div>
        <b>
          {withMember && p.member ? (
            <button type="button" className="req-link" onClick={() => p.member && openMember(p.member.id)}>
              {p.member.name || p.member.email}
            </button>
          ) : null}
          {withMember && p.member ? ' · ' : ''}
          {name} <small dir="ltr">{p.number}</small>
        </b>
        <span>
          {t(PASS_STATUS[p.status] ?? 'club.pass.active')} · {t('club.passUse', { used: p.used, visits: p.visits, left: p.left })}
          {p.validUntil ? ` · ${t('club.validUntil', { day: dateYear(dayDate(p.validUntil.slice(0, 10))) })}` : ''}
          {money && p.price !== undefined ? ` · ${eurExact(p.price)}` : ''}
          {p.paidMethod ? ` · ${t(methodKey(p.paidMethod))}` : ''}
        </span>
      </div>
      {money ? (
        <div className="req-actions">
          {p.status === 'ordered' ? (
            <span className="club-pay">
              <select value={method} onChange={(e) => setMethod(e.target.value as PassMethod)} aria-label={t('visit.method')}>
                {(['pin', 'cash', 'other'] as const).map((m) => (
                  <option key={m} value={m}>
                    {t(`visit.m.${m}`)}
                  </option>
                ))}
              </select>
              <button className="btn btn-primary btn-xs" disabled={busy} onClick={() => void run(() => passPaid(p.id, method), t('club.passPaidToast', { name }))}>
                <Icon name="coin" size={13} /> {t('club.passPaid')}
              </button>
            </span>
          ) : null}
          {p.status === 'active' && p.left > 0 ? (
            <button
              className="btn btn-soft btn-xs"
              disabled={busy}
              onClick={() => {
                if (window.confirm(t('club.useAsk', { name }))) void run(() => usePass(p.id), t('club.usedToast', { name }));
              }}
            >
              {t('club.use')}
            </button>
          ) : null}
          {p.status === 'ordered' || p.status === 'active' ? (
            <button
              className="btn btn-soft btn-xs"
              disabled={busy}
              onClick={() => {
                if (window.confirm(t('club.cancelPassAsk', { name }))) void run(() => cancelPass(p.id), t('club.cancelledPass', { name }));
              }}
            >
              {t('req.cancel')}
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function HistoryLine({ e, member, busy, run }: { e: ClubEvent; member: string; busy: boolean; run: (job: () => Promise<unknown>, done: string) => Promise<boolean> }) {
  const { t, locale, num, dateShort, clock } = useI18n();
  const at = studioFace(e.at);
  // What the studio added or took off, and a pass visit without an appointment, can be taken back (money only).
  const voidId = e.kind === 'adjust' ? e.id : e.kind === 'pass' && e.id.startsWith('p-x-') ? e.id.slice(2) : null;
  return (
    <li>
      <span>
        {dateShort(at)} {clock(at)} · {t(EVENT[e.kind] ?? 'club.ev.other')}
        {e.name ? ` · ${textOf(e.name, locale)}` : ''}
        {e.reason ? ` · ${e.reason}` : ''}
        {e.points ? ` · ${e.points > 0 ? '+' : ''}${num(e.points)}` : ''}
      </span>
      {voidId ? (
        <button
          type="button"
          className="req-link"
          disabled={busy}
          onClick={() => {
            if (window.confirm(t('club.voidAsk'))) void run(() => voidEvent(voidId, member), t('club.voided'));
          }}
        >
          {t('cal.u.undo')}
        </button>
      ) : null}
    </li>
  );
}

/** A café stamp or a half-price coffee given; the one who gave it may take it back within half an hour (Huidly decides). */
function CafeLine({ e, member, busy, run }: { e: CafeEvent; member: string; busy: boolean; run: (job: () => Promise<unknown>, done: string) => Promise<boolean> }) {
  const { t, dateShort, clock } = useI18n();
  const at = studioFace(e.at);
  return (
    <li className={e.void ? 'is-void' : ''}>
      <span>
        {dateShort(at)} {clock(at)} · {e.kind === 'cafe' ? t('club.ev.redeem') : t('club.ev.stamp', { n: e.n ?? 1 })}
        {e.void ? ` · ${t('club.voidedShort')}` : ''}
      </span>
      {!e.void ? (
        <button
          type="button"
          className="req-link"
          disabled={busy}
          onClick={() => {
            if (window.confirm(t('club.voidAsk'))) void run(() => voidEvent(e.id, member), t('club.voided'));
          }}
        >
          {t('cal.u.undo')}
        </button>
      ) : null}
    </li>
  );
}

/** Passes waiting for payment, and the passes in use, for an admin or the front desk. */
function PassesOverview() {
  const { t } = useI18n();
  const toast = useToast();
  const [view, setView] = useState<'ordered' | 'active'>('ordered');
  const list = useResource<{ passes: Pass[] }>(passesPath(view), 60000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const run = async (job: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await job();
      toast(done);
      return true;
    } catch (e) {
      setError(errorOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const passes = list.data?.passes ?? [];
  return (
    <div className="club-section">
      <div className="club-section-head">
        <h3>{t('club.passesTitle')}</h3>
        <div className="req-seg" role="group" aria-label={t('club.passesTitle')}>
          <button className={view === 'ordered' ? 'is-on' : ''} aria-pressed={view === 'ordered'} onClick={() => setView('ordered')}>
            {t('club.pass.ordered')}
          </button>
          <button className={view === 'active' ? 'is-on' : ''} aria-pressed={view === 'active'} onClick={() => setView('active')}>
            {t('club.pass.active')}
          </button>
        </div>
      </div>
      {list.status === 'ready' && !passes.length ? <p className="muted">{t(view === 'ordered' ? 'club.noOrdered' : 'club.noActive')}</p> : null}
      {passes.length ? (
        <ul className="club-list">
          {passes.map((p) => (
            <PassLine key={p.id} p={p} money busy={busy} run={run} withMember />
          ))}
        </ul>
      ) : null}
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}

/** The studio's deals: everyone sees them; an admin adds, changes, ends or removes one. */
function Deals({ admin }: { admin: boolean }) {
  const { t, locale, eurExact, dateShort } = useI18n();
  const { catalog } = useHuidly();
  const toast = useToast();
  const list = useResource<{ deals: Deal[] }>(DEALS, 120000);
  const [editing, setEditing] = useState<Deal | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const deals = list.data?.deals ?? [];
  const today = todayKey();
  const run = async (job: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await job();
      toast(done);
      return true;
    } catch (e) {
      setError(DEAL_ERRORS[e instanceof HuidlyError ? e.code : ''] ?? errorOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const what = (d: Deal) => (d.price != null ? t('club.dealPrice', { price: eurExact(d.price) }) : d.off != null ? t('club.dealOff', { off: eurExact(d.off) }) : d.pct != null ? t('club.dealPct', { pct: d.pct }) : '');
  return (
    <div className="club-section">
      <div className="club-section-head">
        <h3>{t('club.deals')}</h3>
        {admin && editing === null ? (
          <button className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>
            <Icon name="plus" size={15} /> {t('club.dealNew')}
          </button>
        ) : null}
      </div>
      {editing !== null ? (
        <DealForm
          deal={editing === 'new' ? null : editing}
          busy={busy}
          onSave={(input) =>
            void run(() => (editing === 'new' ? addDeal(input) : changeDeal(editing.id, input)), t(editing === 'new' ? 'club.dealAdded' : 'club.dealSaved')).then((ok) => ok && setEditing(null))
          }
          onBack={() => setEditing(null)}
        />
      ) : null}
      {list.status === 'ready' && !deals.length ? <p className="muted">{t('club.noDeals')}</p> : null}
      {deals.length ? (
        <ul className="club-list club-deals">
          {deals.map((d) => {
            const active = d.active !== false;
            const running = active && d.from <= today && (!d.until || d.until >= today);
            return (
              <li key={d.id} className={running ? '' : 'is-off'}>
                <div>
                  <b>{textOf(d.title, locale, d.id)}</b>
                  <span>
                    {[what(d), d.treatments.map((x) => textOf(catalog?.treatments.find((y) => y.id === x)?.name, locale, x)).join(', '), `${dateShort(dayDate(d.from))}${d.until ? ` – ${dateShort(dayDate(d.until))}` : ''}`, t(running ? 'club.dealRunning' : active && d.from > today ? 'club.dealPlanned' : 'club.dealEnded')]
                      .filter(Boolean)
                      .join(' · ')}
                    {d.used ? ` · ${t('club.dealUsed', { n: d.used })}` : ''}
                  </span>
                </div>
                {admin ? (
                  <div className="req-actions">
                    <button className="btn btn-soft btn-xs" disabled={busy} onClick={() => setEditing(d)}>
                      {t('cal.change')}
                    </button>
                    {active ? (
                      <button className="btn btn-soft btn-xs" disabled={busy} onClick={() => void run(() => changeDeal(d.id, { active: false }), t('club.dealEndedToast'))}>
                        {t('club.dealEnd')}
                      </button>
                    ) : null}
                    {!d.used ? (
                      <button
                        className="btn btn-soft btn-xs"
                        disabled={busy}
                        onClick={() => {
                          if (window.confirm(t('club.dealRemoveAsk'))) void run(() => removeDeal(d.id), t('club.dealRemoved'));
                        }}
                      >
                        {t('cal.remove')}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}

function DealForm({ deal, busy, onSave, onBack }: { deal: Deal | null; busy: boolean; onSave: (input: DealInput) => void; onBack: () => void }) {
  const { t, locale } = useI18n();
  const { catalog } = useHuidly();
  const [title, setTitle] = useState<Record<Lang, string>>(() => Object.fromEntries(LANGS.map((l) => [l, (deal?.title as Partial<L10n> | undefined)?.[l] ?? ''])) as Record<Lang, string>);
  const [text, setText] = useState<Record<Lang, string>>(() => Object.fromEntries(LANGS.map((l) => [l, (deal?.text as Partial<L10n> | undefined)?.[l] ?? ''])) as Record<Lang, string>);
  const [treatments, setTreatments] = useState<string[]>(deal?.treatments ?? []);
  const [kind, setKind] = useState<'price' | 'off' | 'pct'>(deal?.price != null ? 'price' : deal?.pct != null ? 'pct' : 'off');
  const [value, setValue] = useState(String(deal?.price ?? deal?.off ?? deal?.pct ?? '').replace('.', ','));
  const [from, setFrom] = useState(deal?.from ?? todayKey());
  const [until, setUntil] = useState(deal?.until ?? '');
  const [active, setActive] = useState(deal?.active ?? true);
  const [more, setMore] = useState(false);
  const amount = euros(value);
  const valid =
    title.nl.trim() && treatments.length > 0 && Number.isFinite(amount) && (kind === 'price' ? amount >= 0 : amount > 0) && (kind !== 'pct' || amount <= 100) && from && (!until || until >= from);
  const groups = useMemo(() => catalog?.treatments ?? [], [catalog]);
  return (
    <form
      className="req-form club-deal-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        const own = (v: Record<Lang, string>) => Object.fromEntries(LANGS.filter((l) => v[l].trim()).map((l) => [l, v[l].trim()]));
        onSave({
          title: own(title),
          text: Object.keys(own(text)).length ? own(text) : null,
          treatments,
          price: kind === 'price' ? amount : null,
          off: kind === 'off' ? amount : null,
          pct: kind === 'pct' ? Math.round(amount) : null,
          from,
          until: until || null,
          active,
        });
      }}
    >
      <label className="req-wide">
        <span>{t('club.dealTitle')}</span>
        <input required maxLength={80} value={title.nl} onChange={(e) => setTitle({ ...title, nl: e.target.value })} dir="auto" />
      </label>
      <label className="req-wide">
        <span>{t('club.dealText')}</span>
        <textarea rows={2} maxLength={300} value={text.nl} onChange={(e) => setText({ ...text, nl: e.target.value })} dir="auto" />
      </label>
      <button type="button" className="req-link req-wide" onClick={() => setMore((v) => !v)}>
        {t(more ? 'club.dealLangsHide' : 'club.dealLangs')}
      </button>
      {more
        ? LANGS.filter((l) => l !== 'nl').map((l) => (
            <div className="req-wide club-deal-lang" key={l}>
              <label>
                <span>
                  {t('club.dealTitle')} · {l.toUpperCase()}
                </span>
                <input maxLength={80} value={title[l]} onChange={(e) => setTitle({ ...title, [l]: e.target.value })} dir="auto" />
              </label>
              <label>
                <span>
                  {t('club.dealText')} · {l.toUpperCase()}
                </span>
                <input maxLength={300} value={text[l]} onChange={(e) => setText({ ...text, [l]: e.target.value })} dir="auto" />
              </label>
            </div>
          ))
        : null}
      <div className="req-wide cal-choice" role="radiogroup" aria-label={t('club.dealKind')}>
        <span>{t('club.dealKind')}</span>
        <div className="req-seg">
          {(['off', 'pct', 'price'] as const).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>
              {t(`club.dealKind.${k}`)}
            </button>
          ))}
        </div>
      </div>
      <label>
        <span>{t(kind === 'pct' ? 'club.dealPctLabel' : 'club.dealEuroLabel')}</span>
        <input inputMode="decimal" required value={value} onChange={(e) => setValue(e.target.value)} dir="ltr" />
      </label>
      <label>
        <span>{t('club.dealFrom')}</span>
        <input type="date" required value={from} onChange={(e) => setFrom(e.target.value)} />
      </label>
      <label>
        <span>{t('club.dealUntil')}</span>
        <input type="date" value={until} min={from} onChange={(e) => setUntil(e.target.value)} />
      </label>
      <label className="toggle-line">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        <span>{t('club.dealActive')}</span>
      </label>
      <fieldset className="req-wide club-deal-treatments">
        <legend>{t('club.dealTreatments')}</legend>
        {groups.map((x) => (
          <label key={x.id} className="toggle-line">
            <input type="checkbox" checked={treatments.includes(x.id)} onChange={(e) => setTreatments((list) => (e.target.checked ? [...list, x.id] : list.filter((y) => y !== x.id)))} />
            <span>{textOf(x.name, locale, x.id)}</span>
          </label>
        ))}
      </fieldset>
      {!treatments.length ? <p className="req-who req-wide">{t('club.dealPickOne')}</p> : null}
      <div className="req-actions req-wide">
        <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !valid}>
          <Icon name="check" size={15} /> {t('cal.save')}
        </button>
        <button className="btn btn-soft btn-sm" type="button" onClick={onBack} disabled={busy}>
          {t('req.back')}
        </button>
      </div>
    </form>
  );
}
