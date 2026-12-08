import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { mailAppointment, type Conflict } from '../../huidly/schedule';
import { useI18n } from '../../i18n';
import { SignInForm } from '../Connect';
import { Icon } from '../Icon';
import { ends } from './model';

/**
 * Over the page, in <body>: the panel's sections fade in with a transform, which would hold anything fixed inside them
 * to the section instead of the window.
 */
export const OverPage = ({ children }: { children: ReactNode }) => createPortal(children, document.body);

/** A short dialog over the page: Escape or a click beside it closes it. */
export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  // The page re-renders with the clock: the latest onClose is kept aside, and the focus moves here only once.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    box.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <OverPage>
      <div className="cal-veil" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className={`cal-dialog ${wide ? 'is-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
          <header>
            <h3>{title}</h3>
            <button className="cal-icon" onClick={onClose} aria-label={t('card.close')}>
              <Icon name="close" size={18} />
            </button>
          </header>
          {children}
        </div>
      </div>
    </OverPage>
  );
}

/** Changing the agenda asks for the team's sign-in; the change waiting for it goes through right after. */
export function SignInDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog title={t('hy.connect')} onClose={onClose}>
      <p className="cal-dialog-lead">{t('cal.signIn')}</p>
      <SignInForm onDone={onDone} />
    </Dialog>
  );
}

/** Huidly said the time does not fit: what is in the way, and placing it all the same. */
export function ClashDialog({ conflicts, who, onForce, onClose }: { conflicts: Conflict[]; who: string; onForce: () => void; onClose: () => void }) {
  const { t } = useI18n();
  const lines = conflicts.map((c) => {
    if (c.code === 'busy') return t(c.kind === 'appointment' ? 'cal.x.busy' : 'cal.x.busyBlock', { name: who, ...ends(c.from ?? '', c.to ?? '') });
    if (c.code === 'outside-hours') return c.window ? t('cal.x.outside', { name: who, ...ends(c.window.from, c.window.to) }) : t('cal.x.notWorking', { name: who });
    return t('cal.x.closed');
  });
  return (
    <Dialog title={t('cal.x.title')} onClose={onClose}>
      <ul className="cal-clash">
        {[...new Set(lines)].map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="cal-dialog-note">{t('cal.x.note')}</p>
      <div className="cal-dialog-actions">
        <button className="btn btn-primary btn-sm" onClick={onForce}>
          {t('cal.x.force')}
        </button>
        <button className="btn btn-soft btn-sm" onClick={onClose}>
          {t('cal.x.cancel')}
        </button>
      </div>
    </Dialog>
  );
}

/** What was just done, with undo and, after a move, a mail to the client with her new time. */
export type Undo = { text: string; undo?: () => void; mail?: { id: string; name: string } };

export function UndoBar({ undo, onClose }: { undo: Undo; onClose: () => void }) {
  const { t } = useI18n();
  const [mailed, setMailed] = useState<'no' | 'busy' | 'yes' | 'failed'>('no');
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => setMailed('no'), [undo]);
  useEffect(() => {
    if (mailed === 'busy') return;
    const timer = window.setTimeout(() => close.current(), mailed === 'no' ? 12000 : 5000);
    return () => window.clearTimeout(timer);
  }, [undo, mailed]);
  return (
    <OverPage>
      <div className="cal-undo" role="status" aria-live="polite">
        <span>{mailed === 'yes' && undo.mail ? t('cal.mailed', { name: undo.mail.name }) : mailed === 'failed' ? t('hy.err.generic') : undo.text}</span>
        {undo.undo && mailed === 'no' ? (
          <button
            onClick={() => {
              undo.undo?.();
              onClose();
            }}
          >
            <Icon name="undo" size={15} /> {t('cal.u.undo')}
          </button>
        ) : null}
        {undo.mail && mailed === 'no' ? (
          <button
            onClick={() => {
              const mail = undo.mail;
              if (!mail) return;
              setMailed('busy');
              mailAppointment(mail.id).then(
                () => setMailed('yes'),
                () => setMailed('failed'),
              );
            }}
          >
            <Icon name="mail" size={15} /> {t('cal.u.mail', { name: undo.mail.name })}
          </button>
        ) : null}
        <button className="cal-undo-x" onClick={onClose} aria-label={t('card.close')}>
          <Icon name="close" size={15} />
        </button>
      </div>
    </OverPage>
  );
}
