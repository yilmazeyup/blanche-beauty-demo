import { useState } from 'react';
import { View } from 'react-native';

import { api, API_IS_LOCAL, asApiError, token, type ApiError, type Me } from '@/api';
import { useI18n } from '@/i18n';
import { openPage } from '@/links';
import { firstName, useAccount } from '@/state/account';
import { useClubCardQuiet } from '@/state/club';
import { isLive } from '@/subs';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { Field, Notice } from './Field';
import { Icon } from './Icon';
import { Tap } from './Motion';
import { useToast } from './Toast';
import { Txt } from './Txt';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type Problem = ApiError | { code: string } | null;

/**
 * Sign in or sign up in one go, as on the website: your e-mail address, then the six-digit code Huidly mails you.
 * A new client then gives a name and, if she likes, a phone number. Used in Mijn, the booking flow and for gift cards.
 */
export function SignIn({ intro, onDone }: { intro?: string; onDone?: (me: Me) => void }) {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const account = useAccount();
  const [step, setStep] = useState<'email' | 'code' | 'name'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Problem>(null);
  const [pending, setPending] = useState<{ token: string; me: Me } | null>(null);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () => {
    const address = email.trim();
    if (!EMAIL.test(address)) return setError({ code: 'email-invalid' });
    void run(async () => {
      const r = await api.requestCode(address, locale);
      // Only a Huidly on this computer (HUIDLY_DEV=1) gives the code back; the real one mails it.
      setDevCode(API_IS_LOCAL && r?.devCode ? r.devCode : null);
      setCode(API_IS_LOCAL && r?.devCode ? r.devCode : '');
      setStep('code');
    });
  };

  const check = (value = code) => {
    if (!/^\d{6}$/.test(value)) return setError({ code: 'code-wrong' });
    void run(async () => {
      const r = await api.signIn(email.trim(), value);
      if (r.isNew || !r.me?.name) {
        // A new client first gives a name; the rest of the app hears about the sign-in once that is done.
        token.set(r.token);
        setPending({ token: r.token, me: r.me });
        setName(r.me?.name ?? '');
        setStep('name');
      } else {
        account.signedIn(r.token, r.me);
        onDone?.(r.me);
      }
    });
  };

  const saveName = () => {
    if (name.trim().length < 2) return setError({ code: 'name-invalid' });
    if (!pending) return;
    void run(async () => {
      const fields = { name: name.trim(), ...(phone.trim() ? { phone: phone.trim() } : {}), locale };
      const r = await api.updateMe(fields);
      const me = r?.me ?? { ...pending.me, ...fields };
      account.signedIn(pending.token, me);
      onDone?.(me);
    });
  };

  return (
    <View style={{ gap: 14 }}>
      {step === 'email' ? (
        <>
          {intro ? (
            <Txt variant="body" color={theme.c.inkSoft}>
              {intro}
            </Txt>
          ) : null}
          <Field
            label={t('account.email')}
            value={email}
            onChangeText={setEmail}
            autoComplete="email"
            inputMode="email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            ltr
            onSubmitEditing={sendCode}
            returnKeyType="send"
          />
          <Txt variant="small" color={theme.c.muted}>
            {t('account.codeExplain')}
          </Txt>
          <Notice error={error} />
          <Button label={t('account.sendCode')} kind="ink" disabled={busy} onPress={sendCode} />
          <PrivacyLink />
        </>
      ) : null}

      {step === 'code' ? (
        <>
          <Txt variant="body">{t('account.codeSent', { e: email.trim() })}</Txt>
          <Field
            label={t('account.code')}
            value={code}
            onChangeText={(v) => {
              const digits = v.replace(/\D/g, '').slice(0, 6);
              setCode(digits);
              if (digits.length === 6 && !busy) check(digits);
            }}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            inputMode="numeric"
            keyboardType="number-pad"
            maxLength={6}
            code
            autoFocus
            onSubmitEditing={() => check()}
          />
          {devCode ? (
            <Txt variant="caption" color={theme.c.muted}>
              {t('account.devCode', { code: devCode })}
            </Txt>
          ) : null}
          <Notice error={error} />
          <Button label={t('account.signIn')} kind="ink" disabled={busy} onPress={() => check()} />
          <Tap
            onPress={() => {
              setError(null);
              setStep('email');
            }}
            style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 }}
          >
            <Txt variant="smallStrong" style={{ fontSize: 14, textDecorationLine: 'underline' }}>
              {t('account.otherEmail')}
            </Txt>
          </Tap>
        </>
      ) : null}

      {step === 'name' ? (
        <>
          <Txt variant="title">{t('account.welcome')}</Txt>
          <Field label={t('account.name')} value={name} onChangeText={setName} autoComplete="name" autoFocus onSubmitEditing={saveName} />
          <Field
            label={t('account.phone')}
            hint={t('account.optional')}
            value={phone}
            onChangeText={setPhone}
            autoComplete="tel"
            inputMode="tel"
            keyboardType="phone-pad"
            ltr
          />
          <Notice error={error} />
          <Button label={t('account.save')} kind="ink" disabled={busy} onPress={saveName} />
        </>
      ) : null}
    </View>
  );
}

