// The studio's own clock. Huidly gives times in Nijmegen's time zone (`2026-12-01T14:30:00+01:00`) and moments in UTC;
// the panel draws its day on this computer's clock. These helpers turn one into the other by the clock face, so an
// appointment at 14:30 in Nijmegen is at 14:30 in the agenda wherever the panel is opened.

export const STUDIO_ZONE = 'Europe/Amsterdam';

const FACE = new Intl.DateTimeFormat('en-CA', {
  timeZone: STUDIO_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** A moment as the studio's clock shows it, as a Date with the same clock face on this computer. */
export function studioFace(at: Date | string): Date {
  const p = Object.fromEntries(FACE.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  return new Date(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute), Number(p.second));
}

/** A day and clock time in the studio's time zone, with its offset: what Huidly takes as `start`. */
export function studioIso(day: string, time: string): string {
  const noon = new Date(`${day}T12:00:00Z`);
  const zone = new Intl.DateTimeFormat('en-US', { timeZone: STUDIO_ZONE, timeZoneName: 'longOffset' }).formatToParts(noon).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+01:00';
  return `${day}T${time}:00${zone.replace('GMT', '') || '+00:00'}`;
}

/** "2026-12-01" as midnight on this computer's clock, for the panel's date formats. */
export function dayDate(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** "14:30" as minutes since midnight. */
export const minutesOf = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** Minutes since midnight as "14:30". */
export const timeOf = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
