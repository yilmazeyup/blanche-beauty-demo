import { useMemo, useState, useSyncExternalStore, type FormEvent } from 'react';

import { HuidlyError, seesMoney, useHuidlyTeam } from '../huidly/client';
import { addNote, CLIENTS, clientPath, editNote, patchClient, removeNote, type ClientFile, type ClientNote, type ClientRow } from '../huidly/clients';
import { levelName, memberSearchPath, type MemberHit } from '../huidly/club';
import { specialistFor, useHuidly, type LiveOrder, type LiveRequest } from '../huidly/data';
import { useResource } from '../huidly/resource';
import { dayDate, studioFace } from '../huidly/time';
import { Accent, useI18n, type MessageKey } from '../i18n';
import { openMember } from '../openMember';
import { NoteChips } from './agenda/Extras';
import { treatmentName } from './agenda/model';
import { Drawer } from './agenda/Panels';
import { giftLine } from './GiftOrders';
import { Icon } from './Icon';
import { Head, useToast } from './ui';
import { codeStatusKey, VisitChip } from './Visit';
import { wishOf } from './Waitlist';

// Blanche's clients over all time, from Huidly (H1 contract of 20 Dec 2026): the list with search, and each client's
// file: how to reach her (her name and phone can be changed here), every visit with what happened, her orders, waiting
// list and gift cards, the refill reminders she got, and the team's notes about her.

// ── Which client file is open (from anywhere: the agenda, the studio, the lists) ──

let openKey: string | null = null;
const listeners = new Set<() => void>();
export function openClient(key: string | null) {
  openKey = key;
  listeners.forEach((l) => l());
}
const useOpenKey = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => openKey,
  );

/** The client file over the page, wherever it was opened. */
export function ClientDrawerHost() {
  const key = useOpenKey();
  return key ? <ClientFileDrawer key={key} clientKey={key} onClose={() => openClient(null)} /> : null;
}

const ERRORS: Record<string, MessageKey> = {
  'name-invalid': 'clients.err.name',
  'phone-invalid': 'clients.err.phone',
  'not-yours': 'clients.err.notYours',
  'not-found': 'req.err.gone',
  offline: 'hy.err.offline',
};
const errorOf = (e: unknown): MessageKey => ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic';

const STATUS: Record<LiveRequest['status'], MessageKey> = { requested: 'req.status.requested', confirmed: 'req.status.confirmed', cancelled: 'req.status.cancelled' };

