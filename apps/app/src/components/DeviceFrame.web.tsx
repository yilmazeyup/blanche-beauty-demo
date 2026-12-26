import { usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { STORES } from '@/data';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

// The app on a big screen (user, 30 Nov 2026: "app'i sitede bir telefonda gibi göster, app gibi hissettirsin"): the same
// address shows the app inside a phone, live, with a few words beside it, instead of stretching it into a website. The
// phone is an iframe of this very address; inside it the app runs as on a phone (it is framed, so no second frame), and
// tells the page where it is, so the address follows and a reload opens the same screen. A phone, a tablet, the start
// page's preview and "Op het hele scherm" (kept for the visit) show the app as before.

const FULL = 'blanche-full';
const NAME = 'blanche-device';
const PHONE = { width: 390, height: 844 };
const BEZEL = 14;
/** The phone's status bar, with the camera island in it; the app starts under it, as on a real phone. */
const STATUS = 50;

/** The time in the phone's status bar, as the visitor's own clock shows it. */
const clockNow = () => new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' }).format(new Date());

/** True on a desktop-sized screen, at the top of the page, unless the visitor asked for the whole screen. */
export function useDeviceFrame(): boolean {
  return useMemo(() => {
    if (typeof window === 'undefined' || window.self !== window.top) return false;
    try {
      if (window.sessionStorage.getItem(FULL) === '1') return false;
    } catch {
      // no storage: frame as usual
    }
    return window.matchMedia('(min-width: 900px) and (hover: hover) and (pointer: fine)').matches;
  }, []);
}

/** Inside the phone: tell the page which screen is open, so its address follows. The router writes the new address
 *  only after the screen has changed, so the address is read a moment later, and again for screens that change it
 *  themselves. */
export function useFramedPath() {
  const path = usePathname();
  useEffect(() => {
    if (typeof window === 'undefined' || window.self === window.top || window.name !== NAME) return;
    let told = '';
    const tell = () => {
      const now = window.location.pathname + window.location.search;
      if (now === told) return;
      told = now;
      try {
        window.parent.postMessage({ blanchePath: now }, window.location.origin);
      } catch {
        // the page is someone else's: nothing to tell
      }
    };
    const soon = window.setTimeout(tell, 80);
    const later = window.setTimeout(tell, 600);
    return () => {
      window.clearTimeout(soon);
      window.clearTimeout(later);
    };
  }, [path]);
}

/** The page around the phone: Blanche's words on one side, the app live in a phone on the other. */
export function DeviceFrame() {
  const { t } = useI18n();
  const theme = useTheme();
  const [scale, setScale] = useState(1);
  const [time, setTime] = useState(() => clockNow());
  useEffect(() => {
    const id = window.setInterval(() => setTime(clockNow()), 15000);
    return () => window.clearInterval(id);
  }, []);
  const src = useMemo(() => `${window.location.pathname}${window.location.search}${window.location.hash}`, []);

  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerHeight - 48) / (PHONE.height + BEZEL * 2)));
    fit();
    window.addEventListener('resize', fit);
    const follow = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || typeof event.data?.blanchePath !== 'string') return;
      const next = String(event.data.blanchePath);
      if (next.startsWith('/') && next !== window.location.pathname + window.location.search) window.history.replaceState(null, '', next);
    };
    window.addEventListener('message', follow);
    return () => {
      window.removeEventListener('resize', fit);
      window.removeEventListener('message', follow);
    };
  }, []);

  const full = () => {
    try {
      window.sessionStorage.setItem(FULL, '1');
    } catch {
      // no storage: the reload shows the phone again
    }
    window.location.reload();
  };

  const title = t('device.title').split('*');
  const c = theme.c;
  const f = theme.f;
  // Small capitals with air between the letters, as on the website; Arabic gets neither.
  const caps = theme.arabic ? {} : { letterSpacing: '0.16em', textTransform: 'uppercase' as const };
  const button = {
    display: 'inline-flex',
    alignItems: 'center',
    boxSizing: 'border-box' as const,
    minHeight: 48,
    padding: '0 24px',
    borderRadius: theme.r,
    border: `1px solid ${c.ink}`,
    background: 'transparent',
    color: c.ink,
    fontFamily: f.strong,
    fontSize: 13,
    ...(theme.arabic ? {} : { letterSpacing: '0.12em', textTransform: 'uppercase' as const }),
    textDecoration: 'none',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease-out, color 0.15s ease-out',
  };
  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', background: c.paper, direction: theme.rtl ? 'rtl' : 'ltr' }}>
      <style>{`
        .bd-wrap { flex: 1; display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr); align-items: center; gap: clamp(32px, 5vw, 96px); padding: 24px clamp(32px, 6vw, 120px); }
        .bd-text { max-width: 640px; justify-self: end; }
        .bd-phone { justify-self: start; }
        .bd-button:hover { background: ${c.ink} !important; color: ${c.onInk} !important; }
        @media (max-width: 1100px) { .bd-wrap { grid-template-columns: 1fr; justify-items: center; text-align: center; } .bd-text { display: none; } }
      `}</style>
      <div className="bd-wrap">
        <div className="bd-text">
          <div style={{ fontFamily: f.script, fontSize: 54, lineHeight: 1, color: c.ink }}>Blanche</div>
          <p style={{ margin: '28px 0 16px', fontFamily: f.strong, fontSize: 12, lineHeight: 1.3, ...caps, color: c.muted }}>{t('device.eyebrow')}</p>
          <h1 style={{ margin: 0, fontFamily: f.display, fontWeight: 400, fontSize: 'clamp(44px, 4.6vw, 78px)', lineHeight: 1.05, letterSpacing: theme.arabic ? 0 : '-0.012em', color: c.ink }}>
            {title.map((part, i) =>
              i % 2 ? (
                <em key={i} style={{ fontFamily: f.italic, fontStyle: 'normal' }}>
                  {part}
                </em>
              ) : (
                <span key={i}>{part}</span>
              ),
            )}
          </h1>
          <p style={{ margin: '22px 0 0', maxWidth: 520, fontFamily: f.body, fontSize: 19, lineHeight: 1.6, color: c.inkSoft }}>{t('device.text')}</p>
          <p style={{ margin: '26px 0 0', fontFamily: f.strong, fontSize: 15, color: c.ink }}>{t('device.phone')}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 24 }}>
            {STORES.map((store) => (
              <a key={store.name} className="bd-button" href={store.url} target="_blank" rel="noopener" style={button}>
                {store.name}
              </a>
            ))}
            <button className="bd-button" type="button" onClick={full} style={button}>
              {t('device.full')}
            </button>
          </div>
        </div>
        <div className="bd-phone" style={{ width: (PHONE.width + BEZEL * 2) * scale, height: (PHONE.height + BEZEL * 2) * scale }}>
          <div
            role="group"
            aria-label={t('device.label')}
            style={{
              width: PHONE.width + BEZEL * 2,
              height: PHONE.height + BEZEL * 2,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              boxSizing: 'border-box',
              padding: BEZEL,
              borderRadius: 64,
              background: c.ink,
              position: 'relative',
            }}
          >
            <div style={{ width: PHONE.width, height: PHONE.height, borderRadius: 50, overflow: 'hidden', background: c.paper, display: 'flex', flexDirection: 'column' }}>
              <div aria-hidden style={{ height: STATUS, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 30px 0 36px', fontFamily: 'InstrumentSans_600SemiBold', fontSize: 15, color: c.ink }}>
                <span>{time}</span>
                <svg width="66" height="13" viewBox="0 0 66 13" fill={c.ink}>
                  <rect x="0" y="8" width="3" height="5" rx="1" />
                  <rect x="5" y="6" width="3" height="7" rx="1" />
                  <rect x="10" y="3" width="3" height="10" rx="1" />
                  <rect x="15" y="0" width="3" height="13" rx="1" />
                  <path d="M30 3.5a10 10 0 0 1 13 0l-1.6 1.7a7.6 7.6 0 0 0-9.8 0zM32.6 6.4a6.2 6.2 0 0 1 7.8 0l-1.6 1.7a3.8 3.8 0 0 0-4.6 0zM36.5 12.5l-2-2.1a2.9 2.9 0 0 1 4 0z" />
                  <rect x="46.5" y="1.5" width="16" height="10" rx="3" fill="none" stroke={c.ink} strokeOpacity="0.45" />
                  <rect x="48.5" y="3.5" width="12" height="6" rx="1.5" />
                  <rect x="63.5" y="5" width="1.5" height="3.5" rx="0.75" fillOpacity="0.45" />
                </svg>
              </div>
              <iframe
                name={NAME}
                title={t('device.label')}
                src={src}
                allow="camera; clipboard-write"
                style={{ display: 'block', width: PHONE.width, height: PHONE.height - STATUS, border: 0, background: c.paper }}
              />
            </div>
            <span aria-hidden style={{ position: 'absolute', top: BEZEL + 11, left: '50%', width: 118, height: 34, marginLeft: -59, borderRadius: 20, background: c.ink }} />
          </div>
        </div>
      </div>
    </div>
  );
}
