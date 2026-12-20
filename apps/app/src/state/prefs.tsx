import { DEFAULT_LOCALE, LOCALES, type Locale } from '@blanche/shared';
import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from 'react';

import { storage } from '../api';

// What the app keeps for the client on this phone or in this browser, apart from her account at Huidly: the language,
// the looks she hearted in the inspiration deck (her moodboard) and the gel colour she last tried on. Signed in, with
// Huidly's Club on, the moodboard also goes to her Club record, where the studio sees it (state/moodsync.ts). The
// language uses the website's own key (blanche-lang), so the site and the app on the web speak the same one; the phone
// app keeps the language and the moodboard in its secure storage once that is installed (api.ts), in memory until then.

const LANG = 'blanche-lang';
const MOODBOARD = 'blanche-moodboard';

type Prefs = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  /** Looks hearted in the inspiration deck; starts empty. */
  saved: string[];
  toggleSaved: (lookId: string) => void;
  /** Adds looks kept elsewhere (her Club record at Huidly) to the ones on this phone. */
  mergeSaved: (lookIds: string[]) => void;
  /** The gel colour last picked in the shade studio. */
  shade: string | null;
  setShade: (shadeId: string | null) => void;
};

const isLocale = (value: unknown): value is Locale => typeof value === 'string' && (LOCALES as readonly string[]).includes(value);

function savedLooks(): string[] {
  const kept = storage.getJson<unknown>(MOODBOARD);
  return Array.isArray(kept) ? kept.filter((id): id is string => typeof id === 'string').slice(0, 200) : [];
}

const Context = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: PropsWithChildren) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const kept = storage.get(LANG);
    return isLocale(kept) ? kept : DEFAULT_LOCALE;
  });
  const [saved, setSaved] = useState<string[]>(savedLooks);
  const [shade, setShade] = useState<string | null>(null);

  const setLocale = useCallback((next: Locale) => {
    storage.set(LANG, next);
    setLocaleState(next);
  }, []);

  const toggleSaved = useCallback(
    (lookId: string) =>
      setSaved((list) => {
        const next = list.includes(lookId) ? list.filter((x) => x !== lookId) : [...list, lookId];
        storage.setJson(MOODBOARD, next);
        return next;
      }),
    [],
  );

  const mergeSaved = useCallback(
    (lookIds: string[]) =>
      setSaved((list) => {
        const extra = lookIds.filter((id) => !list.includes(id));
        if (!extra.length) return list;
        const next = [...list, ...extra];
        storage.setJson(MOODBOARD, next);
        return next;
      }),
    [],
  );

  const value = useMemo<Prefs>(
    () => ({ locale, setLocale, saved, toggleSaved, mergeSaved, shade, setShade }),
    [locale, setLocale, saved, toggleSaved, mergeSaved, shade],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePrefs(): Prefs {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('usePrefs must be used inside PrefsProvider');
  return ctx;
}
