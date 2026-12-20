import { LOCALE_NAMES, LOCALES, type Locale } from '@blanche/shared';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { askCode, connect, disconnect, HuidlyError, LOCAL, useHuidlyTeam, type Team } from '../huidly/client';
import { Accent, useI18n, useSetLocale, type MessageKey } from '../i18n';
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

/** What someone is on the team: admin, front desk, or team member. */
export const roleKey = (team: Team): MessageKey => (team.role === 'admin' ? 'hy.role.admin' : team.desk ? 'hy.role.desk' : 'hy.role.staff');

/** The language menu, in the top bar and on the sign-in screen. */
export function LanguageMenu() {
  const { t, locale } = useI18n();
  const setLocale = useSetLocale();
  return (
    <label className="lang">
      <Icon name="globe" size={17} />
      <select value={locale} aria-label={t('top.language')} onChange={(e) => setLocale(e.target.value as Locale)}>
        {LOCALES.map((code) => (
          <option key={code} value={code}>
            {LOCALE_NAMES[code]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The top bar's "who is signed in": her name and role, and signing out. */
export function WhoButton() {
  const { t } = useI18n();
  const team = useHuidlyTeam();
  const toast = useToast();
  if (!team) return null;
  const name = team.name || team.email;
  return (
    <div className="hy-who" title={`${t('hy.connectedAs', { name })} · ${team.email} · ${t(roleKey(team))}`}>
      <i className="hy-dot" aria-hidden="true" />
      <span className="hy-name">
        {name}
        <small>{t(roleKey(team))}</small>
      </span>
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

/**
 * Signing in for the team: the e-mail address the team member has at Huidly, then the six-digit code Huidly mails. A
 * Huidly on this computer mails nothing and answers with the code, which is filled in.
 */
export function SignInForm({ onDone }: { onDone?: () => void }) {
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
        onDone?.();
      }
    } catch (e) {
      setError(ERRORS[e instanceof HuidlyError ? e.code : ''] ?? 'hy.err.generic');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="hy-signin">
      <form className="hy-form" onSubmit={submit}>
        {step === 'email' ? (
          <label>
            <span>{t('hy.email')}</span>
            <input ref={field} type="email" autoComplete="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('hy.emailPlaceholder')} />
          </label>
        ) : (
          <label>
            <span>{t('hy.code')}</span>
            <input ref={field} inputMode="numeric" autoComplete="one-time-code" dir="ltr" pattern="[0-9 ]{6,7}" required value={code} onChange={(e) => setCode(e.target.value)} />
            <small>{t('hy.codeSent', { email })}</small>
          </label>
        )}
        <div className="hy-actions">
          <button className="btn btn-primary" type="submit" disabled={busy}>
            <Icon name={step === 'email' ? 'mail' : 'check'} size={15} />
            {t(step === 'email' ? 'hy.sendCode' : 'hy.connectNow')}
          </button>
          {step === 'code' ? (
            <button
              className="btn btn-soft"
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

/**
 * The first thing anyone sees without a team token: the studio's name and the sign-in, nothing of the studio's data
 * (go-live, 20 Dec 2026). The panel itself opens once Huidly knows her as Blanche's admin or team.
 */
export function SignInScreen() {
  const { t } = useI18n();
  return (
    <main className="signin-page">
      <section className="signin-brand" aria-hidden="true">
        <span className="script">Blanche</span>
        <span className="brand-chip">{t('top.studio')}</span>
      </section>
      <section className="signin-side">
        <div className="signin-top">
          {LOCAL ? <span className="chip chip-new">{t('hy.local')}</span> : null}
          <LanguageMenu />
        </div>
        <div className="signin-box">
          <h1>
            <Accent text={t('signin.title')} />
          </h1>
          <p className="signin-lead">{t('signin.lead')}</p>
          <SignInForm />
          <p className="signin-help">{t('hy.help')}</p>
        </div>
      </section>
    </main>
  );
}

/** Inside another page: nothing is loaded, only a way to open the panel in its own window. */
export function EmbeddedNotice() {
  const { t } = useI18n();
  return (
    <main className="signin-page is-embedded">
      <section className="signin-side">
        <div className="signin-box">
          <span className="script">Blanche</span>
          <h1>{t('embedded.title')}</h1>
          <p className="signin-lead">{t('embedded.text')}</p>
          <a className="btn btn-primary" href={window.location.href} target="_blank" rel="noopener">
            {t('embedded.open')} <Icon name="arrow" size={14} />
          </a>
        </div>
      </section>
    </main>
  );
}