/** The client list: every client Huidly knows for Blanche, searchable by name, e-mail address or phone. */
export function ClientsScreen() {
  const { t, num, eurExact, dateShort } = useI18n();
  const money = seesMoney(useHuidlyTeam());
  const list = useResource<{ clients: ClientRow[] }>(CLIENTS, 60000);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'recent' | 'name' | 'visits'>('recent');
  const rows = useMemo(() => {
    const all = list.data?.clients ?? [];
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const digits = q.replace(/\D/g, '');
    const found = words.length
      ? all.filter((c) => {
          const text = `${c.name} ${c.email}`.toLowerCase();
          return words.every((w) => text.includes(w)) || (digits.length >= 4 && c.phone.replace(/\D/g, '').includes(digits));
        })
      : all;
    const last = (c: ClientRow) => c.nextVisit ?? c.lastVisit ?? c.since ?? '';
    return [...found].sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'visits' ? b.visits - a.visits || a.name.localeCompare(b.name) : last(b).localeCompare(last(a))));
  }, [list.data, q, sort]);
  const day = (iso: string | null) => (iso ? dateShort(iso.length <= 10 ? dayDate(iso) : studioFace(iso)) : '–');

  return (
    <section id="clients" className="panel clients-panel">
      <Head title={<Accent text={t('clients.title')} />} sub={t(money ? 'clients.sub' : 'clients.subNoMoney')}>
        <div className="req-seg" role="group" aria-label={t('clients.sort')}>
          {(['recent', 'name', 'visits'] as const).map((s) => (
            <button key={s} className={sort === s ? 'is-on' : ''} aria-pressed={sort === s} onClick={() => setSort(s)}>
              {t(`clients.sort.${s}`)}
            </button>
          ))}
        </div>
      </Head>
      <label className="clients-search">
        <Icon name="user" size={16} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('clients.search')} aria-label={t('clients.search')} />
        {list.data ? <small>{t('clients.count', { n: num(rows.length), all: num(list.data.clients.length) })}</small> : null}
      </label>
      {list.status === 'loading' ? <p className="muted">{t('req.loading')}</p> : null}
      {list.status === 'error' ? (
        <p className="req-offline" role="alert">
          {t(list.error?.status === 404 ? 'clients.notYet' : 'hy.err.offline')}
          <button className="btn btn-soft btn-xs" onClick={list.reload}>
            {t('req.retry')}
          </button>
        </p>
      ) : null}
      {list.status === 'ready' && !rows.length ? <p className="muted">{t(q ? 'clients.noneFound' : 'clients.empty')}</p> : null}
      {rows.length ? (
        <div className="clients-table" role="table" aria-label={t('clients.title')}>
          <div className="clients-row is-head" role="row">
            <span role="columnheader">{t('clients.col.name')}</span>
            <span role="columnheader">{t('clients.col.contact')}</span>
            <span role="columnheader">{t('clients.col.visits')}</span>
            <span role="columnheader">{t('clients.col.last')}</span>
            <span role="columnheader">{t('clients.col.next')}</span>
            {money ? <span role="columnheader">{t('clients.col.spent')}</span> : null}
          </div>
          {rows.map((c) => (
            <button key={c.key} className="clients-row" role="row" onClick={() => openClient(c.key)}>
              <span role="cell" className="clients-name">
                <b dir="auto">{c.name || c.email || c.phone || '·'}</b>
                <small>
                  {c.account ? t('clients.account') : t('clients.noAccount')}
                  {c.notes ? ` · ${t('clients.notesCount', { n: c.notes })}` : ''}
                  {c.noShows ? ` · ${t('clients.noShows', { n: c.noShows })}` : ''}
                </small>
              </span>
              <span role="cell" className="clients-contact" dir="ltr">
                {c.email ? <span>{c.email}</span> : null}
                {c.phone ? <span>{c.phone}</span> : null}
              </span>
              <span role="cell">{num(c.visits)}</span>
              <span role="cell">{day(c.lastVisit)}</span>
              <span role="cell">{day(c.nextVisit)}</span>
              {money ? <span role="cell">{c.spent !== undefined ? eurExact(c.spent) : '–'}</span> : null}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** One client's file, in a drawer over the page. */
function ClientFileDrawer({ clientKey, onClose }: { clientKey: string; onClose: () => void }) {
  const i18n = useI18n();
  const { t, num, eurExact, dateShort, dateYear, clock, monthYear, say } = i18n;
  const team = useHuidlyTeam();
  const money = seesMoney(team);
  const hy = useHuidly();
  const file = useResource<ClientFile>(clientPath(clientKey));
  const f = file.data;
  const member = useResource<{ members: MemberHit[] }>(f?.client.email ? memberSearchPath(f.client.email) : null);
  const hit = member.data?.members.find((m) => m.email.toLowerCase() === f?.client.email.toLowerCase());
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await patchClient(clientKey, { name: name.trim(), phone: phone.trim() });
      setEditing(false);
      toast(t('clients.saved'));
    } catch (err) {
      setError(errorOf(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleRefill = async () => {
    if (!f) return;
    setBusy(true);
    setError(null);
    try {
      await patchClient(clientKey, { refillReminders: !(f.client.refillReminders ?? true) });
    } catch (err) {
      setError(errorOf(err));
    } finally {
      setBusy(false);
    }
  };

  const visits = f?.appointments ?? [];
  const done = visits.filter((a) => a.status === 'confirmed' && a.start && studioFace(a.start).getTime() <= Date.now());
  const title = f ? f.client.name || f.client.email || f.client.phone || '·' : t('req.loading');
  return (
    <Drawer title={title} chip={f ? <span className={`chip ${f.client.account ? 'chip-mint' : 'chip-off'}`}>{t(f.client.account ? 'clients.account' : 'clients.noAccount')}</span> : undefined} onClose={onClose}>
      {file.status === 'loading' ? <p className="muted">{t('req.loading')}</p> : null}
      {file.status === 'error' ? (
        <p className="req-offline" role="alert">
          {t(file.error?.status === 404 ? 'clients.notYet' : 'hy.err.offline')}
        </p>
      ) : null}
      {f ? (
        <>
          <div className="cal-contact">
            {f.client.email ? (
              <a href={`mailto:${f.client.email}`} dir="ltr">
                <Icon name="mail" size={14} /> {f.client.email}
              </a>
            ) : null}
            {f.client.phone ? (
              <a href={`tel:${f.client.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
                <Icon name="phone" size={14} /> {f.client.phone}
              </a>
            ) : (
              <span className="req-none">{t('req.noPhone')}</span>
            )}
            {!editing ? (
              <button
                type="button"
                className="req-link"
                onClick={() => {
                  setName(f.client.name);
                  setPhone(f.client.phone);
                  setEditing(true);
                }}
              >
                {t('clients.edit')}
              </button>
            ) : null}
          </div>
          {editing ? (
            <form className="req-form" onSubmit={save}>
              <label className="req-wide">
                <span>{t('cal.name')}</span>
                <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} dir="auto" />
              </label>
              <label className="req-wide">
                <span>{t('cal.phone')}</span>
                <input type="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" />
              </label>
              {f.client.account ? <p className="req-who req-wide">{t('clients.editAccount')}</p> : null}
              <div className="req-actions req-wide">
                <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !name.trim()}>
                  <Icon name="check" size={15} /> {t('cal.save')}
                </button>
                <button className="btn btn-soft btn-sm" type="button" onClick={() => setEditing(false)} disabled={busy}>
                  {t('req.back')}
                </button>
              </div>
            </form>
          ) : null}

          <div className="client-facts-row">
            <span>
              <em>{t('clients.since')}</em> {f.client.since ? monthYear(studioFace(f.client.since)) : '–'}
            </span>
            <span>
              <em>{t('clients.col.visits')}</em> {num(done.length)}
            </span>
            {f.client.birthDate ? (
              <span>
                <em>{t('clients.birthday')}</em> {dateShort(dayDate(f.client.birthDate)).replace(/^\S+\s/, '')}
              </span>
            ) : null}
            {money ? (
              <span>
                <em>{t('clients.col.spent')}</em> {eurExact(visits.reduce((sum, a) => sum + (a.visit?.paid?.amount ?? 0), 0))}
              </span>
            ) : null}
          </div>

          {hit ? (
            <p className="client-club">
              <Icon name="crown" size={15} /> {t('clients.club', { level: levelName(hit.level), stamps: hit.stamps })}
              {money && hit.points !== undefined ? ` · ${t('club.points', { n: num(hit.points) })}` : ''}
              <button type="button" className="req-link" onClick={() => openMember(hit.id)}>
                {t('clients.openClub')}
              </button>
            </p>
          ) : null}

          {f.client.refillReminders !== undefined ? (
            <label className="toggle-line">
              <input type="checkbox" checked={f.client.refillReminders} disabled={busy} onChange={() => void toggleRefill()} />
              <span>{t('clients.refillReminders')}</span>
            </label>
          ) : null}

          <Notes clientKey={clientKey} notes={f.notes} />

          <span className="eyebrow">{t('clients.visits')}</span>
          {visits.length ? (
            <ol className="history client-visits">
              {visits.map((a) => {
                const at = a.start ? studioFace(a.start) : null;
                return (
                  <li key={a.id}>
                    <span className={`dot craft-${hy.catalog?.treatments.find((x) => x.id === a.treatment)?.category ?? 'nails'}`} />
                    <div>
                      <b>{treatmentName(a, hy.catalog, say)}</b>
                      <span>
                        {at ? `${dateShort(at)} ${clock(at)}` : t('req.asked', { day: dateShort(dayDate(a.date)), part: t(`part.${a.part}`) })} · {t('req.with', { name: specialistFor(a, hy.catalog).name })} · {t(STATUS[a.status])}
                        {a.status === 'cancelled' && a.cancelledBy === 'customer' ? ` ${t('req.byClient')}` : ''}
                      </span>
                      <VisitChip r={a} />
                      <NoteChips r={a} catalog={hy.catalog} photos={false} />
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="muted">{t('clients.noVisits')}</p>
          )}

          {f.orders.length ? (
            <>
              <span className="eyebrow">{t('clients.orders')}</span>
              <ul className="client-list">
                {f.orders.map((o) => (
                  <OrderLine key={o.id} o={o} money={money} />
                ))}
              </ul>
            </>
          ) : null}

          {money && f.giftCards?.length ? (
            <>
              <span className="eyebrow">{t('clients.giftCards')}</span>
              <ul className="client-list">
                {f.giftCards.map((g) => (
                  <li key={g.code}>
                    <b dir="ltr">{g.code}</b> · {t('codes.balanceOf', { balance: eurExact(g.balance), value: eurExact(g.value) })} · {t(codeStatusKey(g.status))}
                    {g.expires ? ` · ${t('codes.expires', { day: dateYear(dayDate(g.expires)) })}` : ''}
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {f.waitlist.length ? (
            <>
              <span className="eyebrow">{t('clients.waitlist')}</span>
              <ul className="client-list">
                {f.waitlist.map((w) => (
                  <li key={w.id}>
                    {say(w.treatmentName, w.treatment)} · {wishOf(w, i18n)} · {t(`wait.st.${w.status}`)}
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {f.refills.length ? (
            <>
              <span className="eyebrow">{t('clients.refills')}</span>
              <ul className="client-list">
                {f.refills.map((x) => (
                  <li key={x.id}>
                    {dateShort(studioFace(x.at))} · {say(hy.catalog?.treatments.find((y) => y.id === x.treatment)?.name, x.treatment)} · {x.auto ? t('refills.auto') : t('refills.by', { name: x.by })}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {error ? (
            <p className="req-error" role="alert">
              {t(error)}
            </p>
          ) : null}
        </>
      ) : null}
    </Drawer>
  );
}

function OrderLine({ o, money }: { o: LiveOrder; money: boolean }) {
  const i18n = useI18n();
  const { t, eurExact, dateShort } = i18n;
  return (
    <li>
      <b dir="ltr">{o.number}</b> · {dateShort(studioFace(o.createdAt))} · {giftLine(o, i18n, money)}
      {money && o.total !== undefined ? ` · ${eurExact(o.total)}` : ''} · {t(o.status === 'done' ? (o.delivery.method === 'post' ? 'gift.st.donePost' : 'gift.st.donePickup') : `gift.st.${o.status}`)}
    </li>
  );
}

/** The team's notes about her: anyone adds one; a note is changed or removed by whoever wrote it (or an admin). */
function Notes({ clientKey, notes }: { clientKey: string; notes: ClientNote[] }) {
  const { t, dateShort, clock } = useI18n();
  const [text, setText] = useState('');
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await job();
      return true;
    } catch (e) {
      setError(errorOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="client-notes">
      <span className="eyebrow">{t('clients.notes')}</span>
      <form
        className="client-note-new"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) void run(() => addNote(clientKey, text.trim())).then((ok) => ok && setText(''));
        }}
      >
        <textarea rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('clients.notePlaceholder')} aria-label={t('clients.notes')} dir="auto" />
        <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !text.trim()}>
          <Icon name="plus" size={15} /> {t('clients.addNote')}
        </button>
      </form>
      {notes.length ? (
        <ol className="client-note-list">
          {notes.map((n) =>
            edit?.id === n.id ? (
              <li key={n.id}>
                <textarea rows={3} maxLength={2000} value={edit.text} onChange={(e) => setEdit({ id: n.id, text: e.target.value })} aria-label={t('clients.notes')} dir="auto" autoFocus />
                <div className="req-actions">
                  <button className="btn btn-primary btn-xs" disabled={busy || !edit.text.trim()} onClick={() => void run(() => editNote(clientKey, n.id, edit.text.trim())).then((ok) => ok && setEdit(null))}>
                    {t('cal.save')}
                  </button>
                  <button className="btn btn-soft btn-xs" onClick={() => setEdit(null)} disabled={busy}>
                    {t('req.back')}
                  </button>
                </div>
              </li>
            ) : (
              <li key={n.id}>
                <p dir="auto">{n.text}</p>
                <small>
                  {n.by} · {dateShort(studioFace(n.at))} {clock(studioFace(n.at))}
                  {n.editedAt ? ` · ${t('clients.edited')}` : ''}
                  <button type="button" className="req-link" onClick={() => setEdit({ id: n.id, text: n.text })}>
                    {t('cal.change')}
                  </button>
                  <button
                    type="button"
                    className="req-link"
                    onClick={() => {
                      if (window.confirm(t('clients.removeNoteAsk'))) void run(() => removeNote(clientKey, n.id));
                    }}
                  >
                    {t('cal.remove')}
                  </button>
                </small>
              </li>
            ),
          )}
        </ol>
      ) : (
        <p className="muted">{t('clients.noNotes')}</p>
      )}
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}