/** "Hoe we met je gegevens omgaan": the website's privacy statement, where an account is made. */
export function PrivacyLink() {
  const theme = useTheme();
  const { t } = useI18n();
  return (
    <Tap
      onPress={() => openPage('privacy')}
      accessibilityRole="link"
      style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 }}
    >
      <Txt variant="small" color={theme.c.inkSoft} style={{ textDecorationLine: 'underline' }}>
        {t('account.privacyLink')}
      </Txt>
    </Tap>
  );
}

/** Who is signed in, on a sand card: the name, e-mail and phone, and "Niet jij?" to sign out. */
export function SignedInAs({ me }: { me: Me }) {
  const theme = useTheme();
  const { t } = useI18n();
  const { signOut } = useAccount();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: theme.r, backgroundColor: theme.c.sand }}>
      <Initial me={me} size={42} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="bodyStrong" numberOfLines={1}>
          {me.name || me.email}
        </Txt>
        <Txt variant="small" color={theme.c.muted} numberOfLines={1}>
          {[me.email, me.phone].filter(Boolean).join(' · ')}
        </Txt>
      </View>
      <Tap onPress={() => void signOut()} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }}>
        <Txt variant="smallStrong" style={{ fontSize: 14, textDecorationLine: 'underline' }}>
          {t('account.notYou')}
        </Txt>
      </Tap>
    </View>
  );
}

/** The client's first letter in the serif on an espresso square; a person icon on sand when nobody is signed in. */
export function Initial({ me, size = 44 }: { me: Me | null; size?: number }) {
  const theme = useTheme();
  const letter = (firstName(me) || me?.email || '').charAt(0).toLocaleUpperCase();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: theme.r,
        backgroundColor: me ? theme.c.ink : theme.c.sand,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {letter ? (
        <Txt variant="title" color={theme.c.onInk} style={{ fontSize: size * 0.5, lineHeight: size * 0.66 }}>
          {letter}
        </Txt>
      ) : (
        <Icon name="user" size={size * 0.48} />
      )}
    </View>
  );
}

/** Sign out, and ending the account with Blanche after a second tap. */
export function AccountActions() {
  const theme = useTheme();
  const { t } = useI18n();
  const toast = useToast();
  const { me, signOut, deleteAccount } = useAccount();
  const card = useClubCardQuiet(me?.id ?? null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  return (
    <View style={{ gap: 12 }}>
      <Button
        label={t('account.signOut')}
        kind="outline"
        onPress={async () => {
          await signOut();
          toast(t('account.signedOut'));
        }}
      />
      {asking ? (
        <View style={{ padding: 16, borderRadius: theme.r, backgroundColor: theme.c.sand, gap: 12 }}>
          <Txt variant="bodyStrong">{t('account.deleteAsk')}</Txt>
          {card?.subs?.some(isLive) ? <Txt variant="small">{t('account.deleteSubs')}</Txt> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button
              label={t('account.deleteYes')}
              kind="ink"
              size="sm"
              disabled={busy}
              onPress={async () => {
                setBusy(true);
                setError(null);
                try {
                  await deleteAccount();
                  toast(t('account.deleted'));
                } catch (e) {
                  setError(asApiError(e));
                  setBusy(false);
                }
              }}
            />
            <Button label={t('me.cancelNo')} size="sm" kind="outline" onPress={() => setAsking(false)} />
          </View>
          <Notice error={error} />
        </View>
      ) : (
        <Tap onPress={() => setAsking(true)} style={{ alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}>
          <Txt variant="small" color={theme.c.muted} style={{ textDecorationLine: 'underline' }}>
            {t('account.delete')}
          </Txt>
        </Tap>
      )}
    </View>
  );
}
