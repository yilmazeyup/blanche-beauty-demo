import { useMemo } from 'react';

import { tierFor } from './data';
import { useDemo } from './state/demo';

/**
 * The demo side of the app, ready for screens: Club points and level, rewards, passes in the cart, saved looks.
 * Appointments are not in here: they come from Huidly (state/remote.ts `useMine`).
 */
export function useStudio() {
  const demo = useDemo();
  return useMemo(() => ({ ...demo, level: tierFor(demo.points) }), [demo]);
}

/** Points a visit earns: one per euro. */
export const pointsFor = (amount: number) => Math.round(amount);
