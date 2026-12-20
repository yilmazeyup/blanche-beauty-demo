import { useSyncExternalStore } from 'react';
import { AppState, type NativeEventSubscription } from 'react-native';

// The app's clock: "now" for the greeting, whether the studio is open ("Studio open tot 21:00"), how soon an appointment
// is ("over 2 uur"), what still lies ahead and what can still be cancelled. It moves on every minute, on the minute, and
// at once when the app comes back to the front, so a screen left open overnight never shows yesterday.

let now = new Date();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
let foreground: NativeEventSubscription | null = null;

function tick() {
  now = new Date();
  listeners.forEach((fn) => fn());
}

/** The next tick, just after the minute turns. */
function schedule() {
  timer = setTimeout(
    () => {
      tick();
      schedule();
    },
    60_000 - (Date.now() % 60_000) + 50,
  );
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  if (listeners.size === 1) {
    schedule();
    foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
  }
  return () => {
    listeners.delete(fn);
    if (listeners.size) return;
    if (timer) clearTimeout(timer);
    timer = null;
    foreground?.remove();
    foreground = null;
  };
}

const snapshot = () => now;

/** The current minute; the component draws again when it changes. */
export const useNow = (): Date => useSyncExternalStore(subscribe, snapshot, snapshot);
