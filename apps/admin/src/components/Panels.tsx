import { polishById, type CategoryId } from '@blanche/shared';
import type { CSSProperties } from 'react';

import { dueState, type DueClient } from '../data/clients';
import type { DaySales } from '../data/live';
import { Accent, useI18n } from '../i18n';
import { PALETTE } from '../palette';
import { Head } from './ui';

const CRAFTS: CategoryId[] = ['nails', 'lashes', 'brows'];

/**
 * Clients whose set grew out, from Huidly: their last BIAB (or another treatment with a refill time) was that long ago and
 * nothing new is asked for or planned. Reminding them comes with the team's sign-in; until then this is the list.
 */
export function Refills({ due }: { due: DueClient[] }) {
  const { t, text, dateShort } = useI18n();
  return (
    <section id="refills" className="panel">
      <Head title={<Accent text={t('refills.title')} />} sub={t('refills.sub')} />
      {due.length === 0 ? <p className="muted">{t('refills.empty')}</p> : null}
      <ul className="refills">
        {due.map((c) => {
          const state = dueState(c.days);
          const shade = c.shade ? polishById(c.shade) : null;
          return (
            <li key={c.id} className={`refill state-${state}`}>
              <span className="refill-swatch" style={{ background: shade?.hex ?? 'var(--chalk)' }} />
              <div>
                <b>{c.name}</b>
                <span>
                  {shade ? `${shade.name} · ` : ''}
                  {text(c.service.name)} · {c.stylist.name} · {dateShort(c.last)}
                </span>
              </div>
              <span className={`days ${state === 'late' ? 'is-late' : ''}`}>{t('refills.days', { n: c.days })}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Sales({ week, now }: { week: DaySales[]; now: Date }) {
  const { t, eur, weekdayShort, dayMonth } = useI18n();
  const totals = week.map((d) => CRAFTS.reduce((s, c) => s + d.crafts[c], 0) + d.shop + d.booked);
  const max = Math.max(...totals, 1);
  const done = week.reduce((s, d) => s + CRAFTS.reduce((x, c) => x + d.crafts[c], 0) + d.shop, 0);
  const booked = week.reduce((s, d) => s + d.booked, 0);
  // The crafts in espresso, cacao and bordeaux, the gift cards in latte; what is still to come is drawn in fine lines.
  const colour: Record<CategoryId | 'shop', string> = { nails: PALETTE.espresso, lashes: PALETTE.cacao, brows: PALETTE.bordeaux, shop: PALETTE.latte };
  return (
    <section id="sales" className="panel">
      <Head title={<Accent text={t('sales.title')} />} sub={t('sales.sub')}>
        <div className="sales-total">
          <b>{eur(done)}</b>
          <span>
            + {eur(booked)} {t('sales.booked')}
          </span>
        </div>
      </Head>
      <div className="bars">
        {week.map((d, i) => {
          const today = d.date.toDateString() === now.toDateString();
          const parts: { key: CategoryId | 'shop' | 'booked'; value: number }[] = [...CRAFTS.map((c) => ({ key: c, value: d.crafts[c] })), { key: 'shop', value: d.shop }, { key: 'booked', value: d.booked }];
          return (
            <div key={i} className={`bar-col ${today ? 'is-today' : ''}`}>
              <span className="bar-sum">{totals[i] ? eur(totals[i]) : '–'}</span>
              <div className="bar" style={{ '--h': `${(totals[i] / max) * 100}%` } as CSSProperties}>
                {parts
                  .filter((p) => p.value > 0)
                  .map((p) => (
                    <i key={p.key} className={`seg seg-${p.key}`} style={{ flexGrow: p.value, background: p.key === 'booked' ? undefined : colour[p.key] }} />
                  ))}
              </div>
              <span className="bar-day">
                <b>{weekdayShort(d.date)}</b> {dayMonth(d.date)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="legend">
        {([...CRAFTS, 'shop'] as const).map((c) => (
          <span key={c}>
            <i style={{ background: colour[c] }} /> {t(`sales.${c}`)}
          </span>
        ))}
        <span>
          <i className="seg-booked" /> {t('sales.booked')}
        </span>
      </div>
    </section>
  );
}
