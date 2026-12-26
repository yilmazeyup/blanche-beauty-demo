import { LOCALES } from '@blanche/shared';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';

import { HuidlyError } from '../huidly/client';
import { useHuidly } from '../huidly/data';
import { euros } from '../huidly/money';
import { useResource } from '../huidly/resource';
import {
  automationsLoad,
  BOOKING_DEFAULTS,
  Changed,
  savePiece,
  STORE_PATH,
  teamChange,
  teamInvite,
  teamLoad,
  type Automations,
  type AutomationSettings,
  type BookingSettings,
  type ClientMailSettings,
  type Hours,
  type LocationSettings,
  type PriceSettings,
  type SettingsKey,
  type StoreItem,
  type TeamList,
  type TreatmentSettings,
} from '../huidly/settings';
import { studioFace } from '../huidly/time';
import { Accent, useI18n, type MessageKey } from '../i18n';
import { Icon } from './Icon';
import { Head, useToast } from './ui';

// The studio's settings, for the admins (go-live, 20 Dec 2026): online booking, opening hours, the treatments' minutes
// and prices, mail to clients, what Huidly sends by itself, and who of the team can sign in. Each part is the same
// piece Huidly's own program keeps; saving one answers for the website and the app within minutes.

const WEEK = [1, 2, 3, 4, 5, 6, 0];
const QUARTERS = Array.from({ length: (23 * 60 - 6 * 60) / 15 + 1 }, (_, i) => 6 * 60 + i * 15).map((m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);

type Items = { items: StoreItem<unknown>[] };

function useSaver<T>(key: SettingsKey, item: StoreItem<T> | undefined) {
  const { t } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const save = async (value: T | null) => {
    setBusy(true);
    setError(null);
    try {
      await savePiece<T>(key, value, item?.version ?? null);
      toast(t('set.saved'));
      return true;
    } catch (e) {
      setError(e instanceof Changed ? 'set.err.changed' : e instanceof HuidlyError && e.code === 'admin-only' ? 'set.err.admin' : 'hy.err.generic');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, save };
}

function Part({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <section className="set-part">
      <header>
        <h3>{title}</h3>
        <p>{sub}</p>
      </header>
      <div className="set-body">{children}</div>
    </section>
  );
}

function SaveBar({ busy, dirty, error, onReset, children }: { busy: boolean; dirty: boolean; error: MessageKey | null; onReset: () => void; children?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="set-save">
      <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !dirty}>
        <Icon name="check" size={15} /> {t('cal.save')}
      </button>
      <button className="btn btn-soft btn-sm" type="button" disabled={busy || !dirty} onClick={onReset}>
        {t('cal.h.discard')}
      </button>
      {children}
      {error ? (
        <span className="req-error" role="alert">
          {t(error)}
        </span>
      ) : null}
    </div>
  );
}

export function SettingsScreen() {
  const { t } = useI18n();
  const store = useResource<Items>(STORE_PATH);
  const item = <T,>(key: SettingsKey) => store.data?.items.find((i) => i.key === key) as StoreItem<T> | undefined;
  return (
    <section id="settings" className="panel settings-panel">
      <Head title={<Accent text={t('set.title')} />} sub={t('set.sub')} />
      {store.status === 'loading' ? <p className="muted">{t('req.loading')}</p> : null}
      {store.status === 'error' ? (
        <p className="req-offline" role="alert">
          {t('hy.err.offline')}
          <button className="btn btn-soft btn-xs" onClick={store.reload}>
            {t('req.retry')}
          </button>
        </p>
      ) : null}
      {store.status === 'ready' ? (
        <div className="set-grid">
          <BookingPart item={item<BookingSettings>('portal.settings')} />
          <HoursPart item={item<LocationSettings>('settings.locations')} />
          <TreatmentsPart minutes={item<TreatmentSettings>('catalog.treatments')} prices={item<PriceSettings>('settings.prices')} />
          <MailPart item={item<ClientMailSettings>('settings.clientMail')} automations={item<AutomationSettings>('settings.automations')} />
          <TeamPart />
        </div>
      ) : null}
    </section>
  );
}

// ── Online booking ────────────────────────────────────────────────────────

function BookingPart({ item }: { item: StoreItem<BookingSettings> | undefined }) {
  const { t, say } = useI18n();
  const { catalog } = useHuidly();
  const stored = useMemo(() => ({ ...BOOKING_DEFAULTS, ...(item?.value ?? {}) }), [item]);
  const [draft, setDraft] = useState(stored);
  useEffect(() => setDraft(stored), [stored]);
  const { busy, error, save } = useSaver<BookingSettings>('portal.settings', item);
  const dirty = JSON.stringify(draft) !== JSON.stringify(stored);
  const toggle = (list: 'closedTreatments' | 'closedSpecialists', id: string, closed: boolean) =>
    setDraft((d) => ({ ...d, [list]: closed ? [...d[list].filter((x) => x !== id), id] : d[list].filter((x) => x !== id) }));
  const num = (v: string, min: number, max: number, fallback: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  return (
    <Part title={t('set.booking')} sub={t('set.bookingSub')}>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void save(draft);
        }}
      >
        <label className="toggle-line set-big">
          <input type="checkbox" checked={draft.open} onChange={(e) => setDraft({ ...draft, open: e.target.checked })} />
          <span>{t(draft.open ? 'set.bookingOpen' : 'set.bookingClosed')}</span>
        </label>
        <div className="set-fields">
          <label>
            <span>{t('set.minHours')}</span>
            <input type="number" min={0} max={672} value={draft.minHours} onChange={(e) => setDraft({ ...draft, minHours: num(e.target.value, 0, 672, 0) })} />
          </label>
          <label>
            <span>{t('set.maxWeeks')}</span>
            <input type="number" min={1} max={52} value={draft.maxWeeks} onChange={(e) => setDraft({ ...draft, maxWeeks: num(e.target.value, 1, 52, 16) })} />
          </label>
        </div>
        <label className="toggle-line">
          <input type="checkbox" checked={draft.allowCancel} onChange={(e) => setDraft({ ...draft, allowCancel: e.target.checked })} />
          <span>{t('set.allowCancel')}</span>
        </label>
        {draft.allowCancel ? (
          <div className="set-fields">
            <label>
              <span>{t('set.cancelHours')}</span>
              <input type="number" min={0} max={672} value={draft.cancelHours} onChange={(e) => setDraft({ ...draft, cancelHours: num(e.target.value, 0, 672, 24) })} />
            </label>
          </div>
        ) : null}
        <fieldset className="set-checks">
          <legend>{t('set.onlineTreatments')}</legend>
          {(catalog?.treatments ?? []).map((x) => (
            <label key={x.id} className="toggle-line">
              <input type="checkbox" checked={!draft.closedTreatments.includes(x.id)} onChange={(e) => toggle('closedTreatments', x.id, !e.target.checked)} />
              <span>{say(x.name, x.id)}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="set-checks">
          <legend>{t('set.onlineStylists')}</legend>
          {(catalog?.specialists ?? []).map((x) => (
            <label key={x.id} className="toggle-line">
              <input type="checkbox" checked={!draft.closedSpecialists.includes(x.id)} onChange={(e) => toggle('closedSpecialists', x.id, !e.target.checked)} />
              <span>{x.name}</span>
            </label>
          ))}
        </fieldset>
        <SaveBar busy={busy} dirty={dirty} error={error} onReset={() => setDraft(stored)} />
      </form>
    </Part>
  );
}

// ── Opening hours ─────────────────────────────────────────────────────────

function HoursPart({ item }: { item: StoreItem<LocationSettings> | undefined }) {
  const { t, weekday } = useI18n();
  const { catalog } = useHuidly();
  const locations = catalog?.locations ?? [];
  const [place, setPlace] = useState(locations[0]?.id ?? '');
  const loc = locations.find((l) => l.id === place) ?? locations[0];
  // The hours as they count now: the catalogue's with the studio's own over them (the catalogue already has those).
  const stored = useMemo(() => {
    const own = item?.value?.[loc?.id ?? ''] ?? {};
    const hours: Record<string, Hours> = {};
    for (const d of WEEK) hours[String(d)] = (own.hours && String(d) in own.hours ? own.hours[String(d)] : loc?.hours[String(d)]) ?? null;
    return { hours, address: own.address ?? loc?.address ?? '', phone: own.phone ?? loc?.phone ?? '' };
  }, [item, loc]);
  const [draft, setDraft] = useState(stored);
  useEffect(() => setDraft(stored), [stored]);
  const { busy, error, save } = useSaver<LocationSettings>('settings.locations', item);
  const dirty = JSON.stringify(draft) !== JSON.stringify(stored);
  const valid = Object.values(draft.hours).every((h) => !h || h.open < h.close);
  if (!loc) return null;
  const setDay = (d: number, h: Hours) => setDraft((x) => ({ ...x, hours: { ...x.hours, [String(d)]: h } }));
  return (
    <Part title={t('set.hours')} sub={t('set.hoursSub')}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          const all = { ...(item?.value ?? {}) };
          all[loc.id] = { ...(all[loc.id] ?? {}), hours: draft.hours, ...(draft.address.trim() ? { address: draft.address.trim() } : {}), ...(draft.phone.trim() ? { phone: draft.phone.trim() } : {}) };
          void save(all);
        }}
      >
        {locations.length > 1 ? (
          <label>
            <span>{t('set.location')}</span>
            <select value={loc.id} onChange={(e) => setPlace(e.target.value)}>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.city}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <ul className="set-hours">
          {WEEK.map((d) => {
            const h = draft.hours[String(d)];
            return (
              <li key={d}>
                <b>{weekday(new Date(2026, 0, 4 + d)).replace(/^./, (c) => c.toUpperCase())}</b>
                <label className="toggle-line">
                  <input type="checkbox" checked={Boolean(h)} onChange={(e) => setDay(d, e.target.checked ? { open: '09:00', close: '18:00' } : null)} />
                  <span>{t(h ? 'set.open' : 'cal.closed')}</span>
                </label>
                {h ? (
                  <span className="set-times">
                    <select aria-label={t('cal.from')} value={h.open} onChange={(e) => setDay(d, { ...h, open: e.target.value })}>
                      {QUARTERS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                    <span aria-hidden="true">–</span>
                    <select aria-label={t('cal.to')} value={h.close} onChange={(e) => setDay(d, { ...h, close: e.target.value })}>
                      {QUARTERS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className="set-fields">
          <label>
            <span>{t('set.address')}</span>
            <input maxLength={120} value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
          </label>
          <label>
            <span>{t('cal.phone')}</span>
            <input type="tel" maxLength={30} value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} dir="ltr" />
          </label>
        </div>
        {!valid ? <p className="req-error">{t('set.err.hours')}</p> : null}
        <p className="muted">{t('set.hoursNote')}</p>
        <SaveBar busy={busy} dirty={dirty && valid} error={error} onReset={() => setDraft(stored)} />
      </form>
    </Part>
  );
}

// ── Treatments: minutes and prices ────────────────────────────────────────

function TreatmentsPart({ minutes, prices }: { minutes: StoreItem<TreatmentSettings> | undefined; prices: StoreItem<PriceSettings> | undefined }) {
  const { t, say, eurExact } = useI18n();
  const { catalog } = useHuidly();
  const treatments = catalog?.treatments ?? [];
  const stored = useMemo(
    () => Object.fromEntries(treatments.map((x) => [x.id, { minutes: String(x.minutes), price: String(x.priceFrom).replace('.', ',') }])) as Record<string, { minutes: string; price: string }>,
    [treatments],
  );
  const [draft, setDraft] = useState(stored);
  useEffect(() => setDraft(stored), [stored]);
  const saveMinutes = useSaver<TreatmentSettings>('catalog.treatments', minutes);
  const savePrices = useSaver<PriceSettings>('settings.prices', prices);
  const busy = saveMinutes.busy || savePrices.busy;
  const changed = treatments.filter((x) => draft[x.id] && (draft[x.id].minutes !== stored[x.id]?.minutes || draft[x.id].price !== stored[x.id]?.price));
  const valid = changed.every((x) => {
    const m = Number(draft[x.id].minutes);
    const p = euros(draft[x.id].price);
    return Number.isInteger(m) && m >= 5 && m <= 480 && Number.isFinite(p) && p >= 0 && p <= 5000;
  });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || !changed.length) return;
    const m = { ...(minutes?.value ?? {}) };
    const p = { ...(prices?.value ?? {}) };
    let mDirty = false;
    let pDirty = false;
    for (const x of changed) {
      if (draft[x.id].minutes !== stored[x.id].minutes) {
        m[x.id] = { ...(m[x.id] ?? {}), minutes: Number(draft[x.id].minutes) };
        mDirty = true;
      }
      if (draft[x.id].price !== stored[x.id].price) {
        p[x.id] = Math.round(euros(draft[x.id].price) * 100) / 100;
        pDirty = true;
      }
    }
    if (mDirty && !(await saveMinutes.save(m))) return;
    if (pDirty) await savePrices.save(p);
  };
  const own = (id: string) => Boolean(minutes?.value?.[id]?.minutes !== undefined || prices?.value?.[id] !== undefined);
  const reset = async (id: string) => {
    if (minutes?.value?.[id]?.minutes !== undefined) {
      const m = { ...(minutes.value ?? {}) };
      const { minutes: _gone, ...rest } = m[id] ?? {};
      if (Object.keys(rest).length) m[id] = rest;
      else delete m[id];
      if (!(await saveMinutes.save(Object.keys(m).length ? m : null))) return;
    }
    if (prices?.value?.[id] !== undefined) {
      const p = { ...(prices.value ?? {}) };
      delete p[id];
      await savePrices.save(Object.keys(p).length ? p : null);
    }
  };
  return (
    <Part title={t('set.treatments')} sub={t('set.treatmentsSub')}>
      <form onSubmit={(e) => void submit(e)}>
        <div className="set-table" role="table">
          <div className="set-row is-head" role="row">
            <span role="columnheader">{t('cal.treatment')}</span>
            <span role="columnheader">{t('req.minutes')}</span>
            <span role="columnheader">{t('set.price')}</span>
            <span role="columnheader" />
          </div>
          {treatments.map((x) => (
            <div key={x.id} className="set-row" role="row">
              <span role="cell">
                {say(x.name, x.id)}
                {x.priceTo ? <small> · {t('set.upTo', { price: eurExact(x.priceTo) })}</small> : null}
              </span>
              <span role="cell">
                <input type="number" min={5} max={480} step={5} aria-label={`${say(x.name, x.id)} · ${t('req.minutes')}`} value={draft[x.id]?.minutes ?? ''} onChange={(e) => setDraft({ ...draft, [x.id]: { ...draft[x.id], minutes: e.target.value } })} />
              </span>
              <span role="cell">
                <input inputMode="decimal" aria-label={`${say(x.name, x.id)} · ${t('set.price')}`} value={draft[x.id]?.price ?? ''} onChange={(e) => setDraft({ ...draft, [x.id]: { ...draft[x.id], price: e.target.value } })} dir="ltr" />
              </span>
              <span role="cell">
                {own(x.id) ? (
                  <button type="button" className="req-link" disabled={busy} onClick={() => void reset(x.id)} title={t('set.resetHint')}>
                    {t('set.reset')}
                  </button>
                ) : null}
              </span>
            </div>
          ))}
        </div>
        {!valid ? <p className="req-error">{t('set.err.treatments')}</p> : null}
        <p className="muted">{t('set.treatmentsNote')}</p>
        <SaveBar busy={busy} dirty={changed.length > 0 && valid} error={saveMinutes.error ?? savePrices.error} onReset={() => setDraft(stored)} />
      </form>
    </Part>
  );
}

// ── Mail to clients and what Huidly sends by itself ──────────────────────

/** The automatic jobs that matter for Blanche, with their options as Huidly reads them (functions/automations.js). */
const JOBS: { id: 'reminder' | 'refill' | 'aftercare' | 'review' | 'summary'; options?: { key: string; values: (number | string)[]; unit: MessageKey }[] }[] = [
  { id: 'reminder', options: [{ key: 'days', values: [1, 2], unit: 'set.daysBefore' }] },
  { id: 'refill' },
  { id: 'aftercare', options: [{ key: 'hours', values: [1, 2, 3, 4, 6], unit: 'set.hoursAfter' }] },
  { id: 'review', options: [{ key: 'days', values: [1, 2, 3, 7], unit: 'set.daysAfter' }] },
  { id: 'summary' },
];

function MailPart({ item, automations }: { item: StoreItem<ClientMailSettings> | undefined; automations: StoreItem<AutomationSettings> | undefined }) {
  const { t, num, dateShort, clock } = useI18n();
  const on = item?.value?.on === true;
  const mail = useSaver<ClientMailSettings>('settings.clientMail', item);
  const jobsSaver = useSaver<AutomationSettings>('settings.automations', automations);
  const [state, setState] = useState<Automations | null>(null);
  const [failed, setFailed] = useState(false);
  const read = () =>
    automationsLoad()
      .then((a) => {
        setState(a);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  useEffect(() => {
    void read();
  }, [automations?.version, item?.version]);
  const settings = state?.settings ?? {};
  const setJob = async (id: string, change: Record<string, unknown>) => {
    const all = { ...(automations?.value ?? {}) } as AutomationSettings;
    all[id] = { ...(settings[id] ?? { on: false }), ...(all[id] ?? {}), ...change } as AutomationSettings[string];
    if (await jobsSaver.save(all)) void read();
  };
  return (
    <Part title={t('set.mail')} sub={t('set.mailSub')}>
      <label className="toggle-line set-big">
        <input
          type="checkbox"
          checked={on}
          disabled={mail.busy}
          onChange={(e) => {
            if (!e.target.checked || window.confirm(t('set.mailOnAsk'))) void mail.save({ on: e.target.checked });
          }}
        />
        <span>{t(on ? 'set.mailOn' : 'set.mailOff')}</span>
      </label>
      <p className="muted">{t('set.mailNote')}</p>
      {mail.error ? (
        <p className="req-error" role="alert">
          {t(mail.error)}
        </p>
      ) : null}
      <span className="eyebrow">{t('set.jobs')}</span>
      {failed ? <p className="req-offline">{t('hy.err.offline')}</p> : null}
      {state ? (
        <ul className="set-jobs">
          {JOBS.filter((j) => j.id in settings || j.id === 'refill').map((j) => {
            const s = settings[j.id] ?? { on: false };
            const run = state.jobs[j.id];
            const note = state.notes[j.id];
            const last = run?.last;
            return (
              <li key={j.id}>
                <label className="toggle-line">
                  <input type="checkbox" checked={Boolean(s.on)} disabled={jobsSaver.busy} onChange={(e) => void setJob(j.id, { on: e.target.checked })} />
                  <span>
                    <b>{t(`set.job.${j.id}`)}</b>
                    <small>{t(`set.job.${j.id}Sub`)}</small>
                  </span>
                </label>
                {j.options?.map((o) => (
                  <select key={o.key} value={String(s[o.key] ?? o.values[0])} disabled={jobsSaver.busy || !s.on} onChange={(e) => void setJob(j.id, { [o.key]: Number(e.target.value) })} aria-label={t(o.unit, { n: '' })}>
                    {o.values.map((v) => (
                      <option key={v} value={v}>
                        {t(o.unit, { n: v })}
                      </option>
                    ))}
                  </select>
                ))}
                <small className="set-job-run">
                  {run ? t('set.jobRun', { today: num(run.today), week: num(run.week) }) : ''}
                  {last ? ` · ${t('set.jobLast', { when: `${dateShort(studioFace(new Date(Number(last.at) || String(last.at))))} ${clock(studioFace(new Date(Number(last.at) || String(last.at))))}` })}` : ''}
                  {note ? ` · ${t('set.jobNote')}: ${note}` : ''}
                </small>
              </li>
            );
          })}
        </ul>
      ) : null}
      {state && !state.sms.linked ? <p className="muted">{t('set.smsOff')}</p> : null}
      {jobsSaver.error ? (
        <p className="req-error" role="alert">
          {t(jobsSaver.error)}
        </p>
      ) : null}
    </Part>
  );
}

// ── The team ──────────────────────────────────────────────────────────────

const TEAM_ERRORS: Record<string, MessageKey> = {
  self: 'set.err.self',
  'last-admin': 'set.err.lastAdmin',
  'email-invalid': 'hy.err.email',
  'email-example': 'set.err.example',
  'member-unknown': 'req.err.gone',
  'admins-only': 'set.err.admin',
  offline: 'hy.err.offline',
};

function TeamPart() {
  const { t, locale } = useI18n();
  const { catalog } = useHuidly();
  const toast = useToast();
  const [team, setTeam] = useState<TeamList | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [form, setForm] = useState<{ email: string; name: string; role: 'admin' | 'staff'; job: string; specialistId: string; locale: string } | null>(null);
  useEffect(() => {
    teamLoad()
      .then(setTeam)
      .catch(() => setError('hy.err.offline'));
  }, []);
  const run = async (job: () => Promise<TeamList>, done: string | (() => string)) => {
    setBusy(true);
    setError(null);
    try {
      setTeam(await job());
      toast(typeof done === 'string' ? done : done());
      return true;
    } catch (e) {
      setError(TEAM_ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const location = catalog?.locations[0]?.id ?? 'nijmegen';
  return (
    <Part title={t('set.team')} sub={t('set.teamSub')}>
      {team ? (
        <ul className="set-team">
          {team.members.map((m) => {
            const me = m.id === team.me;
            const blocked = m.status === 'blocked';
            return (
              <li key={m.id} className={blocked ? 'is-off' : ''}>
                <div>
                  <b dir="auto">
                    {m.name || m.email}
                    {me ? <small> · {t('set.me')}</small> : null}
                  </b>
                  <span dir="ltr">{m.email}</span>
                  <small>
                    {t(m.role === 'admin' ? 'hy.role.admin' : 'hy.role.staff')}
                    {m.job ? ` · ${m.job}` : ''}
                    {m.specialistId ? ` · ${catalog?.specialists.find((s) => s.id === m.specialistId)?.name ?? m.specialistId}` : ''}
                    {blocked ? ` · ${t('set.blocked')}` : m.status === 'invited' ? ` · ${t('set.invited')}` : ''}
                  </small>
                </div>
                {!me ? (
                  <div className="req-actions">
                    <button className="btn btn-soft btn-xs" disabled={busy} onClick={() => void run(() => teamChange(m.id, { role: m.role === 'admin' ? 'staff' : 'admin' }), t('set.saved'))}>
                      {t(m.role === 'admin' ? 'set.makeStaff' : 'set.makeAdmin')}
                    </button>
                    <button
                      className="btn btn-soft btn-xs"
                      disabled={busy}
                      onClick={() => {
                        if (blocked || window.confirm(t('set.blockAsk', { name: m.name || m.email }))) void run(() => teamChange(m.id, { blocked: !blocked }), t('set.saved'));
                      }}
                    >
                      {t(blocked ? 'set.unblock' : 'set.block')}
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : error ? null : (
        <p className="muted">{t('req.loading')}</p>
      )}
      {form ? (
        <form
          className="req-form"
          onSubmit={(e) => {
            e.preventDefault();
            const email = form.email.trim();
            let mailed = false;
            void run(
              async () => {
                const answer = await teamInvite({ ...form, email, name: form.name.trim(), locationId: location });
                mailed = answer.mailed;
                return answer;
              },
              () => t(mailed ? 'set.invitedMail' : 'set.invitedNoMail', { email }),
            ).then((ok) => ok && setForm(null));
          }}
        >
          <label>
            <span>{t('cal.name')}</span>
            <input required maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} dir="auto" />
          </label>
          <label>
            <span>{t('hy.email')}</span>
            <input type="email" required maxLength={120} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} dir="ltr" />
          </label>
          <label>
            <span>{t('set.role')}</span>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as 'admin' | 'staff' })}>
              <option value="staff">{t('hy.role.staff')}</option>
              <option value="admin">{t('hy.role.admin')}</option>
            </select>
          </label>
          <label>
            <span>{t('set.jobTitle')}</span>
            <input maxLength={40} value={form.job} onChange={(e) => setForm({ ...form, job: e.target.value })} placeholder={t('set.jobTitleHint')} dir="auto" />
          </label>
          <label>
            <span>{t('set.stylist')}</span>
            <select value={form.specialistId} onChange={(e) => setForm({ ...form, specialistId: e.target.value })}>
              <option value="">–</option>
              {(catalog?.specialists ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t('top.language')}</span>
            <select value={form.locale} onChange={(e) => setForm({ ...form, locale: e.target.value })}>
              {LOCALES.map((l) => (
                <option key={l} value={l}>
                  {l.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <p className="req-who req-wide">{t('set.inviteNote')}</p>
          <div className="req-actions req-wide">
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !form.email.trim() || !form.name.trim()}>
              <Icon name="mail" size={15} /> {t('set.inviteSend')}
            </button>
            <button className="btn btn-soft btn-sm" type="button" onClick={() => setForm(null)} disabled={busy}>
              {t('req.back')}
            </button>
          </div>
        </form>
      ) : (
        <button className="btn btn-soft btn-sm" onClick={() => setForm({ email: '', name: '', role: 'staff', job: '', specialistId: '', locale })}>
          <Icon name="plus" size={15} /> {t('set.invite')}
        </button>
      )}
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
    </Part>
  );
}
