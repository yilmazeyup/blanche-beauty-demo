import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { api, KEYS, onSignedOut, onStorage, storage, token, type Me } from '../api';
import { MEMBER } from '../data';
import { clearMine } from './mine';

type AccountContext = {
  /** The signed-in client, or null. */
  me: Me | null;
  /** After the right code: keep the token and who it is. */
  signedIn: (token: string, me: Me) => void;
  update: (fields: Partial<Me>) => void;
  signOut: () => Promise<void>;
  /** Ends the account with Blanche: Huidly cancels open requests and removes the profile; orders and confirmed
   * appointments stay with the studio. */
  deleteAccount: () => Promise<void>;
};

const Context = createContext<AccountContext | null>(null);

const read = (): Me | null => (token.get() ? storage.getJson<Me>(KEYS.me) : null);

/**
 * Who is signed in: a client of Blanche, signed in through Huidly with a code by e-mail. The name and e-mail are kept
 * next to the token, as the website does, so screens can greet without waiting for a call.
 */
export function AccountProvider({ children }: PropsWithChildren) {
  const [me, setMe] = useState<Me | null>(read);

  const write = useCallback((next: Me | null) => {
    storage.setJson(KEYS.me, next);
    if (!next) clearMine();
    setMe(next);
  }, []);

  const signedIn = useCallback(
    (t: string, client: Me) => {
      clearMine();
      token.set(t);
      write(client);
    },
    [write],
  );

  const update = useCallback(
    (fields: Partial<Me>) =>
      setMe((current) => {
        if (!current) return current;
        const next = { ...current, ...fields };
        storage.setJson(KEYS.me, next);
        return next;
      }),
    [],
  );

  const signOut = useCallback(async () => {
    await api.logout();
    token.set(null);
    write(null);
  }, [write]);

  const deleteAccount = useCallback(async () => {
    await api.deleteMe();
    token.set(null);
    write(null);
  }, [write]);

  // Check the token once at the start: a 401 signs out (through onSignedOut); other errors keep what we know.
  useEffect(() => {
    if (!token.get()) return;
    api
      .me()
      .then((r) => r?.me && write(r.me))
      .catch(() => {});
  }, [write]);
  useEffect(() => onSignedOut(() => write(null)), [write]);
  // A sign-in or sign-out on the website (same address, another tab) counts here too.
  useEffect(
    () =>
      onStorage((key) => {
        if (key !== KEYS.token && key !== KEYS.me) return;
        clearMine();
        setMe(read());
      }),
    [],
  );

  const value = useMemo(() => ({ me, signedIn, update, signOut, deleteAccount }), [me, signedIn, update, signOut, deleteAccount]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAccount(): AccountContext {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('useAccount must be used inside AccountProvider');
  return ctx;
}

/** "Lisa" from "Lisa de Vries". */
export const firstName = (me: Me | null | undefined) => me?.name?.trim().split(/\s+/)[0] ?? '';

/** The Club card's name: whoever is signed in, the demo member while nobody is. */
export const memberName = (me: Me | null | undefined) => me?.name?.trim() || `${MEMBER.firstName} ${MEMBER.lastName}`;

/** Her code for friends, from her first name ("EYUP-BLANCHE"); the demo member's while nobody is signed in. */
export function friendCode(me: Me | null | undefined) {
  const first = firstName(me)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase();
  return first ? `${first}-BLANCHE` : MEMBER.code;
}
