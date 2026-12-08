const PATHS = {
  sparkle: 'M12 3.5c.6 4.3 2.6 6.4 7 7-4.4.7-6.4 2.7-7 7-.6-4.3-2.6-6.3-7-7 4.4-.6 6.4-2.7 7-7ZM19 3.5v3M17.5 5h3',
  calendar: 'M3.75 9.25a4 4 0 0 1 4-4h8.5a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-8.5a4 4 0 0 1-4-4zM8 3.5V7M16 3.5V7M3.75 10h16.5',
  bag: 'M5.2 8.5h13.6l-1 10.4a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8zM8.8 8.5V7a3.2 3.2 0 0 1 6.4 0v1.5',
  coin: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM14.8 9.2a3.4 3.4 0 1 0 0 5.6M7.8 11h5M7.8 13h5',
  door: 'M6 20.5V4.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v16M3.5 20.5h17M14.5 12.5h.01',
  heart: 'M12 19.6s-7.5-4.4-7.5-10a4.2 4.2 0 0 1 7.5-2.6 4.2 4.2 0 0 1 7.5 2.6c0 5.6-7.5 10-7.5 10Z',
  star: 'm12 3.8 2.4 5 5.4.7-4 3.7 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.7 5.4-.7z',
  crown: 'm4 8.2 3.9 3.4L12 5.5l4.1 6.1L20 8.2l-1.6 9.3H5.6zM6 20.5h12',
  refresh: 'M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 4.5v4h-4',
  mail: 'M4 6h16v12H4zM4.5 7l7.5 6 7.5-6',
  play: 'M7.5 5v14l11.5-7z',
  stop: 'M7 7h10v10H7z',
  globe: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM3.5 12h17M12 3.5c2.2 2.3 3.3 5.1 3.3 8.5s-1.1 6.2-3.3 8.5c-2.2-2.3-3.3-5.1-3.3-8.5S9.8 5.8 12 3.5Z',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  arrow: 'M5 12h13.5M13 6.5l5.5 5.5-5.5 5.5',
  up: 'M12 18V6M7 11l5-5 5 5',
  down: 'M12 6v12M7 13l5 5 5-5',
  instagram: 'M9 4h6a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9a5 5 0 0 1 5-5ZM12 15.6a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2ZM16.9 7.4h.01',
  phone: 'M7.6 3.8 9.9 4.4l1.2 3.9-1.8 1.4a10.5 10.5 0 0 0 5 5l1.4-1.8 3.9 1.2.6 2.3a2 2 0 0 1-2 2.4C10.9 18.6 5.4 13.1 5.2 5.8a2 2 0 0 1 2.4-2Z',
  user: 'M12 12.2a3.9 3.9 0 1 0 0-7.8 3.9 3.9 0 0 0 0 7.8ZM4.8 20.2c1.1-3.6 3.8-5.2 7.2-5.2s6.1 1.6 7.2 5.2',
  trend: 'M3.5 16.5 9 11l4 4 7.5-7.5M15 7.5h5.5V13',
  polish: 'M9.5 10V6.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V10M10.2 5.8 9.5 2.8h5l-.7 3M9.5 10h5a3 3 0 0 1 3 3v4.5a3 3 0 0 1-3 3h-5a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3Z',
  lash: 'M3.5 12.5c4.6 4.4 12.4 4.4 17 0M6 14.4 4.4 17M9 15.6l-.8 2.9M12 16v3M15 15.6l.8 2.9M18 14.4l1.6 2.6',
  wand: 'm4.5 19.5 10.2-10.2M13 7.6l1.8-1.8 3.4 3.4-1.8 1.8M18.5 3.5v2.4M17.3 4.7h2.4M20 13v1.8M19.1 13.9h1.8',
  clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 7.5V12l3 2',
  inbox: 'M4 13.5h4.2l1.3 2.5h5l1.3-2.5H20M4 13.5 6.3 6a1.5 1.5 0 0 1 1.4-1h8.6a1.5 1.5 0 0 1 1.4 1l2.3 7.5v4.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2',
  logout: 'M14.5 8V5.5A1.5 1.5 0 0 0 13 4H6a1.5 1.5 0 0 0-1.5 1.5v13A1.5 1.5 0 0 0 6 20h7a1.5 1.5 0 0 0 1.5-1.5V16M10.5 12H20M17 9l3 3-3 3',
  gift: 'M4.5 10.5h15v9a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1zM3.5 7.5h17v3h-17zM12 7.5v13M12 7.5S10.8 3.5 8.6 3.5a2 2 0 0 0 0 4M12 7.5s1.2-4 3.4-4a2 2 0 0 1 0 4',
  chat: 'M5 5.5h14A1.5 1.5 0 0 1 20.5 7v8a1.5 1.5 0 0 1-1.5 1.5h-9L5.5 20v-3.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5Z',
  moon: 'M19.5 14.2A7.5 7.5 0 0 1 9.8 4.5a7.5 7.5 0 1 0 9.7 9.7Z',
  // A nail seen from above, tip up, in each shape a client can ask for (packages/shared/src/nails.ts).
  shapeSquare: 'M7 21V4h10v17',
  shapeSquoval: 'M7 21V7q0-3 3-3h4q3 0 3 3v14',
  shapeRound: 'M7 21V9a5 5 0 0 1 10 0v12',
  shapeOval: 'M7 21V10c0-4 2.2-7 5-7s5 3 5 7v11',
  shapeAlmond: 'M7 21v-9c0-4 2.6-7.4 5-9 2.4 1.6 5 5 5 9v9',
  shapeCoffin: 'M7 21 8.6 4h6.8L17 21',
  shapeStiletto: 'M7 21v-8c0-4 2.4-8 5-11 2.6 3 5 7 5 11v8',
  ruler: 'M4 15.5 15.5 4l4.5 4.5L8.5 20zM8 12l1.8 1.8M10.8 9.2l1.8 1.8M13.6 6.4l1.8 1.8',
  // The agenda: back and forth, a cup ready at the café, the photos of her nails, a pause, adding, undoing, a series.
  prev: 'M14.5 6 8.5 12l6 6',
  next: 'M9.5 6l6 6-6 6',
  cup: 'M5 9.5h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5c-.8 1 .8 2 0 3M12 3.5c-.8 1 .8 2 0 3',
  image: 'M4.5 5.5h15v13h-15zM4.5 15.5l4.2-4.2 3.3 3.3 2.2-2.2 5.3 5.1M15.2 9.3h.01',
  pause: 'M9 5.5v13M15 5.5v13',
  plus: 'M12 5v14M5 12h14',
  undo: 'M9 14 4.5 9.5 9 5M5 9.5h9.5a5 5 0 0 1 0 10H11',
  repeat: 'M17 3.5l3 3-3 3M4 11.5v-1a4 4 0 0 1 4-4h12M7 20.5l-3-3 3-3M20 12.5v1a4 4 0 0 1-4 4H4',
} as const;

export type IconName = keyof typeof PATHS;

/** The glyph of each nail shape, for a booking's chip (older bookings may name a shape no longer offered). */
export const SHAPE_ICON: Record<string, IconName> = {
  square: 'shapeSquare',
  squoval: 'shapeSquoval',
  round: 'shapeRound',
  oval: 'shapeOval',
  almond: 'shapeAlmond',
  coffin: 'shapeCoffin',
  stiletto: 'shapeStiletto',
};

export function Icon({ name, size = 20, stroke = 1.9 }: { name: IconName; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
