import { LOOKS } from '@blanche/shared';
import { useEffect, useRef } from 'react';

import { api } from '../api';
import { useAccount } from './account';
import { useClubCardQuiet } from './club';
import { usePrefs } from './prefs';

// Her moodboard at Huidly (Club record, `club/moodboard`), so the studio sees the looks she saved with her visits: once
// per sign-in the looks kept there join the ones on this phone, and after that every change goes there (the newest 40,
// Huidly's limit). Without a sign-in, or while Huidly runs no Club, the moodboard stays on this phone only.

const KNOWN = new Set(LOOKS.map((l) => l.id));
const VALID = /^[a-z0-9][a-z0-9-]{0,59}$/;

export function useMoodboardSync() {
  const { me } = useAccount();
  const { saved, mergeSaved } = usePrefs();
  const owner = me?.id ?? null;
  const card = useClubCardQuiet(owner);
  const merged = useRef<string | null>(null);
  const sent = useRef('');

  useEffect(() => {
    if (owner) return;
    merged.current = null;
    sent.current = '';
  }, [owner]);

  // Once per sign-in: what Huidly kept joins what is on this phone.
  useEffect(() => {
    if (!owner || !card || merged.current === owner) return;
    merged.current = owner;
    const theirs = (card.moodboard ?? []).filter((id) => KNOWN.has(id));
    sent.current = JSON.stringify(card.moodboard ?? []);
    mergeSaved(theirs);
  }, [owner, card, mergeSaved]);

  // Then every change goes to Huidly, a moment after the last tap.
  useEffect(() => {
    if (!owner || !card || merged.current !== owner) return;
    const list = saved.filter((id) => KNOWN.has(id) && VALID.test(id)).slice(-40);
    const json = JSON.stringify(list);
    if (json === sent.current) return;
    const timer = setTimeout(() => {
      sent.current = json;
      api.clubMoodboard(list).catch(() => {
        sent.current = '';
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [owner, card, saved]);
}
