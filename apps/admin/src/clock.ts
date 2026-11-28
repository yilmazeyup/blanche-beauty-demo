import { useEffect, useState } from 'react';

import { hourOf } from './data/format';
import { studioFace } from './huidly/time';

const DAY_START = 7;
const DAY_END = 22;
/** Two and a half minutes of demo time every eighth of a second: a full day in about 45 seconds. */
const STEP_MS = 150_000;
const TICK_MS = 125;

/**
 * A link such as …/admin/?at=2026-10-28T14:20 (seconds optional) starts the clock at that moment, in local time, and lets it run on from
 * there; handy to show a busy afternoon in the evening. Without it the panel follows the real clock.
 */
function startOffset(): number | null {
  const at = new URLSearchParams(window.location.search).get('at');
  if (!at || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(at)) return null;
  const moment = new Date(at).getTime();
  return Number.isNaN(moment) ? null : moment - Date.now();
}

const OFFSET = startOffset();

/**
 * The panel's clock. Connected to Huidly (`studio`), the real clock is the studio's own in Nijmegen, so Hawin's real
 * appointments are in the chair when they really are, wherever the panel is opened; the demo alone keeps this computer's.
 */
const current = (studio: boolean) => (OFFSET !== null ? new Date(Date.now() + OFFSET) : studio ? studioFace(new Date()) : new Date());

/** Real time by default; "play the day" runs today's clock fast from 07:00 to 22:00. */
export function useDemoClock(studio = false) {
  const [now, setNow] = useState(() => current(studio));
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) {
      setNow(current(studio));
      const id = window.setInterval(() => setNow(current(studio)), 15_000);
      return () => window.clearInterval(id);
    }
    const id = window.setInterval(() => setNow((prev) => new Date(prev.getTime() + STEP_MS)), TICK_MS);
    return () => window.clearInterval(id);
  }, [playing, studio]);

  useEffect(() => {
    if (playing && now.getHours() >= DAY_END) setPlaying(false);
  }, [playing, now]);

  const play = () => {
    const start = current(studio);
    start.setHours(DAY_START, 0, 0, 0);
    setNow(start);
    setPlaying(true);
  };

  const progress = playing ? Math.min(1, Math.max(0, (hourOf(now) - DAY_START) / (DAY_END - DAY_START))) : 0;
  return { now, playing, progress, play, stop: () => setPlaying(false) };
}
