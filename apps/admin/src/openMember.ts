import { useSyncExternalStore } from 'react';

// Which member's card is open in the Club: opened by the search there, and from a client's file, a pass, a subscription
// or a payment anywhere in the panel.

let selected: string | null = null;
const listeners = new Set<() => void>();

export function openMember(id: string | null) {
  selected = id;
  listeners.forEach((l) => l());
}

export const onMemberOpened = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useOpenMember = () => useSyncExternalStore(onMemberOpened, () => selected);
