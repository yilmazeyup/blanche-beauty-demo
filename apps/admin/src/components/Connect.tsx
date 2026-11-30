import { useEffect, useRef, useState, type FormEvent } from 'react';

import { askCode, connect, disconnect, EMBEDDED, HuidlyError, useHuidlyTeam } from '../huidly/client';
import { useI18n, type MessageKey } from '../i18n';
import { Icon } from './Icon';
import { useToast } from './ui';

const ERRORS: Record<string, MessageKey> = {
  'email-invalid': 'hy.err.email',
  'code-wrong': 'hy.err.code',
  'code-expired': 'hy.err.expired',
  'not-team': 'hy.err.notTeam',
  'too-many': 'hy.err.tooMany',
  offline: 'hy.err.offline',
};

/**
 * The top bar's connection to Huidly, where Blanche's online requests and gift card orders come in. Not connected, one
 * button opens a short form: the team member's e-mail, then the six-digit code Huidly mails. Connected, it shows who
 * it is, with a way to sign out.
 */
export function HuidlyButton() {
  const { t } = useI18n();
  const team = useHuidlyTeam();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    const onDown = (event: PointerEvent) => !box.current?.contains(event.target as Node) && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  if (EMBEDDED) return null;
  if (team) {
    const name = team.name || team.email;
    return (
      <div className="hy-who" title={`${t('hy.connectedAs', { name })} · ${team.email} · ${t(team.role === 'admin' ? 'hy.role.admin' : 'hy.role.staff')}`}>
        <i className="hy-dot" aria-hidden="true" />
        <span className="hy-name">{name}</span>
        <button
          className="hy-out"
          onClick={() => {
            void disconnect();
            toast(t('hy.signedOut'));
          }}
          aria-label={t('hy.signOut')}
        >
          <Icon name="logout" size={15} />
          <span>{t('hy.signOut')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="hy-connect" ref={box}>
      <button className="btn btn-ink btn-sm" aria-label={t('hy.connect')} aria-expanded={open} aria-controls="hy-pop" onClick={() => setOpen((o) => !o)}>
        <Icon name="link" size={15} />
        <span className="hy-label">{t('hy.connect')}</span>
      </button>
      {open ? (
        <div className="hy-pop" id="hy-pop" role="dialog" aria-label={t('hy.connect')}>
          <SignInForm onDone={() => setOpen(false)} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Signing in for the team: the e-mail address at Huidly, then the six-digit code Huidly mails. The panel shows it where
 * the team needs it (answering a request, moving a gift card order); looking needs no signing in.
 */
export function SignInForm({ onDone }: { onDone: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), [step]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (step === 'email') {
        const sent = await askCode(email.trim(), locale);
        // Only a Huidly on this computer answers with the code itself (it sends no mail).
        if (sent.devCode) setCode(sent.devCode);
        setStep('code');
      } else {
        const team = await connect(email.trim(), code.replace(/\D/g, ''));
        toast(t('hy.welcome', { name: team.name || team.email }));
        onDone();
      }
    } catch (e) {
      setError(ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="hy-signin">
      <p className="hy-pop-title">{t('hy.connect')}</p>
      <p className="hy-pop-help">{t('hy.help')}</p>
      <form className="hy-form" onSubmit={submit}>
        {step === 'email' ? (
          <label>
            <span>{t('hy.email')}</span>
            <input ref={field} type="email" autoComplete="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="naam@blanchebeauty.nl" />
          </label>
        ) : (
          <label>
            <span>{t('hy.code')}</span>
            <input ref={field} inputMode="numeric" autoComplete="one-time-code" dir="ltr" pattern="[0-9 ]{6,7}" required value={code} onChange={(e) => setCode(e.target.value)} />
            <small>{t('hy.codeSent', { email })}</small>
          </label>
        )}
        <div className="hy-actions">
          <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
            <Icon name={step === 'email' ? 'mail' : 'check'} size={15} />
            {t(step === 'email' ? 'hy.sendCode' : 'hy.connectNow')}
          </button>
          {step === 'code' ? (
            <button
              className="btn btn-soft btn-sm"
              type="button"
              onClick={() => {
                setStep('email');
                setCode('');
                setError(null);
              }}
            >
              {t('hy.otherEmail')}
            </button>
          ) : null}
        </div>
        {error ? (
          <p className="hy-error" role="alert">
            {t(error)}
          </p>
        ) : null}
      </form>
      <p className="hy-pop-note">{t('hy.note')}</p>
    </div>
  );
}
