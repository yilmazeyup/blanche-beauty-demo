import { studioHours } from '@blanche/shared';
import type { CSSProperties } from 'react';

import { hourOf } from '../data/format';
import { HAWIN_STATION, phaseOf, type Appt, type Station } from '../data/day';
import { Accent, useI18n } from '../i18n';
import { Head } from './ui';

/**
 * Today per stylist on one timeline: blocks in the colour of the craft, a line for now, new app bookings marked. While
 * the panel is connected to Huidly, Hawin's row under the demo team holds the studio's real, confirmed requests.
 */
export function Agenda({ appts, day, now, today, stations }: { appts: Appt[]; day: Date; now: Date; today: boolean; stations: Station[] }) {
  const { t, text, clock } = useI18n();
  const hours = studioHours(day) ?? { open: 9, close: 21 };
  const span = hours.close - hours.open;
  const at = (date: Date) => Math.min(100, Math.max(0, ((hourOf(date) - hours.open) / span) * 100));
  const nowAt = today ? Math.min(100, Math.max(0, ((hourOf(now) - hours.open) / span) * 100)) : -1;
  return (
    <section id="agenda" className="panel">
      <Head title={<Accent text={t('agenda.title')} />} sub={t('agenda.sub')} />
      <div className="agenda" style={{ '--hours': span } as CSSProperties}>
        <div className="agenda-hours">
          <span />
          <div>
            {Array.from({ length: span + 1 }, (_, i) => (
              <span key={i} style={{ insetInlineStart: `${(i / span) * 100}%` }}>
                {hours.open + i}
              </span>
            ))}
          </div>
        </div>
        {stations.map(({ stylist, index }, row) => {
          const real = index === HAWIN_STATION;
          const own = appts.filter((a) => a.station === index);
          return (
            <div key={stylist.id} className={`agenda-row ${real ? 'is-real' : ''}`}>
              <span className={`agenda-who craft-${real ? 'real' : stylist.crafts[0]}`}>
                {stylist.name}
                {real ? <small>{t('agenda.huidly')}</small> : null}
              </span>
              <div className="agenda-track">
                {own.map((a) => {
                  const phase = today ? phaseOf(a, now) : 'later';
                  const fresh = a.bookedAt && now.getTime() - a.bookedAt.getTime() < 45 * 60000;
                  return (
                    <div
                      key={a.id}
                      className={`block craft-${a.service.category} phase-${phase} ${fresh ? 'is-new' : ''} ${a.huidly ? 'is-real' : ''}`}
                      style={{ insetInlineStart: `${at(a.start)}%`, width: `${at(a.end) - at(a.start)}%` }}
                      title={`${clock(a.start)}–${clock(a.end)} · ${a.client} · ${text(a.service.name)}`}
                    >
                      <b>{a.client}</b>
                      <span>
                        {a.huidly ? `${clock(a.start)} · ` : ''}
                        {text(a.service.name)}
                      </span>
                      {a.huidly ? (
                        <em>{t(a.huidly.channel === 'app' ? 'agenda.viaApp' : 'agenda.viaSite')}</em>
                      ) : fresh ? (
                        <em>{t('agenda.new')}</em>
                      ) : a.firstVisit ? (
                        <em>{t('agenda.first')}</em>
                      ) : null}
                    </div>
                  );
                })}
                {real && !own.length ? <span className="agenda-empty">{t('agenda.hawinEmpty')}</span> : null}
                {nowAt >= 0 ? (
                  <div className="now-line" style={{ insetInlineStart: `${nowAt}%` }}>
                    {row === 0 ? <span>{clock(now)}</span> : null}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
