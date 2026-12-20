import { useMemo, useState, type FormEvent } from 'react';

import { HuidlyError } from '../huidly/client';
import { giftCardOf, GIFTCARDS, type GiftCard } from '../huidly/money';
import { useResource } from '../huidly/resource';
import { dayDate, studioFace } from '../huidly/time';
import { useI18n, type MessageKey } from '../i18n';
import { Icon } from './Icon';
import { codeStatusKey } from './Visit';

// The gift card codes Huidly issued (H1 contract, 20 Dec 2026), for an admin or the front desk: the balance check at the
// desk and every code with what was paid with it. A code is spent by paying a visit with "Cadeaubon" (its code).

function CardLine({ c }: { c: GiftCard }) {
  const { t, eurExact, dateShort, dateYear } = useI18n();
  return (
    <li className={`gift-code-line is-${c.status}`}>
      <div>
        <b dir="ltr">{c.code}</b>
        <span>
          {t('codes.balanceOf', { balance: eurExact(c.balance), value: eurExact(c.value) })} · {t(codeStatusKey(c.status))}
          {c.expires ? ` · ${t('codes.expires', { day: dateYear(dayDate(c.expires)) })}` : ''}
        </span>
        <small>
          {[c.order?.number, c.buyer.name || c.buyer.email, c.to ? t('gift.for', { name: c.to }) : ''].filter(Boolean).join(' · ')}
          {c.uses.length ? ` · ${t('codes.uses', { list: c.uses.map((u) => `${dateShort(studioFace(u.at))} ${eurExact(u.amount)}`).join(', ') })}` : ''}
        </small>
      </div>
    </li>
  );
}

export function GiftCodes() {
  const { t } = useI18n();
  const list = useResource<{ giftCards: GiftCard[] }>(GIFTCARDS, 120000);
  const [code, setCode] = useState('');
  const [found, setFound] = useState<GiftCard | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const cards = useMemo(() => {
    const items = list.data?.giftCards ?? [];
    return all ? items : items.filter((c) => c.status === 'active' || c.status === 'pending');
  }, [list.data, all]);
  const check = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFound(null);
    try {
      setFound(await giftCardOf(code));
    } catch (err) {
      setError(err instanceof HuidlyError && err.status === 404 ? 'codes.unknown' : 'hy.err.generic');
    } finally {
      setBusy(false);
    }
  };
  if (list.status === 'error' && list.error?.status === 404) return null;
  return (
    <div className="gift-codes-panel">
      <form className="gift-check" onSubmit={(e) => void check(e)}>
        <label>
          <span>{t('codes.check')}</span>
          <input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="12345678" dir="ltr" pattern="[0-9 ]{6,14}" required />
        </label>
        <button className="btn btn-soft btn-sm" type="submit" disabled={busy}>
          <Icon name="gift" size={15} /> {t('codes.checkNow')}
        </button>
      </form>
      {error ? (
        <p className="req-error" role="alert">
          {t(error)}
        </p>
      ) : null}
      {found ? (
        <ul className="gift-code-list is-found">
          <CardLine c={found} />
        </ul>
      ) : null}
      <div className="gift-codes-head">
        <span className="eyebrow">{t('codes.title')}</span>
        <div className="req-seg" role="group" aria-label={t('codes.title')}>
          <button className={!all ? 'is-on' : ''} aria-pressed={!all} onClick={() => setAll(false)}>
            {t('codes.st.active')}
          </button>
          <button className={all ? 'is-on' : ''} aria-pressed={all} onClick={() => setAll(true)}>
            {t('req.all')}
          </button>
        </div>
      </div>
      {list.status === 'ready' && !cards.length ? <p className="muted">{t('codes.none')}</p> : null}
      {cards.length ? (
        <ul className="gift-code-list">
          {cards.map((c) => (
            <CardLine key={c.code} c={c} />
          ))}
        </ul>
      ) : null}
      <p className="muted">{t('codes.how')}</p>
    </div>
  );
}
