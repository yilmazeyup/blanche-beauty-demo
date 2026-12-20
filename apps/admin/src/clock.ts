import { useEffect, useState } from 'react';

import { studioFace } from './huidly/time';

const now = () => studioFace(new Date());

/**
 * The panel's clock: the studio's own in Nijmegen, wherever the panel is opened, so an appointment at 14:30 is in the
 * chair at 14:30 on every screen. It moves on every 15 seconds and at once when the tab comes back into view.
 */
export function useStudioClock(): Date {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const id = window.setInterval(() => setTime(now()), 15_000);
    const onVisible = () => document.visibilityState === 'visible' && setTime(now());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return time;
}
