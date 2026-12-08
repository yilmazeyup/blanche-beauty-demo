import { LENGTH_NAMES, LOOKS, polishById, SHAPE_NAMES, type CategoryId, type L10n } from '@blanche/shared';
import { useEffect, useMemo, useRef, useState } from 'react';

import { clientFile } from '../data/clients';
import type { Appt } from '../data/day';
import { bookedOnline, readNote, useHuidly, type LiveRequest } from '../huidly/data';
import { studioFace } from '../huidly/time';
import { useI18n } from '../i18n';
import { photoUrl } from '../photos';
import { Icon, SHAPE_ICON } from './Icon';

const CRAFT_CLASS: Record<CategoryId, string> = { nails: 'nails', lashes: 'lashes', brows: 'brows' };

/**
 * The client in the chair: who she is, her sets so far with the colours she wore, notes from earlier visits, Club points,
 * what she saved in the app and whether her next visit is planned.
 */
export function ClientCard({ appt, onClose }: { appt: Appt; onClose: () => void }) {
  const { t, text, eur, num, dayMonth, monthYear, dateShort, clock } = useI18n();
  const file = useMemo(() => clientFile(appt), [appt]);
  const [reminded, setReminded] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => closeButton.current?.focus({ preventScroll: true }), []);
  const shade = appt.shade ? polishById(appt.shade) : null;
  const saved = LOOKS.filter((l) => file.saved.includes(l.id));
  return (
    <aside className={`client-card craft-${CRAFT_CLASS[appt.service.category]}`} role="dialog" aria-label={appt.client}>
      <button ref={closeButton} className="card-close" onClick={onClose} aria-label={t('card.close')}>
        <Icon name="close" size={18} />
      </button>
      <div className="client-top">
        <span className="client-initial">{appt.client[0]}</span>
        <div>
          <h3>{appt.client}</h3>
          <p>{file.visits.length ? t('card.since', { date: monthYear(file.since) }) : t('card.first')}</p>
        </div>
      </div>
      <div className="client-tags">
        <span className="chip chip-tier">
          <Icon name="crown" size={14} /> {file.tier.name} · {t('card.points', { n: num(file.points) })}
        </span>
        <span className="chip">
          {t('card.source')}: {t(`source.${file.source}`)}
        </span>
      </div>

      <div className="client-today">
        <span className="eyebrow">{t('card.today')}</span>
        <strong>{text(appt.service.name)}</strong>
        <span>
          {clock(appt.start)}–{clock(appt.end)} · {t('card.with', { name: appt.stylist.name })} · {eur(appt.price)}
        </span>
        {shade ? (
          <span className="shade-line">
            <i style={{ background: shade.hex }} /> {shade.name}
          </span>
        ) : null}
      </div>

      <div className="client-facts">
        {file.shape ? (
          <div>
            <span className="eyebrow">{t('card.shape')}</span>
            <b>{t(`shape.${file.shape}`)}</b>
          </div>
        ) : null}
        {file.patch ? (
          <div>
            <span className="eyebrow">{t('card.patch')}</span>
            <b>{t('card.patchDone', { date: dayMonth(file.patch) })}</b>
          </div>
        ) : null}
        <div>
          <span className="eyebrow">{t('card.next')}</span>
          <b>{file.next ? `${dateShort(file.next.date)} · ${file.next.stylist.name}` : t('card.noNext')}</b>
        </div>
      </div>

      <span className="eyebrow">{t('card.history')}</span>
      {file.visits.length ? (
        <ol className="history">
          {file.visits.map((v, i) => {
            const s = v.shade ? polishById(v.shade) : null;
            return (
              <li key={i}>
                <span className={`dot craft-${v.service.category}`} />
                <div>
                  <b>{text(v.service.name)}</b>
                  <span>
                    {dateShort(v.date)} · {v.stylist.name}
                    {s ? (
                      <>
                        {' · '}
                        <i className="swatch" style={{ background: s.hex }} /> {s.name}
                      </>
                    ) : null}
                  </span>
                  <em>{t(v.note)}</em>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="muted">{t('card.none')}</p>
      )}

      {saved.length ? (
        <>
          <span className="eyebrow">{t('card.saved')}</span>
          <div className="saved-row">
            {saved.slice(0, 4).map((look) => (
              <figure key={look.id}>
                <img src={photoUrl(look.photo)} alt="" />
                <figcaption>{look.name}</figcaption>
              </figure>
            ))}
          </div>
        </>
      ) : null}

      {!file.next ? (
        <button className={`btn ${reminded ? 'btn-done' : 'btn-ink'}`} onClick={() => setReminded(true)} disabled={reminded}>
          <Icon name={reminded ? 'check' : 'mail'} size={16} />
          {reminded ? t('card.reminded') : t('card.remind')}
        </button>
      ) : null}
    </aside>
  );
}

/**
 * A real client in Hawin's or Kinga's chair, from a request confirmed in Huidly: who she is and how to reach her, today's
 * treatment with what she asked for (extras, colour, look, moment, her own words) and what the studio wrote back. No
 * history or Club points: those are not in Huidly yet, and the demo's made-up ones are never shown for a real person.
 */
export function RealClientCard({ appt, request: r, onClose }: { appt: Appt; request: LiveRequest; onClose: () => void }) {
  const { t, say, eurExact, dateShort, clock } = useI18n();
  const { catalog } = useHuidly();
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => closeButton.current?.focus({ preventScroll: true }), []);
  const note = readNote(r.note, catalog);
  const asked = studioFace(r.createdAt);
  const name = r.client.name || r.client.email || '·';
  return (
    <aside className={`client-card is-real craft-${CRAFT_CLASS[appt.service.category]}`} role="dialog" aria-label={name}>
      <button ref={closeButton} className="card-close" onClick={onClose} aria-label={t('card.close')}>
        <Icon name="close" size={18} />
      </button>
      <div className="client-top">
        <span className="client-initial">{name[0]?.toUpperCase()}</span>
        <div>
          <h3>{name}</h3>
          <p>
            {t(bookedOnline(r) ? 'card.booked' : 'card.asked', { when: `${dateShort(asked)} ${clock(asked)}` })} · {t(r.channel === 'app' ? 'req.viaApp' : r.channel === 'studio' ? 'req.viaStudio' : r.channel === 'phone' ? 'req.viaPhone' : 'req.viaSite')}
          </p>
        </div>
      </div>
      <div className="client-tags">
        <span className="chip chip-real">
          <Icon name="check" size={14} /> {t('card.real')}
        </span>
      </div>

      <div className="client-today">
        <span className="eyebrow">{t('card.today')}</span>
        <strong>{say(r.treatmentName, appt.service.name.nl)}</strong>
        <span>
          {clock(appt.start)}–{clock(appt.end)} · {t('card.with', { name: appt.stylist.name })} · {t('req.from', { price: eurExact(appt.price) })}
        </span>
        {note.colour ? (
          <span className="shade-line">
            <i style={{ background: note.colour.shade?.hex ?? 'transparent' }} /> {note.colour.name}
          </span>
        ) : null}
      </div>

      <div className="real-contact">
        <span className="eyebrow">{t('card.contact')}</span>
        {r.client.email ? (
          <a href={`mailto:${r.client.email}`} dir="ltr">
            <Icon name="mail" size={14} /> {r.client.email}
          </a>
        ) : (
          <span className="req-none">{t('req.contactAfterSignIn')}</span>
        )}
        {r.client.phone ? (
          <a href={`tel:${r.client.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
            <Icon name="phone" size={14} /> {r.client.phone}
          </a>
        ) : null}
      </div>

      {note.extras.length || note.look || note.length || note.shape || note.moment || note.words ? (
        <div className="real-wish">
          <span className="eyebrow">{t('card.wish')}</span>
          {note.extras.length ? (
            <p>
              <Icon name="wand" size={14} /> {note.extras.map((x) => (x.known ? say(x.known.name, x.name) : x.name)).join(', ')}
            </p>
          ) : null}
          {note.length || note.shape ? (
            <p>
              <Icon name={note.shape?.id ? (SHAPE_ICON[note.shape.id] ?? 'polish') : 'ruler'} size={15} stroke={1.7} />{' '}
              {[
                note.length ? `${t('req.length')}: ${note.length.id ? say((LENGTH_NAMES as Record<string, L10n | undefined>)[note.length.id], note.length.name) : note.length.name}` : '',
                note.shape ? `${t('req.shape')}: ${note.shape.id ? say((SHAPE_NAMES as Record<string, L10n | undefined>)[note.shape.id], note.shape.name) : note.shape.name}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          ) : null}
          {note.moment ? (
            <p>
              <Icon name={note.moment === 'quiet' ? 'moon' : 'chat'} size={14} /> {t(note.moment === 'quiet' ? 'req.moment.quiet' : 'req.moment.chat')}
            </p>
          ) : null}
          {note.words ? <q dir="auto">{note.words}</q> : null}
          {note.look ? (
            <figure className="real-look">
              {note.look.known ? <img src={photoUrl(note.look.known.photo)} alt="" /> : null}
              <figcaption>
                {t('req.look')}: {note.look.name}
              </figcaption>
            </figure>
          ) : null}
        </div>
      ) : null}

      {r.message ? (
        <p className="req-message">
          <em>{t('req.message')}</em> <span dir="auto">{r.message}</span>
        </p>
      ) : null}
      <p className="muted real-none">{t('card.realNone')}</p>
    </aside>
  );
}
