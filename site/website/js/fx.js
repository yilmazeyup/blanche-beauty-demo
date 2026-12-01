// The site's few moving parts in script. Since 2 Dec 2026 the site is simple and classic (Hawin): no light over photos,
// no leaning cards, no photo following the pointer and no titles rising line by line (see css/motion.css). What stays:
// the visitor's last picked gel colour, kept in this browser for the shade studio.

/** Remembers the visitor's last gel colour (the shade studio and the booking form read it back). */
export function coat(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex ?? '')) return;
  document.documentElement.style.setProperty('--coat', hex);
  try {
    localStorage.setItem('blanche-coat', hex);
  } catch {
    // private mode: this page only
  }
}

/** Titles used to rise line by line; now they simply fade in with their section. Kept so callers need no change. */
export function lines() {}

/** The pointer effects of the first version are gone. Kept so app.js needs no change. */
export function fx() {}
