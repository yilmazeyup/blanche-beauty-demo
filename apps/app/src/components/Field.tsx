import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { ERROR_KEY, type ApiError } from '@/api';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Txt } from './Txt';

type Props = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label: string;
  /** Small grey text after the label, e.g. "(niet verplicht)". */
  hint?: string;
  /** A taller box, for a note or a message. */
  multiline?: boolean;
  /** Left-to-right content (e-mail, code, phone, postcode), also in Arabic. */
  ltr?: boolean;
  /** Large, spaced digits, for the six-digit code. */
  code?: boolean;
};

/** A labelled text box: white, a fine lilac-grey line that turns ink while you type. */
export function Field({ label, hint, multiline, ltr, code, ...input }: Props) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const off = input.editable === false;
  return (
    <View style={{ gap: 7 }}>
      <Txt variant="smallStrong">
        {label}
        {hint ? <Txt variant="small" color={theme.c.muted}>{` ${hint}`}</Txt> : null}
      </Txt>
      <TextInput
        {...input}
        multiline={multiline}
        accessibilityLabel={input.accessibilityLabel ?? label}
        placeholderTextColor={theme.c.muted}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={{
          minHeight: multiline ? 104 : code ? 60 : 52,
          paddingHorizontal: 16,
          paddingVertical: multiline ? 14 : 0,
          borderRadius: theme.r.control,
          borderWidth: focused ? 2 : 1.5,
          borderColor: focused ? theme.c.ink : theme.c.lineStrong,
          backgroundColor: off ? theme.c.chalk : '#FFFFFF',
          fontFamily: code ? theme.f.strong : theme.f.body,
          fontSize: code ? 26 : 16,
          letterSpacing: code ? 8 : 0,
          color: off ? theme.c.muted : theme.c.ink,
          textAlign: code ? 'center' : ltr ? 'left' : theme.rtl ? 'right' : 'left',
          writingDirection: ltr || code ? 'ltr' : theme.rtl ? 'rtl' : 'ltr',
          textAlignVertical: multiline ? 'top' : 'center',
          // The line itself shows focus; a zero-width solid outline keeps the browser's own ring away.
          outlineStyle: 'solid',
          outlineWidth: 0,
        }}
      />
    </View>
  );
}

/** The calm sentence for an error from Huidly, as on the website. */
export function useErrorText() {
  const { t } = useI18n();
  return (e: ApiError | { code: string } | null | undefined) => (e ? t(ERROR_KEY[e.code] ?? 'err.generic') : '');
}

/** A short message when something did not work: cherry text on blush, never an alarm. */
export function Notice({ error, text }: { error?: ApiError | { code: string } | null; text?: string }) {
  const theme = useTheme();
  const errorText = useErrorText();
  const message = text ?? errorText(error);
  if (!message) return null;
  return (
    <View
      accessibilityRole="alert"
      style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: theme.c.blush }}
    >
      <Icon name="help" size={18} color={theme.c.primary} strokeWidth={2} />
      <Txt variant="small" color={theme.c.ink} style={{ flex: 1 }}>
        {message}
      </Txt>
    </View>
  );
}
